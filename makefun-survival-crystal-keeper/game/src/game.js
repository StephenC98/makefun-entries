// The game's state and its flow: title, play, pause and game over; one update step that runs every system in
// order, and one draw that layers the world, the light, the weather, the HUD and the screens.

import { ITEMS, SCORE, SCREEN_W, SCREEN_H, REGION_W, ZOOM, VIEW_W, ALPHA } from './config.js';
import { createRng } from './rng.js';
import { createWorld, updateNodes, START } from './world.js';
import { createPlayer, updatePlayer } from './player.js';
import { createInventory, selectSlot, BLADE_SLOT } from './inventory.js';
import { createClock, updateClock, isNight, darkness } from './daynight.js';
import { createEffects, updateEffects } from './particles.js';
import { createWeather, updateWeather, drawWeather } from './weather.js';
import { updateSpawner, updateEnemies, spawnEnemy, spawnAt } from './enemies.js';
import { rightClick, updateStructures } from './building.js';
import { toast, updateToasts } from './messages.js';
import { updateCamera, drawWorld, drawEyes } from './renderer.js';
import { drawLighting } from './lighting.js';
import { drawHud } from './hud.js';
import { drawTitle, drawPause, drawGameOver, inside, PLAY_AGAIN, START_BUTTON } from './screens.js';
import { playSound, setMusic, toggleMute } from './audio.js';

const BEST_KEY = 'crystal-keeper-survival:best';

