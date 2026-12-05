// Breakout Radar: rank the small games (< 25,000 visits) likeliest to pass 100,000 visits within 30 days.
// Reads every /input/<id>.in, writes /output/<id>.out as {"ranked":[...]}.
//
// 1. Week type: the median robust (Theil-Sen) log-slope of established games' daily visits tells
//    quiet / normal / viral / empty weeks apart; we turn it into a posterior over the four kinds.
// 2. Each eligible game gets a breakout probability from a small logistic model on explainable features
//    (current level vs. visits still needed, robust growth rate, launch age, favorites share, session
//    length, spikiness, the week drift).
// 3. The list length k = 0..10 is the one with the most expected points over the hidden bars
//    (0.2 / 0.4 / 0.6 for weeks with breakouts, an empty list for empty weeks), by a seeded simulation.
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';

type Game = { id: string; visits: number; favorites: number; avg_session_min: number; days_since_release: number; daily_visits: number[] };

const num = (x: unknown, d = 0) => (typeof x === 'number' && Number.isFinite(x) ? x : d);
const median = (a: number[]) => {
  if (!a.length) return 0;
  const b = [...a].sort((x, y) => x - y), n = b.length;
  return n % 2 ? b[n >> 1] : (b[n / 2 - 1] + b[n / 2]) / 2;
};

// Theil-Sen fit of log(1 + daily visits) from the first non-zero day: slope per day and level at the last day.
export function trend(d: number[]) {
  const s = d.findIndex(v => v > 0);
  const xs: number[] = [], ys: number[] = [];
  for (let i = Math.max(s, 0); i < d.length; i++) { xs.push(i); ys.push(Math.log1p(d[i])); }
  const sl: number[] = [];
  for (let i = 0; i < xs.length; i++) for (let j = i + 1; j < xs.length; j++) sl.push((ys[j] - ys[i]) / (xs[j] - xs[i]));
  const slope = median(sl), last = d.length - 1;
  return { n: s < 0 ? 0 : xs.length, slope, level: median(ys.map((y, k) => y - slope * (xs[k] - last))) };
}

export function clean(raw: any): Game | null {
  if (!raw || typeof raw !== 'object' || raw.id === undefined || raw.id === null) return null;
  const dv = Array.isArray(raw.daily_visits) ? raw.daily_visits.map((v: unknown) => Math.max(0, num(v))) : [];
  return {
    id: String(raw.id), visits: num(raw.visits, Infinity), favorites: Math.max(0, num(raw.favorites)),
    avg_session_min: Math.max(0, num(raw.avg_session_min, 10)), days_since_release: Math.max(1, num(raw.days_since_release, 30)),
    daily_visits: dv.length ? dv : [0],
  };
}

// Platform drift: median growth of established games (25k+ visits, a month old, live every day).
export function weekDrift(games: Game[]) {
  let est = games.filter(g => g.visits >= 25000 && g.days_since_release >= 30 && g.daily_visits.every(v => v > 0));
  if (est.length < 5) est = games.filter(g => g.daily_visits.length >= 3 && g.daily_visits.every(v => v > 0));
  return median(est.map(g => trend(g.daily_visits).slope));
}

// Week kinds: [prior weight in the hidden mix, drift mean, drift sd, min breakouts, max breakouts, points].
export const KINDS = [
  { name: 'empty', prior: 2, mu: -0.023, sd: 0.004, lo: 0, hi: 0 },
  { name: 'quiet', prior: 6, mu: -0.007, sd: 0.005, lo: 2, hi: 4 },
  { name: 'normal', prior: 3, mu: 0.002, sd: 0.004, lo: 4, hi: 8 },
  { name: 'viral', prior: 6, mu: 0.026, sd: 0.005, lo: 11, hi: 18 },
];
export function weekPosterior(drift: number) {
  const w = KINDS.map(k => k.prior * Math.exp(-0.5 * ((drift - k.mu) / k.sd) ** 2) / k.sd);
  const s = w.reduce((a, b) => a + b, 0);
  return s > 0 ? w.map(x => x / s) : KINDS.map(k => k.prior / 17);
}

export const FEATURES = ['bias', 'reach', 'growth', 'launch', 'fav', 'session', 'spike', 'drift', 'growthXdrift',
  'growthXfav', 'growthXsession', 'launchXfav', 'launchXsession', 'recent', 'launchGrowth'];
export function features(g: Game, drift: number): number[] {
  const d = g.daily_visits, first = Math.max(d.findIndex(v => v > 0), 0);
  let t = trend(d);
  // A one-day spike (3x the days before it) fades within days: read the trend from the days before it.
  const live = d.slice(first), j = live.indexOf(Math.max(...live));
  const spiky = j >= 4 && live[j] > 3 * (median(live.slice(0, j)) + 1) ? 1 : 0;
  if (spiky) { const pre = trend(live.slice(0, j)); t = { n: t.n, slope: pre.slope, level: pre.level + pre.slope * (live.length - j) }; }
  const launch = t.n <= 4 ? 1 : 0;
  const level = launch ? Math.log1p(median(live)) : t.level;
  const need = Math.max(100000 - g.visits, 1);
  const clip = (x: number) => Math.max(-0.3, Math.min(0.4, x));
  const growth = launch ? 0 : clip(t.slope);
  const recent = launch || spiky ? 0 : clip(trend(d.slice(-7)).slope) - growth; // speeding up (+) or slowing down (-)
  const fav = Math.log(g.favorites / Math.max(g.visits, 1) + 0.005) + 3; // centred near a typical 5% share
  const ses = Math.log(g.avg_session_min + 1) - 2.6;                      // centred near 13 minutes
  return [
    1,
    level + Math.log(30) - Math.log(need), // flat 30-day projection vs. what is still needed (log ratio)
    growth,
    launch,
    fav,
    ses,
    spiky,
    drift * 10,
    growth * drift * 10,
    growth * fav,
    growth * ses,
    launch * fav,
    launch * ses,
    recent,
    launch && t.n >= 2 ? clip(t.slope) : 0, // first days of a launch rising or fading
  ];
}

