// Sound: the hand-made samples (coin, hit, start, game over) and Web Audio synthesis for every other effect
// and for the background music, a bright pentatonic tune by day and a slow minor drone at night.

import { SOUND_URLS } from './assets.js';

const DAY_SCALE = [0, 2, 4, 7, 9, 12, 14, 16];
const NIGHT_SCALE = [0, 3, 5, 7, 10, 12, 15];
const DAY_TUNE = [0, 2, 4, 2, 5, 4, 2, 1, 0, 2, 4, 6, 5, 4, 3, 2];
const NIGHT_TUNE = [0, -1, 2, -1, 3, -1, 2, 1, 0, -1, 4, -1, 3, 2, 1, -1];

export function createAudio() {
  const audio = { ctx: null, master: null, music: null, sfx: null, samples: {}, muted: false, night: false, step: 0, nextNote: 0, playing: false };
  return audio;
}

/** Starts the audio graph on the first click or key press (browsers require a gesture). */
export async function unlockAudio(audio) {
  if (audio.ctx) {
    if (audio.ctx.state === 'suspended') audio.ctx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  const ctx = new AC();
  audio.ctx = ctx;
  audio.master = ctx.createGain();
  audio.master.gain.value = audio.muted ? 0 : 0.8;
  audio.master.connect(ctx.destination);
  audio.music = ctx.createGain();
  audio.music.gain.value = 0.22;
  audio.music.connect(audio.master);
  audio.sfx = ctx.createGain();
  audio.sfx.gain.value = 0.7;
  audio.sfx.connect(audio.master);
  await Promise.all(
    Object.entries(SOUND_URLS).map(async ([name, url]) => {
      try {
        const res = await fetch(url);
        audio.samples[name] = await ctx.decodeAudioData(await res.arrayBuffer());
      } catch {
        // a sample that fails to load falls back to a synthesised sound
      }
    }),
  );
}

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  if (audio.master) audio.master.gain.value = audio.muted ? 0 : 0.8;
  return audio.muted;
}

function sample(audio, name, { rate = 1, gain = 1 } = {}) {
  const buf = audio.samples[name];
  if (!buf) return false;
  const src = audio.ctx.createBufferSource();
  src.buffer = buf;
  src.playbackRate.value = rate;
  const g = audio.ctx.createGain();
  g.gain.value = gain;
  src.connect(g).connect(audio.sfx);
  src.start();
  return true;
}

