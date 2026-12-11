// The threats: Shadow Hunters (the monster sheet) and Shade Wisps. When they spawn (often at night, more in
// the eastern regions), how they hunt, flee firelight, batter walls in their way and fall.

import { ENEMIES, SPAWN, TILE, CAMPFIRE, WORLD_W, WORLD_H, MONSTER_FRAMES, REGIONS, HITSTOP } from './config.js';
import { toast } from './messages.js';
import { moveCircle, circleBlocker, regionIndexAt } from './world.js';
import { darkness } from './daynight.js';
import { hurtPlayer } from './player.js';
import { litCampfires, damageStructure } from './building.js';
import { burst, floatText } from './particles.js';
import { playSound } from './audio.js';

export function spawnEnemy(game, type, x, y) {
  const spec = ENEMIES[type];
  const e = { type, x, y, hp: spec.hp, maxHp: spec.hp, radius: spec.radius, speed: spec.speed, attack: 0, flash: 0, facing: 1, anim: game.rng.next() * 4, sidestep: 0, sideDir: 1, stuck: 0, fade: 0, knock: { x: 0, y: 0 }, burning: 0 };
  game.enemies.push(e);
  return e;
}

function nightCap(game) {
  const danger = REGIONS[regionIndexAt(game.player.x)].danger;
  return SPAWN.nightCapBase + (game.clock.day - 1) * SPAWN.nightCapPerDay + danger * SPAWN.nightCapPerDanger;
}

/** Spawns creatures out of sight around the player: often at night, rarely by day. */
export function updateSpawner(game, dt) {
  const dark = darkness(game.clock.hour);
  const night = dark > 0.55;
  game.spawnTimer -= dt;
  if (game.spawnTimer > 0) return;
  game.spawnTimer = night ? SPAWN.nightInterval * game.rng.range(0.6, 1.3) : SPAWN.dayInterval * game.rng.range(0.7, 1.3);
  const cap = night ? nightCap(game) : SPAWN.dayCap + REGIONS[regionIndexAt(game.player.x)].danger;
  if (game.enemies.filter((e) => e.type !== 'alpha').length >= cap) return;
  const type = night && game.rng.chance(0.3) ? 'wisp' : 'hunter';
  if (spawnAt(game, type) && type === 'hunter' && game.rng.chance(0.5)) playSound(game.audio, 'growl');
}

/** Spawns one creature just out of sight, on open ground and away from firelight. Returns it, or null. */
export function spawnAt(game, type) {
  const fires = litCampfires(game.world);
  const rad = ENEMIES[type].radius + 4;
  for (let tries = 0; tries < 24; tries++) {
    const a = game.rng.range(0, Math.PI * 2);
    const d = game.rng.range(SPAWN.minDist, SPAWN.maxDist);
    const x = game.player.x + Math.cos(a) * d;
    const y = game.player.y + Math.sin(a) * d;
    if (x < 40 || y < 40 || x > WORLD_W - 40 || y > WORLD_H - 40) continue;
    if (circleBlocker(game.world, x, y, rad)) continue;
    if (fires.some((f) => Math.hypot(f.c * TILE + 16 - x, f.r * TILE + 16 - y) < CAMPFIRE.lightRadius + 40)) continue;
    return spawnEnemy(game, type, x, y);
  }
  return null;
}

export function damageEnemy(game, e, amount, fromX, fromY) {
  e.hp -= amount;
  e.flash = 0.1;
  const big = e.type === 'alpha';
  const d = Math.hypot(e.x - fromX, e.y - fromY) || 1;
  const push = big ? 70 : 220;
  e.knock.x = ((e.x - fromX) / d) * push;
  e.knock.y = ((e.y - fromY) / d) * push;
  const bodyY = e.y - (big ? 44 : 20);
  burst(game.fx, e.x, bodyY, e.type === 'wisp' ? '#c9b6ff' : '#7a2a8a', 7, 110, game.rng.next);
  if (amount >= 1) {
    floatText(game.fx, e.x, e.y - (big ? 100 : 52), `${Math.round(amount)}`, '#ffe08a');
    game.hitStop = Math.max(game.hitStop ?? 0, HITSTOP.hit);
    game.fx.shake = Math.max(game.fx.shake, 3);
  }
  playSound(game.audio, 'hit');
  if (e.hp <= 0 && !e.dead) {
    e.dead = true;
    game.stats.kills++;
    game.stats.score += ENEMIES[e.type].score;
    game.hitStop = Math.max(game.hitStop ?? 0, HITSTOP.kill);
    game.fx.shake = Math.max(game.fx.shake, big ? 12 : 6);
    burst(game.fx, e.x, bodyY, '#2a1040', big ? 40 : 18, 160, game.rng.next);
    burst(game.fx, e.x, bodyY, '#c9b6ff', big ? 20 : 8, 120, game.rng.next);
    if (big) toast(game, `SHADOW ALPHA SLAIN +${ENEMIES.alpha.score}`, '#ffd34d', 3.5);
    playSound(game.audio, 'vanish');
  }
}

