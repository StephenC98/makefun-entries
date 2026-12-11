// Run state and flow: a new world, waves starting and clearing, weather, the fixed simulation step and game over.

import { VIEW, PLAYER, SCORE, MOODS, STEP } from './config.js';
import { createRng } from './rng.js';
import { createEffects } from './particles.js';
import { planWave, waveHeat, isBossWave } from './waves.js';
import { createPlayer, updatePlayer, fireSalvo } from './player.js';
import { spawnEnemy, updateEnemies } from './enemies.js';
import { updateProjectiles } from './projectiles.js';
import { updatePowerups } from './powerups.js';
import { resolveCollisions } from './combat.js';
import { sfx, startMusic, stopMusic } from './audio.js';

const { width: W, height: H } = VIEW;

export { multiplier } from './combat.js';

export function createWorld(seed = 1, { silent = false, demo = false } = {}) {
  const world = {
    rng: createRng(seed),
    fx: createEffects(createRng(seed * 7919 + 13)),
    silent,
    demo,
    mode: demo ? 'title' : 'play',
    t: 0,
    player: createPlayer(),
    enemies: [],
    shells: [],
    shots: [],
    powerups: [],
    boss: null,
    score: 0,
    best: 0,
    wave: 0,
    lives: PLAYER.startLives,
    salvos: PLAYER.startSalvos,
    chain: 0,
    stats: { shotsFired: 0, hits: 0, kills: 0, bossesSunk: 0, grazes: 0, bestChain: 0 },
    waveState: 'fight',
    waveTimer: 0,
    waveT: 0,
    spawns: [],
    spawnIndex: 0,
    waveHits: 0,
    heat: waveHeat(1),
    banner: null,
    deathReason: '',
    deathTimer: 0,
    lightning: null,
    lightningTimer: 3,
    events: [],
  };
  startWave(world, 1);
  return world;
}

export function mood(world) {
  return MOODS[(Math.max(1, world.wave) - 1) % MOODS.length];
}

export function startWave(world, n) {
  world.wave = n;
  world.heat = waveHeat(n);
  world.spawns = planWave(n, world.rng);
  world.spawnIndex = 0;
  world.waveT = 0;
  world.waveHits = 0;
  world.waveState = 'fight';
  world.boss = null;
  if (isBossWave(n)) {
    world.banner = { text: 'WARNING', sub: 'IRONMAW APPROACHING', life: 3.4, max: 3.4, color: '#ff2f5e', warning: true };
    world.events.push('bossWarning');
    if (!world.silent) sfx.bossWarn();
  } else {
    world.banner = { text: `WAVE ${n}`, sub: mood(world).name, life: 2.2, max: 2.2, color: '#ffe14d' };
  }
}

function updateWave(world, dt) {
  world.waveT += dt;
  if (world.waveState === 'fight') {
    while (world.spawnIndex < world.spawns.length && world.spawns[world.spawnIndex].at <= world.waveT) {
      spawnEnemy(world, world.spawns[world.spawnIndex++]);
    }
    if (world.spawnIndex >= world.spawns.length && world.enemies.length === 0 && !world.player.dead) clearWave(world);
  } else if (world.waveState === 'clear') {
    world.waveTimer -= dt;
    if (world.waveTimer <= 0) startWave(world, world.wave + 1);
  }
}

function clearWave(world) {
  world.waveState = 'clear';
  world.waveTimer = 3.2;
  const perfect = world.waveHits === 0;
  const bonus = SCORE.waveClear * world.wave + (perfect ? SCORE.perfectWave : 0);
  world.score += bonus;
  world.salvos = Math.min(PLAYER.maxSalvos, world.salvos + 1);
  if (!world.banner || world.banner.text !== 'IRONMAW SUNK') {
    world.banner = { text: `WAVE ${world.wave} CLEAR`, sub: `${perfect ? 'PERFECT  ' : ''}BONUS +${bonus}`, life: 3, max: 3, color: '#5dff7a' };
  }
  for (const b of world.shots) world.fx.sparks(b.x, b.y, '#5dff7a', 5);
  world.shots.length = 0;
  world.fx.shock(W / 2, H / 2, '#5dff7a', 900, 6, 1);
  world.events.push('waveClear');
  if (!world.silent) sfx.waveClear();
}

function updateWeather(world, dt) {
  world.lightningTimer -= dt;
  if (world.lightning) world.lightning.life -= dt;
  if (mood(world).name === 'STORM NIGHT' && world.lightningTimer <= 0) {
    const rng = world.rng;
    let x = rng.range(80, W - 80);
    const points = [];
    for (let y = 0; y <= VIEW.horizon; y += 18) {
      points.push([x, y]);
      x += rng.range(-22, 22);
    }
    world.lightning = { points, life: 0.3 };
    world.fx.flash = Math.max(world.fx.flash, 0.25);
    world.fx.flashColor = '#bfefff';
    world.lightningTimer = rng.range(2.5, 6);
  }
}

// One fixed simulation step. control = { move, aim, fire, salvo } from the player or the autopilot.
export function stepWorld(world, control, dt = STEP) {
  world.t += dt;
  if (world.mode === 'play' || world.mode === 'title') {
    updatePlayer(world, control, dt);
    if (control.salvo && world.salvos > 0 && !world.player.dead) {
      world.salvos--;
      fireSalvo(world);
    }
  }
  updateEnemies(world, dt);
  updateProjectiles(world, dt);
  updatePowerups(world, dt);
  resolveCollisions(world);
  if (world.mode !== 'over') updateWave(world, dt);
  updateWeather(world, dt);
  world.fx.update(dt);
  if (world.banner) {
    world.banner.life -= dt;
    if (world.banner.life <= 0) world.banner = null;
  }
  if (world.mode === 'over') world.overT = (world.overT || 0) + dt;
  if (world.player.dead && world.mode === 'play') {
    world.deathTimer -= dt;
    if (world.deathTimer <= 0) endRun(world);
  }
}

function endRun(world) {
  world.mode = 'over';
  world.overT = 0;
  world.isNewBest = world.score > world.best;
  world.best = Math.max(world.best, world.score);
  world.events.push('gameOver');
  if (!world.silent) {
    sfx.gameOver();
    stopMusic();
  }
}

export function beginRun(world) {
  if (!world.silent) {
    sfx.start();
    startMusic();
  }
}

export function accuracy(world) {
  const s = world.stats;
  return s.shotsFired ? Math.min(100, Math.round((s.hits / s.shotsFired) * 100)) : 0;
}
