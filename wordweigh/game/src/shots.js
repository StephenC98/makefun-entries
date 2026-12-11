// Screenshot scenes behind ?shot=play|perfect|modifier|results|title. Each one starts a real run
// from a fixed seed and plays it forward through the game's own actions (typing letters,
// pressing Enter, letting time pass), choosing familiar words that fit each target, so the
// frame is a true moment of play. When the scene is set it raises window.__shotReady.
import { isWord, sampleWord, wordsWeighing } from './dictionary.js';
import { LETTER_WEIGHTS, wordWeight } from './weights.js';
import { createRandom } from './random.js';

/** Everyday words the scripted player prefers, so the screenshots read naturally. */
const FAMILIAR = `
ant bee cat dog egg fox gem hat ink jam key log map net owl pen quiz rat sun tea van web zoo
acorn apple bread brick cloud crown dance eagle fairy flame ghost grape heart honey jelly juice
knife lemon magic maple mouse ocean otter piano pizza queen quilt radio river robot salad snake
storm sugar table tiger toast train water whale wheat yacht zebra
anchor banana basket beacon bottle bridge castle cookie dragon falcon forest garden guitar
hammer island jacket jigsaw jungle kettle ladder lizard marble meadow monkey parrot pepper planet
pocket puzzle quartz rabbit rocket saddle silver spider summer ticket tomato turtle velvet violin
walnut window winter wizard yogurt zipper
balance blanket captain cabinet circus compass dolphin feather freezer giraffe harvest jackpot
kingdom lantern library mermaid morning octopus oxygen painter pancake panther penguin pyramid
rainbow sandbox scissors seaweed shadow sparrow squirrel teacher thunder trumpet unicorn volcano
weather whisper
adventure blueprint butterfly champion chocolate crossword dinosaur elephant hamburger hospital
keyboard lightning mountain notebook pineapple question sandwich seahorse skeleton snowflake
strawberry sunflower telescope treasure umbrella waterfall woodpecker xylophone
`.trim().split(/\s+/).map((w) => w.toUpperCase());

/**
 * A familiar word of `min`-`max` letters weighing `target`, else any plain word that does.
 * With `uses`, only words holding at least one of those letters (a modifier's changed letters).
 */
function pickWord(target, table, used, random, min = 3, max = 12, uses = '') {
  const ok = (w) => w.length >= min && w.length <= max && !used.has(w) && (!uses || [...uses].some((l) => w.includes(l)));
  const fits = FAMILIAR.filter((w) => ok(w) && isWord(w) && wordWeight(w, table) === target);
  if (fits.length) return fits[Math.floor(random() * fits.length)];
  const any = wordsWeighing(target, table, Math.max(min, 4), max).filter(ok);
  if (min > 4 && any.length) return any[Math.floor(random() * any.length)];
  return sampleWord(target, table, random, used);
}

function typeWord(game, word) {
  for (const ch of word) game.act({ type: 'letter', letter: ch });
}

/** Let `seconds` of game time pass in small steps, as frames would. */
function pass(game, seconds) {
  for (let t = 0; t < seconds; t += 1 / 60) game.step(1 / 60);
}

/**
 * Play one round with a word that lands `offBy` under the target (0 = perfect), or `offBy` < 0
 * for a word that is too heavy. Returns the word played.
 */
function playRound(game, random, offBy = 0, min = 3, max = 8) {
  const state = game.run.state;
  const round = state.round;
  const goal = round.target - Math.max(0, offBy) + (offBy < 0 ? -offBy : 0);
  const word = pickWord(goal, round.table, state.used, random, min, max);
  if (!word) return null;
  pass(game, 2.5 + random() * 3); // thinking time
  typeWord(game, word);
  pass(game, 0.3);
  game.act({ type: 'confirm' });
  pass(game, 2.2);
  return word;
}

function ready(game, delayMs = 450) {
  setTimeout(() => {
    game.freeze();
    requestAnimationFrame(() => requestAnimationFrame(() => {
      window.__shotReady = true;
    }));
  }, delayMs);
}

/** Stage the named scene on `game` from `seed`. */
export function stageShot(name, game, seed) {
  const random = createRandom(seed * 7919 + 13);
  game.useSeed(seed);
  if (name === 'title') {
    game.setBest({ score: 0, word: '' });
    return ready(game, 300);
  }
  game.act({ type: 'confirm' }); // start the run

  if (name === 'play') {
    // Four rounds in, a familiar word typed in full tips the scale past the target.
    for (const off of [0, 0, 0, 1]) playRound(game, random, off);
    const state = game.run.state;
    let word = null;
    for (const over of [4, 5, 3, 6, 2]) {
      word = pickWord(state.round.target + over, state.round.table, state.used, random, 5, 8);
      if (word && FAMILIAR.includes(word)) break;
    }
    pass(game, 4);
    game.clearEffects();
    typeWord(game, word);
    pass(game, 0.9);
    return ready(game, 50);
  }

  if (name === 'perfect') {
    playRound(game, random, 0);
    playRound(game, random, 0);
    const state = game.run.state;
    const word = pickWord(state.round.target, state.round.table, state.used, random, 5, 8);
    pass(game, 3);
    game.clearEffects();
    typeWord(game, word);
    pass(game, 0.6);
    game.act({ type: 'confirm' });
    pass(game, 0.35);
    return ready(game, 380);
  }

  if (name === 'modifier') {
    // Six rounds of honest play, then round 7 (a modifier round) balanced with a long word.
    const plan = [0, 1, 0, 0, 2, 0];
    for (const off of plan) playRound(game, random, off);
    const state = game.run.state;
    // A word that uses the letters this round re-weighed, so the modifier visibly matters.
    const changed = Object.keys(state.round.table).filter((l) => state.round.table[l] !== LETTER_WEIGHTS[l]).join('');
    const word = pickWord(state.round.target, state.round.table, state.used, random, 7, 12, changed);
    pass(game, 4);
    game.clearEffects();
    typeWord(game, word);
    pass(game, 1.2);
    return ready(game, 50);
  }

  if (name === 'results') {
    game.setBest({ score: 0, word: '' });
    const plan = [0, 0, 1, 0, -2, 0, 0, 2, 0, 0, 0];
    for (const off of plan) {
      if (game.mode === 'results') break;
      playRound(game, random, off);
    }
    if (game.mode !== 'results') pass(game, 200); // let the clock run out
    game.clearEffects();
    return ready(game, 400);
  }
  return ready(game, 50);
}
