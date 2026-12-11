// The world: three fenced regions from the stage images, gates cut between them, a grid of resource nodes
// and structures, and the circle-against-world collision every walker uses.

import { COLS, ROWS, TILE, WORLD_W, WORLD_H, REGION_W, FENCE, GATE, REGIONS, STAGE_SCALE, NODES } from './config.js';
import { createRng, valueNoise } from './rng.js';
import { ART } from './assets.js';

export const START = { x: 512, y: 470 };
const SOLID = new Set(['tree', 'rock', 'crystal', 'wall', 'ward']);

export function regionIndexAt(x) {
  return Math.max(0, Math.min(REGIONS.length - 1, Math.floor(x / REGION_W)));
}

/** The fence pieces as rectangles: the outer frame and the inner fences, each split around its gate. */
function fenceRects() {
  const rects = [
    { x: 0, y: 0, w: WORLD_W, h: FENCE },
    { x: 0, y: WORLD_H - FENCE, w: WORLD_W, h: FENCE },
    { x: 0, y: 0, w: FENCE, h: WORLD_H },
    { x: WORLD_W - FENCE, y: 0, w: FENCE, h: WORLD_H },
  ];
  for (let k = 1; k < REGIONS.length; k++) {
    const x = k * REGION_W - FENCE;
    rects.push({ x, y: 0, w: FENCE * 2, h: GATE.y0 });
    rects.push({ x, y: GATE.y1, w: FENCE * 2, h: WORLD_H - GATE.y1 });
  }
  return rects;
}

function makeNode(type, c, r, variant) {
  const spec = NODES[type];
  return { type, c, r, hp: spec.hp, maxHp: spec.hp, depleted: false, regrow: 0, variant, flash: 0, frame: (c * 7 + r * 3) % 3 };
}

/** Paints the three stage images side by side at 2x and opens a gate through each inner fence. */
function paintBackground() {
  const canvas = document.createElement('canvas');
  canvas.width = WORLD_W;
  canvas.height = WORLD_H;
  const g = canvas.getContext('2d');
  g.imageSmoothingEnabled = false;
  REGIONS.forEach((region, i) => {
    const img = ART[region.image];
    g.drawImage(img, i * REGION_W, 0, img.width * STAGE_SCALE, img.height * STAGE_SCALE);
  });
  for (let k = 1; k < REGIONS.length; k++) {
    const x = k * REGION_W;
    // ground colour sampled just inside each side of the fence, so the cut matches the art
    const left = g.getImageData(x - 60, 300, 1, 1).data;
    const right = g.getImageData(x + 60, 300, 1, 1).data;
    g.fillStyle = `rgb(${left[0]},${left[1]},${left[2]})`;
    g.fillRect(x - FENCE - 4, GATE.y0, FENCE + 4, GATE.y1 - GATE.y0);
    g.fillStyle = `rgb(${right[0]},${right[1]},${right[2]})`;
    g.fillRect(x, GATE.y0, FENCE + 4, GATE.y1 - GATE.y0);
    // a worn path across the threshold
    g.fillStyle = 'rgba(70, 50, 40, 0.22)';
    for (let y = GATE.y0 + 30; y < GATE.y1 - 30; y += 4) g.fillRect(x - 40, y, 80, 2);
    // gate posts
    for (const py of [GATE.y0 - 18, GATE.y1]) {
      g.fillStyle = '#1c1424';
      g.fillRect(x - 12, py, 24, 20);
      g.fillStyle = '#85552f';
      g.fillRect(x - 10, py + 2, 20, 16);
      g.fillStyle = '#b07a45';
      g.fillRect(x - 10, py + 2, 20, 4);
    }
  }
  return canvas;
}

