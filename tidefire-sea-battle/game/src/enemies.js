// The enemy fleet: spawning ships into lanes, sailing, closing one lane per pass, diving subs and their fire.

import { VIEW, LANES, ENEMY_TYPES } from './config.js';
import { sfx } from './audio.js';
import { spawnIronmaw, updateIronmaw } from './boss.js';

const { width: W } = VIEW;

export function laneOf(index) {
  return LANES[Math.max(0, Math.min(LANES.length - 1, index))];
}

export function spawnEnemy(world, spec) {
  if (spec.type === 'ironmaw') return spawnIronmaw(world);
  const def = ENEMY_TYPES[spec.type];
  const rng = world.rng;
  const lane = laneOf(spec.lane);
  const y = spec.type === 'bomber' ? rng.range(70, 140) : lane.y;
  const scale = spec.type === 'bomber' ? 0.8 : lane.scale;
  const half = (def.length / 2) * scale + 20;
  const hp = (def.hp + (def.hp > 1 ? Math.floor(world.wave / 4) : 0)) * (spec.elite ? 2 : 1);
  const e = {
    type: spec.type,
    def,
    lane: spec.lane,
    x: spec.dir > 0 ? -half : W + half,
    y,
    targetY: y,
    scale,
    targetScale: scale,
    dir: spec.dir,
    hp,
    maxHp: hp,
    elite: spec.elite,
    cooldown: rng.range(def.cooldown ? def.cooldown[0] * 0.5 : 3, def.cooldown ? def.cooldown[1] : 3),
    flash: 0,
    bobPhase: rng.range(0, 6),
    surface: spec.type === 'sub' ? 0 : 1,
    surfaceTimer: 0,
  };
  world.enemies.push(e);
  return e;
}

export function onScreen(e) {
  return e.x > 30 && e.x < W - 30;
}

export function updateEnemies(world, dt) {
  const heat = world.heat;
  for (const e of world.enemies) {
    e.flash = Math.max(0, e.flash - dt);
    if (e.type === 'ironmaw') {
      updateIronmaw(world, e, dt);
      continue;
    }
    sail(world, e, dt);
    if (e.type === 'sub') updateSubDive(e, dt);
    if (!e.def.fire || !onScreen(e)) continue;
    e.cooldown -= dt * heat.fireRate * (e.elite ? 1.4 : 1) * (0.6 + e.scale * 0.5);
    if (e.cooldown <= 0) {
      enemyFire(world, e);
      const cd = e.def.cooldown;
      e.cooldown = world.rng.range(cd[0], cd[1]);
    }
  }
}

// A ship that crosses the sea comes about one lane nearer to the shore: the threat closes in.
function sail(world, e, dt) {
  const half = (e.def.length / 2) * e.scale + 20;
  if ((e.dir > 0 && e.x > W + half) || (e.dir < 0 && e.x < -half)) {
    e.dir = -e.dir;
    if (e.type !== 'bomber' && e.lane < LANES.length - 1) {
      e.lane++;
      e.targetY = LANES[e.lane].y;
      e.targetScale = LANES[e.lane].scale;
    }
  }
  const speed = e.def.speed * world.heat.sailSpeed * (0.5 + e.scale * 0.5);
  e.x += e.dir * speed * dt;
  e.y += (e.targetY - e.y) * Math.min(1, dt * 2);
  e.scale += (e.targetScale - e.scale) * Math.min(1, dt * 2);
  if (e.type !== 'bomber' && world.rng.chance(0.6)) world.fx.wake(e.x - e.dir * (e.def.length / 2) * e.scale, e.y + 6 * e.scale, e.scale);
}

// Subs run deep, surface to launch, then dive again. Shells pass over a dived sub.
function updateSubDive(e, dt) {
  const want = e.surfaceTimer > 0 ? 1 : 0;
  e.surfaceTimer = Math.max(0, e.surfaceTimer - dt);
  e.surface += (want - e.surface) * Math.min(1, dt * 3);
  if (e.cooldown < 1.3) e.surfaceTimer = Math.max(e.surfaceTimer, 2.2);
}

export function enemyShell(world, e, x, y, angle, speed, extra = {}) {
  world.shots.push({ kind: 'shell', x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, r: 6, grazed: false, source: e.def.label, ...extra });
}

export function aimAtPlayer(world, x, y) {
  const p = world.player;
  return Math.atan2(p.y - 10 - y, p.x - x);
}

export function enemyTorpedo(world, x, y, speed, source) {
  world.shots.push({ kind: 'torpedo', x, y, vx: 0, vy: speed, r: 10, hp: 1, grazed: false, source });
}

function enemyFire(world, e) {
  const heat = world.heat;
  const gx = e.x + e.dir * (e.def.length * 0.25) * e.scale;
  const gy = e.y - 16 * e.scale;
  const base = 210 * heat.shotSpeed;
  if (e.type === 'gunboat') {
    enemyShell(world, e, gx, gy, aimAtPlayer(world, gx, gy), base);
    if (e.elite) enemyShell(world, e, gx, gy, aimAtPlayer(world, gx, gy) + 0.12, base * 0.9);
  } else if (e.type === 'destroyer') {
    const a = aimAtPlayer(world, gx, gy);
    const n = e.elite ? 5 : 3;
    for (let i = 0; i < n; i++) enemyShell(world, e, gx, gy, a + (i - (n - 1) / 2) * 0.2, base * 0.9);
  } else if (e.type === 'sub') {
    enemyTorpedo(world, e.x, e.y + 6, 95 * heat.shotSpeed, 'U-RAY TORPEDO');
    if (!world.silent) sfx.torpedo();
    return;
  } else if (e.type === 'bomber') {
    world.shots.push({ kind: 'bomb', x: e.x, y: e.y + 10, vx: e.dir * 50, vy: 30, gravity: 150 * heat.shotSpeed, r: 9, hp: 1, grazed: false, source: 'SKY BOMB' });
    return;
  }
  if (!world.silent) sfx.enemyFire();
}
