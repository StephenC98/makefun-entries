// One run of Wordweigh: the clock, the lives, the score, the current round and the word being
// typed. No DOM here: main.js feeds it keys and time, and draws what it reports.
import { createRound } from './targets.js';
import { judgeWord, VERDICT } from './scoring.js';
import { wordWeight } from './weights.js';
import { MAX_LETTERS } from './dictionary.js';

export const RUN_SECONDS = 150;
export const START_LIVES = 3;
export const PERFECT_TIME_BONUS = 3;
export const SKIP_TIME_COST = 5;

export function createRun(random) {
  const state = {
    round: null,
    typed: '',
    score: 0,
    lives: START_LIVES,
    streak: 0, // perfects in a row
    bestStreak: 0,
    perfects: 0,
    rounds: 0,
    timeLeft: RUN_SECONDS,
    used: new Set(),
    bestWord: null, // { word, points }
    over: false,
    overReason: '',
  };

  function nextRound() {
    const last = state.round?.modifier?.id ?? null;
    state.round = createRound((state.round?.number ?? 0) + 1, random, last);
    state.typed = '';
  }
  nextRound();

  /** The typed word's weight under this round's table. */
  function currentWeight() {
    return wordWeight(state.typed, state.round.table);
  }

  function type(letter) {
    if (state.over || state.typed.length >= MAX_LETTERS) return false;
    state.typed += letter;
    return true;
  }

  function erase() {
    if (state.over || !state.typed) return false;
    state.typed = state.typed.slice(0, -1);
    return true;
  }

  function clear() {
    if (state.over || !state.typed) return false;
    state.typed = '';
    return true;
  }

  /**
   * Weigh the typed word. Returns the judged result plus `roundOver` (a new target follows) and
   * `lifeLost`. A heavy word or a non-word costs a life and keeps the same target.
   */
  function submit() {
    const word = state.typed;
    const result = judgeWord(word, state.round.target, state.round.table, state.streak, state.used);
    const outcome = { ...result, roundOver: false, lifeLost: false, timeBonus: 0, streak: 0 };
    switch (result.verdict) {
      case VERDICT.PERFECT:
        state.streak += 1;
        state.bestStreak = Math.max(state.bestStreak, state.streak);
        state.perfects += 1;
        state.timeLeft += PERFECT_TIME_BONUS;
        outcome.timeBonus = PERFECT_TIME_BONUS;
        outcome.roundOver = true;
        break;
      case VERDICT.CLOSE:
      case VERDICT.LIGHT:
        state.streak = 0;
        outcome.roundOver = true;
        break;
      case VERDICT.HEAVY:
      case VERDICT.NOT_WORD:
        state.streak = 0;
        state.lives -= 1;
        outcome.lifeLost = true;
        state.typed = '';
        break;
      default:
        return outcome; // short or reused: a nudge only
    }
    outcome.streak = state.streak;
    if (result.verdict !== VERDICT.NOT_WORD) state.used.add(word);
    state.score += result.points;
    if (result.points > 0 && (!state.bestWord || result.points > state.bestWord.points)) {
      state.bestWord = { word, points: result.points };
    }
    if (outcome.roundOver) state.rounds += 1;
    if (state.lives <= 0) end('Out of lives');
    return outcome;
  }

  /** Swap the target for a new one at a cost in time (Tab). */
  function skip() {
    if (state.over) return false;
    state.timeLeft = Math.max(0, state.timeLeft - SKIP_TIME_COST);
    state.streak = 0;
    const number = state.round.number;
    state.round = createRound(number, random, state.round.modifier?.id ?? null);
    state.typed = '';
    if (state.timeLeft <= 0) end("Time's up");
    return true;
  }

  function tick(dt) {
    if (state.over) return;
    state.timeLeft = Math.max(0, state.timeLeft - dt);
    if (state.timeLeft <= 0) end("Time's up");
  }

  function end(reason) {
    if (state.over) return;
    state.over = true;
    state.overReason = reason;
  }

  return { state, currentWeight, type, erase, clear, submit, skip, tick, nextRound };
}
