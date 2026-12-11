// The heads-up display, in the same pixel art as the world: labelled health and hunger bars, the day clock
// with a countdown to nightfall or dawn, the score, the crafting panel (what each slot builds and costs),
// the five-slot satchel, banner messages, flying pickups and arrows toward unseen threats.

import { SCREEN_W, SCREEN_H, ZOOM, PLAYER, ITEMS, BUILDS, FOOD, REGIONS } from './config.js';
import { SPRITES } from './sprites.js';
import { drawText, textWidth } from './font.js';
import { formatClock, isNight, secondsUntil, darkness } from './daynight.js';
import { blade, nextBlade, costText, canAfford } from './inventory.js';
import { regionIndexAt } from './world.js';
import { weatherName } from './weather.js';
import { drawFlyers } from './particles.js';
import { drawMinimap } from './minimap.js';

const SLOT = 64;
const SLOT_GAP = 8;
const SATCHEL_W = ITEMS.length * SLOT + (ITEMS.length - 1) * SLOT_GAP;
const SATCHEL_X = Math.round(SCREEN_W / 2 - SATCHEL_W / 2);
const SATCHEL_Y = SCREEN_H - SLOT - 14;

export function slotCenter(i) {
  return { x: SATCHEL_X + i * (SLOT + SLOT_GAP) + SLOT / 2, y: SATCHEL_Y + SLOT / 2 };
}

export function panel(ctx, x, y, w, h, { fill = 'rgba(26, 18, 36, 0.86)', edge = '#5a4470', light = '#8a6aa8' } = {}) {
  ctx.fillStyle = '#0e0a14';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = edge;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
  ctx.fillStyle = light;
  ctx.fillRect(x + 2, y + 2, w - 4, 2);
}

