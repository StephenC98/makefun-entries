// Slow EMA trend follower for cbBTC/USDC, long only, half size.
//
// Each batch carries one closed 1-minute bar. The bot keeps an EMA of 60 closes (fast) and 180
// closes (slow). It buys when the fast EMA sits more than 0.1% above the slow one and it is flat,
// spending half its equity, and sells the whole position when the fast EMA falls back under the
// slow one or the close drops 1% under the highest close since entry (a trailing stop). After a
// sell it waits 120 bars before it may buy again, so it does not churn on noise: a round trip
// costs about 26 bps, so it should only trade moves larger than that.
//
// The EMAs use float64 + - * / only, so the same bars give the same orders on every run.

import { runBars, type BuyInput, type SellInput } from './vendor/makefun-bars.ts';

const FAST = 60;
const SLOW = 180;
const ENTRY_BAND = 0.001; // fast must clear slow by 0.1%
const TRAIL = 0.01; // 1% trailing stop from the peak close since entry
const COOLDOWN_BARS = 120;
const WEIGHT_BPS = 5_000n; // spend 50% of equity per entry
const MAX_SLIPPAGE_BPS = 100;
const SYMBOL = 'CBBTC';

let fast: number | null = null;
let slow: number | null = null;
let seen = 0;
let peak = 0;
let lastExitBar = -1_000_000;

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

    if (state.warmingUp || seen < SLOW || fast === null || slow === null) return [];

    const held = state.positions.get(SYMBOL);
    if (held !== undefined && held.qty > 0n) {
      if (close > peak) peak = close;
      if (fast < slow || close < peak * (1 - TRAIL)) {
        lastExitBar = seen;
        const sell: SellInput = { side: 'sell', symbol: SYMBOL, qty: held.qty, max_slippage_bps: MAX_SLIPPAGE_BPS };
        return [sell];
      }
      return [];
    }

    if (seen - lastExitBar <= COOLDOWN_BARS) return [];
    if (fast <= slow * (1 + ENTRY_BAND)) return [];

    let notional = (state.equity * WEIGHT_BPS) / 10_000n;
    if (notional > state.cash) notional = state.cash;
    // Keep price impact near 10 bps: never spend more than 1/1000 of the pool's depth at the
    // latest close (the open depth is not known yet when the order is decided).
    const depth = bar.c_depth.length > 0 ? BigInt(bar.c_depth[0]) : 0n;
    if (depth > 0n && notional > depth / 1_000n) notional = depth / 1_000n;
    if (notional < BigInt(state.hello.fees.min_notional_quote_units)) return [];
    peak = close;
    const buy: BuyInput = { side: 'buy', symbol: SYMBOL, notional_quote_units: notional, max_slippage_bps: MAX_SLIPPAGE_BPS };
    return [buy];
  },
});
