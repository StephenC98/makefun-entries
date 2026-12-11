// Letter weights: Wordweigh's own table. Vowels are feathers, everyday consonants are coins,
// rare letters are lead. Modifier rounds (modifiers.js) bend this table for one round.

/** The base weight of every letter, A to Z. */
export const LETTER_WEIGHTS = Object.freeze({
  A: 1, E: 1, I: 2, O: 2, U: 3,
  S: 2, T: 2, N: 2, R: 2, L: 2,
  D: 3, H: 3, C: 3, M: 3, Y: 3,
  G: 4, P: 4, B: 4,
  F: 5, W: 5,
  K: 6, V: 6,
  J: 8, X: 8,
  Q: 9, Z: 9,
});

/** Which band a weight falls in, for colouring keys and tiles. */
export function weightClass(weight) {
  if (weight <= 2) return 'light';
  if (weight <= 4) return 'medium';
  if (weight <= 6) return 'heavy';
  return 'lead';
}

/** The total weight of `word` (upper or lower case) under `table`. */
export function wordWeight(word, table) {
  let sum = 0;
  for (const ch of word.toUpperCase()) sum += table[ch] ?? 0;
  return sum;
}

/** The sum written out letter by letter: "Q 9 + U 3 + I 2 + Z 9 = 23". */
export function weightEquation(word, table) {
  if (!word) return '';
  const parts = word.split('').map((ch) => `${ch} ${table[ch]}`);
  return `${parts.join(' + ')} = ${wordWeight(word, table)}`;
}