function readBest() {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

export function createGame({ seed, input, audio }) {
  const game = { mode: 'title', input, audio, seed, cam: { x: 0, y: 0 }, best: readBest(), toasts: [], titleTime: 0 };
  resetRun(game, seed);
  game.mode = 'title';
  game.clock.hour = 19.2;
  // a few hunters prowl behind the title
  spawnEnemy(game, 'hunter', START.x + 260, START.y - 60).facing = -1;
  spawnEnemy(game, 'hunter', START.x - 240, START.y + 90);
  spawnEnemy(game, 'wisp', START.x + 80, START.y - 160);
  return game;
}

function resetRun(game, seed) {
  game.seed = seed;
  game.rng = createRng(seed);
  game.world = createWorld(seed);
  game.player = createPlayer();
  game.inv = createInventory();
  game.clock = createClock();
  game.enemies = [];
  game.fx = createEffects();
  game.weather = createWeather(seed);
  game.stats = { score: 0, crystals: 0, kills: 0, built: 0, time: 0 };
  game.toasts = [];
  game.spawnTimer = 10;
  game.hitStop = 0;
  game.overTime = 0;
  game.newBest = false;
  game.deathCause = '';
  game.godMode = false;
  updateCamera(game, 0, true);
}

export function startRun(game, seed = (Date.now() ^ (Math.random() * 1e9)) >>> 0) {
  resetRun(game, seed);
  game.mode = 'play';
  toast(game, 'GATHER WOOD AND STONE BEFORE NIGHTFALL', '#fff6d6', 4);
  playSound(game.audio, 'start');
  setMusic(game.audio, true, false);
}

function onClockEvent(game, ev) {
  if (ev === 'dusk') toast(game, 'DUSK - LIGHT A CAMPFIRE BEFORE DARK', '#ffcf6b', 4);
  if (ev === 'night') {
    toast(game, 'NIGHT FALLS - THE SHADOW HUNTERS WAKE', '#ff8aa0', 4);
    playSound(game.audio, 'night');
    setMusic(game.audio, true, true);
    if (game.clock.day >= ALPHA.firstDay) {
      const count = Math.min(ALPHA.maxPerNight, game.clock.day - ALPHA.firstDay + 1);
      for (let i = 0; i < count; i++) spawnAt(game, 'alpha');
      toast(game, count > 1 ? `${count} SHADOW ALPHAS HUNT TONIGHT` : 'A SHADOW ALPHA HUNTS TONIGHT', '#ff5a6e', 5);
      playSound(game.audio, 'growl');
    }
  }
  if (ev === 'dawn') {
    game.stats.score += SCORE.perDay;
    toast(game, `DAWN OF DAY ${game.clock.day} - SURVIVED +${SCORE.perDay}`, '#ffd34d', 4);
    playSound(game.audio, 'dawn');
    setMusic(game.audio, true, false);
  }
}

function endRun(game) {
  game.mode = 'over';
  game.overTime = 0;
  const p = game.player;
  game.deathCause = p.warmth <= 0 ? 'YOU FROZE BEFORE DAWN' : p.hunger <= 0 ? 'YOU STARVED IN THE DARK' : 'THE SHADOW HUNTERS CAUGHT YOU';
  const score = Math.floor(game.stats.score);
  if (score > game.best) {
    game.best = score;
    game.newBest = true;
    try {
      localStorage.setItem(BEST_KEY, String(score));
    } catch {
      // storage may be unavailable; the best score then lasts for this visit
    }
  }
  setMusic(game.audio, false, false);
  playSound(game.audio, 'gameover');
}

function updatePlay(game, dt) {
  const input = game.input;
  for (let i = 0; i < ITEMS.length; i++) {
    if (input.pressed.has(String(i + 1))) {
      // pressing the chosen slot again puts it away and takes the blade back in hand
      selectSlot(game.inv, game.inv.selected === i && i !== BLADE_SLOT ? BLADE_SLOT : i);
      playSound(game.audio, 'click');
    }
  }
  if (input.mouse.wheel) {
    selectSlot(game.inv, game.inv.selected + input.mouse.wheel);
    playSound(game.audio, 'click');
  }
  // hit-stop: a few frames' freeze when a blow lands, so hits feel heavy
  if (game.hitStop > 0) {
    game.hitStop -= dt;
    return;
  }
  for (const ev of updateClock(game.clock, dt)) onClockEvent(game, ev);
  updatePlayer(game, dt);
  if (input.mouse.rightClicked) rightClick(game);
  updateStructures(game, dt);
  updateSpawner(game, dt);
  updateEnemies(game, dt);
  updateNodes(game.world, dt, game.player);
  const weatherNews = updateWeather(game.weather, dt, game);
  if (weatherNews) toast(game, weatherNews, '#d8e4ff', 3.5);
  game.stats.time += dt;
  game.stats.score += SCORE.perSecond * dt;
  if (game.player.dead) endRun(game);
}

export function updateGame(game, dt) {
  const input = game.input;
  const m = input.mouse;
  if (input.pressed.has('m')) toggleMute(game.audio);
  if (game.mode === 'title') {
    game.titleTime += dt;
    game.cam.x = 200 + ((Math.sin(game.titleTime * 0.05) + 1) / 2) * (REGION_W * 2.2 - VIEW_W);
    game.cam.y = 240 + Math.sin(game.titleTime * 0.08) * 160;
    for (const e of game.enemies) e.anim += dt * 6;
    updateWeather(game.weather, dt, { player: { x: game.cam.x + VIEW_W / 2 } });
    if (input.pressed.has('enter') || input.pressed.has(' ') || (m.leftClicked && inside(START_BUTTON, m.x, m.y))) startRun(game);
  } else if (game.mode === 'play') {
    if (input.pressed.has('p') || input.pressed.has('escape')) {
      game.mode = 'paused';
      setMusic(game.audio, false, false);
    } else {
      updatePlay(game, dt);
      updateCamera(game, dt);
    }
  } else if (game.mode === 'paused') {
    if (input.pressed.has('p') || input.pressed.has('escape') || m.leftClicked) {
      game.mode = 'play';
      setMusic(game.audio, true, isNight(game.clock.hour));
    }
  } else if (game.mode === 'over') {
    game.overTime += dt;
    if (game.overTime > 0.8 && (input.pressed.has('enter') || (m.leftClicked && inside(PLAY_AGAIN, m.x, m.y)))) startRun(game);
  }
  updateEffects(game.fx, dt);
  updateToasts(game, dt);
}

export function drawGame(ctx, game, time) {
  ctx.clearRect(0, 0, SCREEN_W, SCREEN_H);
  // the world, its light and the hunters' eyes at 2x; weather, HUD and screens at 1x
  ctx.save();
  ctx.scale(ZOOM, ZOOM);
  const cam = drawWorld(ctx, game, time);
  drawLighting(ctx, game, cam, time);
  drawEyes(ctx, game, cam, darkness(game.clock.hour), time);
  ctx.restore();
  drawWeather(ctx, game.weather);
  if (game.mode === 'title') {
    drawTitle(ctx, game, time);
    return;
  }
  drawHud(ctx, game, cam, time);
  if (game.mode === 'paused') drawPause(ctx);
  if (game.mode === 'over') drawGameOver(ctx, game, time);
}
