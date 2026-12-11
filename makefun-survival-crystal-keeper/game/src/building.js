// Right-click actions: building walls, campfires and crystal wards on the grid, feeding wood to a fire,
// eating berries and forging a better blade; and the structures' own work each frame (fuel, ward zaps).

import { TILE, COLS, ROWS, BUILDS, BUILD_RANGE, CAMPFIRE, WARD, FOOD, PLAYER } from './config.js';
import { objectAt, setObject, circleBlocker } from './world.js';
import { canAfford, spend, selectedItem, nextBlade, costText } from './inventory.js';
import { mouseWorld } from './player.js';
import { damageEnemy } from './enemies.js';
import { burst, floatText, bolt } from './particles.js';
import { playSound } from './audio.js';
import { toast } from './messages.js';

const SLOT_BUILDS = { wood: 'wall', stone: 'campfire', crystal: 'ward' };

export function buildForSlot(inv) {
  return SLOT_BUILDS[selectedItem(inv)] ?? null;
}

export function litCampfires(world) {
  return world.structures.filter((s) => s.type === 'campfire' && s.fuel > 0);
}

export function wards(world) {
  return world.structures.filter((s) => s.type === 'ward');
}

/** Where a right click would build right now, and whether it may: { c, r, type, ok, reason }. */
export function buildPreview(game) {
  const type = buildForSlot(game.inv);
  if (!type) return null;
  const m = mouseWorld(game);
  const c = Math.floor(m.x / TILE);
  const r = Math.floor(m.y / TILE);
  const cx = c * TILE + TILE / 2;
  const cy = r * TILE + TILE / 2;
  const p = game.player;
  let reason = null;
  if (c < 0 || r < 0 || c >= COLS || r >= ROWS) reason = 'OUT OF BOUNDS';
  else if (objectAt(game.world, c, r)) reason = 'SPACE TAKEN';
  else if (circleBlocker({ fences: game.world.fences, objects: [] }, cx, cy, 15)) reason = 'ON THE FENCE';
  else if (Math.hypot(cx - p.x, cy - p.y) > BUILD_RANGE) reason = 'TOO FAR';
  else if (type !== 'campfire' && Math.abs(cx - p.x) < TILE / 2 + PLAYER.radius && Math.abs(cy - p.y) < TILE / 2 + PLAYER.radius) reason = 'YOU ARE IN THE WAY';
  else if (game.enemies.some((e) => Math.abs(cx - e.x) < TILE / 2 + e.radius && Math.abs(cy - e.y) < TILE / 2 + e.radius)) reason = 'BLOCKED';
  else if (!canAfford(game.inv, BUILDS[type].cost)) reason = `NEED ${costText(BUILDS[type].cost)}`;
  return { c, r, type, ok: !reason, reason };
}

function placeStructure(game, type, c, r) {
  const spec = BUILDS[type];
  const s = { type, c, r, hp: spec.hp, maxHp: spec.hp, flash: 0, fuel: type === 'campfire' ? CAMPFIRE.fuelStart : 0, zap: 0, frame: 0 };
  setObject(game.world, c, r, s);
  game.world.structures.push(s);
  game.stats.built++;
  const x = c * TILE + TILE / 2;
  const y = r * TILE + TILE / 2;
  burst(game.fx, x, y + 6, type === 'ward' ? '#9ff3ff' : '#c9b27a', 10, 90, game.rng.next);
  playSound(game.audio, type === 'campfire' ? 'ignite' : 'build');
  floatText(game.fx, x, y - 34, spec.label, '#fff6d6');
  return s;
}

export function damageStructure(game, s, amount) {
  s.hp -= amount;
  s.flash = 0.12;
  const x = s.c * TILE + TILE / 2;
  const y = s.r * TILE + TILE / 2;
  burst(game.fx, x, y, '#85552f', 4, 70, game.rng.next);
  if (s.hp > 0) return;
  setObject(game.world, s.c, s.r, null);
  game.world.structures = game.world.structures.filter((o) => o !== s);
  burst(game.fx, x, y, '#b07a45', 16, 140, game.rng.next);
  playSound(game.audio, 'chop');
  toast(game, `YOUR ${BUILDS[s.type].label} WAS DESTROYED`, '#ffb3c0');
}

