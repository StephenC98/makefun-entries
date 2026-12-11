// Composes one frame: backdrop, wakes, ships by depth, power-ups, fire, effects, flash, then the HUD and cards.

import { VIEW } from './config.js';
import { drawSky, drawSea, drawShore, drawLaneHints, drawLightning } from './sea.js';
import { drawEnemy, drawPlayer, drawShell, drawEnemyShot, drawPowerup } from './sprites.js';
import { drawEffects } from './particles.js';
import { drawHud, drawBanner, drawTitle, drawGameOver, drawPause } from './hud.js';
import { mood } from './state.js';

const { width: W, height: H } = VIEW;

export function renderFrame(g, world, { paused = false } = {}) {
  const t = world.t;
  const m = mood(world);
  const fx = world.fx;

  g.save();
  if (fx.shake > 0) {
    // Shake the scene, zoomed in about its centre by just enough that the offset never uncovers an edge.
    const s = fx.shake;
    const dx = Math.sin(t * 91) * s * 0.6;
    const dy = Math.cos(t * 77) * s * 0.5;
    const zoom = 1 + Math.max((2 * Math.abs(dx)) / W, (2 * Math.abs(dy)) / H) + 0.002;
    g.translate(W / 2 + dx, H / 2 + dy);
    g.scale(zoom, zoom);
    g.translate(-W / 2, -H / 2);
  }
  drawSky(g, m, t);
  drawLightning(g, world.lightning);
  drawSea(g, m, t);
  drawLaneHints(g, m);
  drawEffects(g, fx, 'under');

  const ships = [...world.enemies].sort((a, b) => a.y - b.y);
  for (const e of ships) drawEnemy(g, e, t);
  drawShore(g, m, t);
  if (world.mode !== 'over' || !world.player.dead) drawPlayer(g, world.player, t);
  for (const c of world.powerups) drawPowerup(g, c, t);
  for (const s of world.shells) drawShell(g, s);
  for (const b of world.shots) drawEnemyShot(g, b, t);
  drawEffects(g, fx, 'over');
  g.restore();

  if (fx.flash > 0) {
    g.globalAlpha = Math.min(0.7, fx.flash);
    g.fillStyle = fx.flashColor;
    g.globalCompositeOperation = 'lighter';
    g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
  }
  drawVignette(g);

  if (world.mode === 'title') {
    drawTitle(g, world, t);
    return;
  }
  drawHud(g, world);
  if (world.mode === 'play') drawBanner(g, world);
  if (world.mode === 'over') drawGameOver(g, world, t);
  if (paused) drawPause(g);
}

let vignette = null;
function drawVignette(g) {
  if (!vignette) {
    vignette = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95);
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(1, 'rgba(0,0,0,0.5)');
  }
  g.fillStyle = vignette;
  g.fillRect(0, 0, W, H);
}
