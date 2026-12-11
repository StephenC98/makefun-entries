// The backdrop: a banded sky, a striped sun, drifting cloud banks and a rolling sea with lane swells.

import { VIEW, LANES } from './config.js';

const { width: W, height: H, horizon: HZ } = VIEW;

export function drawSky(g, mood, t) {
  const sky = g.createLinearGradient(0, 0, 0, HZ);
  mood.sky.forEach((c, i) => sky.addColorStop(i / (mood.sky.length - 1), c));
  g.fillStyle = sky;
  g.fillRect(0, 0, W, HZ + 1);

  // Stars in the upper sky.
  g.fillStyle = 'rgba(255,255,255,0.7)';
  for (let i = 0; i < 46; i++) {
    const x = (i * 211.7) % W;
    const y = (i * 53.3) % (HZ * 0.45);
    const tw = 0.5 + 0.5 * Math.sin(t * 2 + i);
    g.globalAlpha = 0.25 + tw * 0.5;
    g.fillRect(x, y, 2, 2);
  }
  g.globalAlpha = 1;

  // A big striped sun sinking into the horizon.
  const sx = W * 0.5;
  const sy = HZ - 8;
  const r = 118;
  const sun = g.createLinearGradient(0, sy - r, 0, sy);
  sun.addColorStop(0, mood.sun[0]);
  sun.addColorStop(1, mood.sun[1]);
  g.save();
  g.shadowColor = mood.sun[1];
  g.shadowBlur = 60;
  g.fillStyle = sun;
  g.beginPath();
  g.arc(sx, sy, r, Math.PI, 0);
  g.fill();
  g.restore();
  g.fillStyle = mood.sky[2];
  for (let i = 0; i < 7; i++) {
    const y = sy - 12 - i * 13 + ((t * 8) % 13);
    const h = 3 + (6 - i) * 0.9;
    if (y < sy - r) continue;
    g.fillRect(sx - r, y, r * 2, h);
  }

  // Cloud banks drawn as layered ellipses, drifting slowly.
  for (let layer = 0; layer < 2; layer++) {
    g.fillStyle = layer === 0 ? 'rgba(20,6,40,0.28)' : 'rgba(10,4,24,0.45)';
    const speed = layer === 0 ? 6 : 12;
    const baseY = layer === 0 ? HZ - 70 : HZ - 22;
    for (let i = 0; i < 7; i++) {
      const x = ((i * 190 + t * speed) % (W + 300)) - 150;
      for (let k = 0; k < 4; k++) {
        g.beginPath();
        g.ellipse(x + k * 34, baseY - Math.sin(i + k) * 8, 40 + k * 6, 6 + (k % 2) * 4, 0, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
}

export function drawLightning(g, strike) {
  if (!strike || strike.life <= 0) return;
  g.save();
  g.globalAlpha = Math.min(1, strike.life * 4);
  g.strokeStyle = '#e8fbff';
  g.shadowColor = '#8fe8ff';
  g.shadowBlur = 20;
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(strike.points[0][0], strike.points[0][1]);
  for (const [x, y] of strike.points) g.lineTo(x, y);
  g.stroke();
  g.restore();
}

export function drawSea(g, mood, t) {
  const sea = g.createLinearGradient(0, HZ, 0, H);
  sea.addColorStop(0, mood.seaTop);
  sea.addColorStop(1, mood.seaBottom);
  g.fillStyle = sea;
  g.fillRect(0, HZ, W, H - HZ);

  // The sun's shimmering reflection column.
  g.globalCompositeOperation = 'lighter';
  for (let y = HZ + 4; y < H; y += 7) {
    const k = (y - HZ) / (H - HZ);
    const w = 110 * (1 - k * 0.5) + Math.sin(y * 0.3 + t * 3) * 18;
    g.globalAlpha = (1 - k) * 0.35;
    g.fillStyle = mood.glint;
    g.fillRect(W / 2 - w + Math.sin(y + t * 2) * 10, y, w * 2, 2);
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';

  // Horizon glow line.
  g.fillStyle = mood.glint;
  g.globalAlpha = 0.8;
  g.fillRect(0, HZ, W, 2);
  g.globalAlpha = 1;

  // Rolling swell lines, denser and brighter toward the shore.
  for (let row = 0; row < 16; row++) {
    const k = row / 15;
    const y = HZ + 14 + k * k * (H - HZ - 10);
    const amp = 2 + k * 6;
    const len = 14 + k * 46;
    g.strokeStyle = mood.foam;
    g.globalAlpha = 0.12 + k * 0.22;
    g.lineWidth = 1 + k * 1.5;
    g.beginPath();
    for (let x = -60; x < W + 60; x += len * 2.4) {
      const ox = x + ((t * (10 + k * 30) + row * 37) % (len * 2.4));
      const oy = y + Math.sin(ox * 0.02 + t * 1.5 + row) * amp;
      g.moveTo(ox, oy);
      g.quadraticCurveTo(ox + len / 2, oy - amp, ox + len, oy);
    }
    g.stroke();
  }
  g.globalAlpha = 1;
}

// Faint lane guides so a player reads where ships sail.
export function drawLaneHints(g, mood) {
  g.strokeStyle = mood.foam;
  g.setLineDash([4, 14]);
  g.globalAlpha = 0.08;
  g.lineWidth = 1;
  for (const lane of LANES) {
    g.beginPath();
    g.moveTo(0, lane.y + 4);
    g.lineTo(W, lane.y + 4);
    g.stroke();
  }
  g.setLineDash([]);
  g.globalAlpha = 1;
}

// The shoreline the player's gunboat patrols.
export function drawShore(g, mood, t) {
  const y = H - 22;
  g.fillStyle = 'rgba(0,0,0,0.55)';
  g.fillRect(0, y, W, 22);
  g.strokeStyle = mood.foam;
  g.globalAlpha = 0.5;
  g.lineWidth = 2;
  g.beginPath();
  for (let x = 0; x <= W; x += 16) {
    const yy = y + Math.sin(x * 0.05 + t * 3) * 2;
    if (x === 0) g.moveTo(x, yy);
    else g.lineTo(x, yy);
  }
  g.stroke();
  g.globalAlpha = 1;
}
