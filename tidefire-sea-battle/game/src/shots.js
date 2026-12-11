// Screenshot scenes from one recorded campaign. ?shot=battle|boss|over replays the same seeded run (fixed
// time step, the autopilot at the helm) to a chosen moment and holds that frame; ?shot=title shows the title
// card with that run's final score as the high score. So wave numbers, lives and scores agree across shots.

import { STEP } from './config.js';
import { createWorld, stepWorld } from './state.js';
import { autopilotControl } from './autopilot.js';

const LIMIT = Math.round(1500 / STEP);

// The captain's orders for the campaign: unhurt through wave 7, for real from wave 8, and from wave 11 it
// stops dodging and goes down fighting.
function orders(world) {
  world.demo = world.wave < 8;
  return autopilotControl(world, { dodge: world.wave < 11 });
}

function newCampaign(seed) {
  const world = createWorld(seed, { silent: true, demo: true });
  world.mode = 'play';
  return world;
}

function replay(seed, steps) {
  const world = newCampaign(seed);
  for (let i = 0; i < steps; i++) stepWorld(world, orders(world));
  return world;
}

// Sail the campaign once and return the step where score(world) peaks while inWindow(world) holds,
// plus the step where the run ended.
function scout(seed, inWindow, score) {
  const world = newCampaign(seed);
  let best = -1;
  let bestStep = 0;
  let endStep = LIMIT;
  for (let i = 1; i <= LIMIT; i++) {
    stepWorld(world, orders(world));
    if (inWindow(world)) {
      const s = score(world);
      if (s > best) {
        best = s;
        bestStep = i;
      }
    }
    if (world.mode === 'over') {
      endStep = i;
      break;
    }
  }
  return { bestStep, endStep, finalScore: world.score };
}

// A clean frame: the gunboat is on screen and not blinking from a hit, with no hit or chain-lost notice up.
const clean = (w) => w.player.invuln <= 0 && !w.player.dead && w.fx.texts.every((t) => !t.msg.startsWith('HIT BY') && t.msg !== 'CHAIN BROKEN');
const onScreen = (w) => w.enemies.filter((e) => e.x > 80 && e.x < 880).length;
const centred = (w) => w.enemies.filter((e) => e.x > 220 && e.x < 740).length;
const playerCentred = (w) => (w.player.x > 260 && w.player.x < 700 ? 30 : 0);
const busyness = (w) => playerCentred(w) + onScreen(w) * 10 + centred(w) * 8 + w.shots.length * 3 + w.powerups.length * 8 + Math.min(300, w.fx.parts.length) / 30;

export function buildShotScene(name, seed) {
  if (name === 'battle') {
    const { bestStep } = scout(seed, (w) => (w.wave === 8 || w.wave === 9) && w.waveState === 'fight' && w.waveT > 4 && !w.banner && clean(w), busyness);
    return replay(seed, bestStep);
  }
  if (name === 'boss') {
    const inFight = (w) => w.wave === 10 && w.boss && w.boss.intro <= 0 && w.boss.flash <= 0 && w.boss.phase === 1 && !w.banner && clean(w);
    const { bestStep } = scout(seed, inFight, (w) => w.shots.length * 3 + w.fx.parts.length / 40 + (w.player.x > 300 && w.player.x < 660 ? 40 : 0));
    return replay(seed, bestStep);
  }
  if (name === 'over') {
    const { endStep } = scout(seed, () => false, () => 0);
    return replay(seed, endStep + Math.round(1.6 / STEP));
  }
  if (name === 'title') {
    const { finalScore } = scout(seed, () => false, () => 0);
    const world = createWorld(seed + 1, { silent: true, demo: true });
    world.best = finalScore;
    for (let i = 0; i < Math.round(8.3 / STEP); i++) stepWorld(world, autopilotControl(world));
    return world;
  }
  return null;
}
