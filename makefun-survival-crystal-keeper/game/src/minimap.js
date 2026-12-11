// The minimap: all three lands in miniature, with your camp (fires, walls, wards), the crystals left to find,
// and every creature within sensing range, so danger shows before it reaches the screen.

import { WORLD_W, WORLD_H, TILE, VIEW_W, VIEW_H } from './config.js';
import { darkness } from './daynight.js';
import { panel } from './hud.js';
import { drawText } from './font.js';

const SENSE = 900; // how far from the keeper creatures show on the map

function background(world, w, h) {
  if (world.minimapBg) return world.minimapBg;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = true;
  g.drawImage(world.background, 0, 0, w, h);
  world.minimapBg = c;
  return c;
}

export function drawMinimap(ctx, game, x, y, time) {
  const w = 224;
  const h = Math.round((w * WORLD_H) / WORLD_W);
  panel(ctx, x, y, w + 16, h + 30);
  drawText(ctx, 'MAP', x + 10, y + 8, { scale: 2, color: '#ffd34d' });
  drawText(ctx, 'HUNTERS', x + w + 4, y + 9, { align: 'right', color: '#ff6a7a' });
  drawText(ctx, 'CAMP', x + w - 30, y + 9, { align: 'right', color: '#ffb347' });
  drawText(ctx, 'CRYSTAL', x + w - 52, y + 9, { align: 'right', color: '#7dffb0' });
  const mx = x + 8;
  const my = y + 22;
  const sx = w / WORLD_W;
  const sy = h / WORLD_H;
  ctx.drawImage(background(game.world, w, h), mx, my);
  const dark = darkness(game.clock.hour);
  if (dark > 0) {
    ctx.fillStyle = `rgba(7, 8, 28, ${(dark * 0.55).toFixed(3)})`;
    ctx.fillRect(mx, my, w, h);
  }
  const dot = (wx, wy, size, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(mx + wx * sx - size / 2), Math.round(my + wy * sy - size / 2), size, size);
  };

  const cols = game.world.cols;
  game.world.objects.forEach((o, i) => {
    if (o && o.type === 'crystal') dot((i % cols) * TILE + 16, Math.floor(i / cols) * TILE + 16, 2, '#7dffb0');
  });
  for (const s of game.world.structures) {
    const wx = s.c * TILE + 16;
    const wy = s.r * TILE + 16;
    if (s.type === 'campfire') dot(wx, wy, 4, s.fuel > 0 ? '#ffb347' : '#6d6a75');
    else if (s.type === 'ward') dot(wx, wy, 3, '#9ff3ff');
    else dot(wx, wy, 2, '#c9a06a');
  }

  // the part of the world on screen
  ctx.strokeStyle = 'rgba(255, 246, 214, 0.55)';
  ctx.lineWidth = 1;
  ctx.strokeRect(Math.round(mx + game.cam.x * sx) + 0.5, Math.round(my + game.cam.y * sy) + 0.5, Math.round(VIEW_W * sx), Math.round(VIEW_H * sy));

  const p = game.player;
  for (const e of game.enemies) {
    if (Math.hypot(e.x - p.x, e.y - p.y) > SENSE) continue;
    if (e.type === 'alpha') dot(e.x, e.y, 6 + Math.round(Math.sin(time * 6)), '#ff2a4a');
    else dot(e.x, e.y, e.type === 'wisp' ? 2 : 3, e.type === 'wisp' ? '#c9b6ff' : '#ff6a7a');
  }
  if (Math.sin(time * 8) > -0.5) dot(p.x, p.y, 4, '#ffffff');
}
