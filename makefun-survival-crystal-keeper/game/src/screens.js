// The title screen, the pause card and the Game Over screen with its score and Play Again button.

import { SCREEN_W, SCREEN_H, FRAME } from './config.js';
import { ART } from './assets.js';
import { drawText } from './font.js';
import { panel } from './hud.js';

export const PLAY_AGAIN = { x: SCREEN_W / 2 - 130, y: 452, w: 260, h: 56 };
export const START_BUTTON = { x: SCREEN_W / 2 - 150, y: 470, w: 300, h: 56 };

export function inside(rect, x, y) {
  return x >= rect.x && y >= rect.y && x <= rect.x + rect.w && y <= rect.y + rect.h;
}

function button(ctx, rect, label, hover, time) {
  const lift = hover ? 2 : 0;
  panel(ctx, rect.x, rect.y - lift, rect.w, rect.h, {
    fill: hover ? '#3f8f5a' : '#2c6a42',
    edge: hover ? '#ffd34d' : '#7dffb0',
    light: '#b8ffd2',
  });
  drawText(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2 - 9 - lift, { scale: 4, align: 'center', color: '#fff6d6' });
  if (!hover && Math.sin(time * 4) > 0) {
    ctx.fillStyle = '#ffd34d';
    ctx.fillRect(rect.x - 16, rect.y + rect.h / 2 - 4, 8, 8);
    ctx.fillRect(rect.x + rect.w + 8, rect.y + rect.h / 2 - 4, 8, 8);
  }
}

function sprite(ctx, img, frame, x, y, scale, flip = false) {
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(x, y);
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(img, frame * FRAME, 0, FRAME, FRAME, (-FRAME * scale) / 2, 0, FRAME * scale, FRAME * scale);
  ctx.restore();
}

export function drawTitle(ctx, game, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, SCREEN_H);
  grad.addColorStop(0, 'rgba(10, 6, 24, 0.85)');
  grad.addColorStop(0.5, 'rgba(10, 6, 24, 0.45)');
  grad.addColorStop(1, 'rgba(10, 6, 24, 0.9)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);

  const bob = Math.round(Math.sin(time * 2) * 4);
  drawText(ctx, 'CRYSTAL KEEPER', SCREEN_W / 2, 52 + bob, { scale: 9, align: 'center', color: '#7dffb0', shadow: '#0e2a1a' });
  drawText(ctx, 'SURVIVAL', SCREEN_W / 2, 112 + bob, { scale: 6, align: 'center', color: '#ffd34d', shadow: '#3a2208' });

  sprite(ctx, ART.hero, 1 + (Math.floor(time * 8) % 6), 210, 170, 3);
  sprite(ctx, ART.crystal, Math.floor(time * 5) % 3, SCREEN_W / 2, 176, 3);
  sprite(ctx, ART.hunter, Math.floor(time * 6) % 4, SCREEN_W - 210, 170, 3, true);
  drawText(ctx, 'THE KEEPER', 210, 322, { scale: 2, align: 'center', color: '#b8ffd2' });
  drawText(ctx, 'THE CRYSTALS', SCREEN_W / 2, 322, { scale: 2, align: 'center', color: '#7dffb0' });
  drawText(ctx, 'SHADOW HUNTER', SCREEN_W - 210, 322, { scale: 2, align: 'center', color: '#ff8aa0' });

  panel(ctx, 150, 346, SCREEN_W - 300, 108);
  const lines = [
    ['WASD', 'MOVE           ', '1-5', 'CHOOSE SLOT'],
    ['LEFT CLICK', 'GATHER/ATTACK', 'RIGHT CLICK', 'BUILD/EAT/FORGE'],
  ];
  lines.forEach((l, i) => {
    const y = 362 + i * 22;
    drawText(ctx, l[0], 176, y, { scale: 2, color: '#ffd34d' });
    drawText(ctx, l[1], 296, y, { scale: 2, color: '#fff6d6' });
    drawText(ctx, l[2], 500, y, { scale: 2, color: '#ffd34d' });
    drawText(ctx, l[3], 620, y, { scale: 2, color: '#fff6d6' });
  });
  drawText(ctx, 'GATHER BY DAY. BUILD WALLS AND FIRES. STAY WARM THROUGH THE NIGHT.', SCREEN_W / 2, 412, { scale: 2, align: 'center', color: '#b8a8c8' });
  drawText(ctx, 'CRYSTALS LIE DEEPER EAST - SO DO MORE HUNTERS.', SCREEN_W / 2, 432, { scale: 2, align: 'center', color: '#b8a8c8' });

  const m = game.input.mouse;
  button(ctx, START_BUTTON, 'START', inside(START_BUTTON, m.x, m.y), time);
  drawText(ctx, game.best > 0 ? `BEST SCORE ${game.best}   -   PRESS ENTER` : 'CLICK START OR PRESS ENTER', SCREEN_W / 2, 546, {
    scale: 2,
    align: 'center',
    color: '#b8a8c8',
  });
}

export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(10, 6, 24, 0.6)';
  ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
  drawText(ctx, 'PAUSED', SCREEN_W / 2, 250, { scale: 8, align: 'center', color: '#fff6d6' });
  drawText(ctx, 'PRESS P TO RESUME', SCREEN_W / 2, 310, { scale: 2, align: 'center', color: '#b8a8c8' });
}

export function drawGameOver(ctx, game, time) {
  const k = Math.min(1, game.overTime / 1.2);
  ctx.fillStyle = `rgba(30, 4, 16, ${(0.75 * k).toFixed(3)})`;
  ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
  if (k < 0.5) return;
  drawText(ctx, 'GAME OVER', SCREEN_W / 2, 64, { scale: 10, align: 'center', color: '#ff5a6e', shadow: '#2a0610' });
  drawText(ctx, game.deathCause, SCREEN_W / 2, 132, { scale: 3, align: 'center', color: '#ffb3c0' });

  panel(ctx, SCREEN_W / 2 - 220, 168, 440, 252);
  const s = game.stats;
  const rows = [
    ['DAYS SURVIVED', `${game.clock.day - 1}`],
    ['TIME ALIVE', `${Math.floor(s.time / 60)}M ${String(Math.floor(s.time % 60)).padStart(2, '0')}S`],
    ['CRYSTALS FOUND', `${s.crystals}`],
    ['CREATURES SLAIN', `${s.kills}`],
    ['THINGS BUILT', `${s.built}`],
  ];
  rows.forEach(([label, value], i) => {
    drawText(ctx, label, SCREEN_W / 2 - 196, 188 + i * 28, { scale: 2, color: '#d8c8e8' });
    drawText(ctx, value, SCREEN_W / 2 + 196, 188 + i * 28, { scale: 2, align: 'right', color: '#fff6d6' });
  });
  drawText(ctx, `SCORE ${Math.floor(s.score)}`, SCREEN_W / 2, 336, { scale: 5, align: 'center', color: '#ffd34d' });
  drawText(ctx, game.newBest ? 'NEW BEST!' : `BEST ${game.best}`, SCREEN_W / 2, 386, { scale: 2, align: 'center', color: game.newBest ? '#7dffb0' : '#b8a8c8' });

  const m = game.input.mouse;
  button(ctx, PLAY_AGAIN, 'PLAY AGAIN', inside(PLAY_AGAIN, m.x, m.y), time);
  drawText(ctx, 'OR PRESS ENTER', SCREEN_W / 2, 524, { scale: 2, align: 'center', color: '#b8a8c8' });
}