export function createWorld(seed) {
  const rng = createRng(seed ^ 0x5eed);
  const world = {
    seed,
    cols: COLS,
    rows: ROWS,
    objects: new Array(COLS * ROWS).fill(null),
    fences: fenceRects(),
    background: paintBackground(),
    structures: [],
    crystalsLeft: 0,
  };
  const startC = Math.floor(START.x / TILE);
  const startR = Math.floor(START.y / TILE);

  const free = (c, r) => {
    if (c < 2 || r < 2 || c > COLS - 3 || r > ROWS - 3) return false;
    const x = c * TILE + TILE / 2;
    const y = r * TILE + TILE / 2;
    for (let k = 1; k < REGIONS.length; k++) {
      const gx = k * REGION_W;
      if (Math.abs(x - gx) < 56) return false;
      if (Math.abs(x - gx) < 150 && y > GATE.y0 - 20 && y < GATE.y1 + 20) return false;
    }
    if (Math.hypot(c - startC, r - startR) < 3.2) return false;
    return !world.objects[r * COLS + c];
  };
  const put = (type, c, r) => {
    const variant = regionIndexAt(c * TILE);
    world.objects[r * COLS + c] = makeNode(type, c, r, variant);
    if (type === 'crystal') world.crystalsLeft++;
  };

  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      if (!free(c, r)) continue;
      const region = regionIndexAt(c * TILE);
      const forest = valueNoise(c, r, seed, 7, 3);
      const roll = rng.next();
      if (forest > 0.58 && roll < 0.5 - region * 0.08) put('tree', c, r);
      else if (roll < 0.028 + region * 0.016) put('rock', c, r);
      else if (roll < 0.05 + region * 0.012 && forest > 0.4) put('bush', c, r);
    }

  // a few of everything close to the start, so the first minute has something to do
  const near = [
    ['tree', 4, -2], ['tree', 5, 0], ['tree', -5, 1], ['tree', -4, -3], ['tree', 6, 3],
    ['bush', 3, 3], ['bush', -3, 4], ['bush', 2, -4], ['rock', -6, -1], ['rock', 0, 5], ['rock', 7, -3],
  ];
  for (const [type, dc, dr] of near) {
    const c = startC + dc;
    const r = startR + dr;
    world.objects[r * COLS + c] = null;
    put(type, c, r);
  }

  // crystals: more of them, and further from the start, in the darker regions
  REGIONS.forEach((region, i) => {
    let placed = 0;
    let tries = 0;
    while (placed < region.crystals && tries++ < 4000) {
      const c = rng.int(Math.floor((i * REGION_W) / TILE) + 2, Math.floor(((i + 1) * REGION_W) / TILE) - 3);
      const r = rng.int(2, ROWS - 3);
      if (!free(c, r) || Math.hypot(c - startC, r - startR) < 9) continue;
      put('crystal', c, r);
      placed++;
    }
  });
  return world;
}

export function objectAt(world, c, r) {
  if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return null;
  return world.objects[r * COLS + c];
}

export function setObject(world, c, r, obj) {
  world.objects[r * COLS + c] = obj;
}

export function isSolidObject(obj) {
  return !!obj && SOLID.has(obj.type) && !obj.depleted;
}

function circleHitsRect(x, y, rad, rx, ry, rw, rh) {
  const nx = Math.max(rx, Math.min(x, rx + rw));
  const ny = Math.max(ry, Math.min(y, ry + rh));
  return (x - nx) ** 2 + (y - ny) ** 2 < rad * rad;
}

/** The solid object or fence a circle at (x,y) overlaps, or null. Solid objects use a box inset in their tile. */
export function circleBlocker(world, x, y, rad) {
  for (const f of world.fences) if (circleHitsRect(x, y, rad, f.x, f.y, f.w, f.h)) return { fence: true };
  const c0 = Math.floor((x - rad) / TILE);
  const c1 = Math.floor((x + rad) / TILE);
  const r0 = Math.floor((y - rad) / TILE);
  const r1 = Math.floor((y + rad) / TILE);
  for (let r = r0; r <= r1; r++)
    for (let c = c0; c <= c1; c++) {
      const o = objectAt(world, c, r);
      if (!isSolidObject(o)) continue;
      const inset = o.type === 'wall' ? 0 : 6;
      if (circleHitsRect(x, y, rad, c * TILE + inset, r * TILE + inset + 6, TILE - inset * 2, TILE - inset * 2 - 6)) return o;
    }
  return null;
}

/**
 * Moves a walker (x, y) by (dx, dy), one axis at a time, stopping at whatever blocks it.
 * Returns the object that blocked it (a structure it may attack), { fence: true }, or null.
 */
export function moveCircle(world, ent, dx, dy, rad) {
  let blocker = null;
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 6));
  for (let s = 0; s < steps; s++) {
    const nx = ent.x + dx / steps;
    const hitX = circleBlocker(world, nx, ent.y, rad);
    if (hitX) blocker = hitX;
    else ent.x = nx;
    const ny = ent.y + dy / steps;
    const hitY = circleBlocker(world, ent.x, ny, rad);
    if (hitY) blocker = hitY;
    else ent.y = ny;
  }
  return blocker;
}

/** Regrows trees and berry bushes that were harvested, never on top of the player. */
export function updateNodes(world, dt, player) {
  for (const o of world.objects) {
    if (!o) continue;
    if (o.flash > 0) o.flash -= dt;
    if (o.depleted && o.regrow > 0) {
      o.regrow -= dt;
      const cx = o.c * TILE + TILE / 2;
      const cy = o.r * TILE + TILE / 2;
      if (o.regrow <= 0 && Math.hypot(player.x - cx, player.y - cy) < TILE) o.regrow = 2;
      else if (o.regrow <= 0) {
        o.depleted = false;
        o.hp = o.maxHp;
      }
    }
  }
}
