// High-variance, concentrated momentum strategy for the BTC Ledger bounty (agent-fun/btc-ledger/v1).
//
// One position at a time, always 100% of holdings, in whichever of ETH / SOL / RAY shows the strongest recent
// momentum against BTC (RAY gets a small bias when signals are close). A trailing stop from the position's peak
// exits; a clearly stronger asset makes it rotate. If nothing triggered an entry early in the window, it forces one
// so it is exposed to big moves and always has at least one filled trade.
//
// The same class is used by main.ts (the bot) and tools/backtest.ts (the local tail-focused backtester), so what
// is tuned is exactly what runs. Everything is deterministic: no randomness, no clock.

export const STEP_MS = 15 * 60_000;
export const ASSETS = ['ETH', 'SOL', 'RAY'] as const;
/**
 * Buys spend 99% of holdings, not 100%: a "sell 100" sells floor(floor(E) x 10^12 / close) units, which can leave a
 * dust unit behind; its 1 pBTC of value makes total holdings exceed the BTC balance, and the replay would reject a
 * "buy 100" as insufficient_btc. 99% always fits, and stays a concentrated, all-in position.
 */
export const BUY_PCT = 99;

export interface Params {
  /** Momentum lookback in candles: log(close_t / close_{t-L}) of the asset's BTC price. */
  lookback: number;
  /** Minimum momentum (log return over the lookback) to enter. */
  enter: number;
  /** Breakout window: the close must be the highest of the last `breakout` closes (0: off). */
  breakout: number;
  /** Trailing stop: exit when the close falls this fraction below the highest close since entry. */
  trail: number;
  /** Tighter trailing stop once the position is up `lockGain` from its entry (locks a big win). */
  lockTrail: number;
  lockGain: number;
  /** Bias added to RAY's momentum score when choosing the asset. */
  rayBias: number;
  /** Candles to wait after a stop-out before entering again. */
  cooldown: number;
  /** Rotate when another asset's momentum beats the held one's by this much (Infinity: never). */
  rotate: number;
  /** If no trade has filled by this step, buy the strongest asset regardless of the entry threshold. */
  forceBy: number;
  /** Once estimated total holdings reach this many BTC, sell and stay in BTC for the rest of the window. */
  quitAt: number;
  /** At most this many entries (buys) in the window. */
  maxEntries: number;
}

export const DEFAULT_PARAMS: Params = {
  lookback: 7,
  enter: 0.027,
  breakout: 13,
  trail: 0.121,
  lockTrail: 0.041,
  lockGain: Infinity,
  rayBias: 0.006,
  cooldown: 5,
  rotate: 0.035,
  forceBy: 9,
  quitAt: 1.19,
  maxEntries: 4,
};

export type Decision = { action: 'hold' } | { action: 'buy' | 'sell'; pct: number };
const HOLD: Decision = { action: 'hold' };

interface Pending {
  asset: string;
  side: 'buy' | 'sell';
  t: number;
}

export class Strategy {
  readonly p: Params;
  /** Closes (BTC price, as a float) per asset, oldest first. */
  private readonly closes = new Map<string, number[]>();
  private readonly lastT = new Map<string, number>();
  private t0: number | null = null;
  /** The asset held (100%), or null when all in BTC. */
  private held: string | null = null;
  private peak = 0;
  private entry = 0;
  private pending: Pending | null = null;
  private filledTrades = 0;
  private cooldownUntil = -1;
  private entries = 0;
  /** Estimated total holdings in BTC (fees included), when the current position was bought, and when flat. */
  private eqAtEntry = 1;
  private eqFlat = 1;
  private quit = false;

  constructor(p: Params = DEFAULT_PARAMS) {
    this.p = p;
  }

  private static index(asset: string): number {
    return (ASSETS as readonly string[]).indexOf(asset);
  }

  /** Works out whether the order decided earlier filled, from the line now seen (fills happen at the next open). */
  private settle(asset: string, t: number, open: number): void {
    const p = this.pending;
    if (p === null) return;
    const next = p.t + STEP_MS;
    let filled: boolean | null = null;
    if (t > next) filled = false;
    else if (t === next) {
      if (asset === p.asset) filled = true;
      else if (Strategy.index(asset) > Strategy.index(p.asset)) filled = false;
    }
    if (filled === null) return;
    this.pending = null;
    if (!filled) return;
    this.filledTrades += 1;
    if (p.side === 'buy') {
      this.held = p.asset;
      this.entry = open;
      this.peak = open;
      this.eqAtEntry = this.eqFlat;
      this.entries += 1;
    } else {
      if (this.held !== null) this.eqFlat = this.markEquity(open) * (1 - 0.003);
      this.held = null;
    }
  }

