// Judging a weighed word and pricing it. Pure functions: the run (run.js) calls them and the
// screens show what they return.
import { isWord, MIN_LETTERS } from './dictionary.js';
import { wordWeight } from './weights.js';

export const VERDICT = Object.freeze({
  PERFECT: 'perfect', // exact balance
  CLOSE: 'close', // 1 or 2 lighter than the target
  LIGHT: 'light', // 3 or more lighter
  HEAVY: 'heavy', // over the target: costs a life
  NOT_WORD: 'not-word', // not in the dictionary: costs a life
  SHORT: 'short', // under MIN_LETTERS: a nudge, no cost
  USED: 'used', // already played this run: a nudge, no cost
});

/** Combo multiplier for a perfect after `streak` perfects in a row before it. */
export function comboMultiplier(streak) {
  return 1 + 0.5 * Math.min(streak, 6);
}

/** Bonus points for length: every letter past three adds to the base. */
export function lengthBonus(letters, per) {
  return Math.max(0, letters - MIN_LETTERS) * per;
}

/**
 * Weigh `word` against `target` under `table`. Returns the verdict, the word's weight, how far off
 * it is (positive = too heavy) and the points it earns given the current perfect `streak`.
 */
export function judgeWord(word, target, table, streak, used) {
  const weight = wordWeight(word, table);
  const diff = weight - target;
  const base = { word, weight, target, diff, points: 0, multiplier: 1 };
  if (word.length < MIN_LETTERS) return { ...base, verdict: VERDICT.SHORT };
  if (used.has(word)) return { ...base, verdict: VERDICT.USED };
  if (!isWord(word)) return { ...base, verdict: VERDICT.NOT_WORD };
  if (diff > 0) return { ...base, verdict: VERDICT.HEAVY };
  if (diff === 0) {
    const multiplier = comboMultiplier(streak);
    const points = Math.round((100 + lengthBonus(word.length, 25)) * multiplier);
    return { ...base, verdict: VERDICT.PERFECT, points, multiplier };
  }
  if (diff >= -2) {
    const points = (diff === -1 ? 40 : 20) + lengthBonus(word.length, diff === -1 ? 8 : 4);
    return { ...base, verdict: VERDICT.CLOSE, points };
  }
  return { ...base, verdict: VERDICT.LIGHT };
}

/** The headline and the one-line reason the game shows for a verdict. */
export function describeVerdict(result) {
  const w = result.word;
  switch (result.verdict) {
    case VERDICT.PERFECT:
      return { title: 'PERFECT BALANCE!', reason: `${w} weighs exactly ${result.target}.`, tone: 'perfect' };
    case VERDICT.CLOSE:
      return { title: 'CLOSE!', reason: `${w} weighs ${result.weight}: ${-result.diff} light of ${result.target}. Combo reset.`, tone: 'close' };
    case VERDICT.LIGHT:
      return { title: 'TOO LIGHT', reason: `${w} weighs ${result.weight}: ${-result.diff} short of ${result.target}. No points.`, tone: 'light' };
    case VERDICT.HEAVY:
      return { title: 'TOO HEAVY!', reason: `${w} weighs ${result.weight}: ${result.diff} over ${result.target}. You lose a life.`, tone: 'bad' };
    case VERDICT.NOT_WORD:
      return { title: 'NOT A WORD', reason: `${w} is not in the dictionary. You lose a life.`, tone: 'bad' };
    case VERDICT.SHORT:
      return { title: 'TOO SHORT', reason: 'Words need at least 3 letters.', tone: 'nudge' };
    case VERDICT.USED:
      return { title: 'ALREADY USED', reason: `${w} was weighed earlier this run. Try another word.`, tone: 'nudge' };
    default:
      return { title: '', reason: '', tone: 'nudge' };
  }
}
