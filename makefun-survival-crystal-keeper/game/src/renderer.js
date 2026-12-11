// Draws the world in screen space: the camera, the stage background, every node, structure, creature and the
// keeper sorted by depth, the build ghost and the harvest target marker.

import { SCREEN_W, SCREEN_H, ZOOM, VIEW_W, VIEW_H, WORLD_W, WORLD_H, TILE, FRAME, CAMPFIRE, NODES } from './config.js';
import { ART } from './assets.js';
import { SPRITES } from './sprites.js';
import { enemyFrame } from './enemies.js';
import { buildPreview } from './building.js';
import { mouseWorld } from './player.js';
import { objectAt } from './world.js';
import { drawEffects } from './particles.js';
import { drawText } from './font.js';
import { cursorFor } from './cursor.js';

export function updateCamera(game, dt, snap = false) {
  const p = game.player;
  const m = game.input.mouse;
  // lean toward the cursor so the player can look ahead at what is coming
  const lookX = game.mode === 'play' ? ((m.x - SCREEN_W / 2) / ZOOM) * 0.35 : 0;
  const lookY = game.mode === 'play' ? ((m.y - SCREEN_H / 2) / ZOOM) * 0.35 : 0;
  const tx = Math.max(0, Math.min(WORLD_W - VIEW_W, p.x + lookX - VIEW_W / 2));
  const ty = Math.max(0, Math.min(WORLD_H - VIEW_H, p.y - 20 + lookY - VIEW_H / 2));
  const k = snap ? 1 : Math.min(1, dt * 6);
  game.cam.x += (tx - game.cam.x) * k;
  game.cam.y += (ty - game.cam.y) * k;
}

function drawFrame(ctx, img, frame, x, y, flip, size = FRAME) {
  if (flip) {
    ctx.save();
    ctx.translate(Math.round(x) + size, Math.round(y));
    ctx.scale(-1, 1);
    ctx.drawImage(img, frame * size, 0, size, size, 0, 0, size, size);
    ctx.restore();
  } else {
    ctx.drawImage(img, frame * size, 0, size, size, Math.round(x), Math.round(y), size, size);
  }
}

function shadow(ctx, x, y, w) {
  ctx.fillStyle = 'rgba(20, 10, 30, 0.28)';
  ctx.beginPath();
  ctx.ellipse(Math.round(x), Math.round(y), w, w * 0.38, 0, 0, Math.PI * 2);
  ctx.fill();
}

function bar(ctx, x, y, w, frac, color) {
  ctx.fillStyle = '#1c1424';
  ctx.fillRect(Math.round(x - w / 2) - 1, Math.round(y) - 1, w + 2, 6);
  ctx.fillStyle = '#3a2b45';
  ctx.fillRect(Math.round(x - w / 2), Math.round(y), w, 4);
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x - w / 2), Math.round(y), Math.round(w * Math.max(0, frac)), 4);
}

function drawObject(ctx, o, sx, sy, time, near) {
  const cx = sx + TILE / 2;
  const bottom = sy + TILE;
  const jig = o.flash > 0 ? (Math.random() < 0.5 ? -2 : 2) : 0;
  switch (o.type) {
    case 'tree':
      if (o.depleted) {
        ctx.drawImage(SPRITES.stump, cx - 12, bottom - 18);
      } else {
        shadow(ctx, cx, bottom - 4, 14);
        ctx.drawImage(SPRITES.trees[o.variant], cx - 18 + jig, bottom - 50);
      }
      break;
    case 'rock':
      shadow(ctx, cx, bottom - 5, 14);
      ctx.drawImage(SPRITES.rocks[o.variant], cx - 16 + jig, bottom - 26);
      break;
    case 'bush':
      shadow(ctx, cx, bottom - 5, 12);
      ctx.drawImage(o.depleted ? SPRITES.bushBare : SPRITES.bush, cx - 14 + jig, bottom - 26);
      break;
    case 'crystal':
      shadow(ctx, cx, bottom - 4, 14);
      ctx.drawImage(ART.crystal, (Math.floor(time * 5 + o.frame) % 3) * FRAME, 0, FRAME, FRAME, cx - 24 + jig, bottom - 50, FRAME, FRAME);
      if (o.hp < o.maxHp) bar(ctx, cx, bottom - 58, 28, o.hp / o.maxHp, '#7dffb0');
      break;
    case 'wall':
      shadow(ctx, cx, bottom - 3, 16);
      ctx.drawImage(o.hp < o.maxHp / 2 ? SPRITES.wallCracked : SPRITES.wall, sx + jig, bottom - 40);
      if (o.hp < o.maxHp) bar(ctx, cx, bottom - 46, 26, o.hp / o.maxHp, '#ffcf6b');
      break;
    case 'campfire': {
      ctx.drawImage(o.fuel > 0 ? SPRITES.campfire : SPRITES.campfireOut, cx - 18, bottom - 26);
      if (o.fuel > 0) {
        const f = SPRITES.flames[Math.floor(time * 9 + o.c) % 3];
        const s = 0.7 + 0.3 * Math.min(1, o.fuel / 30);
        ctx.drawImage(f, cx - 10 * s, bottom - 18 - 28 * s, 20 * s, 28 * s);
      }
      if (near || o.fuel < 25) bar(ctx, cx, bottom - 2, 28, o.fuel / CAMPFIRE.fuelMax, o.fuel < 25 ? '#ff6a4a' : '#ffb347');
      break;
    }
    case 'ward': {
      shadow(ctx, cx, bottom - 4, 12);
      const bob = Math.round(Math.sin(time * 2 + o.c) * 1);
      ctx.drawImage(SPRITES.ward, cx - 12 + jig, bottom - 52 + bob);
      if (o.hp < o.maxHp) bar(ctx, cx, bottom - 60, 24, o.hp / o.maxHp, '#9ff3ff');
      break;
    }
  }
}