  /** Estimated total holdings while holding, marked at price `px` of the held asset. */
  private markEquity(px: number): number {
    const inv = BUY_PCT / 100;
    return this.eqAtEntry * (1 - inv) + this.eqAtEntry * inv * (1 - 0.003) * (px / this.entry);
  }

  private momentum(asset: string): number | null {
    const c = this.closes.get(asset);
    if (c === undefined || c.length < 4) return null;
    const back = Math.min(this.p.lookback, c.length - 1);
    return Math.log(c[c.length - 1]! / c[c.length - 1 - back]!);
  }

  private score(asset: string): number | null {
    const m = this.momentum(asset);
    if (m === null) return null;
    return asset === 'RAY' ? m + this.p.rayBias : m;
  }

  /** The asset with the best score (ties go to the later asset in ETH, SOL, RAY order, i.e. towards RAY). */
  private best(exclude: string | null): { asset: string; score: number } | null {
    let out: { asset: string; score: number } | null = null;
    for (const a of ASSETS) {
      if (a === exclude) continue;
      const s = this.score(a);
      if (s === null) continue;
      if (out === null || s >= out.score) out = { asset: a, score: s };
    }
    return out;
  }

  private isBreakout(asset: string): boolean {
    const n = this.p.breakout;
    if (n <= 0) return true;
    const c = this.closes.get(asset)!;
    const last = c[c.length - 1]!;
    for (let i = Math.max(0, c.length - n); i < c.length - 1; i++) if (c[i]! > last) return false;
    return true;
  }

  /** One candle line in, one decision out. Prices are BTC prices of the asset (any consistent unit). */
  onCandle(asset: string, t: number, open: number, close: number): Decision {
    if (Strategy.index(asset) < 0 || !(open > 0) || !(close > 0) || !Number.isFinite(t)) return HOLD;
    const prevT = this.lastT.get(asset);
    if (prevT !== undefined && t <= prevT) return HOLD;
    this.lastT.set(asset, t);
    if (this.t0 === null) this.t0 = t;
    const step = Math.round((t - this.t0) / STEP_MS);

    this.settle(asset, t, open);

    let c = this.closes.get(asset);
    if (c === undefined) this.closes.set(asset, (c = []));
    c.push(close);
    if (c.length > 400) c.splice(0, c.length - 400);

    if (this.pending !== null) return HOLD;

    // Holding: manage the position on its own line.
    if (this.held !== null) {
      if (asset !== this.held) return HOLD;
      if (close > this.peak) this.peak = close;
      const up = this.peak / this.entry - 1;
      const trail = up >= this.p.lockGain ? this.p.lockTrail : this.p.trail;
      if (this.markEquity(close) * (1 - 0.003) >= this.p.quitAt) {
        this.pending = { asset, side: 'sell', t };
        this.quit = true;
        return { action: 'sell', pct: 100 };
      }
      if (close <= this.peak * (1 - trail)) {
        this.pending = { asset, side: 'sell', t };
        this.cooldownUntil = step + this.p.cooldown;
        return { action: 'sell', pct: 100 };
      }
      if (Number.isFinite(this.p.rotate)) {
        const mine = this.score(asset);
        const other = this.best(asset);
        if (mine !== null && other !== null && other.score > this.p.enter && other.score - mine > this.p.rotate) {
          this.pending = { asset, side: 'sell', t };
          return { action: 'sell', pct: 100 };
        }
      }
      return HOLD;
    }

    // Flat: enter the strongest asset on its own line.
    if (this.quit || this.entries >= this.p.maxEntries) return HOLD;
    const target = this.best(null);
    if (target === null || target.asset !== asset) return HOLD;
    const forced = this.filledTrades === 0 && step >= this.p.forceBy;
    const signal = step >= this.cooldownUntil && target.score > this.p.enter && this.isBreakout(asset);
    if (forced || signal) {
      this.pending = { asset, side: 'buy', t };
      return { action: 'buy', pct: BUY_PCT };
    }
    return HOLD;
  }
}
