// The day-night clock: the hour, the day count, how dark it is and the colour of the sky's tint.

import { DAY_LENGTH, START_HOUR } from './config.js';

export function createClock(hour = START_HOUR) {
  return { elapsed: 0, hour, day: 1 };
}

/** Advances the clock and returns the events crossed this frame: 'dawn', 'dusk' or 'night'. */
export function updateClock(clock, dt) {
  const before = clock.hour;
  clock.elapsed += dt;
  clock.hour = (clock.hour + (dt / DAY_LENGTH) * 24) % 24;
  const crossed = (h) => (before < h && clock.hour >= h) || (before > clock.hour && (before < h || clock.hour >= h));
  const events = [];
  if (crossed(6)) {
    clock.day++;
    events.push('dawn');
  }
  if (crossed(18)) events.push('dusk');
  if (crossed(20.5)) events.push('night');
  return events;
}

const ramp = (h, a, b) => Math.max(0, Math.min(1, (h - a) / (b - a)));

/** 0 in full day up to 1 at the dead of night. */
export function darkness(hour) {
  if (hour >= 7 && hour < 17.5) return 0;
  if (hour >= 17.5 && hour < 20.5) return ramp(hour, 17.5, 20.5);
  if (hour >= 5 && hour < 7) return 1 - ramp(hour, 5, 7);
  return 1;
}

/** Warm light at dusk and dawn, 0..1. */
export function goldenHour(hour) {
  if (hour >= 16 && hour < 19.5) return Math.sin(ramp(hour, 16, 19.5) * Math.PI);
  if (hour >= 5 && hour < 8) return Math.sin(ramp(hour, 5, 8) * Math.PI) * 0.7;
  return 0;
}

export function isNight(hour) {
  return darkness(hour) > 0.55;
}

/** Real seconds until the clock next reads `target` o'clock. */
export function secondsUntil(hour, target) {
  return (((target - hour + 24) % 24) / 24) * DAY_LENGTH;
}

export function formatClock(hour) {
  const h = Math.floor(hour);
  const m = Math.floor((hour - h) * 6) * 10;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
