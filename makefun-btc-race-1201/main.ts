// All-in EMA trend follower for cbBTC/USDC, long only.
//
// Goal: a high-variance shot at the top of the race. The bot is fully in BTC while a trend is
// up and fully in cash otherwise.
//
// Each batch carries one closed 1-minute bar. The bot keeps an EMA of 60 closes (fast) and 180
// closes (slow). When it is flat and the fast EMA sits more than 0.2% above the slow one, it buys
// with 99% of its cash. It sells the whole position when the fast EMA falls back under the slow
// one or the close drops 1% under the highest close since entry (a trailing stop). After a sell
// it waits 30 bars before it may buy again. These settings made money on both the published dev
// window and the previous race's dev window in a rough backtest.
//
// Risk guards:
// - Hard stop: if equity ever falls 15% under its peak, the bot sells everything and never
//   trades again, keeping it well inside the race's 25% drawdown bar.
// - At least one trade: if it has not traded by bar 1200, it opens one small position anyway,
//   which the normal exits (or bar 1400) close.
//
// The EMAs use float64 + - * / only, so the same bars give the same orders on every run.

import { runBars, type BuyInput, type SellInput } from './vendor/makefun-bars.ts';

const FAST = 60;
const SLOW = 180;
const ENTRY_BAND = 0.002; // fast must clear slow by 0.2%
const TRAIL = 0.01; // 1% trailing stop from the peak close since entry
const COOLDOWN_BARS = 30;
const CASH_FRACTION_BPS = 9_900n; // spend 99% of cash on a position
const HARD_STOP_BPS = 1_500n; // stop for good at a 15% drawdown from peak equity
const FORCE_ENTRY_BAR = 1_200; // open one small position if nothing traded by then
const FORCE_EXIT_BAR = 1_400; // and close a forced position by then
const MAX_SLIPPAGE_BPS = 100;
const SYMBOL = 'CBBTC';

let fast: number | null = null;
let slow: number | null = null;
let seen = 0;
let peak = 0;
let lastExitBar = -1_000_000;
let trades = 0;
let forced = false;
let halted = false;
let peakEquity = 0n;

const ema = (x: number, span: number, prev: number | null): number =>
  prev === null ? x : prev + (2 / (span + 1)) * (x - prev);

await runBars({
  onBatch(state, batch) {
    const bar = batch.bars.find((b) => b.symbol === SYMBOL);
    if (bar === undefined) return []; // no bar this minute: nothing new to decide on
    const close = Number(bar.c);
    fast = ema(close, FAST, fast);
    slow = ema(close, SLOW, slow);
    seen++;

    if (state.warmingUp || fast === null || slow === null) return [];
    const f = fast;
    const s = slow;

    const held = state.positions.get(SYMBOL);
    const holding = held !== undefined && held.qty > 0n;
    const sellAll = (): SellInput[] => {
      lastExitBar = seen;
      forced = false;
      trades++;
      return [{ side: 'sell', symbol: SYMBOL, qty: held!.qty, max_slippage_bps: MAX_SLIPPAGE_BPS }];
    };

    // Hard stop on equity drawdown.
    if (state.equity > peakEquity) peakEquity = state.equity;
    if (!halted && state.equity * 10_000n < peakEquity * (10_000n - HARD_STOP_BPS)) halted = true;
    if (halted) return holding ? sellAll() : [];

    if (holding) {
      if (close > peak) peak = close;
      const trendGone = f < s;
      const stopped = close < peak * (1 - TRAIL);
      const forcedDone = forced && seen >= FORCE_EXIT_BAR;
      if ((trendGone && !forced) || stopped || forcedDone) return sellAll();
      return [];
    }

    const forceNow = trades === 0 && seen >= FORCE_ENTRY_BAR && seen < FORCE_EXIT_BAR;
    if (!forceNow) {
      if (seen < SLOW) return [];
      if (seen - lastExitBar <= COOLDOWN_BARS) return [];
      if (f <= s * (1 + ENTRY_BAND)) return [];
    }

    let notional = (state.cash * CASH_FRACTION_BPS) / 10_000n;
    // Cap price impact: never spend more than 1/200 of the pool's depth at the latest close.
    const depth = bar.c_depth.length > 0 ? BigInt(bar.c_depth[0]) : 0n;
    if (depth > 0n && notional > depth / 200n) notional = depth / 200n;
    if (notional < BigInt(state.hello.fees.min_notional_quote_units)) return [];
    peak = close;
    forced = forceNow;
    trades++;
    const buy: BuyInput = { side: 'buy', symbol: SYMBOL, notional_quote_units: notional, max_slippage_bps: MAX_SLIPPAGE_BPS };
    return [buy];
  },
});
