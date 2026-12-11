// Keyboard and mouse state: what is held, what was pressed this frame, and where the mouse points on the canvas.

import { SCREEN_W, SCREEN_H } from './config.js';

const CODES = {
  KeyW: 'w', KeyA: 'a', KeyS: 's', KeyD: 'd', KeyP: 'p', KeyM: 'm',
  ArrowUp: 'arrowup', ArrowDown: 'arrowdown', ArrowLeft: 'arrowleft', ArrowRight: 'arrowright',
  Digit1: '1', Digit2: '2', Digit3: '3', Digit4: '4', Digit5: '5',
  Numpad1: '1', Numpad2: '2', Numpad3: '3', Numpad4: '4', Numpad5: '5',
  Enter: 'enter', NumpadEnter: 'enter', Space: ' ', Escape: 'escape',
};

/** The game's name for a key event, from its physical key; null for keys the game does not use. */
function keyName(e) {
  if (CODES[e.code]) return CODES[e.code];
  if (!e.code && typeof e.key === 'string') return e.key.toLowerCase(); // synthetic events without a code
  return null;
}

export function createInput(canvas) {
  const input = {
    held: new Set(),
    pressed: new Set(),
    mouse: { x: SCREEN_W / 2, y: SCREEN_H / 2, left: false, leftClicked: false, rightClicked: false, wheel: 0, inside: false },
    anyGesture: false,
  };

  const toCanvas = (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouse.x = ((e.clientX - r.left) / r.width) * SCREEN_W;
    input.mouse.y = ((e.clientY - r.top) / r.height) * SCREEN_H;
  };

  // Keys are read by their physical position (e.code), never by the character they type: a Vietnamese or other
  // input method can change e.key between keydown and keyup, which would leave a movement key held forever.
  window.addEventListener('keydown', (e) => {
    const k = keyName(e);
    if (!k) return;
    if (['w', 'a', 's', 'd', ' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
    if (!input.held.has(k)) input.pressed.add(k);
    input.held.add(k);
    input.anyGesture = true;
  });
  window.addEventListener('keyup', (e) => {
    const k = keyName(e);
    if (k) input.held.delete(k);
  });
  window.addEventListener('blur', () => input.held.clear());
  document.addEventListener('visibilitychange', () => input.held.clear());

  canvas.addEventListener('mousemove', (e) => {
    toCanvas(e);
    input.mouse.inside = true;
  });
  canvas.addEventListener('mouseleave', () => (input.mouse.inside = false));
  canvas.addEventListener('mousedown', (e) => {
    toCanvas(e);
    canvas.focus();
    input.anyGesture = true;
    if (e.button === 0) {
      input.mouse.left = true;
      input.mouse.leftClicked = true;
    } else if (e.button === 2) {
      input.mouse.rightClicked = true;
    }
    e.preventDefault();
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) input.mouse.left = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener(
    'wheel',
    (e) => {
      input.mouse.wheel += Math.sign(e.deltaY);
      e.preventDefault();
    },
    { passive: false },
  );

  return input;
}

/** Call once at the end of every frame: clears the one-frame presses and clicks. */
export function endInputFrame(input) {
  input.pressed.clear();
  input.mouse.leftClicked = false;
  input.mouse.rightClicked = false;
  input.mouse.wheel = 0;
}

export function axis(input) {
  const h = input.held;
  let x = (h.has('d') || h.has('arrowright') ? 1 : 0) - (h.has('a') || h.has('arrowleft') ? 1 : 0);
  let y = (h.has('s') || h.has('arrowdown') ? 1 : 0) - (h.has('w') || h.has('arrowup') ? 1 : 0);
  if (x && y) {
    x *= Math.SQRT1_2;
    y *= Math.SQRT1_2;
  }
  return { x, y };
}
