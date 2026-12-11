// Keyboard and mouse, read once per frame by the game. Mouse aims the cannon; keys steer.

import { VIEW } from './config.js';

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const state = {
    mouseX: VIEW.width / 2,
    mouseY: VIEW.height / 2,
    mouseDown: false,
    mouseActive: false,
    rightPressed: false,
    clickPressed: false,
  };

  const toCanvas = (e) => {
    const rect = canvas.getBoundingClientRect();
    state.mouseX = ((e.clientX - rect.left) / rect.width) * VIEW.width;
    state.mouseY = ((e.clientY - rect.top) / rect.height) * VIEW.height;
  };

  window.addEventListener('keydown', (e) => {
    if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
    if (!keys.has(e.code)) pressed.add(e.code);
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('mousemove', (e) => {
    toCanvas(e);
    state.mouseActive = true;
  });
  canvas.addEventListener('mousedown', (e) => {
    toCanvas(e);
    state.mouseActive = true;
    if (e.button === 0) {
      state.mouseDown = true;
      state.clickPressed = true;
    }
    if (e.button === 2) state.rightPressed = true;
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) state.mouseDown = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    state,
    held: (code) => keys.has(code),
    tapped: (code) => pressed.has(code),
    left: () => keys.has('ArrowLeft') || keys.has('KeyA'),
    right: () => keys.has('ArrowRight') || keys.has('KeyD'),
    fire: () => keys.has('Space') || state.mouseDown,
    salvo: () => pressed.has('ShiftLeft') || pressed.has('ShiftRight') || pressed.has('KeyX') || state.rightPressed,
    confirm: () => pressed.has('Space') || pressed.has('Enter') || state.clickPressed,
    endFrame() {
      pressed.clear();
      state.rightPressed = false;
      state.clickPressed = false;
    },
  };
}