function icon(ctx, img, x, y, w, h = w) {
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function statBar(ctx, x, y, w, frac, color, dark, label, value) {
  const h = 22;
  ctx.fillStyle = '#0e0a14';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = dark;
  ctx.fillRect(x, y, w, h);
  const fw = Math.round(w * Math.max(0, Math.min(1, frac)));
  ctx.fillStyle = color;
  ctx.fillRect(x, y, fw, h);
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.fillRect(x, y, fw, 4);
  ctx.fillStyle = 'rgba(14,10,20,0.3)';
  for (let i = 1; i < 10; i++) ctx.fillRect(x + Math.round((w * i) / 10), y, 2, h);
  drawText(ctx, label, x + 6, y + 6, { scale: 2, color: '#fff6d6' });
  drawText(ctx, value, x + w - 6, y + 6, { scale: 2, align: 'right', color: '#fff6d6' });
}

function bladeIcon(level) {
  return SPRITES.icons[['club', 'stoneBlade', 'crystalBlade'][level]];
}

/** One recipe line per satchel slot: what a right click with that slot makes, and what it costs. */
function recipes(game) {
  const inv = game.inv;
  const next = nextBlade(inv);
  return [
    { art: SPRITES.wall, aw: 20, ah: 25, name: 'WALL', cost: BUILDS.wall.cost, ok: canAfford(inv, BUILDS.wall.cost) },
    { art: SPRITES.campfire, aw: 27, ah: 18, name: 'CAMPFIRE', cost: BUILDS.campfire.cost, ok: canAfford(inv, BUILDS.campfire.cost), flame: true },
    { art: SPRITES.icons.berry, aw: 24, ah: 24, name: 'EAT', note: `+${FOOD.berryHunger} FOOD`, ok: inv.counts.berry > 0 },
    { art: SPRITES.ward, aw: 13, ah: 28, name: 'WARD', cost: BUILDS.ward.cost, ok: canAfford(inv, BUILDS.ward.cost) },
    next
      ? { art: bladeIcon(inv.bladeLevel + 1), aw: 24, ah: 24, name: next.label.split(' ')[0] + ' BLADE', cost: next.cost, ok: canAfford(inv, next.cost) }
      : { art: bladeIcon(inv.bladeLevel), aw: 24, ah: 24, name: 'BLADE', note: 'MASTERED', ok: true },
  ];
}

function drawCraftPanel(ctx, game, time) {
  const w = 268;
  const rowH = 34;
  const x = SCREEN_W - w - 12;
  const y = SCREEN_H - 5 * rowH - 50;
  panel(ctx, x, y, w, 5 * rowH + 38);
  drawText(ctx, 'CRAFT', x + 12, y + 10, { scale: 3, color: '#ffd34d' });
  drawText(ctx, 'SLOT + RIGHT CLICK', x + w - 12, y + 14, { scale: 1, align: 'right', color: '#b8a8c8' });
  recipes(game).forEach((r, i) => {
    const ry = y + 34 + i * rowH;
    const selected = game.inv.selected === i;
    if (selected) {
      ctx.fillStyle = 'rgba(255, 211, 77, 0.18)';
      ctx.fillRect(x + 6, ry - 2, w - 12, rowH - 2);
      ctx.fillStyle = '#ffd34d';
      ctx.fillRect(x + 6, ry - 2, 3, rowH - 2);
    }
    drawText(ctx, String(i + 1), x + 16, ry + 10, { scale: 2, color: selected ? '#ffd34d' : '#8e7aa6' });
    ctx.globalAlpha = r.ok ? 1 : 0.45;
    icon(ctx, r.art, x + 44 - r.aw / 2, ry + 15 - r.ah / 2, r.aw, r.ah);
    if (r.flame) icon(ctx, SPRITES.flames[Math.floor(time * 9) % 3], x + 39, ry - 2, 10, 14);
    ctx.globalAlpha = 1;
    drawText(ctx, r.name, x + 64, ry + 10, { scale: 2, color: r.ok ? '#fff6d6' : '#8e7aa6' });
    let cx = x + w - 12;
    if (r.note) {
      drawText(ctx, r.note, cx, ry + 10, { scale: 2, align: 'right', color: r.ok ? '#ffd38a' : '#8e7aa6' });
      return;
    }
    for (const [id, n] of Object.entries(r.cost).reverse()) {
      const have = game.inv.counts[id] >= n;
      drawText(ctx, String(n), cx, ry + 10, { scale: 2, align: 'right', color: have ? '#7dffb0' : '#ff8aa0' });
      cx -= 10 + 18;
      icon(ctx, SPRITES.icons[id], cx, ry + 6, 18);
      cx -= 8;
    }
  });
}

function slotAction(game) {
  const inv = game.inv;
  switch (ITEMS[inv.selected].id) {
    case 'wood':
      return { text: 'RIGHT CLICK TO BUILD A WALL', ok: canAfford(inv, BUILDS.wall.cost) };
    case 'stone':
      return { text: 'RIGHT CLICK TO BUILD A CAMPFIRE', ok: canAfford(inv, BUILDS.campfire.cost) };
    case 'berry':
      return { text: 'RIGHT CLICK TO EAT', ok: inv.counts.berry > 0 };
    case 'crystal':
      return { text: 'RIGHT CLICK TO BUILD A WARD', ok: canAfford(inv, BUILDS.ward.cost) };
    default: {
      const next = nextBlade(inv);
      if (!next) return { text: `${blade(inv).label} - MASTERED`, ok: true };
      return { text: `RIGHT CLICK TO FORGE ${next.label}`, ok: canAfford(inv, next.cost) };
    }
  }
}

function drawSatchel(ctx, game) {
  panel(ctx, SATCHEL_X - 10, SATCHEL_Y - 10, SATCHEL_W + 20, SLOT + 20, { fill: 'rgba(26, 18, 36, 0.8)' });
  ITEMS.forEach((item, i) => {
    const x = SATCHEL_X + i * (SLOT + SLOT_GAP);
    const selected = game.inv.selected === i;
    const y = SATCHEL_Y - (selected ? 5 : 0);
    ctx.fillStyle = selected ? '#ffd34d' : '#3a2b45';
    ctx.fillRect(x, y, SLOT, SLOT);
    ctx.fillStyle = selected ? '#4a3560' : '#21182c';
    ctx.fillRect(x + 3, y + 3, SLOT - 6, SLOT - 6);
    const img = item.id === 'blade' ? bladeIcon(game.inv.bladeLevel) : SPRITES.icons[item.id];
    const count = item.id === 'blade' ? null : game.inv.counts[item.id];
    const bump = game.fx.bump[i] > 0 ? Math.sin((game.fx.bump[i] / 0.22) * Math.PI) * 8 : 0;
    if (count === 0) ctx.globalAlpha = 0.35;
    icon(ctx, img, x + 10 - bump / 2, y + 10 - bump / 2, 44 + bump);
    ctx.globalAlpha = 1;
    drawText(ctx, String(i + 1), x + 6, y + 5, { scale: 2, color: selected ? '#ffd34d' : '#b8a8c8' });
    if (count !== null) drawText(ctx, String(count), x + SLOT - 5, y + SLOT - 20, { scale: 3, align: 'right', color: '#fff6d6' });
    else drawText(ctx, `LV${game.inv.bladeLevel + 1}`, x + SLOT - 5, y + SLOT - 16, { scale: 2, align: 'right', color: '#bff8ff' });
  });
  const action = slotAction(game);
  drawText(ctx, `${ITEMS[game.inv.selected].name}: ${action.text}`, SCREEN_W / 2, SATCHEL_Y - 34, { scale: 2, align: 'center', color: action.ok ? '#fff6d6' : '#ff9aa8' });
}

function drawThreatArrows(ctx, game, cam, time) {
  for (const e of game.enemies) {
    const x = (e.x - cam.x) * ZOOM;
    const y = (e.y - 20 - cam.y) * ZOOM;
    if (x > 0 && y > 0 && x < SCREEN_W && y < SCREEN_H) continue;
    const dist = Math.hypot(e.x - game.player.x, e.y - game.player.y);
    if (dist > 900) continue;
    const cx = SCREEN_W / 2;
    const cy = SCREEN_H / 2;
    const a = Math.atan2(y - cy, x - cx);
    const ex = Math.max(28, Math.min(SCREEN_W - 28, cx + Math.cos(a) * 1000));
    const ey = Math.max(104, Math.min(SCREEN_H - 110, cy + Math.sin(a) * 1000));
    const k = e.type === 'alpha' ? 1.7 : 1;
    ctx.save();
    ctx.translate(Math.round(ex), Math.round(ey));
    ctx.rotate(a);
    ctx.scale(k, k);
    ctx.globalAlpha = (0.6 + Math.sin(time * 8) * 0.3) * (1 - Math.min(0.6, dist / 1500));
    ctx.fillStyle = e.type === 'wisp' ? '#c9b6ff' : '#ff4a6a';
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(-8, -10);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-8, 10);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function countdown(game) {
  const h = game.clock.hour;
  const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  if (h >= 6 && h < 20.5) {
    const s = secondsUntil(h, 20.5);
    return { text: `NIGHT IN ${fmt(s)}`, color: s < 30 ? '#ff6a6a' : '#ffcf6b', urgent: s < 30 };
  }
  return { text: `DAWN IN ${fmt(secondsUntil(h, 6))}`, color: '#a8c8ff', urgent: false };
}

export function drawHud(ctx, game, cam, time) {
  const p = game.player;
  // health and hunger
  panel(ctx, 12, 12, 316, 118);
  icon(ctx, SPRITES.icons.heart, 22, 22, 26);
  statBar(ctx, 58, 24, 258, p.health / PLAYER.maxHealth, p.health < 30 ? '#ff4a5a' : '#e8334f', '#4a1a26', 'HEALTH', `${Math.ceil(p.health)}`);
  icon(ctx, SPRITES.icons.food, 22, 58, 26);
  statBar(ctx, 58, 60, 258, p.hunger / PLAYER.maxHunger, p.hunger < 25 ? '#ffb347' : '#e88a2a', '#4a2c14', 'HUNGER', `${Math.ceil(p.hunger)}`);
  icon(ctx, SPRITES.icons.warmth, 22, 92, 26);
  statBar(ctx, 58, 94, 258, p.warmth / PLAYER.maxWarmth, p.warmth < 25 ? '#9fe0ff' : '#ffb347', '#1c2a44', 'WARMTH', `${Math.ceil(p.warmth)}`);
  drawMinimap(ctx, game, 12, 146, time);

  // clock, countdown, score
  const night = isNight(game.clock.hour);
  panel(ctx, SCREEN_W - 280, 12, 268, 104);
  icon(ctx, night ? SPRITES.icons.moon : SPRITES.icons.sun, SCREEN_W - 270, 22, 30);
  drawText(ctx, `DAY ${game.clock.day}`, SCREEN_W - 230, 24, { scale: 4, color: night ? '#c8d4ff' : '#ffd34d' });
  drawText(ctx, formatClock(game.clock.hour), SCREEN_W - 22, 24, { scale: 4, align: 'right', color: '#fff6d6' });
  const cd = countdown(game);
  if (!cd.urgent || Math.sin(time * 8) > -0.3) drawText(ctx, cd.text, SCREEN_W - 270, 60, { scale: 2, color: cd.color });
  // sky bar: how far through the day and night we are
  const dark = darkness(game.clock.hour);
  ctx.fillStyle = '#0e0a14';
  ctx.fillRect(SCREEN_W - 104, 60, 82, 10);
  ctx.fillStyle = `rgb(${Math.round(255 - dark * 200)}, ${Math.round(211 - dark * 160)}, ${Math.round(77 + dark * 60)})`;
  ctx.fillRect(SCREEN_W - 102, 62, Math.round(78 * (game.clock.hour / 24)), 6);
  drawText(ctx, `SCORE ${Math.floor(game.stats.score)}`, SCREEN_W - 270, 88, { scale: 2, color: '#fff6d6' });
  icon(ctx, SPRITES.icons.crystal, SCREEN_W - 104, 84, 18);
  drawText(ctx, `${game.stats.crystals}`, SCREEN_W - 84, 88, { scale: 2, color: '#7dffb0' });
  icon(ctx, SPRITES.icons.skull, SCREEN_W - 58, 84, 18);
  drawText(ctx, `${game.stats.kills}`, SCREEN_W - 38, 88, { scale: 2, color: '#ffb3c0' });

  // where you are and how you fare, bottom left
  const lines = [{ text: REGIONS[regionIndexAt(p.x)].name + (game.weather.storm ? ` - ${weatherName(game.weather)}` : ''), color: '#d8c8e8' }];
  if (p.byFire) lines.push({ text: 'WARM BY THE FIRE +HP', color: '#ffcf6b' });
  if (p.hunger <= 0) lines.push({ text: 'STARVING! EAT BERRIES', color: '#ff6a6a' });
  if (p.warmth <= 0) lines.push({ text: 'FREEZING! GET TO A FIRE', color: '#9fe0ff' });
  lines.forEach((l, i) => drawText(ctx, l.text, 16, SCREEN_H - 30 - (lines.length - 1 - i) * 20, { scale: 2, color: l.color }));

  drawThreatArrows(ctx, game, cam, time);
  drawCraftPanel(ctx, game, time);
  drawSatchel(ctx, game);
  drawFlyers(ctx, game.fx);

  // banners
  game.toasts.forEach((t, i) => {
    ctx.globalAlpha = Math.min(1, t.life / 0.5);
    // big when it fits between the side panels, smaller when the message is long
    const scale = textWidth(t.text, 3) <= 430 ? 3 : 2;
    drawText(ctx, t.text, SCREEN_W / 2, 140 + i * 28, { scale, align: 'center', color: t.color });
  });
  ctx.globalAlpha = 1;

  // frost creeping in at the edges when cold
  if (p.warmth < 30) {
    const a = 0.35 * (1 - p.warmth / 30);
    const g = ctx.createRadialGradient(SCREEN_W / 2, SCREEN_H / 2, SCREEN_H * 0.45, SCREEN_W / 2, SCREEN_H / 2, SCREEN_W * 0.62);
    g.addColorStop(0, 'rgba(160, 220, 255, 0)');
    g.addColorStop(1, `rgba(190, 235, 255, ${a.toFixed(3)})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
  }

  // a red edge when badly hurt
  if (p.health < 30) {
    const a = (0.25 + Math.sin(time * 6) * 0.1) * (1 - p.health / 30);
    ctx.fillStyle = `rgba(200, 20, 40, ${a.toFixed(3)})`;
    ctx.fillRect(0, 0, SCREEN_W, 10);
    ctx.fillRect(0, SCREEN_H - 10, SCREEN_W, 10);
    ctx.fillRect(0, 0, 10, SCREEN_H);
    ctx.fillRect(SCREEN_W - 10, 0, 10, SCREEN_H);
  }
}
