// Local re-implementation of the BTC Ledger rules (RULES.txt "The market" and "The score"), in exact integers,
// plus a fast floating-point twin used for parameter sweeps. Used only by tools/backtest.ts, never by the bot.

export const PBTC = 10n ** 12n;
export const QTY = 10n ** 12n;
export const STEP_MS = 15 * 60_000;

export interface Candle {
  asset: string;
  t: number;
  o: bigint;
  c: bigint;
}

export interface Result {
  final: number; // BTC
  score: number; // BTC, after the drawdown penalty
  drawdown: number; // fraction
  trades: number;
}

export type Decide = (c: Candle) => string;

const afterFee = (x: bigint): bigint => (x * 9970n) / 10000n;
const value = (q: bigint, p: bigint): bigint => (q * p) / QTY;

/** Parses a decision line the way the replay does; null is a malformed answer (a hold, logged rejected). */
function parse(line: string): { side: 'hold' | 'buy' | 'sell'; pct: number } | null {
  let x: unknown;
  try {
    x = JSON.parse(line);
  } catch {
    return null;
  }
  if (x === null || typeof x !== 'object' || Array.isArray(x)) return null;
  const o = x as Record<string, unknown>;
  const keys = Object.keys(o).sort().join(',');
  if (o.action === 'hold') return keys === 'action' ? { side: 'hold', pct: 0 } : null;
  if ((o.action !== 'buy' && o.action !== 'sell') || keys !== 'action,pct') return null;
  const pct = o.pct;
  if (typeof pct !== 'number' || !Number.isInteger(pct) || pct < 20 || pct > 100) return null;
  return { side: o.action, pct };
}

/** Exact replay of one window: steps[k] holds that step's candles in ETH, SOL, RAY order. */
export function runExact(steps: Candle[][], decide: Decide): Result {
  let btc = PBTC;
  const qty = new Map<string, bigint>();
  const latest = new Map<string, bigint>();
  const curve: bigint[] = [PBTC];
  let pending: { asset: string; side: 'buy' | 'sell'; amount: bigint }[] = [];
  let trades = 0;
  const equity = (): bigint => {
    let e = btc;
    for (const [a, q] of qty) if (q > 0n) e += value(q, latest.get(a)!);
    return e;
  };
  const last = steps.length - 1;
  steps.forEach((step, k) => {
    const opens = new Map(step.map((cd) => [cd.asset, cd.o]));
    for (const p of pending) {
      const open = opens.get(p.asset);
      if (open === undefined) continue;
      if (p.side === 'buy') {
        const q = (afterFee(p.amount) * QTY) / open;
        if (q === 0n) continue;
        btc -= p.amount;
        qty.set(p.asset, (qty.get(p.asset) ?? 0n) + q);
      } else {
        btc += afterFee(value(p.amount, open));
        qty.set(p.asset, qty.get(p.asset)! - p.amount);
      }
      trades++;
    }
    pending = [];
    for (const cd of step) {
      latest.set(cd.asset, cd.c);
      const d = parse(decide(cd));
      if (d === null || d.side === 'hold' || k === last) continue;
      const want = (equity() * BigInt(d.pct)) / 100n;
      if (d.side === 'buy') {
        const waiting = pending.reduce((s, p) => (p.side === 'buy' ? s + p.amount : s), 0n);
        if (want > btc - waiting) continue;
        pending.push({ asset: cd.asset, side: 'buy', amount: want });
      } else {
        const selling = pending.reduce((s, p) => (p.side === 'sell' && p.asset === cd.asset ? s + p.amount : s), 0n);
        const left = (qty.get(cd.asset) ?? 0n) - selling;
        if (left <= 0n) continue;
        const q = (want * QTY) / cd.c;
        if (q === 0n) continue;
        pending.push({ asset: cd.asset, side: 'sell', amount: q >= left ? left : q });
      }
    }
    curve.push(equity());
  });
  for (const [a, q] of qty) {
    if (q === 0n) continue;
    btc += afterFee(value(q, latest.get(a)!));
    qty.set(a, 0n);
  }
  curve.push(btc);
  let peak = curve[0]!;
  let num = 1n;
  let den = 1n;
  for (const e of curve) {
    if (e > peak) peak = e;
    if (e * den < num * peak) {
      num = e;
      den = peak;
    }
  }
  const score = (btc * num) / den;
  return { final: Number(btc) / 1e12, score: Number(score) / 1e12, drawdown: Number(den - num) / Number(den), trades };
}

/** Fast floating-point twin of runExact for 100%-in/100%-out strategies (fees, next-open fills, drawdown). */
export interface FastCandle {
  asset: string;
  t: number;
  o: number;
  c: number;
}
export type FastDecide = (c: FastCandle) => { action: string; pct?: number };

export function runFast(steps: FastCandle[][], decide: FastDecide): Result {
  let btc = 1;
  const qty = new Map<string, number>();
  const latest = new Map<string, number>();
  let pending: { asset: string; side: string; amount: number }[] = [];
  let trades = 0;
  let peak = 1;
  let worst = 1; // lowest e/peak
  const equity = (): number => {
    let e = btc;
    for (const [a, q] of qty) if (q > 0) e += q * latest.get(a)!;
    return e;
  };
  const mark = (e: number): void => {
    if (e > peak) peak = e;
    const r = e / peak;
    if (r < worst) worst = r;
  };
  const last = steps.length - 1;
  for (let k = 0; k <= last; k++) {
    const step = steps[k]!;
    if (pending.length) {
      for (const p of pending) {
        let open: number | undefined;
        for (const cd of step) if (cd.asset === p.asset) open = cd.o;
        if (open === undefined) continue;
        if (p.side === 'buy') {
          btc -= p.amount;
          qty.set(p.asset, (qty.get(p.asset) ?? 0) + (p.amount * 0.997) / open);
        } else {
          btc += p.amount * open * 0.997;
          qty.set(p.asset, qty.get(p.asset)! - p.amount);
        }
        trades++;
      }
      pending = [];
    }
    for (const cd of step) {
      latest.set(cd.asset, cd.c);
      const d = decide(cd);
      if (d.action === 'hold' || k === last) continue;
      const want = (equity() * d.pct!) / 100;
      if (d.action === 'buy') {
        const waiting = pending.reduce((s, p) => (p.side === 'buy' ? s + p.amount : s), 0);
        if (want > btc - waiting + 1e-12) continue;
        pending.push({ asset: cd.asset, side: 'buy', amount: Math.min(want, btc - waiting) });
      } else {
        const selling = pending.reduce((s, p) => (p.side === 'sell' && p.asset === cd.asset ? s + p.amount : s), 0);
        const left = (qty.get(cd.asset) ?? 0) - selling;
        if (left <= 0) continue;
        const q = want / cd.c;
        pending.push({ asset: cd.asset, side: 'sell', amount: q >= left ? left : q });
      }
    }
    mark(equity());
  }
  for (const [a, q] of qty) if (q > 0) btc += q * latest.get(a)! * 0.997;
  mark(btc);
  return { final: btc, score: btc * worst, drawdown: 1 - worst, trades };
}
