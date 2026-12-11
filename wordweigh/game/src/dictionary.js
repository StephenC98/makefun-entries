// The offline word list (ENABLE, public domain, loaded from vendor/enable-words.min.js as one
// space-separated string) and what the game asks of it: is this a word, how many words hit a
// weight, and a sample word that does.
import { wordWeight } from './weights.js';

export const MIN_LETTERS = 3;
export const MAX_LETTERS = 12;

let words = [];
let wordSet = new Set();

/** Read the bundled list once. Returns the number of words. */
export function loadDictionary() {
  const raw = typeof window !== 'undefined' ? window.ENABLE_WORDS : '';
  words = (raw || '').split(' ').filter(Boolean).map((w) => w.toUpperCase());
  wordSet = new Set(words);
  return words.length;
}

export function isWord(word) {
  return wordSet.has(word.toUpperCase());
}

export function wordCount() {
  return words.length;
}

/**
 * How many dictionary words weigh each total under `table`: an array indexed by weight. Used to
 * prove a target is reachable before the round starts.
 */
export function weightHistogram(table) {
  const counts = [];
  for (const w of words) {
    const total = wordWeight(w, table);
    counts[total] = (counts[total] ?? 0) + 1;
  }
  return counts;
}

/**
 * A short, plain word that weighs exactly `target` under `table` (fewest letters, then fewest
 * rare letters), for the "it could have been..." hint. `avoid` holds words not to suggest.
 */
export function sampleWord(target, table, random, avoid = new Set()) {
  let pool = [];
  for (const w of words) {
    if (avoid.has(w) || wordWeight(w, table) !== target) continue;
    pool.push(w);
  }
  // Short and mid-length words read best; heavy targets may need longer ones.
  const mid = pool.filter((w) => w.length >= 4 && w.length <= 8);
  if (mid.length) pool = mid;
  if (pool.length === 0) return null;
  // Prefer words built from everyday letters: score each by its rarest letter, keep the plainest third.
  const rarity = (w) => [...w].filter((c) => 'JQXZKVWY'.includes(c)).length * 10 + Math.abs(w.length - 5);
  pool.sort((a, b) => rarity(a) - rarity(b));
  const plain = pool.slice(0, Math.max(1, Math.ceil(pool.length / 3)));
  return plain[Math.floor(random() * plain.length)];
}

/** Every word of `min` to `max` letters that weighs exactly `target` under `table`. */
export function wordsWeighing(target, table, min, max) {
  return words.filter((w) => w.length >= min && w.length <= max && wordWeight(w, table) === target);
}
