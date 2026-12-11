// Every sound is synthesised with Web Audio: no audio files. Letters clink (heavier letters
// clink lower), a perfect balance rings a brass chord, a heavy word thuds.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, start, length, { type = 'sine', gain = 0.5, glide = 0 } = {}) {
    const c = ensure();
    if (!c || muted) return;
    const t = c.currentTime + start;
    const osc = c.createOscillator();
    const amp = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (glide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq * glide), t + length);
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.exponentialRampToValueAtTime(gain, t + 0.008);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + length);
    osc.connect(amp).connect(master);
    osc.start(t);
    osc.stop(t + length + 0.02);
  }

  return {
    unlock: ensure,
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() {
      return muted;
    },
    /** A metal clink; heavy letters ring lower. */
    letter(weight) {
      const f = 1500 - weight * 110;
      tone(f, 0, 0.12, { type: 'triangle', gain: 0.35 });
      tone(f * 2.71, 0, 0.06, { type: 'sine', gain: 0.12 });
    },
    erase() {
      tone(520, 0, 0.07, { type: 'triangle', gain: 0.2, glide: 0.7 });
    },
    perfect(streak) {
      const base = 523.25 * Math.pow(2, Math.min(streak - 1, 5) / 12);
      [1, 1.25, 1.5, 2].forEach((m, i) => tone(base * m, i * 0.07, 0.9, { type: 'triangle', gain: 0.32 }));
      tone(base * 4, 0.3, 0.6, { type: 'sine', gain: 0.1 });
    },
    close() {
      tone(660, 0, 0.25, { type: 'triangle', gain: 0.3 });
      tone(784, 0.08, 0.3, { type: 'triangle', gain: 0.25 });
    },
    light() {
      tone(440, 0, 0.3, { type: 'sine', gain: 0.3, glide: 0.8 });
    },
    heavy() {
      tone(110, 0, 0.45, { type: 'sawtooth', gain: 0.25, glide: 0.5 });
      tone(70, 0, 0.5, { type: 'sine', gain: 0.5, glide: 0.6 });
    },
    nudge() {
      tone(300, 0, 0.1, { type: 'square', gain: 0.1 });
    },
    tick() {
      tone(1800, 0, 0.03, { type: 'square', gain: 0.05 });
    },
    end() {
      [523, 440, 349, 262].forEach((f, i) => tone(f, i * 0.16, 0.5, { type: 'triangle', gain: 0.25 }));
    },
  };
}
