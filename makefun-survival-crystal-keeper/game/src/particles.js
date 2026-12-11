// Short-lived effects in world space: chips and sparks, floating "+2 WOOD" text, blade slashes and zap bolts.

import { drawText } from './font.js';

export function createEffects() {
  return { bits: [], texts: [], slashes: [], bolts: [], flyers: [], bump: [0, 0, 0, 0, 0], shake: 0 };
}

/** A picked-up item's icon flying in screen space from where it was gathered into its satchel slot. */
export function flyToSlot(fx, icon, sx, sy, slot, tx, ty, count) {
  for (let i = 0; i < Math.min(count, 4); i++) {
    fx.flyers.push({ icon, sx: sx + i * 6, sy: sy - i * 4, tx, ty, slot, t: -i * 0.06, dur: 0.55 });
  }
}

export function burst(fx, x, y, color, n = 8, speed = 90, rng = Math.random) {
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2;
    const s = speed * (0.4 + rng() * 0.8);
    fx.bits.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, life: 0.4 + rng() * 0.4, max: 0.8, color, size: rng() < 0.5 ? 2 : 4 });
  }
}

export function floatText(fx, x, y, text, color = '#fff6d6') {
  fx.texts.push({ x, y, text, color, life: 1.1 });
}

export function slash(fx, x, y, angle, color = '#ffffff') {
  fx.slashes.push({ x, y, angle, life: 0.16, color });
}

export function bolt(fx, x0, y0, x1, y1) {
  fx.bolts.push({ x0, y0, x1, y1, life: 0.18 });
}

export function updateEffects(fx, dt) {
  for (const b of fx.bits) {
    b.life -= dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.vy += 260 * dt;
    b.vx *= 0.96;
  }
  fx.bits = fx.bits.filter((b) => b.life > 0);
  for (const t of fx.texts) {
    t.life -= dt;
    t.y -= 28 * dt;
  }
  fx.texts = fx.texts.filter((t) => t.life > 0);
  for (const s of fx.slashes) s.life -= dt;
  fx.slashes = fx.slashes.filter((s) => s.life > 0);
  for (const b of fx.bolts) b.life -= dt;
  fx.bolts = fx.bolts.filter((b) => b.life > 0);
  for (const f of fx.flyers) {
    f.t += dt;
    if (f.t >= f.dur) fx.bump[f.slot] = 0.22;
  }
  fx.flyers = fx.flyers.filter((f) => f.t < f.dur);
  fx.bump = fx.bump.map((b) => Math.max(0, b - dt));
  fx.shake = Math.max(0, fx.shake - dt * 30);
}

/** Draws the flying pickups on the HUD layer (screen space): an arc that speeds up into the slot. */
export function drawFlyers(ctx, fx) {
  for (const f of fx.flyers) {
    if (f.t < 0) continue;
    const k = f.t / f.dur;
    const e = k * k;
    const x = f.sx + (f.tx - f.sx) * e;
    const y = f.sy + (f.ty - f.sy) * e - Math.sin(k * Math.PI) * 90;
    const size = 32 - k * 8;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(f.icon, Math.round(x - size / 2), Math.round(y - size / 2), size, size);
  }
}

export function drawEffects(ctx, fx, cam) {
  for (const b of fx.bits) {
    ctx.globalAlpha = Math.min(1, b.life / 0.3);
    ctx.fillStyle = b.color;
    ctx.fillRect(Math.round(b.x - cam.x), Math.round(b.y - cam.y), b.size, b.size);
  }
  ctx.globalAlpha = 1;
  for (const s of fx.slashes) {
    const k = s.life / 0.16;
    ctx.strokeStyle = s.color;
    ctx.globalAlpha = k;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(s.x - cam.x, s.y - cam.y, 34, s.angle - 1.0 + (1 - k) * 0.6, s.angle + 0.6 + (1 - k) * 0.6);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (const b of fx.bolts) {
    ctx.strokeStyle = '#bff8ff';
    ctx.lineWidth = 3;
    ctx.globalAlpha = b.life / 0.18;
    ctx.beginPath();
    const n = 6;
    ctx.moveTo(b.x0 - cam.x, b.y0 - cam.y);
    for (let i = 1; i < n; i++) {
      const t = i / n;
      ctx.lineTo(b.x0 + (b.x1 - b.x0) * t - cam.x + (Math.random() - 0.5) * 14, b.y0 + (b.y1 - b.y0) * t - cam.y + (Math.random() - 0.5) * 14);
    }
    ctx.lineTo(b.x1 - cam.x, b.y1 - cam.y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (const t of fx.texts) {
    ctx.globalAlpha = Math.min(1, t.life / 0.4);
    drawText(ctx, t.text, t.x - cam.x, t.y - cam.y, { color: t.color, scale: 2, align: 'center' });
  }
  ctx.globalAlpha = 1;
}
