// Screenshot scenes (?shot=siege|day|alpha|dawn): each starts a real run, sets the hour, the satchel and a few
// structures and creatures through the game's own systems, plays a moment of it, then holds the frame.

import { TILE, BUILDS, CAMPFIRE, ZOOM } from './config.js';
import { startRun, updateGame } from './game.js';
import { setObject } from './world.js';
import { spawnEnemy } from './enemies.js';
import { swing } from './player.js';
import { updateCamera } from './renderer.js';
import { toast } from './messages.js';

function clearArea(game, x, y, radius) {
  const c0 = Math.floor(x / TILE);
  const r0 = Math.floor(y / TILE);
  for (let r = r0 - radius; r <= r0 + radius; r++)
    for (let c = c0 - radius; c <= c0 + radius; c++) if (game.world.objects[r * game.world.cols + c]) setObject(game.world, c, r, null);
}

function put(game, type, c, r, extra = {}) {
  const spec = BUILDS[type];
  const s = { type, c, r, hp: spec.hp, maxHp: spec.hp, flash: 0, fuel: type === 'campfire' ? CAMPFIRE.fuelStart : 0, zap: 0.5, frame: 0, ...extra };
  setObject(game.world, c, r, s);
  game.world.structures.push(s);
  game.stats.built++;
  return s;
}

function node(game, type, c, r, variant = 0, hp = null) {
  const max = { tree: 4, rock: 6, bush: 1, crystal: 7 }[type];
  setObject(game.world, c, r, { type, c, r, hp: hp ?? max, maxHp: max, depleted: false, regrow: 0, variant, flash: 0, frame: c % 3 });
}

/** Points the cursor at a world point; the camera leans toward the cursor, so settle the two together. */
function aimAt(game, wx, wy) {
  for (let i = 0; i < 16; i++) {
    game.input.mouse.x = (wx - game.cam.x) * ZOOM;
    game.input.mouse.y = (wy - game.cam.y) * ZOOM;
    updateCamera(game, 0, true);
  }
  game.input.mouse.x = (wx - game.cam.x) * ZOOM;
  game.input.mouse.y = (wy - game.cam.y) * ZOOM;
  game.input.mouse.inside = true;
}

const tileCenter = (c, r) => [c * TILE + TILE / 2, r * TILE + TILE / 2];

function run(game, seconds) {
  const steps = Math.round(seconds * 30);
  for (let i = 0; i < steps; i++) updateGame(game, 1 / 30);
}

function strike(game, times, gap = 0.12) {
  for (let i = 0; i < times; i++) {
    game.player.swingTimer = 0;
    game.hitStop = 0;
    swing(game);
    run(game, gap);
  }
}

function setup(game, { x, y, hour, day, score, crystals, kills, health, hunger, warmth = 90, inv, blade, slot, weather = 0 }) {
  const p = game.player;
  p.x = x;
  p.y = y;
  clearArea(game, x, y, 9);
  Object.assign(game.inv.counts, inv);
  game.inv.bladeLevel = blade;
  game.inv.selected = slot;
  game.clock.hour = hour;
  game.clock.day = day;
  Object.assign(game.stats, { score, crystals, kills });
  p.health = health;
  p.hunger = hunger;
  p.warmth = warmth;
  game.weather.forced = weather;
  return [Math.floor(x / TILE), Math.floor(y / TILE)];
}

