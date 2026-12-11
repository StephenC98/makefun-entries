// Visual effects: fire, smoke, debris, spray, shock rings, floating score text and screen shake.

export function createEffects(rng) {
  const parts = [];
  const rings = [];
  const texts = [];
  const fx = { parts, rings, texts, shake: 0, flash: 0, flashColor: '#ffffff' };

  function add(p) {
    if (parts.length < 1400) parts.push(p);
  }

  fx.explosion = (x, y, scale = 1, big = false) => {
    const n = Math.round((big ? 90 : 38) * scale + 10);
    for (let i = 0; i < n; i++) {
      const a = rng.range(0, Math.PI * 2);
      const s = rng.range(40, big ? 420 : 260) * scale;
      add({ kind: 'fire', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.7 - 40, life: rng.range(0.35, 0.9), max: 0.9, size: rng.range(4, 12) * scale, drag: 2.6 });
    }
    for (let i = 0; i < n / 2; i++) {
      const a = rng.range(Math.PI, Math.PI * 2);
      add({ kind: 'smoke', x: x + rng.range(-20, 20) * scale, y, vx: Math.cos(a) * 40, vy: -rng.range(20, 70), life: rng.range(0.9, 1.8), max: 1.8, size: rng.range(10, 22) * scale, drag: 1.2 });
    }
    for (let i = 0; i < (big ? 26 : 10); i++) {
      add({ kind: 'debris', x, y, vx: rng.range(-260, 260) * scale, vy: -rng.range(150, 420) * scale, life: rng.range(0.8, 1.4), max: 1.4, size: rng.range(2, 5) * scale, drag: 0.4, gravity: 700, spin: rng.range(-12, 12), angle: 0 });
    }
    fx.spray(x, y + 6 * scale, scale * (big ? 1.6 : 1));
    rings.push({ x, y, r: 6, grow: (big ? 520 : 300) * scale, life: big ? 0.6 : 0.4, max: big ? 0.6 : 0.4, color: '#ffd36b', width: big ? 8 : 5 });
    fx.addShake(big ? 22 : 7 * scale + 2);
    if (big) {
      fx.flash = 0.55;
      fx.flashColor = '#ffe8b0';
    }
  };

  fx.spray = (x, y, scale = 1) => {
    for (let i = 0; i < 22 * scale; i++) {
      add({ kind: 'spray', x: x + rng.range(-14, 14) * scale, y, vx: rng.range(-90, 90) * scale, vy: -rng.range(120, 380) * scale, life: rng.range(0.5, 1.0), max: 1, size: rng.range(1.5, 4) * scale, drag: 0.3, gravity: 820 });
    }
  };

  fx.splash = (x, y, scale = 0.6) => {
    for (let i = 0; i < 9; i++) {
      add({ kind: 'spray', x, y, vx: rng.range(-60, 60) * scale, vy: -rng.range(80, 220) * scale, life: rng.range(0.4, 0.7), max: 0.7, size: rng.range(1.2, 2.6), drag: 0.3, gravity: 700 });
    }
    rings.push({ x, y, r: 2, grow: 60, life: 0.35, max: 0.35, color: '#bff9ff', width: 2, flat: true });
  };

  fx.sparks = (x, y, color = '#fff6a8', n = 10) => {
    for (let i = 0; i < n; i++) {
      const a = rng.range(0, Math.PI * 2);
      const s = rng.range(80, 300);
      add({ kind: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rng.range(0.15, 0.35), max: 0.35, size: rng.range(1.5, 3), drag: 4, color });
    }
  };

  fx.muzzle = (x, y, angle) => {
    for (let i = 0; i < 6; i++) {
      const a = angle + rng.range(-0.35, 0.35);
      const s = rng.range(120, 260);
      add({ kind: 'fire', x, y, vx: Math.sin(a) * s, vy: -Math.cos(a) * s, life: rng.range(0.08, 0.18), max: 0.18, size: rng.range(3, 6), drag: 6 });
    }
  };

  fx.wake = (x, y, scale) => {
    add({ kind: 'wake', x, y, vx: 0, vy: 0, life: 0.9, max: 0.9, size: 3 * scale + 1, drag: 0 });
  };

  fx.puff = (x, y, scale = 1) => {
    add({ kind: 'smoke', x, y, vx: rng.range(-15, 15), vy: -rng.range(30, 60), life: 1.4, max: 1.4, size: rng.range(6, 11) * scale, drag: 0.5 });
  };

  fx.trail = (x, y, color, size = 3) => {
    add({ kind: 'trail', x, y, vx: 0, vy: 0, life: 0.25, max: 0.25, size, drag: 0, color });
  };

  fx.shock = (x, y, color, grow, width = 6, life = 0.7) => {
    rings.push({ x, y, r: 10, grow, life, max: life, color, width });
  };

  // A popup that would land on another one is stacked above it, and the one it covers fades out faster,
  // so a burst of kills reads as a neat column of scores.
  const textWidth = (t) => t.msg.length * t.size * 0.62 + 10;
  const overlaps = (a, b) => Math.abs(a.x - b.x) < (textWidth(a) + textWidth(b)) / 2 && Math.abs(a.y - b.y) < (a.size + b.size) / 2 + 3;
  fx.text = (x, y, msg, color = '#ffffff', size = 18) => {
    const popup = { x, y, msg, color, size, life: 1.0, max: 1.0 };
    for (let tries = 0; tries < 6; tries++) {
      const under = fx.texts.find((t) => overlaps(t, popup));
      if (!under) break;
      under.life = Math.min(under.life, 0.45);
      popup.y = under.y - (under.size + popup.size) / 2 - 4;
    }
    fx.texts.push(popup);
  };

  // Popups drift upward as they fade; keep any two that meet apart, the newer one above.
  function separateTexts() {
    for (let j = 1; j < fx.texts.length; j++) {
      for (let i = 0; i < j; i++) {
        const older = fx.texts[i];
        const newer = fx.texts[j];
        if (overlaps(older, newer)) {
          newer.y = Math.min(newer.y, older.y - (older.size + newer.size) / 2 - 4);
          older.life = Math.min(older.life, 0.45);
        }
      }
    }
  }

  fx.addShake = (amount) => {
    fx.shake = Math.min(30, fx.shake + amount);
  };

  fx.update = (dt) => {
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life -= dt;
      if (p.life <= 0) {
        parts.splice(i, 1);
        continue;
      }
      const d = Math.max(0, 1 - p.drag * dt);
      p.vx *= d;
      p.vy *= d;
      if (p.gravity) p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.spin) p.angle += p.spin * dt;
    }
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      r.life -= dt;
      r.r += r.grow * dt * (r.life / r.max + 0.2);
      if (r.life <= 0) rings.splice(i, 1);
    }
    for (let i = fx.texts.length - 1; i >= 0; i--) {
      const t = fx.texts[i];
      t.life -= dt;
      t.y -= 40 * dt;
      if (t.life <= 0) fx.texts.splice(i, 1);
    }
    separateTexts();
    fx.shake = Math.max(0, fx.shake - 40 * dt);
    fx.flash = Math.max(0, fx.flash - dt * 1.6);
  };

  fx.clear = () => {
    parts.length = 0;
    rings.length = 0;
    fx.texts.length = 0;
    fx.shake = 0;
    fx.flash = 0;
  };

  return fx;
}

