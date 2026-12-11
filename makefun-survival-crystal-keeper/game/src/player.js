// The Crystal Keeper: walking with WASD, health and hunger, healing by a campfire, and the blade swing that
// strikes Shadow Hunters or harvests the node under the cursor.

import { PLAYER, TILE, CAMPFIRE, HERO_FRAMES, ZOOM, WARMTH } from './config.js';
import { axis } from './input.js';
import { moveCircle, START, regionIndexAt } from './world.js';
import { darkness } from './daynight.js';
import { blade } from './inventory.js';
import { damageEnemy } from './enemies.js';
import { harvestAt } from './gathering.js';
import { slash, burst } from './particles.js';
import { playSound } from './audio.js';
import { litCampfires } from './building.js';

export function createPlayer() {
  return {
    x: START.x,
    y: START.y,
    health: PLAYER.maxHealth,
    hunger: PLAYER.maxHunger,
    facing: 1,
    frame: 0,
    animTime: 0,
    moving: false,
    swingTimer: 0,
    invuln: 0,
    hurtFlash: 0,
    warmth: PLAYER.maxWarmth,
    byFire: false,
    dead: false,
  };
}

export function mouseWorld(game) {
  return { x: game.input.mouse.x / ZOOM + game.cam.x, y: game.input.mouse.y / ZOOM + game.cam.y };
}

export function updatePlayer(game, dt) {
  const p = game.player;
  const dir = axis(game.input);
  p.moving = dir.x !== 0 || dir.y !== 0;
  moveCircle(game.world, p, dir.x * PLAYER.speed * dt, dir.y * PLAYER.speed * dt, PLAYER.radius);
  const m = mouseWorld(game);
  if (p.moving && dir.x !== 0) p.facing = dir.x > 0 ? 1 : -1;
  else if (!p.moving) p.facing = m.x >= p.x ? 1 : -1;
  if (p.moving) {
    p.animTime += dt * 12;
    p.frame = 1 + (Math.floor(p.animTime) % (HERO_FRAMES - 1));
  } else {
    p.frame = 0;
  }

  // hunger and starving
  p.hunger = Math.max(0, p.hunger - PLAYER.hungerPerSecond * dt);
  if (p.hunger <= 0) hurtPlayer(game, PLAYER.starveDamage * dt, true);
  // warmth: the night and storms take it, a campfire gives it back and heals
  p.byFire = false;
  for (const fire of litCampfires(game.world)) {
    const d = Math.hypot(fire.c * TILE + TILE / 2 - p.x, fire.r * TILE + TILE / 2 - p.y);
    if (d < CAMPFIRE.healRadius) p.byFire = true;
  }
  if (p.byFire) {
    p.warmth = Math.min(PLAYER.maxWarmth, p.warmth + WARMTH.firePerSecond * dt);
    if (p.hunger > 0) p.health = Math.min(PLAYER.maxHealth, p.health + CAMPFIRE.healPerSecond * dt);
  } else {
    const chill = darkness(game.clock.hour) * WARMTH.nightChill * WARMTH.regionChill[regionIndexAt(p.x)] + (game.weather.storm ? WARMTH.stormChill : 0);
    p.warmth = Math.max(0, Math.min(PLAYER.maxWarmth, p.warmth + (chill > 0.05 ? -chill : WARMTH.sunPerSecond) * dt));
  }
  if (p.warmth <= 0) hurtPlayer(game, WARMTH.freezeDamage * dt, true);

  p.swingTimer = Math.max(0, p.swingTimer - dt);
  p.invuln = Math.max(0, p.invuln - dt);
  p.hurtFlash = Math.max(0, p.hurtFlash - dt);
  if (game.input.mouse.leftClicked || (game.input.mouse.left && p.swingTimer === 0)) swing(game);
}

/** One swing toward the cursor: hits every enemy in the arc, otherwise harvests the node the cursor is on. */
export function swing(game) {
  const p = game.player;
  if (p.swingTimer > 0) return;
  p.swingTimer = PLAYER.swingCooldown;
  const m = mouseWorld(game);
  const angle = Math.atan2(m.y - (p.y - 14), m.x - p.x);
  slash(game.fx, p.x + Math.cos(angle) * 10, p.y - 14 + Math.sin(angle) * 10, angle, game.inv.bladeLevel === 2 ? '#bff8ff' : '#fff6d6');
  let struck = false;
  for (const e of game.enemies) {
    const dx = e.x - p.x;
    const dy = e.y - 12 - (p.y - 14);
    const d = Math.hypot(dx, dy);
    if (d > PLAYER.reach + e.radius) continue;
    let diff = Math.atan2(dy, dx) - angle;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    if (Math.abs(diff) < 1.25 || d < 22) {
      damageEnemy(game, e, blade(game.inv).damage, p.x, p.y);
      struck = true;
    }
  }
  if (struck) return;
  if (!harvestAt(game, m.x, m.y)) playSound(game.audio, 'swing');
}

export function hurtPlayer(game, amount, silent = false) {
  const p = game.player;
  if (p.dead || game.godMode) return;
  if (!silent) {
    if (p.invuln > 0) return;
    p.invuln = PLAYER.invulnAfterHit;
    p.hurtFlash = 0.25;
    game.fx.shake = 8;
    burst(game.fx, p.x, p.y - 20, '#e8334f', 8, 110);
    playSound(game.audio, 'hurt');
  }
  p.health = Math.max(0, p.health - amount);
  if (p.health <= 0) p.dead = true;
}
