// Heads-up display and full-screen cards: score, lives, wave, chain, power-up timers, IRONMAW's health bar,
// wave and warning banners, the title card with the fleet roster, pause and the game-over stats card.

import { VIEW, COLORS, PLAYER, POWERUPS, BOSS, ENEMY_TYPES } from './config.js';
import { drawLifeIcon, drawPowerupIcon, drawEnemy } from './sprites.js';
import { multiplier, accuracy } from './state.js';
import { activePowerups } from './powerups.js';
import { bossPhaseIndex } from './boss.js';

const { width: W, height: H } = VIEW;
const FONT = 'Impact, "Arial Black", "Segoe UI Black", sans-serif';

function label(g, text, x, y, size, color, align = 'center', stroke = 5) {
  g.font = `900 ${size}px ${FONT}`;
  g.textAlign = align;
  g.textBaseline = 'alphabetic';
  g.lineJoin = 'round';
  g.lineWidth = stroke;
  g.strokeStyle = 'rgba(5,2,15,0.9)';
  g.strokeText(text, x, y);
  g.fillStyle = color;
  g.fillText(text, x, y);
}

function glowLabel(g, text, x, y, size, color, glow) {
  g.save();
  g.shadowColor = glow;
  g.shadowBlur = 24;
  label(g, text, x, y, size, color, 'center', 8);
  g.restore();
}

function panel(g, x, y, w, h, edge) {
  g.fillStyle = 'rgba(6,3,18,0.72)';
  g.fillRect(x, y, w, h);
  g.strokeStyle = edge;
  g.lineWidth = 2;
  g.strokeRect(x + 1, y + 1, w - 2, h - 2);
}

export function drawHud(g, world) {
  const bar = g.createLinearGradient(0, 0, 0, 74);
  bar.addColorStop(0, 'rgba(4,2,14,0.9)');
  bar.addColorStop(1, 'rgba(4,2,14,0)');
  g.fillStyle = bar;
  g.fillRect(0, 0, W, 74);

  // Wave number, top left.
  label(g, 'WAVE', 18, 22, 16, '#9fe9ff', 'left', 4);
  label(g, String(world.wave).padStart(2, '0'), 18, 62, 44, COLORS.hudAccent, 'left', 7);

  // Score, top centre, with the chain multiplier beside it.
  label(g, 'SCORE', W / 2, 20, 16, '#9fe9ff', 'center', 4);
  glowLabel(g, String(world.score).padStart(7, '0'), W / 2, 62, 46, '#ffffff', '#ff4fd8');
  const mult = multiplier(world);
  if (mult > 1) label(g, `x${mult} CHAIN`, W / 2 + 150, 56, 24, mult >= 6 ? '#ff6bd5' : '#ffe14d', 'left', 5);
  label(g, `HI ${String(Math.max(world.best, world.score)).padStart(7, '0')}`, W / 2 - 150, 56, 18, '#9fe9ff', 'right', 4);

  // Lives, top right corner, as gunboat icons.
  label(g, 'LIVES', W - 18, 22, 16, '#9fe9ff', 'right', 4);
  const shown = Math.max(world.lives, PLAYER.startLives);
  for (let i = 0; i < shown; i++) drawLifeIcon(g, W - 36 - i * 40, 48, i < world.lives);

  drawShoreBar(g, world);
  if (world.boss) drawBossBar(g, world.boss);
}

// Bottom strip: salvo charges and the timed power-ups with their remaining time.
function drawShoreBar(g, world) {
  label(g, 'SALVO', 18, H - 7, 15, '#9fe9ff', 'left', 4);
  for (let i = 0; i < PLAYER.maxSalvos; i++) {
    g.fillStyle = i < world.salvos ? COLORS.hudAccent : 'rgba(255,255,255,0.15)';
    g.beginPath();
    g.arc(84 + i * 20, H - 12, 6.5, 0, Math.PI * 2);
    g.fill();
  }
  let x = 160;
  for (const a of activePowerups(world)) {
    const info = POWERUPS[a.kind];
    drawPowerupIcon(g, a.kind, x + 9, H - 13, 10);
    label(g, info.label, x + 24, H - 7, 14, info.color, 'left', 4);
    const w = g.measureText(info.label).width;
    g.fillStyle = 'rgba(255,255,255,0.15)';
    g.fillRect(x + 24, H - 4, w, 3);
    g.fillStyle = info.color;
    g.fillRect(x + 24, H - 4, w * a.share, 3);
    x += w + 46;
  }
  label(g, 'A/D MOVE  MOUSE AIM  CLICK FIRE  RIGHT-CLICK SALVO', W - 14, H - 7, 12, 'rgba(200,240,255,0.55)', 'right', 3);
}

