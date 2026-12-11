// Physical keyboard input, mapped to the game's few actions: a letter, Backspace (remove),
// Delete (clear), Escape (pause), Enter (weigh / start / play again), Tab (new target), F2 (sound)
// and F4 (reduce motion).

export function createInput(onAction) {
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    if (/^[a-zA-Z]$/.test(k)) {
      onAction({ type: 'letter', letter: k.toUpperCase() });
    } else if (k === 'Backspace') {
      onAction({ type: 'erase' });
    } else if (k === 'Delete') {
      onAction({ type: 'clear' });
    } else if (k === 'Escape') {
      onAction({ type: 'pause' });
    } else if (k === 'Enter' || k === ' ') {
      onAction({ type: 'confirm' });
    } else if (k === 'Tab') {
      onAction({ type: 'skip' });
    } else if (k === 'F2') {
      onAction({ type: 'mute' });
    } else if (k === 'F4') {
      onAction({ type: 'motion' });
    } else {
      return;
    }
    e.preventDefault();
  });
}
