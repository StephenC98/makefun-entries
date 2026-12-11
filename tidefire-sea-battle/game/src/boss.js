// IRONMAW, the dreadnought boss of every fifth wave: its entrance, its patrol and three attack phases
// (Broadside, Fan of Flame, Torpedo Wall) that it enters as its hull is broken.

import { VIEW, ENEMY_TYPES, BOSS } from './config.js';
import { sfx } from './audio.js';
import { enemyShell, aimAtPlayer, enemyTorpedo } from './enemies.js';

const { width: W } = VIEW;

export function spawnIronmaw(world) {
  const def = ENEMY_TYPES.ironmaw;
  const cycle = Math.max(1, Math.floor(world.wave / 5));
  const hp = def.hp + BOSS.hpPerCycle * (cycle - 1);
  const e = {
    type: 'ironmaw',
    def,
    lane: 1,
    x: -260,
    y: 318,
    targetY: 318,
    scale: 1,
    targetScale: 1,
    dir: 1,
    hp,
    maxHp: hp,
    elite: false,
    flash: 0,
    bobPhase: 0,
    surface: 1,
    intro: BOSS.introTime,
    phase: 0,
    attackT: 1,
    wallT: 2,
    step: 0,
    spin: 0,
  };
  world.enemies.push(e);
  world.boss = e;
  return e;
}

export function bossPhaseIndex(e) {
  const share = e.hp / e.maxHp;
  let index = 0;
  BOSS.phases.forEach((p, i) => {
    if (share <= p.from) index = i;
  });
  return index;
}

export function updateIronmaw(world, e, dt) {
  // Entrance: steams in from the west while the warning plays, holding fire.
  if (e.intro > 0) {
    e.intro -= dt;
    e.x += (W * 0.42 - e.x) * Math.min(1, dt * 1.2);
  } else {
    const speed = e.def.speed * (1 + e.phase * 0.35);
    if (e.dir > 0 && e.x > W - 260) e.dir = -1;
    else if (e.dir < 0 && e.x < 260) e.dir = 1;
    e.x += e.dir * speed * dt;
  }
  if (world.rng.chance(0.8)) world.fx.wake(e.x - e.dir * 180, e.y + 12, 1.6);
  if (world.rng.chance(0.25)) world.fx.puff(e.x - 139 * e.dir, e.y - 116, 1.2);

  const phase = bossPhaseIndex(e);
  if (phase > e.phase) enterPhase(world, e, phase);
  if (e.intro > 0) return;

  e.attackT -= dt * Math.sqrt(world.heat.fireRate);
  if (e.attackT <= 0) {
    if (e.phase === 0) attackBroadside(world, e);
    else if (e.phase === 1) attackFanOfFlame(world, e);
    else attackTorpedoWall(world, e, dt);
    e.step++;
  }
  if (e.phase === 2) {
    e.wallT -= dt;
    if (e.wallT <= 0) {
      launchTorpedoWall(world, e);
      e.wallT = 3.4;
    }
  }
}

function enterPhase(world, e, phase) {
  e.phase = phase;
  e.step = 0;
  e.attackT = 1.2;
  const info = BOSS.phases[phase];
  world.banner = { text: `PHASE ${phase + 1}`, sub: info.name, life: 2, max: 2, color: info.color };
  for (let i = 0; i < 4; i++) world.fx.explosion(e.x + world.rng.range(-160, 160), e.y - world.rng.range(10, 90), 0.9, i === 0);
  world.fx.flash = 0.4;
  world.fx.flashColor = info.color;
  if (!world.silent) sfx.bossWarn();
}

function turrets(e) {
  return [
    { x: e.x + e.dir * 120, y: e.y - 40 },
    { x: e.x + e.dir * 160, y: e.y - 34 },
    { x: e.x - e.dir * 150, y: e.y - 38 },
  ];
}

// Phase 1: every turret fires aimed bursts of four, then the guns reload.
function attackBroadside(world, e) {
  const base = 250 * world.heat.shotSpeed;
  if (e.step % 6 < 4) {
    for (const t of turrets(e)) enemyShell(world, e, t.x, t.y, aimAtPlayer(world, t.x, t.y), base, { r: 7, source: 'IRONMAW BROADSIDE' });
    e.attackT = 0.18;
  } else e.attackT = 0.7;
  if (!world.silent) sfx.enemyFire();
}

// Phase 2: wide fans of flame from the furnace, each offset from the last, with an aimed pair between.
function attackFanOfFlame(world, e) {
  const base = 190 * world.heat.shotSpeed;
  const cx = e.x - 40 * e.dir;
  const cy = e.y - 104;
  // Nine shells a fan, 0.24 rad apart: gaps a gunboat can slip through, shifted half a gap each volley.
  const n = 9;
  const offset = e.step % 2 ? 0.12 : -0.12;
  for (let i = 0; i < n; i++) {
    enemyShell(world, e, cx, cy, Math.PI / 2 + (i - (n - 1) / 2) * 0.24 + offset, base, { r: 7, color: '#ff4fd8', source: 'IRONMAW FAN' });
  }
  const t = turrets(e)[0];
  enemyShell(world, e, t.x, t.y, aimAtPlayer(world, t.x, t.y), base * 1.4, { r: 8, source: 'IRONMAW CANNON' });
  e.attackT = 1.05;
  world.fx.shock(cx, cy, '#ff4fd8', 260, 4, 0.35);
  if (!world.silent) sfx.enemyFire();
}

// Phase 3: a spinning spiral of shells from the core while torpedo walls sweep the sea.
function attackTorpedoWall(world, e) {
  const base = 170 * world.heat.shotSpeed;
  e.spin += 0.37;
  const cx = e.x - 40 * e.dir;
  const cy = e.y - 104;
  for (let k = 0; k < 3; k++) {
    const a = e.spin + (k * Math.PI * 2) / 3;
    if (Math.sin(a) > -0.2) enemyShell(world, e, cx, cy, a, base, { r: 6, color: '#ff2f5e', source: 'IRONMAW SPIRAL' });
  }
  e.attackT = 0.13;
}

function launchTorpedoWall(world, e) {
  const gap = world.rng.int(0, 5);
  for (let i = 0; i < 6; i++) {
    if (i === gap) continue;
    enemyTorpedo(world, 80 + i * 160, e.y + 24, 120 * world.heat.shotSpeed, 'IRONMAW TORPEDO WALL');
  }
  world.fx.text(W / 2, e.y + 70, 'TORPEDO WALL!', '#ff2f5e', 22);
  if (!world.silent) sfx.torpedo();
}
