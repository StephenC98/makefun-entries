// Every sound is synthesised live with Web Audio: no sample files, no network.

let ctx = null;
let master = null;
let noiseBuffer = null;
let muted = false;
let musicTimer = null;
let musicStep = 0;

function ensureContext() {
  if (ctx) return ctx;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  ctx = new AudioCtx();
  master = ctx.createGain();
  master.gain.value = 0.5;
  const comp = ctx.createDynamicsCompressor();
  master.connect(comp);
  comp.connect(ctx.destination);
  noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return ctx;
}

export function unlockAudio() {
  const c = ensureContext();
  if (c && c.state === 'suspended') c.resume();
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone({ freq, to = freq, type = 'square', dur = 0.15, vol = 0.2, delay = 0 }) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain);
  gain.connect(master);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noise({ dur = 0.3, vol = 0.3, filter = 1200, to = 200, type = 'lowpass', delay = 0 }) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const biquad = ctx.createBiquadFilter();
  biquad.type = type;
  biquad.frequency.setValueAtTime(filter, t);
  biquad.frequency.exponentialRampToValueAtTime(Math.max(30, to), t + dur);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(biquad);
  biquad.connect(gain);
  gain.connect(master);
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur + 0.02);
}

export const sfx = {
  cannon() {
    tone({ freq: 220, to: 70, type: 'triangle', dur: 0.12, vol: 0.18 });
    noise({ dur: 0.09, vol: 0.12, filter: 3000, to: 600 });
  },
  hit() {
    tone({ freq: 900, to: 300, type: 'square', dur: 0.06, vol: 0.08 });
  },
  explode(big = false) {
    noise({ dur: big ? 1.1 : 0.55, vol: big ? 0.55 : 0.35, filter: big ? 1800 : 2400, to: 60 });
    tone({ freq: big ? 90 : 140, to: 30, type: 'sine', dur: big ? 0.9 : 0.4, vol: 0.4 });
  },
  splash() {
    noise({ dur: 0.25, vol: 0.08, filter: 5000, to: 900, type: 'bandpass' });
  },
  enemyFire() {
    tone({ freq: 160, to: 90, type: 'sawtooth', dur: 0.1, vol: 0.06 });
  },
  torpedo() {
    tone({ freq: 500, to: 120, type: 'sine', dur: 0.45, vol: 0.08 });
  },
  graze() {
    tone({ freq: 1400, to: 1900, type: 'sine', dur: 0.07, vol: 0.06 });
  },
  pickup() {
    [523, 659, 784, 1046].forEach((f, i) => tone({ freq: f, type: 'square', dur: 0.09, vol: 0.09, delay: i * 0.06 }));
  },
  salvo() {
    noise({ dur: 0.9, vol: 0.3, filter: 600, to: 4000, type: 'bandpass' });
    tone({ freq: 60, to: 240, type: 'sawtooth', dur: 0.5, vol: 0.2 });
  },
  playerHit() {
    noise({ dur: 0.8, vol: 0.5, filter: 1200, to: 50 });
    tone({ freq: 400, to: 40, type: 'sawtooth', dur: 0.7, vol: 0.25 });
  },
  waveClear() {
    [392, 523, 659, 784, 1046].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.22, vol: 0.14, delay: i * 0.1 }));
  },
  bossWarn() {
    for (let i = 0; i < 3; i++) tone({ freq: 220, to: 180, type: 'sawtooth', dur: 0.35, vol: 0.15, delay: i * 0.45 });
  },
  gameOver() {
    [523, 415, 330, 262, 196].forEach((f, i) => tone({ freq: f, to: f * 0.97, type: 'triangle', dur: 0.35, vol: 0.16, delay: i * 0.22 }));
  },
  start() {
    [262, 392, 523].forEach((f, i) => tone({ freq: f, type: 'square', dur: 0.12, vol: 0.1, delay: i * 0.08 }));
  },
};

// A low, driving sea-shanty bass line that loops while a run is live.
const BASS = [55, 0, 55, 65.4, 0, 73.4, 65.4, 0, 49, 0, 49, 58.3, 0, 65.4, 55, 0];

export function startMusic() {
  if (!ctx || musicTimer) return;
  musicStep = 0;
  musicTimer = setInterval(() => {
    const f = BASS[musicStep % BASS.length];
    if (f) tone({ freq: f, to: f * 0.98, type: 'sawtooth', dur: 0.16, vol: 0.07 });
    if (musicStep % 4 === 0) noise({ dur: 0.08, vol: 0.06, filter: 200, to: 60 });
    if (musicStep % 8 === 4) noise({ dur: 0.05, vol: 0.04, filter: 6000, to: 3000, type: 'highpass' });
    musicStep++;
  }, 140);
}

export function stopMusic() {
  clearInterval(musicTimer);
  musicTimer = null;
}
