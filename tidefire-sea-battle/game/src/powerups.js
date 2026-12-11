// Power-ups: capsules that sunk ships drop, which float toward the shore until the gunboat sails into them.
// Spread shot and homing torpedoes run on a timer; shield, repair and salvo apply at once.

import { VIEW, PLAYER, POWERUPS, POWERUP_DROPS, SCORE } from './config.js';
import { sfx } from './audio.js';

const { height: H } = VIEW;

export function dropPowerup(world, x, y, kind = world.rng.pick(POWERUP_DROPS)) {
  world.powerups.push({ x, y, kind, vy: 60, age: 0 });
}

export function updatePowerups(world, dt) {
  for (const c of world.powerups) {
    c.y += c.vy * dt;
    c.age += dt;
  }
  world.powerups = world.powerups.filter((c) => c.y < H + 20 && !c.taken);
}

export function collectPowerup(world, c) {
  const p = world.player;
  const info = POWERUPS[c.kind];
  if (c.kind === 'spread') p.spread = info.duration;
  if (c.kind === 'homing') p.homing = info.duration;
  if (c.kind === 'shield') p.shield = 1;
  if (c.kind === 'repair') world.lives = Math.min(PLAYER.maxLives, world.lives + 1);
  if (c.kind === 'salvo') world.salvos = Math.min(PLAYER.maxSalvos, world.salvos + 1);
  c.taken = true;
  world.score += SCORE.powerup;
  world.fx.text(p.x, p.y - 96, info.label, info.color, 26);
  world.fx.shock(c.x, c.y, info.color, 260, 5, 0.45);
  world.fx.sparks(c.x, c.y, info.color, 16);
  if (!world.silent) sfx.pickup();
}

// The timed power-ups running now, for the HUD: [{ kind, left, share }].
export function activePowerups(world) {
  const p = world.player;
  const list = [];
  if (p.spread > 0) list.push({ kind: 'spread', left: p.spread, share: p.spread / POWERUPS.spread.duration });
  if (p.homing > 0) list.push({ kind: 'homing', left: p.homing, share: p.homing / POWERUPS.homing.duration });
  if (p.shield > 0) list.push({ kind: 'shield', left: 0, share: 1 });
  return list;
}
