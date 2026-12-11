// Target generation: each round has a target weight that grows as the run goes on, and every
// fourth round (from round 3) bends the weight table with a modifier. A target is only ever
// picked if enough dictionary words weigh exactly that much under the round's table.
import { MODIFIERS, tableFor } from './modifiers.js';
import { weightHistogram } from './dictionary.js';

/** A target must have at least this many exact solutions in the word list. */
export const MIN_SOLUTIONS = 40;
/** Above about 34 the list holds too few exact words (12 letters weigh about 30 on average). */
export const MAX_TARGET = 34;

const histograms = new Map();

/** The word-count-per-weight table for a modifier (null = base table), computed once. */
function histogramFor(modifier) {
  const key = modifier ? modifier.id : 'base';
  if (!histograms.has(key)) histograms.set(key, weightHistogram(tableFor(modifier)));
  return histograms.get(key);
}

/** Warm every histogram up front so no round stalls on its first use. */
export function prepareRounds() {
  histogramFor(null);
  for (const m of MODIFIERS) histogramFor(m);
}

/** Is `target` balanced by at least MIN_SOLUTIONS words under `modifier`? */
export function isReachable(target, modifier) {
  return (histogramFor(modifier)[target] ?? 0) >= MIN_SOLUTIONS;
}

/** How many words weigh exactly `target` under `modifier`. */
export function solutionCount(target, modifier) {
  return histogramFor(modifier)[target] ?? 0;
}

/** The target band for round `number` (1-based): it starts light and climbs. */
export function targetRange(number) {
  const low = Math.min(8 + Math.round((number - 1) * 2), MAX_TARGET - 6);
  return [low, low + 6];
}

export function isModifierRound(number) {
  return number >= 3 && (number - 3) % 4 === 0;
}

/** Build round `number`: its target, modifier (or null) and weight table. */
export function createRound(number, random, lastModifierId = null) {
  let modifier = null;
  if (isModifierRound(number)) {
    const choices = MODIFIERS.filter((m) => m.id !== lastModifierId);
    modifier = choices[Math.floor(random() * choices.length)];
  }
  const [low, high] = targetRange(number);
  const candidates = [];
  for (let t = low; t <= high; t += 1) if (isReachable(t, modifier)) candidates.push(t);
  // The bands sit well inside what the list can reach, but fall back to the nearest reachable weight.
  let target = candidates.length ? candidates[Math.floor(random() * candidates.length)] : nearestReachable(low, modifier);
  return { number, target, modifier, table: tableFor(modifier) };
}

function nearestReachable(from, modifier) {
  for (let d = 0; d < MAX_TARGET; d += 1) {
    if (isReachable(from - d, modifier)) return from - d;
    if (isReachable(from + d, modifier)) return from + d;
  }
  return 12;
}
