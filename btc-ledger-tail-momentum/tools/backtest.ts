// Tail-focused backtester. Splits all available history into separate 288-candle (3-day) windows, replays the
// strategy on each with the bounty's rules (tools/ledger.ts), and ranks parameter sets by the SHARE of windows whose
// score (final BTC x (1 - worst drawdown)) beats a high bar, not by the average.
//
// Data:
//   --kit <dir>       the bounty kit: its dataset/ practice window (the exact candles the server grades the dev phase on)
//   --binance <dir>   BTCUSDT/ETHUSDT/SOLUSDT/RAYUSDT.json, 15-minute USD candles [closeT, o, h, l, c] (local proxy history)
// Modes:
//   sweep    grid-search the parameters (fast float engine), print the top sets
//   report   run DEFAULT_PARAMS with the exact integer engine on every window and print the distribution
//
//   node tools/backtest.ts sweep  --kit <dir> --binance <dir> [--bar 1.10]
//   node tools/backtest.ts report --kit <dir> --binance <dir> [--bar 1.10]

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { Strategy, DEFAULT_PARAMS, type Params } from '../strategy.ts';
import { runExact, runFast, type Candle, type FastCandle, PBTC, STEP_MS } from './ledger.ts';

const ASSETS = ['ETH', 'SOL', 'RAY'];
const WINDOW = 288;

const args = process.argv.slice(2);
const mode = args[0] ?? 'report';
const opt = (k: string): string | undefined => {
  const i = args.indexOf(k);
  return i >= 0 ? args[i + 1] : undefined;
};
const BAR = Number(opt('--bar') ?? '1.10');

/** USD decimal string -> integer at 10^12 scale. */
function usd12(s: string): bigint {
  const [i, f = ''] = s.split('.');
  return BigInt(i!) * 10n ** 12n + BigInt((f + '000000000000').slice(0, 12));
}

interface UsdBar {
  t: number;
  o: bigint;
  c: bigint;
}

/** Quotes each asset in BTC exactly as the replay does (asset USD / BTC USD, in pBTC per unit). */
function quote(series: Map<string, Map<number, UsdBar>>, times: number[]): Candle[][] {
  const btc = series.get('BTC')!;
  return times.map((t) => {
    const b = btc.get(t)!;
    const step: Candle[] = [];
    for (const a of ASSETS) {
      const x = series.get(a)!.get(t);
      if (x === undefined) continue;
      step.push({ asset: a, t, o: (x.o * PBTC) / b.o, c: (x.c * PBTC) / b.c });
    }
    return step;
  });
}

interface Window {
  name: string;
  steps: Candle[][];
  fast: FastCandle[][];
}

function toFast(steps: Candle[][]): FastCandle[][] {
  return steps.map((s) => s.map((c) => ({ asset: c.asset, t: c.t, o: Number(c.o) / 1e12, c: Number(c.c) / 1e12 })));
}

function loadKit(dir: string): Window {
  const series = new Map<string, Map<number, UsdBar>>();
  for (const a of ['BTC', ...ASSETS]) {
    const text = zlib.gunzipSync(fs.readFileSync(path.join(dir, 'dataset', 'candles', `${a}.ndjson.gz`))).toString('utf8');
    const m = new Map<number, UsdBar>();
    for (const line of text.split('\n')) {
      if (!line.trim()) continue;
      const j = JSON.parse(line);
      m.set(j.t, { t: j.t, o: BigInt(j.o), c: BigInt(j.c) });
    }
    series.set(a, m);
  }
  const times = [...series.get('BTC')!.keys()].sort((x, y) => x - y);
  const steps = quote(series, times);
  return { name: 'practice(kit)', steps, fast: toFast(steps) };
}

function loadBinance(dir: string): Window[] {
  const series = new Map<string, Map<number, UsdBar>>();
  const sym: Record<string, string> = { BTC: 'BTCUSDT', ETH: 'ETHUSDT', SOL: 'SOLUSDT', RAY: 'RAYUSDT' };
  for (const a of ['BTC', ...ASSETS]) {
    const rows: [number, string, string, string, string][] = JSON.parse(fs.readFileSync(path.join(dir, `${sym[a]}.json`), 'utf8'));
    const m = new Map<number, UsdBar>();
    for (const r of rows) m.set(r[0], { t: r[0], o: usd12(r[1]), c: usd12(r[4]) });
    series.set(a, m);
  }
  const times = [...series.get('BTC')!.keys()].sort((x, y) => x - y);
  const out: Window[] = [];
  for (let i = 0; i + WINDOW <= times.length; i += WINDOW) {
    const ts = times.slice(i, i + WINDOW);
    if (ts[WINDOW - 1]! - ts[0]! !== (WINDOW - 1) * STEP_MS) continue; // skip windows with gaps
    const steps = quote(series, ts);
    out.push({ name: new Date(ts[0]! - STEP_MS).toISOString().slice(0, 16), steps, fast: toFast(steps) });
  }
  return out;
}

function fastDecider(p: Params) {
  const s = new Strategy(p);
  return (c: FastCandle) => s.onCandle(c.asset, c.t, c.o, c.c);
}

function exactDecider(p: Params) {
  const s = new Strategy(p);
  return (c: Candle) => JSON.stringify(s.onCandle(c.asset, c.t, Number(c.o), Number(c.c)));
}

