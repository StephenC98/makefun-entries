// Boot: loads the art, builds the code-drawn sprites, wires input and sound, then runs the frame loop.
// ?shot=<name> sets up one of the screenshot scenes in shots.js instead of the title screen.

import { SCREEN_W, SCREEN_H } from './config.js';
import { loadArt } from './assets.js';
import { buildSprites } from './sprites.js';
import { createInput, endInputFrame } from './input.js';
import { createAudio, unlockAudio, updateMusic } from './audio.js';
import { createGame, updateGame, drawGame } from './game.js';
import { setupShot } from './shots.js';
import { drawText } from './font.js';
import { buildCursors, updateCursor } from './cursor.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

function fitCanvas() {
  const scale = Math.min(window.innerWidth / SCREEN_W, window.innerHeight / SCREEN_H);
  canvas.style.width = `${Math.floor(SCREEN_W * scale)}px`;
  canvas.style.height = `${Math.floor(SCREEN_H * scale)}px`;
}

async function boot() {
  fitCanvas();
  window.addEventListener('resize', fitCanvas);
  ctx.fillStyle = '#07060d';
  ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
  drawText(ctx, 'LOADING...', SCREEN_W / 2, SCREEN_H / 2, { scale: 4, align: 'center' });

  buildSprites();
  buildCursors();
  await loadArt();
  const input = createInput(canvas);
  const audio = createAudio();
  const unlock = () => unlockAudio(audio);
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);

  const params = new URLSearchParams(location.search);
  const seed = Number(params.get('seed')) || 20261130;
  const game = createGame({ seed, input, audio });
  const shot = params.get('shot');
  if (shot) setupShot(game, shot);
  window.__game = game;

  let last = performance.now();
  let time = 0;
  let failure = null;
  const frame = (now) => {
    const dt = Math.min(1 / 30, (now - last) / 1000);
    last = now;
    // one bad frame must never freeze the game on its last picture: report it and keep the loop alive
    try {
      if (!game.frozen) {
        time += dt;
        updateGame(game, dt);
      }
      drawGame(ctx, game, game.frozen ? (game.frozenTime ?? time) : time);
      updateCursor(canvas, game);
      updateMusic(audio);
      failure = null;
    } catch (err) {
      if (!failure) console.error(err);
      failure = err;
      showError(err);
    }
    endInputFrame(input);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

function showError(err) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = 'rgba(7, 6, 13, 0.85)';
  ctx.fillRect(0, SCREEN_H / 2 - 40, SCREEN_W, 80);
  drawText(ctx, 'SOMETHING WENT WRONG: ' + String(err.message || err).slice(0, 70), SCREEN_W / 2, SCREEN_H / 2 - 12, { scale: 2, align: 'center', color: '#ff8aa0' });
  drawText(ctx, 'RELOAD THE PAGE TO TRY AGAIN', SCREEN_W / 2, SCREEN_H / 2 + 12, { scale: 2, align: 'center', color: '#b8a8c8' });
}

boot().catch((err) => {
  ctx.fillStyle = '#07060d';
  ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
  drawText(ctx, 'COULD NOT START: ' + String(err.message || err).slice(0, 60), SCREEN_W / 2, SCREEN_H / 2, { scale: 2, align: 'center', color: '#ff8aa0' });
  console.error(err);
});
