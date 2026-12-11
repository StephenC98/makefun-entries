// Juice: trauma-based screen shake, flying score pop-ups and brass sparks on a perfect balance.
// All of it is plain DOM and CSS transforms on the stage.

export function createEffects(stage, layer) {
  let trauma = 0;
  let time = 0;
  let reduced = false;

  /** Reduced motion: no shake and no sparks; pop-ups and flashes stay, since they carry the feedback. */
  function setReduced(on) {
    reduced = on;
    trauma = 0;
  }

  /** Add shake; it decays on its own. 0.3 is a bump, 0.8 a slam. */
  function shake(amount) {
    if (reduced) return;
    trauma = Math.min(1, trauma + amount);
  }

  function update(dt) {
    time += dt;
    trauma = Math.max(0, trauma - dt * 1.6);
    if (trauma === 0) {
      stage.style.setProperty('--shake', 'translate(0, 0)'); // exactly at rest
      return;
    }
    const s = trauma * trauma;
    const x = s * 14 * Math.sin(time * 61.3);
    const y = s * 10 * Math.sin(time * 47.9 + 1.3);
    const r = s * 1.2 * Math.sin(time * 37.1 + 2.1);
    stage.style.setProperty('--shake', `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${r.toFixed(3)}deg)`);
  }

  /** A short text that floats up from (x, y) in stage pixels. */
  function popup(text, x, y, tone) {
    const p = document.createElement('div');
    p.className = `popup popup-${tone}`;
    p.textContent = text;
    p.style.left = `${x}px`;
    p.style.top = `${y}px`;
    layer.appendChild(p);
    setTimeout(() => p.remove(), 1400);
  }

  /** A burst of brass sparks from (x, y). */
  function sparks(x, y, count = 26) {
    if (reduced) return;
    for (let i = 0; i < count; i += 1) {
      const s = document.createElement('div');
      s.className = 'spark';
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.3;
      const d = 120 + Math.random() * 160;
      s.style.left = `${x}px`;
      s.style.top = `${y}px`;
      s.style.setProperty('--dx', `${Math.cos(a) * d}px`);
      s.style.setProperty('--dy', `${Math.sin(a) * d - 60}px`);
      s.style.animationDelay = `${Math.random() * 0.08}s`;
      layer.appendChild(s);
      setTimeout(() => s.remove(), 1200);
    }
  }

  /** Flash the whole stage in a tone colour. */
  function flash(tone) {
    stage.classList.remove('flash-perfect', 'flash-bad', 'flash-close');
    void stage.offsetWidth;
    stage.classList.add(`flash-${tone}`);
  }

  /** Remove every pop-up and spark at once (a new scene). */
  function clear() {
    layer.replaceChildren();
  }

  return { shake, update, popup, sparks, flash, setReduced, clear };
}