interface Stats {
  share: number;
  share2: number;
  shareA: number;
  shareB: number;
  median: number;
  mean: number;
  best: number;
  worst: number;
  p90: number;
  noTrade: number;
}

function stats(scores: number[], trades: number[]): Stats {
  const s = [...scores].sort((a, b) => a - b);
  const q = (f: number): number => s[Math.min(s.length - 1, Math.floor(f * s.length))]!;
  const half = Math.floor(scores.length / 2);
  const shareOf = (xs: number[]): number => xs.filter((x) => x > BAR).length / Math.max(1, xs.length);
  return {
    share: shareOf(scores),
    share2: scores.filter((x) => x > BAR + 0.1).length / scores.length,
    shareA: shareOf(scores.slice(0, half)),
    shareB: shareOf(scores.slice(half)),
    median: q(0.5),
    mean: scores.reduce((a, b) => a + b, 0) / scores.length,
    best: s[s.length - 1]!,
    worst: s[0]!,
    p90: q(0.9),
    noTrade: trades.filter((t) => t === 0).length,
  };
}

const fmt = (x: number): string => x.toFixed(4);
const pct = (x: number): string => `${(x * 100).toFixed(1)}%`;

const windows: Window[] = [];
const kitDir = opt('--kit');
const bnDir = opt('--binance');
if (bnDir) windows.push(...loadBinance(bnDir));
if (kitDir) windows.push(loadKit(kitDir));
console.log(`windows: ${windows.length} (bar: score > ${BAR} BTC)`);

if (mode === 'sweep') {
  const grid: Partial<Record<keyof Params, number[]>> = {
    lookback: [7, 19, 37],
    enter: [0.013, 0.027, 0.041],
    breakout: [0, 13],
    trail: [0.047, 0.083, 0.121, 0.167],
    lockGain: [0.11, Infinity],
    lockTrail: [0.041],
    rayBias: [0, 0.006],
    cooldown: [5],
    rotate: [Infinity, 0.035],
    forceBy: [9],
    quitAt: [1.13, 1.19, 1.27, Infinity],
    maxEntries: [2, 4, 99],
  };
  const keys = Object.keys(grid) as (keyof Params)[];
  const combos: Params[] = [];
  const rec = (i: number, cur: Params): void => {
    if (i === keys.length) return void combos.push({ ...cur });
    for (const v of grid[keys[i]!]!) rec(i + 1, { ...cur, [keys[i]!]: v });
  };
  rec(0, { ...DEFAULT_PARAMS });
  console.log(`combos: ${combos.length}`);
  const rows: { p: Params; st: Stats }[] = [];
  for (const p of combos) {
    const sc: number[] = [];
    const tr: number[] = [];
    for (const w of windows) {
      const r = runFast(w.fast, fastDecider(p));
      sc.push(r.score);
      tr.push(r.trades);
    }
    rows.push({ p, st: stats(sc, tr) });
  }
  rows.sort((a, b) => b.st.share - a.st.share || b.st.share2 - a.st.share2 || Math.min(b.st.shareA, b.st.shareB) - Math.min(a.st.shareA, a.st.shareB) || b.st.median - a.st.median);
  for (const r of rows.slice(0, 25)) {
    const p = r.p;
    console.log(
      `share>${BAR} ${pct(r.st.share)} (1st half ${pct(r.st.shareA)}, 2nd ${pct(r.st.shareB)}) p90 ${fmt(r.st.p90)} med ${fmt(r.st.median)} best ${fmt(r.st.best)} worst ${fmt(r.st.worst)} | L=${p.lookback} enter=${p.enter} bo=${p.breakout} trail=${p.trail} lockGain=${p.lockGain} lockTrail=${p.lockTrail} ray=${p.rayBias} cd=${p.cooldown} rot=${p.rotate} quit=${p.quitAt} maxE=${p.maxEntries} | share>1.2 ${pct(r.st.share2)}`,
    );
  }
} else {
  const p = DEFAULT_PARAMS;
  const sc: number[] = [];
  const tr: number[] = [];
  let maxDiff = 0;
  for (const w of windows) {
    const r = runExact(w.steps, exactDecider(p));
    const f = runFast(w.fast, fastDecider(p));
    maxDiff = Math.max(maxDiff, Math.abs(r.score - f.score));
    sc.push(r.score);
    tr.push(r.trades);
    if (w.name.startsWith('practice') || args.includes('--all')) console.log(`${w.name}: score ${fmt(r.score)} final ${fmt(r.final)} dd ${pct(r.drawdown)} trades ${r.trades}`);
  }
  const st = stats(sc, tr);
  console.log(`params: ${JSON.stringify(p)}`);
  console.log(`exact engine; max |exact - fast| score difference: ${maxDiff.toExponential(2)}`);
  console.log(`share of windows with score > ${BAR}: ${pct(st.share)} (first half ${pct(st.shareA)}, second half ${pct(st.shareB)})`);
  console.log(`best ${fmt(st.best)}  p90 ${fmt(st.p90)}  median ${fmt(st.median)}  mean ${fmt(st.mean)}  worst ${fmt(st.worst)}  windows with no trade: ${st.noTrade}`);
}