function eat(game) {
  const p = game.player;
  if (game.inv.counts.berry <= 0) return deny(game, 'NO BERRIES - PICK SOME FROM BUSHES');
  if (p.hunger >= PLAYER.maxHunger - 1) return deny(game, 'NOT HUNGRY');
  game.inv.counts.berry--;
  p.hunger = Math.min(PLAYER.maxHunger, p.hunger + FOOD.berryHunger);
  p.health = Math.min(PLAYER.maxHealth, p.health + FOOD.berryHeal);
  floatText(game.fx, p.x, p.y - 56, `+${FOOD.berryHunger} FOOD`, '#ffd38a');
  playSound(game.audio, 'eat');
}

function forge(game) {
  const next = nextBlade(game.inv);
  if (!next) return deny(game, 'YOUR BLADE IS ALREADY CRYSTAL');
  if (!spend(game.inv, next.cost)) return deny(game, `${next.label} NEEDS ${costText(next.cost)}`);
  game.inv.bladeLevel++;
  floatText(game.fx, game.player.x, game.player.y - 56, next.label, '#bff8ff');
  toast(game, `FORGED THE ${next.label}`, '#bff8ff');
  playSound(game.audio, 'upgrade');
}

function deny(game, message) {
  toast(game, message, '#ffb3c0', 1.6);
  playSound(game.audio, 'deny');
}

export function rightClick(game) {
  const m = mouseWorld(game);
  const target = objectAt(game.world, Math.floor(m.x / TILE), Math.floor(m.y / TILE));
  if (target?.type === 'campfire') {
    if (target.fuel >= CAMPFIRE.fuelMax - 5) return deny(game, 'THE FIRE IS FULL');
    if (!spend(game.inv, { wood: 1 })) return deny(game, 'FEED THE FIRE WITH 1 WOOD');
    const wasOut = target.fuel <= 0;
    target.fuel = Math.min(CAMPFIRE.fuelMax, target.fuel + CAMPFIRE.fuelPerWood);
    floatText(game.fx, target.c * TILE + 16, target.r * TILE - 10, wasOut ? 'REKINDLED' : '+FUEL', '#ffcf6b');
    playSound(game.audio, 'ignite');
    return;
  }
  const item = selectedItem(game.inv);
  if (item === 'berry') return eat(game);
  if (item === 'blade') return forge(game);
  const preview = buildPreview(game);
  if (!preview) return;
  if (!preview.ok) return deny(game, preview.reason);
  spend(game.inv, BUILDS[preview.type].cost);
  placeStructure(game, preview.type, preview.c, preview.r);
}

/** Campfires burn their fuel (faster in a storm); wards strike the nearest creature in range. */
export function updateStructures(game, dt) {
  for (const s of game.world.structures) {
    if (s.flash > 0) s.flash -= dt;
    s.frame += dt * 8;
    if (s.type === 'campfire' && s.fuel > 0) {
      s.fuel -= dt * (game.weather.storm ? CAMPFIRE.stormDrain : 1);
      if (s.fuel <= 0) {
        s.fuel = 0;
        toast(game, 'A CAMPFIRE WENT OUT - FEED IT WOOD', '#ffcf6b');
      }
    }
    if (s.type === 'ward') {
      s.zap -= dt;
      if (s.zap > 0) continue;
      const x = s.c * TILE + TILE / 2;
      const y = s.r * TILE;
      let best = null;
      let bestD = WARD.range;
      for (const e of game.enemies) {
        const d = Math.hypot(e.x - x, e.y - y);
        if (d < bestD) {
          best = e;
          bestD = d;
        }
      }
      if (best) {
        s.zap = WARD.zapCooldown;
        bolt(game.fx, x, y - 10, best.x, best.y - 18);
        damageEnemy(game, best, WARD.zapDamage, x, y);
        playSound(game.audio, 'zap');
      }
    }
  }
}