function drawEnemy(ctx, e, cam, time) {
  const x = e.x - cam.x;
  const y = e.y - cam.y;
  ctx.globalAlpha = 1 - Math.min(1, e.fade / 1.2);
  if (e.type === 'wisp') {
    const bob = Math.sin(time * 5 + e.anim) * 4;
    ctx.drawImage(SPRITES.wisp[enemyFrame(e)], Math.round(x - 12), Math.round(y - 34 + bob));
  } else if (e.type === 'alpha') {
    const pulse = 0.45 + Math.sin(time * 4) * 0.1;
    ctx.fillStyle = `rgba(150, 10, 40, ${pulse.toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(Math.round(x), Math.round(y - 3), 34, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    const sheet = e.flash > 0 ? ART.hunterFlash : ART.alpha;
    const size = FRAME * 2;
    const frame = enemyFrame(e);
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y - size + 4));
    if (e.facing < 0) ctx.scale(-1, 1);
    ctx.drawImage(sheet, frame * FRAME, 0, FRAME, FRAME, -size / 2, 0, size, size);
    ctx.restore();
    if (e.burning) {
      ctx.fillStyle = 'rgba(255,120,40,0.3)';
      ctx.fillRect(Math.round(x - 18), Math.round(y - 80), 36, 74);
    }
    bar(ctx, x, y - 104, 60, e.hp / e.maxHp, '#ff3a5a');
    drawText(ctx, 'SHADOW ALPHA', x, y - 114, { align: 'center', color: '#ffb3c0' });
    ctx.globalAlpha = 1;
    return;
  } else {
    ctx.fillStyle = 'rgba(40, 8, 60, 0.45)';
    ctx.beginPath();
    ctx.ellipse(Math.round(x), Math.round(y - 2), 18, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    const sheet = e.flash > 0 ? ART.hunterFlash : ART.hunter;
    drawFrame(ctx, sheet, enemyFrame(e), x - FRAME / 2, y - FRAME + 2, e.facing < 0);
    if (e.burning) {
      ctx.fillStyle = 'rgba(255,120,40,0.35)';
      ctx.fillRect(Math.round(x - 10), Math.round(y - 40), 20, 36);
    }
  }
  if (e.hp < e.maxHp) bar(ctx, x, y - (e.type === 'wisp' ? 44 : 54), 26, e.hp / e.maxHp, '#c04bd8');
  ctx.globalAlpha = 1;
}

function drawPlayer(ctx, p, cam) {
  const x = p.x - cam.x;
  const y = p.y - cam.y;
  shadow(ctx, x, y - 1, 12);
  if (p.hurtFlash > 0 && Math.floor(p.hurtFlash * 30) % 2 === 0) {
    drawFrame(ctx, ART.heroFlash, p.frame, x - FRAME / 2, y - FRAME + 1, p.facing < 0);
  } else if (p.invuln > 0 && Math.floor(p.invuln * 20) % 2 === 0) {
    ctx.globalAlpha = 0.6;
    drawFrame(ctx, ART.hero, p.frame, x - FRAME / 2, y - FRAME + 1, p.facing < 0);
    ctx.globalAlpha = 1;
  } else {
    drawFrame(ctx, ART.hero, p.frame, x - FRAME / 2, y - FRAME + 1, p.facing < 0);
  }
}

function drawBuildGhost(ctx, game, cam, time) {
  const preview = buildPreview(game);
  // only when a build slot is in hand, the spot is within reach, and the cursor is not on something to gather or hit
  if (!preview || preview.reason === 'TOO FAR' || preview.reason === 'OUT OF BOUNDS') return;
  if (cursorFor(game) !== 'arrow') return;
  const sx = preview.c * TILE - cam.x;
  const sy = preview.r * TILE - cam.y;
  const pulse = 0.45 + Math.sin(time * 6) * 0.1;
  ctx.globalAlpha = pulse;
  drawObject(ctx, { type: preview.type, c: preview.c, r: preview.r, hp: 1, maxHp: 1, fuel: CAMPFIRE.fuelStart, flash: 0 }, sx, sy, time, false);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = preview.ok ? '#7dffb0' : '#ff5a6e';
  ctx.lineWidth = 2;
  ctx.strokeRect(sx + 1, sy + 1, TILE - 2, TILE - 2);
}

function drawTargetMarker(ctx, game, cam) {
  const m = mouseWorld(game);
  const c = Math.floor(m.x / TILE);
  const r = Math.floor(m.y / TILE);
  const o = objectAt(game.world, c, r);
  if (!o || !NODES[o.type] || o.depleted) return;
  const sx = c * TILE - cam.x;
  const sy = r * TILE - cam.y - (o.type === 'tree' || o.type === 'crystal' ? 18 : 0);
  ctx.fillStyle = '#fff6d6';
  for (const [dx, dy] of [[0, 0], [TILE - 6, 0], [0, TILE - 2], [TILE - 6, TILE - 2]]) ctx.fillRect(sx + dx, sy + dy, 6, 2);
  for (const [dx, dy] of [[0, 0], [TILE - 2, 0], [0, TILE - 6], [TILE - 2, TILE - 6]]) ctx.fillRect(sx + dx, sy + dy, 2, 6);
}

/** Hunters' eyes, drawn above the darkness so a threat outside the light is still seen coming. */
export function drawEyes(ctx, game, cam, dark, time) {
  if (dark < 0.25) return;
  for (const e of game.enemies) {
    if (e.type === 'wisp') continue;
    const blink = Math.sin(time * 3 + e.anim * 2) > -0.95;
    if (!blink) continue;
    const k = e.type === 'alpha' ? 2 : 1;
    const x = Math.round(e.x - cam.x + e.facing * 3 * k);
    const y = Math.round(e.y - cam.y - (e.type === 'alpha' ? 74 : 37));
    ctx.globalAlpha = Math.min(1, dark * 1.3) * (1 - Math.min(1, e.fade / 1.2));
    ctx.fillStyle = 'rgba(255, 40, 60, 0.25)';
    ctx.fillRect(x - 7 * k, y - 3 * k, 14 * k, 8 * k);
    ctx.fillStyle = '#ff3a4a';
    ctx.fillRect(x - 4 * k, y, 3 * k, 2 * k);
    ctx.fillRect(x + 2 * k, y, 3 * k, 2 * k);
    ctx.fillStyle = '#ffd0d0';
    ctx.fillRect(x - 3 * k, y, k, k);
    ctx.fillRect(x + 3 * k, y, k, k);
  }
  ctx.globalAlpha = 1;
}

export function drawWorld(ctx, game, time) {
  const shake = game.fx.shake;
  const cam = { x: Math.round(game.cam.x + (Math.random() - 0.5) * shake), y: Math.round(game.cam.y + (Math.random() - 0.5) * shake) };
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(game.world.background, cam.x, cam.y, VIEW_W, VIEW_H, 0, 0, VIEW_W, VIEW_H);

  const list = [];
  const c0 = Math.max(0, Math.floor(cam.x / TILE) - 1);
  const c1 = Math.min(game.world.cols - 1, Math.floor((cam.x + VIEW_W) / TILE) + 1);
  const r0 = Math.max(0, Math.floor(cam.y / TILE) - 1);
  const r1 = Math.min(game.world.rows - 1, Math.floor((cam.y + VIEW_H) / TILE) + 2);
  const p = game.player;
  for (let r = r0; r <= r1; r++)
    for (let c = c0; c <= c1; c++) {
      const o = game.world.objects[r * game.world.cols + c];
      if (!o) continue;
      const near = Math.hypot(c * TILE + 16 - p.x, r * TILE + 16 - p.y) < 120;
      list.push({ depth: r * TILE + TILE - 6, draw: () => drawObject(ctx, o, c * TILE - cam.x, r * TILE - cam.y, time, near) });
    }
  for (const e of game.enemies) list.push({ depth: e.y, draw: () => drawEnemy(ctx, e, cam, time) });
  if (game.mode !== 'title') list.push({ depth: p.y, draw: () => drawPlayer(ctx, p, cam) });
  list.sort((a, b) => a.depth - b.depth);
  for (const d of list) d.draw();

  if (game.mode === 'play') {
    drawTargetMarker(ctx, game, cam);
    drawBuildGhost(ctx, game, cam, time);
  }
  drawEffects(ctx, game.fx, cam);
  return cam;
}