function drawBossBar(g, boss) {
  const w = 560;
  const x = W / 2 - w / 2;
  const y = 84;
  const phase = BOSS.phases[bossPhaseIndex(boss)];
  panel(g, x - 10, y - 8, w + 20, 52, '#ff2f5e');
  g.fillStyle = 'rgba(255,255,255,0.1)';
  g.fillRect(x, y, w, 14);
  const share = Math.max(0, boss.hp / boss.maxHp);
  const fill = g.createLinearGradient(x, 0, x + w, 0);
  fill.addColorStop(0, '#ff2f5e');
  fill.addColorStop(1, phase.color);
  g.fillStyle = fill;
  g.fillRect(x, y, w * share, 14);
  g.fillStyle = '#ffffff';
  for (const p of BOSS.phases.slice(1)) g.fillRect(x + w * p.from - 1, y - 3, 3, 20);
  label(g, 'IRONMAW', x, y + 38, 20, '#ffffff', 'left', 4);
  label(g, boss.intro > 0 ? 'APPROACHING' : `PHASE ${bossPhaseIndex(boss) + 1}: ${phase.name}`, x + w, y + 38, 18, phase.color, 'right', 4);
}

export function drawBanner(g, world) {
  const b = world.banner;
  if (!b) return;
  const k = b.life / b.max;
  const appear = Math.min(1, (1 - k) * 8);
  const fade = Math.min(1, k * 4);
  const y = H * 0.44;
  g.save();
  g.globalAlpha = fade;
  g.fillStyle = 'rgba(5,2,15,0.6)';
  g.fillRect(0, y - 62, W * appear, 104);
  if (b.warning) hazardStripes(g, y, world.t);
  else {
    g.fillStyle = b.color;
    g.fillRect(0, y - 62, W * appear, 4);
    g.fillRect(W - W * appear, y + 38, W * appear, 4);
  }
  const pulse = b.warning ? 1 + Math.sin(world.t * 12) * 0.04 : 1;
  const scale = (1 + (1 - appear) * 0.6) * pulse;
  g.translate(W / 2, y);
  g.scale(scale, scale);
  glowLabel(g, b.text, 0, 4, 64, b.color, b.color);
  label(g, b.sub, 0, 34, 24, '#ffffff', 'center', 5);
  g.restore();
}

function hazardStripes(g, y, t) {
  for (const sy of [y - 70, y + 38]) {
    g.save();
    g.beginPath();
    g.rect(0, sy, W, 14);
    g.clip();
    g.fillStyle = '#1a0006';
    g.fillRect(0, sy, W, 14);
    g.fillStyle = '#ff2f5e';
    const shift = (t * 60) % 40;
    for (let x = -40; x < W + 40; x += 40) {
      g.beginPath();
      g.moveTo(x + shift, sy + 14);
      g.lineTo(x + shift + 20, sy + 14);
      g.lineTo(x + shift + 34, sy);
      g.lineTo(x + shift + 14, sy);
      g.closePath();
      g.fill();
    }
    g.restore();
  }
}

const ROSTER = ['skiff', 'gunboat', 'sub', 'destroyer', 'bomber'];
const ROSTER_SCALE = { skiff: 0.55, gunboat: 0.42, sub: 0.4, destroyer: 0.36, bomber: 0.42 };