export function drawEffects(g, fx, layer) {
  // layer 'under' draws wakes on the water; 'over' draws everything bright above the ships.
  if (layer === 'under') {
    g.fillStyle = 'rgba(200, 250, 255, 0.5)';
    for (const p of fx.parts) {
      if (p.kind !== 'wake') continue;
      const k = p.life / p.max;
      g.globalAlpha = k * 0.55;
      g.beginPath();
      g.ellipse(p.x, p.y, p.size * (2.4 - k * 1.4) * 3, p.size * 0.7, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
    return;
  }

  for (const p of fx.parts) {
    if (p.kind !== 'smoke') continue;
    const k = p.life / p.max;
    g.globalAlpha = k * 0.45;
    g.fillStyle = '#2a2233';
    g.beginPath();
    g.arc(p.x, p.y, p.size * (1.8 - k * 0.8), 0, Math.PI * 2);
    g.fill();
  }

  g.globalCompositeOperation = 'lighter';
  for (const p of fx.parts) {
    const k = p.life / p.max;
    if (p.kind === 'fire') {
      g.globalAlpha = Math.min(1, k * 1.4);
      g.fillStyle = k > 0.7 ? '#fff7c2' : k > 0.4 ? '#ffb02e' : '#ff3d2e';
      g.beginPath();
      g.arc(p.x, p.y, p.size * (0.4 + k), 0, Math.PI * 2);
      g.fill();
    } else if (p.kind === 'spark' || p.kind === 'trail') {
      g.globalAlpha = k;
      g.fillStyle = p.color;
      g.beginPath();
      g.arc(p.x, p.y, p.size * (0.5 + k * 0.5), 0, Math.PI * 2);
      g.fill();
    } else if (p.kind === 'spray') {
      g.globalAlpha = Math.min(1, k * 1.5) * 0.85;
      g.fillStyle = '#d8fdff';
      g.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size * 1.6);
    }
  }
  g.globalCompositeOperation = 'source-over';

  for (const p of fx.parts) {
    if (p.kind !== 'debris') continue;
    g.globalAlpha = Math.min(1, (p.life / p.max) * 2);
    g.save();
    g.translate(p.x, p.y);
    g.rotate(p.angle);
    g.fillStyle = '#2b1d22';
    g.fillRect(-p.size, -p.size / 2, p.size * 2, p.size);
    g.fillStyle = '#ff7a2e';
    g.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
    g.restore();
  }

  for (const r of fx.rings) {
    const k = r.life / r.max;
    g.globalAlpha = k;
    g.strokeStyle = r.color;
    g.lineWidth = r.width * k + 1;
    g.beginPath();
    if (r.flat) g.ellipse(r.x, r.y, r.r, r.r * 0.3, 0, 0, Math.PI * 2);
    else g.arc(r.x, r.y, r.r, 0, Math.PI * 2);
    g.stroke();
  }

  g.textAlign = 'center';
  for (const t of fx.texts) {
    const k = t.life / t.max;
    g.globalAlpha = Math.min(1, k * 2);
    g.font = `900 ${t.size}px Impact, "Arial Black", sans-serif`;
    g.lineWidth = 4;
    g.strokeStyle = 'rgba(0,0,0,0.7)';
    g.strokeText(t.msg, t.x, t.y);
    g.fillStyle = t.color;
    g.fillText(t.msg, t.x, t.y);
  }
  g.globalAlpha = 1;
}
