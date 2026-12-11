// Light and dark (drawn in world view units, inside the zoomed layer): dusk's warm tint, then night's darkness cut away in stepped pixel rings around the keeper,
// campfires, crystal wards, crystals and wisps, with an additive glow on top.

import { VIEW_W as SCREEN_W, VIEW_H as SCREEN_H, TILE, CAMPFIRE, WARD } from './config.js';
import { darkness, goldenHour } from './daynight.js';

const LIGHT_SCALE = 2; // the darkness layer is half resolution, so its edges come out as chunky pixels
let layer = null;

function getLayer() {
  if (!layer) {
    layer = document.createElement('canvas');
    layer.width = SCREEN_W / LIGHT_SCALE;
    layer.height = SCREEN_H / LIGHT_SCALE;
  }
  return layer;
}

function cutLight(g, x, y, radius, strength = 1) {
  const sx = x / LIGHT_SCALE;
  const sy = y / LIGHT_SCALE;
  const r = radius / LIGHT_SCALE;
  if (sx < -r || sy < -r || sx > g.canvas.width + r || sy > g.canvas.height + r) return;
  const grad = g.createRadialGradient(sx, sy, 0, sx, sy, r);
  const a = (v) => `rgba(0,0,0,${(v * strength).toFixed(3)})`;
  grad.addColorStop(0, a(1));
  grad.addColorStop(0.55, a(1));
  grad.addColorStop(0.56, a(0.78));
  grad.addColorStop(0.72, a(0.78));
  grad.addColorStop(0.73, a(0.48));
  grad.addColorStop(0.86, a(0.48));
  grad.addColorStop(0.87, a(0.2));
  grad.addColorStop(1, a(0));
  g.fillStyle = grad;
  g.fillRect(sx - r, sy - r, r * 2, r * 2);
}

function glow(ctx, x, y, radius, color, alpha) {
  const grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
  grad.addColorStop(0, `rgba(${color},${alpha})`);
  grad.addColorStop(1, `rgba(${color},0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

/** Every light in view: { x, y, radius, color, glow } in screen space. */
export function collectLights(game, cam, time) {
  const lights = [];
  const flicker = Math.sin(time * 13) * 4 + Math.sin(time * 7.3) * 3;
  const p = game.player;
  lights.push({ x: p.x - cam.x, y: p.y - 20 - cam.y, radius: 96, color: '255,230,180', glow: 0.12 });
  for (const s of game.world.structures) {
    const x = s.c * TILE + TILE / 2 - cam.x;
    const y = s.r * TILE + TILE / 2 - cam.y;
    if (s.type === 'campfire' && s.fuel > 0) {
      const k = Math.min(1, s.fuel / 30);
      lights.push({ x, y, radius: CAMPFIRE.lightRadius * (0.6 + 0.4 * k) + flicker, color: '255,150,60', glow: 0.34 });
    }
    if (s.type === 'ward') lights.push({ x, y: y - 14, radius: WARD.lightRadius, color: '120,230,255', glow: 0.35 });
  }
  const c0 = Math.floor(cam.x / TILE) - 2;
  const c1 = Math.floor((cam.x + SCREEN_W) / TILE) + 2;
  const r0 = Math.floor(cam.y / TILE) - 2;
  const r1 = Math.floor((cam.y + SCREEN_H) / TILE) + 2;
  for (const o of visibleCrystals(game, c0, c1, r0, r1)) {
    lights.push({ x: o.c * TILE + TILE / 2 - cam.x, y: o.r * TILE + 4 - cam.y, radius: 56, color: '120,255,170', glow: 0.3 });
  }
  for (const e of game.enemies) if (e.type === 'wisp') lights.push({ x: e.x - cam.x, y: e.y - 10 - cam.y, radius: 44, color: '190,160,255', glow: 0.3 });
  return lights;
}

function visibleCrystals(game, c0, c1, r0, r1) {
  const out = [];
  const cols = game.world.cols;
  for (let r = Math.max(0, r0); r <= r1; r++)
    for (let c = Math.max(0, c0); c <= c1 && c < cols; c++) {
      const o = game.world.objects[r * cols + c];
      if (o && o.type === 'crystal') out.push(o);
    }
  return out;
}

export function drawLighting(ctx, game, cam, time) {
  const hour = game.clock.hour;
  const dark = darkness(hour);
  const gold = goldenHour(hour);
  if (gold > 0) {
    ctx.fillStyle = `rgba(255, 120, 50, ${(gold * 0.2).toFixed(3)})`;
    ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
  }
  if (dark <= 0.01) return;
  const lights = collectLights(game, cam, time);
  const g = getLayer().getContext('2d');
  g.globalCompositeOperation = 'source-over';
  g.clearRect(0, 0, layer.width, layer.height);
  g.fillStyle = `rgba(7, 8, 28, ${(dark * 0.9).toFixed(3)})`;
  g.fillRect(0, 0, layer.width, layer.height);
  g.globalCompositeOperation = 'destination-out';
  for (const l of lights) cutLight(g, l.x, l.y, l.radius);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(layer, 0, 0, SCREEN_W, SCREEN_H);
  ctx.globalCompositeOperation = 'lighter';
  for (const l of lights) glow(ctx, l.x, l.y, l.radius * 0.8, l.color, l.glow * dark);
  ctx.restore();
}