export function drawTitle(g, world, t) {
  g.fillStyle = 'rgba(4,2,14,0.5)';
  g.fillRect(0, 0, W, H);
  const bob = Math.sin(t * 2) * 4;
  g.save();
  g.translate(W / 2, 130 + bob);
  g.rotate(-0.03);
  glowLabel(g, 'TIDEFIRE', 0, 0, 116, '#ffe14d', '#ff4f6d');
  g.restore();
  label(g, 'A   S E A   B A T T L E   W A V E   S H O O T E R', W / 2, 172, 18, '#7ef9ff', 'center', 4);

  // Controls, left panel.
  panel(g, 40, 196, 400, 196, 'rgba(126,249,255,0.6)');
  label(g, 'CONTROLS', 60, 226, 20, '#7ef9ff', 'left', 4);
  const lines = [
    ['A / D  or  ARROWS', 'steer'],
    ['MOUSE', 'aim the cannon'],
    ['CLICK  or  SPACE', 'fire'],
    ['RIGHT-CLICK / SHIFT', 'tidal salvo'],
    ['P   /   M', 'pause / mute'],
  ];
  lines.forEach(([k, v], i) => {
    label(g, k, 60, 260 + i * 28, 18, '#ffffff', 'left', 4);
    label(g, v, 420, 260 + i * 28, 17, '#9fe9ff', 'right', 4);
  });

  // The enemy fleet, right panel: each design with its points.
  panel(g, 470, 196, 450, 196, 'rgba(255,59,59,0.7)');
  label(g, 'THE ENEMY FLEET', 490, 226, 20, '#ff7a7a', 'left', 4);
  ROSTER.forEach((type, i) => {
    const def = ENEMY_TYPES[type];
    const y = 260 + i * 28;
    drawEnemy(g, { type, def, x: 540, y: y + 2, scale: ROSTER_SCALE[type], dir: 1, flash: 0, bobPhase: 0, surface: 1, elite: false, hp: 1, maxHp: 1 }, 0);
    label(g, def.label, 600, y, 17, '#ffffff', 'left', 4);
    label(g, `${def.points} PTS`, 900, y, 17, '#ffe14d', 'right', 4);
  });

  // Power-ups strip.
  panel(g, 40, 404, 880, 62, 'rgba(255,224,77,0.6)');
  // Laid out by measured width so the five names sit evenly across the strip.
  const kinds = Object.keys(POWERUPS);
  g.font = `900 16px ${FONT}`;
  const widths = kinds.map((k) => g.measureText(POWERUPS[k].label).width + 30);
  const gap = (840 - widths.reduce((a, b) => a + b, 0)) / (kinds.length - 1);
  let px = 60;
  kinds.forEach((kind, i) => {
    drawPowerupIcon(g, kind, px + 10, 435, 13);
    label(g, POWERUPS[kind].label, px + 28, 442, 16, POWERUPS[kind].color, 'left', 4);
    px += widths[i] + gap;
  });

  label(g, 'Chain hits up to x8  ·  far ships pay double  ·  graze shells for bonus  ·  IRONMAW every 5th wave', W / 2, 492, 16, '#ffb3e6', 'center', 4);
  if (Math.floor(t * 2.2) % 2 === 0) glowLabel(g, 'CLICK OR PRESS SPACE TO SAIL', W / 2, 540, 32, '#ffffff', '#2ff3ff');
  if (world.best > 0) label(g, `HI SCORE ${String(world.best).padStart(7, '0')}`, W / 2, 580, 20, '#ffe14d', 'center', 4);
}

function grade(score) {
  if (score >= 250000) return ['S', '#ff4fd8'];
  if (score >= 150000) return ['A', '#ffe14d'];
  if (score >= 80000) return ['B', '#7ef9ff'];
  if (score >= 30000) return ['C', '#5dff7a'];
  return ['D', '#ffffff'];
}

export function drawGameOver(g, world, t) {
  const k = Math.min(1, (world.overT || 0) * 2);
  g.fillStyle = `rgba(20,0,10,${0.66 * k})`;
  g.fillRect(0, 0, W, H);
  g.save();
  g.globalAlpha = k;
  glowLabel(g, 'FLEET LOST', W / 2, 160, 100, '#ff2f5e', '#ff2f5e');
  label(g, `SUNK BY ${world.deathReason}`, W / 2, 196, 20, '#ff9db0', 'center', 4);

  panel(g, 170, 214, 620, 250, 'rgba(255,79,216,0.7)');
  label(g, 'FINAL SCORE', W / 2 - 60, 248, 22, '#9fe9ff', 'center', 4);
  glowLabel(g, String(world.score).padStart(7, '0'), W / 2 - 60, 318, 72, '#ffffff', '#ff4fd8');
  const [letter, color] = grade(world.score);
  label(g, 'RANK', 690, 248, 20, '#9fe9ff', 'center', 4);
  glowLabel(g, letter, 690, 326, 84, color, color);
  if (world.isNewBest) glowLabel(g, 'NEW HIGH SCORE!', W / 2 - 60, 352, 26, '#ffe14d', '#ffe14d');
  else label(g, `HI SCORE ${String(world.best).padStart(7, '0')}`, W / 2 - 60, 352, 20, '#ffe14d', 'center', 4);

  const s = world.stats;
  const stats = [
    ['WAVE', world.wave],
    ['SHIPS SUNK', s.kills],
    ['BOSSES', s.bossesSunk],
    ['BEST CHAIN', s.bestChain],
    ['ACCURACY', `${accuracy(world)}%`],
    ['GRAZES', s.grazes],
  ];
  stats.forEach(([name, value], i) => {
    const x = 200 + (i % 3) * 200;
    const y = 398 + Math.floor(i / 3) * 44;
    label(g, name, x, y, 16, '#9fe9ff', 'left', 4);
    label(g, String(value), x + 170, y, 24, '#ffffff', 'right', 5);
  });
  if (Math.floor(t * 2.2) % 2 === 0) glowLabel(g, 'CLICK OR PRESS SPACE TO SAIL AGAIN', W / 2, 520, 30, '#ffffff', '#2ff3ff');
  g.restore();
}

export function drawPause(g) {
  g.fillStyle = 'rgba(4,2,14,0.6)';
  g.fillRect(0, 0, W, H);
  glowLabel(g, 'PAUSED', W / 2, H / 2, 72, '#ffffff', '#2ff3ff');
  label(g, 'P or ESC to resume   M to mute', W / 2, H / 2 + 40, 18, '#9fe9ff', 'center', 4);
}