const SCENES = {
  // the cover: nightfall on the third day. A walled camp by the fire, a wall going up, a Shadow Alpha at the
  // edge of the light, a hunter burning in it, a wisp overhead
  siege(game) {
    const [pc, pr] = setup(game, { x: 700, y: 520, hour: 20.7, day: 3, score: 1288, crystals: 9, kills: 17, health: 68, hunger: 52, warmth: 61, inv: { wood: 12, stone: 5, berry: 4, crystal: 4 }, blade: 1, slot: 0 });
    put(game, 'campfire', pc + 1, pr, { fuel: 110 });
    for (let r = pr - 2; r <= pr + 1; r++) put(game, 'wall', pc - 3, r);
    for (let c = pc - 2; c <= pc + 1; c++) put(game, 'wall', c, pr - 2);
    put(game, 'ward', pc + 3, pr - 2);
    node(game, 'tree', pc - 6, pr - 3, 0);
    node(game, 'tree', pc + 6, pr + 3, 0);
    node(game, 'tree', pc - 6, pr + 3, 0);
    node(game, 'bush', pc - 1, pr + 3);
    node(game, 'rock', pc + 5, pr - 3, 0);
    node(game, 'crystal', pc - 4, pr + 2);
    spawnEnemy(game, 'alpha', (pc + 6.5) * TILE, (pr + 0.8) * TILE).facing = -1;
    spawnEnemy(game, 'hunter', (pc - 6) * TILE, (pr + 2.8) * TILE);
    spawnEnemy(game, 'hunter', (pc + 1) * TILE + 16, (pr + 3.4) * TILE).facing = -1;
    spawnEnemy(game, 'wisp', (pc - 1) * TILE, (pr - 3.6) * TILE);
    aimAt(game, ...tileCenter(pc + 3, pr + 1));
    run(game, 0.35);
    aimAt(game, ...tileCenter(pc + 3, pr + 1));
    toast(game, 'A SHADOW ALPHA HUNTS TONIGHT', '#ff5a6e', 4);
  },

  // a bright morning: chopping a tree (the logs fly into the satchel), a wall line going up, a hunter in the open
  day(game) {
    const [pc, pr] = setup(game, { x: 560, y: 470, hour: 10.6, day: 2, score: 412, crystals: 3, kills: 4, health: 86, hunger: 64, warmth: 94, inv: { wood: 9, stone: 7, berry: 5, crystal: 3 }, blade: 1, slot: 0 });
    node(game, 'tree', pc + 1, pr - 1, 0);
    node(game, 'tree', pc - 5, pr - 3, 0);
    node(game, 'tree', pc - 6, pr + 1, 0);
    node(game, 'bush', pc - 3, pr + 2);
    node(game, 'bush', pc + 2, pr + 3);
    node(game, 'rock', pc - 1, pr - 3, 0);
    node(game, 'rock', pc + 6, pr + 3, 0);
    node(game, 'crystal', pc - 1, pr + 3);
    for (let r = pr - 2; r <= pr; r++) put(game, 'wall', pc + 3, r);
    put(game, 'campfire', pc - 2, pr + 1, { fuel: 80 });
    spawnEnemy(game, 'hunter', (pc + 5.5) * TILE, (pr - 0.2) * TILE).facing = -1;
    aimAt(game, ...tileCenter(pc + 1, pr - 1));
    run(game, 0.2);
    strike(game, 2, 0.1);
    aimAt(game, ...tileCenter(pc + 3, pr + 1));
    run(game, 0.08);
  },

  // dusk in a sandstorm on the Ember Dunes: the crystal blade against a Shadow Alpha, a ward striking a hunter
  alpha(game) {
    const [pc, pr] = setup(game, { x: 1500, y: 560, hour: 19.3, day: 4, score: 2140, crystals: 16, kills: 29, health: 57, hunger: 48, warmth: 37, inv: { wood: 9, stone: 12, berry: 4, crystal: 7 }, blade: 2, slot: 4, weather: 0.85 });
    put(game, 'campfire', pc - 3, pr + 2);
    put(game, 'wall', pc - 3, pr - 2, { hp: 30 });
    put(game, 'wall', pc - 2, pr - 2);
    put(game, 'ward', pc - 5, pr);
    node(game, 'crystal', pc + 2, pr - 3, 1, 3);
    node(game, 'rock', pc + 4, pr + 3, 1);
    node(game, 'tree', pc - 6, pr - 3, 1);
    node(game, 'tree', pc + 6, pr - 2, 1);
    const alpha = spawnEnemy(game, 'alpha', game.player.x + 52, game.player.y + 4);
    alpha.facing = -1;
    alpha.hp = 96;
    spawnEnemy(game, 'hunter', (pc - 6) * TILE, (pr - 2) * TILE);
    spawnEnemy(game, 'wisp', game.player.x + 40, game.player.y + 110);
    aimAt(game, game.player.x + 60, game.player.y - 30);
    run(game, 0.3);
    strike(game, 1, 0.2);
    game.toasts = [];
  },

  // dawn in the Ashlands: ash falling, crystals pried loose and flying to the satchel, the night's hunters fading
  dawn(game) {
    const [pc, pr] = setup(game, { x: 2500, y: 430, hour: 6.4, day: 5, score: 3315, crystals: 24, kills: 41, health: 44, hunger: 22, warmth: 19, inv: { wood: 3, stone: 15, berry: 1, crystal: 11 }, blade: 2, slot: 2, weather: 0.55 });
    node(game, 'crystal', pc + 1, pr - 1, 2, 2);
    node(game, 'crystal', pc + 3, pr + 2, 2);
    node(game, 'crystal', pc - 3, pr + 2, 2);
    put(game, 'ward', pc - 3, pr - 1);
    put(game, 'campfire', pc - 1, pr + 3, { fuel: 12 });
    put(game, 'wall', pc + 5, pr - 2, { hp: 30 });
    put(game, 'wall', pc + 5, pr - 1);
    node(game, 'rock', pc - 5, pr + 2, 2);
    node(game, 'tree', pc + 1, pr - 3, 2);
    node(game, 'tree', pc - 6, pr - 2, 2);
    spawnEnemy(game, 'hunter', (pc + 7) * TILE, (pr - 1) * TILE).facing = -1;
    spawnEnemy(game, 'hunter', (pc - 6) * TILE, (pr + 3) * TILE);
    aimAt(game, ...tileCenter(pc + 1, pr - 1));
    run(game, 0.2);
    strike(game, 1, 0.12);
    toast(game, 'DAWN OF DAY 5 - SURVIVED +150', '#ffd34d', 4);
    run(game, 0.06);
  },
};

export function setupShot(game, name) {
  const scene = SCENES[name];
  if (!scene) return;
  startRun(game, game.seed);
  game.shot = name;
  game.godMode = true;
  game.toasts = [];
  game.spawnTimer = 999;
  game.weather.forced = 0;
  scene(game);
  game.frozen = true;
  game.frozenTime = 1.3;
  window.__shotReady = true;
}