/** Steers each creature: hunts the player, keeps out of firelight, attacks walls that block it. */
export function updateEnemies(game, dt) {
  const p = game.player;
  const dark = darkness(game.clock.hour);
  const fires = litCampfires(game.world);
  for (const e of game.enemies) {
    const spec = ENEMIES[e.type];
    e.flash = Math.max(0, e.flash - dt);
    e.attack = Math.max(0, e.attack - dt);
    e.anim += dt * (e.type === 'wisp' ? 6 : 7);

    // knockback first
    if (Math.abs(e.knock.x) + Math.abs(e.knock.y) > 1) {
      moveCircle(game.world, e, e.knock.x * dt, e.knock.y * dt, e.radius);
      e.knock.x *= 0.82;
      e.knock.y *= 0.82;
    }

    // by full daylight wisps and far hunters melt away
    if (dark < 0.15 && (e.type === 'wisp' || Math.hypot(p.x - e.x, p.y - e.y) > 420)) e.fade += dt;
    if (e.fade > 1.2) {
      e.dead = true;
      continue;
    }

    let tx = p.x - e.x;
    let ty = p.y - e.y;
    const dist = Math.hypot(tx, ty) || 1;
    tx /= dist;
    ty /= dist;

    // firelight: push away, and burn when inside it
    e.burning = 0;
    for (const f of fires) {
      const fx = f.c * TILE + TILE / 2;
      const fy = f.r * TILE + TILE / 2;
      const fd = Math.hypot(e.x - fx, e.y - fy) || 1;
      if (fd < CAMPFIRE.scareRadius + 30) {
        const push = (CAMPFIRE.scareRadius + 30 - fd) / 30;
        tx += ((e.x - fx) / fd) * push * 2;
        ty += ((e.y - fy) / fd) * push * 2;
      }
      if (fd < CAMPFIRE.scareRadius) e.burning = 1;
    }
    if (e.burning) {
      e.hp -= CAMPFIRE.burnPerSecond * (spec.burnResist ?? 1) * dt;
      if (game.rng.chance(dt * 10)) burst(game.fx, e.x, e.y - 16, '#ff8a2a', 2, 60, game.rng.next);
      if (e.hp <= 0 && !e.dead) damageEnemy(game, e, 0.01, e.x, e.y);
    }

    if (e.sidestep > 0) {
      e.sidestep -= dt;
      const sx = -ty * e.sideDir;
      const sy = tx * e.sideDir;
      tx = tx * 0.3 + sx;
      ty = ty * 0.3 + sy;
    }
    if (e.type === 'wisp') {
      tx += Math.sin(e.anim * 1.7) * 0.6;
      ty += Math.cos(e.anim * 1.3) * 0.6;
    }
    const len = Math.hypot(tx, ty) || 1;
    const speed = e.speed * (dark > 0.55 ? 1.1 : 0.8);
    const reach = spec.reach + e.radius;
    if (dist > reach - 4 || e.burning) {
      const ox = e.x;
      const oy = e.y;
      const blocker = moveCircle(game.world, e, (tx / len) * speed * dt, (ty / len) * speed * dt, e.radius);
      const moved = Math.hypot(e.x - ox, e.y - oy);
      if (moved < speed * dt * 0.3) e.stuck += dt;
      else e.stuck = Math.max(0, e.stuck - dt);
      if (blocker && (blocker.type === 'wall' || blocker.type === 'ward') && e.attack === 0) {
        e.attack = spec.attackCooldown;
        damageStructure(game, blocker, spec.damage);
      } else if (e.stuck > 0.5 && e.sidestep <= 0) {
        e.sidestep = 0.7;
        e.sideDir = game.rng.chance(0.5) ? 1 : -1;
        e.stuck = 0;
      }
    }
    if (Math.abs(tx) > 0.1) e.facing = tx > 0 ? 1 : -1;
    if (dist < reach && e.attack === 0 && !e.burning) {
      e.attack = spec.attackCooldown;
      hurtPlayer(game, spec.damage);
    }
  }
  game.enemies = game.enemies.filter((e) => !e.dead);
}

export function enemyFrame(e) {
  return e.type === 'wisp' ? Math.floor(e.anim) % 2 : Math.floor(e.anim) % MONSTER_FRAMES;
}