function tone(audio, { type = 'square', freq = 440, to = null, dur = 0.12, gain = 0.25, delay = 0, dest = audio.sfx }) {
  const ctx = audio.ctx;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(dest);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

function noise(audio, { dur = 0.1, gain = 0.3, freq = 1200, q = 1, type = 'bandpass', delay = 0 }) {
  const ctx = audio.ctx;
  const t = ctx.currentTime + delay;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.value = gain;
  src.connect(f).connect(g).connect(audio.sfx);
  src.start(t);
}

const EFFECTS = {
  chop: (a) => {
    noise(a, { dur: 0.08, gain: 0.5, freq: 700, q: 2 });
    tone(a, { type: 'triangle', freq: 180, to: 90, dur: 0.1, gain: 0.3 });
  },
  mine: (a) => {
    noise(a, { dur: 0.06, gain: 0.45, freq: 2600, q: 4 });
    tone(a, { type: 'square', freq: 520, to: 300, dur: 0.07, gain: 0.12 });
  },
  pick: (a) => noise(a, { dur: 0.09, gain: 0.35, freq: 3000, q: 0.7, type: 'highpass' }),
  crystal: (a) => {
    tone(a, { type: 'sine', freq: 1320, dur: 0.25, gain: 0.18 });
    tone(a, { type: 'sine', freq: 1980, dur: 0.3, gain: 0.12, delay: 0.05 });
  },
  pickup: (a) => sample(a, 'coin', { rate: 1 + Math.random() * 0.15, gain: 0.55 }) || tone(a, { freq: 880, to: 1320, dur: 0.1, gain: 0.15 }),
  gem: (a) => sample(a, 'coin', { rate: 1.3, gain: 0.8 }) || tone(a, { freq: 1320, to: 2640, dur: 0.15, gain: 0.15 }),
  hit: (a) => sample(a, 'hit', { rate: 1 + Math.random() * 0.2, gain: 0.7 }) || noise(a, { dur: 0.1, gain: 0.5, freq: 900 }),
  hurt: (a) => sample(a, 'hit', { rate: 0.6, gain: 0.9 }) || tone(a, { freq: 300, to: 80, dur: 0.25, gain: 0.3 }),
  swing: (a) => noise(a, { dur: 0.07, gain: 0.18, freq: 1800, q: 0.6 }),
  build: (a) => {
    tone(a, { type: 'triangle', freq: 140, to: 70, dur: 0.18, gain: 0.4 });
    noise(a, { dur: 0.12, gain: 0.3, freq: 500, q: 1.5, delay: 0.02 });
  },
  ignite: (a) => {
    noise(a, { dur: 0.5, gain: 0.35, freq: 900, q: 0.5, type: 'lowpass' });
    tone(a, { type: 'sawtooth', freq: 110, to: 220, dur: 0.4, gain: 0.08 });
  },
  eat: (a) => {
    tone(a, { type: 'square', freq: 392, dur: 0.07, gain: 0.12 });
    tone(a, { type: 'square', freq: 523, dur: 0.1, gain: 0.12, delay: 0.08 });
  },
  zap: (a) => tone(a, { type: 'sawtooth', freq: 1800, to: 240, dur: 0.18, gain: 0.12 }),
  deny: (a) => tone(a, { type: 'square', freq: 160, dur: 0.12, gain: 0.12 }),
  click: (a) => tone(a, { type: 'square', freq: 660, dur: 0.04, gain: 0.08 }),
  upgrade: (a) => [523, 659, 784, 1047].forEach((f, i) => tone(a, { type: 'square', freq: f, dur: 0.12, gain: 0.12, delay: i * 0.07 })),
  growl: (a) => tone(a, { type: 'sawtooth', freq: 70, to: 45, dur: 0.45, gain: 0.16 }),
  vanish: (a) => tone(a, { type: 'sine', freq: 600, to: 90, dur: 0.35, gain: 0.18 }),
  night: (a) => [220, 261.6, 329.6].forEach((f) => tone(a, { type: 'sine', freq: f / 2, dur: 2.2, gain: 0.12 })),
  dawn: (a) => [523, 659, 784].forEach((f, i) => tone(a, { type: 'triangle', freq: f, dur: 0.6, gain: 0.1, delay: i * 0.15 })),
  start: (a) => sample(a, 'start', { gain: 0.6 }) || EFFECTS.dawn(a),
  gameover: (a) => sample(a, 'gameover', { gain: 0.8 }) || [392, 330, 262, 196].forEach((f, i) => tone(a, { freq: f, dur: 0.3, gain: 0.15, delay: i * 0.25 })),
};

export function playSound(audio, name) {
  if (!audio.ctx || audio.ctx.state !== 'running') return;
  EFFECTS[name]?.(audio);
}

export function setMusic(audio, playing, night) {
  audio.playing = playing;
  audio.night = night;
}

/** Schedules the next notes of the background music a little ahead of time; call every frame. */
export function updateMusic(audio) {
  if (!audio.ctx || audio.ctx.state !== 'running' || !audio.playing) return;
  const ctx = audio.ctx;
  const beat = audio.night ? 0.42 : 0.24;
  if (audio.nextNote < ctx.currentTime) audio.nextNote = ctx.currentTime + 0.05;
  while (audio.nextNote < ctx.currentTime + 0.25) {
    const t = audio.nextNote - ctx.currentTime;
    const i = audio.step % 16;
    if (audio.night) {
      const deg = NIGHT_TUNE[i];
      if (deg >= 0) tone(audio, { type: 'triangle', freq: 196 * 2 ** (NIGHT_SCALE[deg] / 12), dur: 0.5, gain: 0.16, delay: t, dest: audio.music });
      if (i % 8 === 0) tone(audio, { type: 'sine', freq: 49, dur: 3.2, gain: 0.32, delay: t, dest: audio.music });
    } else {
      const deg = DAY_TUNE[i];
      tone(audio, { type: 'square', freq: 392 * 2 ** (DAY_SCALE[deg] / 12), dur: 0.16, gain: 0.07, delay: t, dest: audio.music });
      if (i % 4 === 0) tone(audio, { type: 'triangle', freq: 98 * 2 ** (DAY_SCALE[[0, 3, 4, 3][(i / 4) | 0]] / 12), dur: 0.5, gain: 0.2, delay: t, dest: audio.music });
    }
    audio.step++;
    audio.nextNote += beat;
  }
}
