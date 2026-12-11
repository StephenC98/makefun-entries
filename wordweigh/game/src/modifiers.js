// Modifier rounds: every fourth round (from round 3) one of these rewrites some letters'
// weights for that round only. `note` is the one-line rule shown on screen.
import { LETTER_WEIGHTS } from './weights.js';

export const MODIFIERS = [
  {
    id: 'double-e',
    name: 'E WEIGHS DOUBLE',
    note: 'Every E weighs 2 this round.',
    apply: (t) => ({ ...t, E: t.E * 2 }),
  },
  {
    id: 'flat-vowels',
    name: 'FEATHER VOWELS',
    note: 'No vowel weighs more than 1 this round.',
    apply: (t) => ({ ...t, I: 1, O: 1, U: 1 }),
  },
  {
    id: 'cheap-rares',
    name: 'LEAD SALE',
    note: 'J K Q V X Z weigh half (rounded up) this round.',
    apply: (t) => {
      const out = { ...t };
      for (const l of ['J', 'K', 'Q', 'V', 'X', 'Z']) out[l] = Math.ceil(t[l] / 2);
      return out;
    },
  },
  {
    id: 'heavy-s',
    name: 'IRON S',
    note: 'S weighs 6 this round. Plurals beware!',
    apply: (t) => ({ ...t, S: 6 }),
  },
];

/** The weight table for a round: the base table, bent by the round's modifier if it has one. */
export function tableFor(modifier) {
  return Object.freeze(modifier ? modifier.apply({ ...LETTER_WEIGHTS }) : { ...LETTER_WEIGHTS });
}
