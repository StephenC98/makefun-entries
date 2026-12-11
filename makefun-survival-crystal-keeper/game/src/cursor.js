// The mouse cursor follows what it points at: a pixel hand over something to gather, a pixel sword over a
// creature to strike, a pointer over buttons, and the plain arrow everywhere else.

import { TILE, NODES, PLAYER } from './config.js';
import { makeSprite } from './sprites.js';
import { objectAt } from './world.js';
import { mouseWorld } from './player.js';
import { inside, PLAY_AGAIN, START_BUTTON } from './screens.js';

const SKIN = { dark: '#c98a5a', mid: '#f2c79a', light: '#ffe4c4' };

function hand() {
  return makeSprite(14, 15, ({ rect, px }) => {
    // four fingers, the index finger tallest
    const tops = [3, 1, 2, 4];
    tops.forEach((top, i) => rect(3 + i * 2, top, 2, 9 - top, (x) => (x === 0 ? SKIN.mid : SKIN.dark)));
    tops.forEach((top, i) => px(3 + i * 2, top, SKIN.light));
    rect(3, 8, 8, 5, (x, y) => (y === 4 ? SKIN.dark : x < 2 ? SKIN.light : SKIN.mid));
    rect(4, 13, 6, 1, SKIN.dark);
    // thumb
    px(1, 7, SKIN.mid);
    px(2, 8, SKIN.mid);
    px(1, 8, SKIN.light);
    px(2, 9, SKIN.mid);
    px(2, 10, SKIN.dark);
  });
}

function sword() {
  return makeSprite(15, 15, ({ px, rect }) => {
    for (let k = 0; k < 9; k++) {
      px(1 + k, 1 + k, '#ffffff');
      px(2 + k, 1 + k, '#c9d6e8');
      px(2 + k, 2 + k, '#8e9ab0');
    }
    for (let k = 0; k < 5; k++) px(8 + k, 12 - k, '#ffd34d');
    px(9, 12, '#c98a2a');
    px(12, 9, '#c98a2a');
    rect(11, 11, 2, 2, '#85552f');
    rect(13, 13, 2, 2, '#ffd34d');
  });
}

const cursors = {};

function cssCursor(canvas, hotX, hotY, fallback) {
  return `url(${canvas.toDataURL('image/png')}) ${hotX} ${hotY}, ${fallback}`;
}

export function buildCursors() {
  cursors.hand = cssCursor(hand(), 10, 2, 'pointer');
  cursors.sword = cssCursor(sword(), 2, 2, 'crosshair');
  cursors.pointer = 'pointer';
  cursors.arrow = 'default';
}

/** What the cursor is over right now: 'sword', 'hand', 'pointer' or 'arrow'. */
export function cursorFor(game) {
  const m = game.input.mouse;
  if (game.mode === 'title') return inside(START_BUTTON, m.x, m.y) ? 'pointer' : 'arrow';
  if (game.mode === 'over') return inside(PLAY_AGAIN, m.x, m.y) ? 'pointer' : 'arrow';
  if (game.mode !== 'play') return 'arrow';
  const w = mouseWorld(game);
  for (const e of game.enemies) {
    const bodyY = e.y - (e.type === 'alpha' ? 44 : 20);
    if (Math.hypot(w.x - e.x, w.y - bodyY) < e.radius + (e.type === 'alpha' ? 34 : 16)) return 'sword';
  }
  const o = objectAt(game.world, Math.floor(w.x / TILE), Math.floor(w.y / TILE));
  if (o && NODES[o.type] && !o.depleted) {
    const p = game.player;
    const near = Math.hypot(o.c * TILE + TILE / 2 - p.x, o.r * TILE + TILE / 2 - p.y) <= PLAYER.reach + TILE * 0.6;
    return near ? 'hand' : 'arrow';
  }
  return 'arrow';
}

let current = null;

export function updateCursor(canvas, game) {
  const kind = cursorFor(game);
  if (kind === current) return;
  current = kind;
  canvas.style.cursor = cursors[kind] ?? 'default';
}
