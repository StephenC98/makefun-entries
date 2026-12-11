// Weather that follows the region: snow over the Frostfield, blowing sand over the Ember Dunes, falling ash
// over the Ashlands. It rises and falls on its own; a storm makes campfires burn their fuel faster.

import { SCREEN_W, SCREEN_H } from './config.js';
import { valueNoise } from './rng.js';
import { regionIndexAt } from './world.js';

const KINDS = [
  { name: 'SNOWSTORM', color: '#f4f8ff', vx: -30, vy: 70, size: 3, tint: 'rgba(200,220,255,' },
  { name: 'SANDSTORM', color: '#ffd9a0', vx: 260, vy: 30, size: 2, tint: 'rgba(230,150,80,' },
  { name: 'ASHFALL', color: '#bdb6c4', vx: 20, vy: 45, size: 3, tint: 'rgba(90,80,100,' },
];

export function createWeather(seed) {
  return { seed, time: 0, intensity: 0, storm: false, kind: 0, flakes: [], forced: null };
}

export function updateWeather(w, dt, game) {
  w.time += dt;
  w.kind = regionIndexAt(game.player.x);
  const n = valueNoise(w.time, 7, w.seed, 40, 2);
  const calmStart = Math.min(1, w.time / 120); // the first day starts with clear skies
  w.intensity = w.forced ?? Math.max(0, Math.min(1, (n - 0.45) * 3)) * calmStart;
  const wasStorm = w.storm;
  w.storm = w.intensity > 0.6;
  const kind = KINDS[w.kind];
  const target = Math.floor(w.intensity * 260);
  while (w.flakes.length < target) w.flakes.push({ x: Math.random() * SCREEN_W, y: Math.random() * SCREEN_H, z: 0.5 + Math.random() * 0.8 });
  if (w.flakes.length > target) w.flakes.length = target;
  for (const f of w.flakes) {
    f.x += (kind.vx + Math.sin(w.time * 2 + f.z * 9) * 20) * f.z * dt;
    f.y += kind.vy * f.z * dt;
    if (f.x < -10) f.x += SCREEN_W + 20;
    if (f.x > SCREEN_W + 10) f.x -= SCREEN_W + 20;
    if (f.y > SCREEN_H + 10) f.y -= SCREEN_H + 20;
  }
  if (w.storm && !wasStorm) return `A ${kind.name} ROLLS IN - FIRES BURN FASTER`;
  return null;
}

export function drawWeather(ctx, w) {
  if (w.intensity <= 0.02) return;
  const kind = KINDS[w.kind];
  ctx.fillStyle = `${kind.tint}${(w.intensity * 0.16).toFixed(3)})`;
  ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
  ctx.fillStyle = kind.color;
  for (const f of w.flakes) {
    const s = Math.max(1, Math.round(kind.size * f.z));
    if (w.kind === 1) ctx.fillRect(Math.round(f.x), Math.round(f.y), s * 3, 1 + (s > 1 ? 1 : 0));
    else ctx.fillRect(Math.round(f.x), Math.round(f.y), s, s);
  }
}

export function weatherName(w) {
  return KINDS[w.kind].name;
}
