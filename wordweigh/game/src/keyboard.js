// The on-screen keyboard: every key shows its letter and its weight, coloured by weight band,
// so the weight table is always in view. Keys a modifier changed glow. Mouse clicks type too.
import { LETTER_WEIGHTS, weightClass } from './weights.js';

const ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];

export function createKeyboard(host, onKey) {
  const keys = new Map();
  host.replaceChildren();
  ROWS.forEach((row, r) => {
    const line = document.createElement('div');
    line.className = 'kb-row';
    if (r === 2) line.appendChild(makeAction('Enter', 'WEIGH', 'kb-wide kb-enter'));
    for (const ch of row) {
      const key = document.createElement('button');
      key.type = 'button';
      key.className = 'kb-key';
      key.dataset.key = ch;
      key.innerHTML = `<span class="kb-letter">${ch}</span><span class="kb-weight"></span>`;
      key.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        onKey(ch);
      });
      line.appendChild(key);
      keys.set(ch, key);
    }
    if (r === 2) line.appendChild(makeAction('Backspace', 'BACK', 'kb-wide'));
    host.appendChild(line);
  });

  function makeAction(name, label, cls) {
    const key = document.createElement('button');
    key.type = 'button';
    key.className = `kb-key ${cls}`;
    key.dataset.key = name;
    key.innerHTML = `<span class="kb-letter">${label}</span>`;
    key.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      onKey(name);
    });
    keys.set(name, key);
    return key;
  }

  /** Show `table`'s weights on the keys; letters that differ from the base table are marked. */
  function setTable(table) {
    for (const [ch, key] of keys) {
      if (ch.length !== 1) continue;
      const w = table[ch];
      key.querySelector('.kb-weight').textContent = String(w);
      key.classList.remove('w-light', 'w-medium', 'w-heavy', 'w-lead');
      key.classList.add(`w-${weightClass(w)}`);
      key.classList.toggle('kb-changed', w !== LETTER_WEIGHTS[ch]);
    }
  }

  /** Flash a key as pressed (from either the keyboard or the mouse). */
  function flash(name) {
    const key = keys.get(name);
    if (!key) return;
    key.classList.remove('kb-flash');
    void key.offsetWidth;
    key.classList.add('kb-flash');
  }

  return { setTable, flash };
}