// The model predicts m = log(visits gained over the next 30 days / (30 x current daily level)) from the features
// (all but `reach`); a game breaks out when m reaches -reach = log(visits still needed / (30 x level)).
// With residual spread sigma: P(breakout) = Phi((reach + m) / sigma). Ridge fit (lambda 1) on the 12 practice weeks;
// the weights follow FEATURES (reach has none: it is the threshold).
export type Model = { beta: number[]; sigma: number; sigmaLaunch: number };
export const MODEL: Model = {
  beta: [-0.023, 0, 5.141, 0.052, 0.05, 0.134, 0.348, 0.583, 0.692, 1.324, 1.12, 0.275, 0.152, -0.123, 1.771],
  sigma: 0.527, sigmaLaunch: 0.924,
};

// Standard normal CDF (Abramowitz-Stegun 7.1.26 on erf).
export function phi(z: number) {
  const x = Math.abs(z) / Math.SQRT2, t = 1 / (1 + 0.3275911 * x);
  const erf = 1 - t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429)))) * Math.exp(-x * x);
  return z >= 0 ? 0.5 * (1 + erf) : 0.5 * (1 - erf);
}

export function probabilities(games: Game[], drift: number, model = MODEL) {
  return games.map(g => {
    const x = features(g, drift);
    const m = x.reduce((s, v, i) => (i === 1 ? s : s + v * model.beta[i]), 0);
    return { id: g.id, p: phi((x[1] + m) / (x[3] ? model.sigmaLaunch : model.sigma)) };
  });
}

// Score of picks (true = breakout) against a week with `total` breakouts, as the checker computes it.
export function score(hits: boolean[], total: number) {
  if (!hits.length) return total === 0 ? 1 : 0;
  let gain = 0, ideal = 0;
  hits.forEach((h, i) => { if (h) gain += 1 / Math.log2(i + 2); });
  for (let i = 0, n = Math.max(hits.length, Math.min(total, 10)); i < n; i++) ideal += 1 / Math.log2(i + 2);
  return gain / ideal;
}

function rng(seed: number) {
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Expected points of listing the top k (k = 0..10): simulate weeks from the posterior, keeping a draw only when its
// breakout count fits its kind (as the simulation that made the snapshots did).
export function expectedPoints(ps: number[], post: number[], sims = 1500) {
  const rand = rng(12345), pts = new Array(11).fill(0);
  const bars = [0.2, 0.4, 0.6];
  pts[0] = 5 * post[0];
  const order = [...ps.keys()].sort((a, b) => ps[b] - ps[a] || a - b);
  for (let kind = 1; kind < KINDS.length; kind++) {
    if (post[kind] < 1e-4) continue;
    const { lo, hi } = KINDS[kind];
    const acc = new Array(11).fill(0);
    let kept = 0;
    for (let s = 0, tries = 0; s < sims && tries < sims * 20; tries++) {
      const hit = order.map(i => rand() < ps[i]);
      let total = hit.reduce((a, h) => a + (h ? 1 : 0), 0);
      if (tries >= sims * 4) total = Math.min(Math.max(total, lo), hi); // give up on exact rejection
      else if (total < lo || total > hi) continue;
      s++; kept++;
      for (let k = 1; k <= 10; k++) {
        const sc = score(hit.slice(0, k), total);
        acc[k] += bars.filter(b => sc >= b - 1e-9).length * 2; // 6 points spread over the three bars
      }
    }
    for (let k = 1; k <= 10; k++) pts[k] += post[kind] * (kept ? acc[k] / kept : 0);
  }
  return pts;
}

export function rank(snapshot: any, model = MODEL): string[] {
  const all = (Array.isArray(snapshot?.games) ? snapshot.games : []).map(clean).filter((g: Game | null): g is Game => g !== null);
  const seen = new Set<string>();
  const games = all.filter((g: Game) => g.visits < 25000 && !seen.has(g.id) && seen.add(g.id));
  if (!games.length) return [];
  const drift = weekDrift(all);
  const post = weekPosterior(drift);
  const pr = probabilities(games, drift, model).sort((a, b) => b.p - a.p || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const pts = expectedPoints(pr.map(x => x.p), post);
  let k = 0;
  for (let i = 1; i <= Math.min(10, pr.length); i++) if (pts[i] > pts[k] + 1e-9) k = i;
  return pr.slice(0, k).map(x => x.id);
}

function main() {
  // The grader mounts /input and /output; a local run without mounts names them in these variables.
  const inDir = process.env.MAKEFUN_INPUT_DIR || '/input', outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
  mkdirSync(outDir, { recursive: true });
  for (const f of readdirSync(inDir).filter(f => f.endsWith('.in')).sort()) {
    let ranked: string[] = [];
    try { ranked = rank(JSON.parse(readFileSync(`${inDir}/${f}`, 'utf8').replace(/^﻿/, ''))); } catch { ranked = []; }
    writeFileSync(`${outDir}/${f.slice(0, -3)}.out`, JSON.stringify({ ranked }) + '\n');
  }
}

if (process.argv[1] && /main\.ts$/.test(process.argv[1])) main();
