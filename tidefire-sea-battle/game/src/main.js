// Boot and main loop: fixed-step simulation, title / play / game-over flow, pause, mute and screenshot scenes.

import { VIEW, STEP, PLAYER } from './config.js';
import { createInput } from './input.js';
import { createWorld, stepWorld, beginRun } from './state.js';
import { renderFrame } from './render.js';
import { autopilotControl } from './autopilot.js';
import { turretTip } from './player.js';
import { unlockAudio, toggleMute, stopMusic } from './audio.js';
import { buildShotScene } from './shots.js';

const canvas = document.getElementById('game');
const g = canvas.getContext('2d');

// The game is laid out on a 960x600 field; the canvas backing store matches the displayed size times the
// device pixel ratio, so text and lines stay sharp at any window size.
let pixelScale = 1;
function fitCanvas() {
  const shown = canvas.clientWidth || VIEW.width;
  pixelScale = Math.max(1, Math.min(3, (shown * (window.devicePixelRatio || 1)) / VIEW.width));
  canvas.width = Math.round(VIEW.width * pixelScale);
  canvas.height = Math.round(VIEW.height * pixelScale);
}
fitCanvas();
// Resizing clears the canvas, so redraw at once (a held screenshot scene has no loop to do it).
window.addEventListener('resize', () => {
  fitCanvas();
  draw();
});

function draw() {
  g.setTransform(pixelScale, 0, 0, pixelScale, 0, 0);
  renderFrame(g, world, { paused });
}
const input = createInput(canvas);

function loadBest() {
  try {
    return Number(localStorage.getItem('tidefire.best')) || 0;
  } catch {
    return 0;
  }
}

function saveBest(score) {
  try {
    localStorage.setItem('tidefire.best', String(score));
  } catch {
    // storage unavailable: the best score lives for this page only
  }
}

let seedCounter = (Date.now() % 100000) + 1;
let world = createWorld(seedCounter, { silent: true, demo: true });
world.best = loadBest();
let paused = false;

// Turn keys and mouse into a control frame. With no mouse in use, the cannon leans toward the nearest ship.
function playerControl() {
  const p = world.player;
  const tip = turretTip(p);
  const move = (input.right() ? 1 : 0) - (input.left() ? 1 : 0);
  let aim = 0;
  if (input.state.mouseActive) {
    aim = Math.atan2(input.state.mouseX - tip.tx, tip.ty - input.state.mouseY);
  } else {
    let nearest = null;
    for (const e of world.enemies) {
      const a = Math.atan2(e.x - tip.tx, tip.ty - e.y);
      if (Math.abs(a) < 0.6 && (!nearest || e.y > nearest.y)) nearest = { y: e.y, a };
    }
    if (nearest) aim = nearest.a;
  }
  aim = Math.max(-PLAYER.maxAim, Math.min(PLAYER.maxAim, aim));
  return { move, aim, fire: input.fire(), salvo: input.salvo() };
}

function newRun() {
  const best = world.best;
  world = createWorld(++seedCounter);
  world.best = best;
  paused = false;
  beginRun(world);
}

function tick(dt) {
  if (input.tapped('KeyM')) toggleMute();
  if (world.mode === 'title') {
    stepWorld(world, autopilotControl(world));
    if (input.confirm()) {
      unlockAudio();
      newRun();
    }
  } else if (world.mode === 'play') {
    if (input.tapped('KeyP') || input.tapped('Escape')) paused = !paused;
    if (!paused) stepWorld(world, playerControl(), dt);
  } else if (world.mode === 'over') {
    stepWorld(world, { move: 0, aim: 0, fire: false, salvo: false }, dt);
    if (world.isNewBest && !world.savedBest) {
      saveBest(world.best);
      world.savedBest = true;
    }
    if (world.overT > 0.5 && input.confirm()) newRun();
  }
  input.endFrame();
}

function startLoop() {
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    acc += Math.min(0.1, (now - last) / 1000);
    last = now;
    while (acc >= STEP) {
      tick(STEP);
      acc -= STEP;
    }
    draw();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden && world.mode === 'play') paused = true;
});
window.addEventListener('pagehide', stopMusic);

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  const scene = buildShotScene(shot, Number(params.get('seed')) || 1);
  if (scene) {
    world = scene;
    draw();
    document.body.dataset.ready = '1';
  } else startLoop();
} else startLoop();
