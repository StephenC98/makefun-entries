// Wave plans: which ships sail in, in which lane, from which side and when. Every fifth wave is IRONMAW.

import { LANES } from './config.js';

export function isBossWave(n) {
  return n % 5 === 0;
}

// Which designs may appear from a given wave, with their weights.
function roster(n) {
  const list = [['skiff', 4], ['gunboat', 3]];
  if (n >= 2) list.push(['sub', 2]);
  if (n >= 3) list.push(['destroyer', 2 + Math.min(3, n - 3)]);
  if (n >= 4) list.push(['bomber', 2 + Math.min(2, n - 4)]);
  return list;
}

function weighted(rng, list) {
  const total = list.reduce((s, [, w]) => s + w, 0);
  let r = rng.next() * total;
  for (const [type, w] of list) {
    r -= w;
    if (r <= 0) return type;
  }
  return list[0][0];
}

export function planWave(n, rng) {
  const spawns = [];
  if (isBossWave(n)) {
    spawns.push({ at: 1.5, type: 'ironmaw', lane: 1, dir: 1, elite: false });
    const escorts = 2 + Math.floor(n / 5);
    for (let i = 0; i < escorts; i++) {
      spawns.push({ at: 6 + i * 5, type: i % 2 ? 'bomber' : 'skiff', lane: 3, dir: i % 2 ? -1 : 1, elite: n >= 10 });
    }
    return spawns;
  }
  const count = Math.min(34, 8 + n * 3);
  const list = roster(n);
  let at = 0.8;
  // Ships arrive in squadrons so the pattern of each wave reads at a glance.
  while (spawns.length < count) {
    const type = weighted(rng, list);
    const squad = type === 'skiff' ? rng.int(3, 4) : type === 'destroyer' ? rng.int(1, 2) : rng.int(2, 3);
    const dir = rng.sign();
    const lane = type === 'bomber' ? -1 : type === 'sub' ? rng.int(2, 3) : rng.int(0, LANES.length - 2);
    for (let i = 0; i < squad && spawns.length < count; i++) {
      spawns.push({ at: at + i * 0.7, type, lane, dir, elite: n >= 7 && rng.chance(0.15 + n * 0.01) });
    }
    // From wave 6 a second squadron often sails in at the same moment from the other side, a lane apart: a pincer.
    if (n >= 6 && rng.chance(0.55)) {
      const pincer = weighted(rng, list);
      const pincerLane = pincer === 'bomber' ? -1 : Math.min(LANES.length - 1, Math.max(0, lane) + 1);
      for (let i = 0; i < 2 && spawns.length < count; i++) {
        spawns.push({ at: at + i * 0.7, type: pincer, lane: pincerLane, dir: -dir, elite: false });
      }
    }
    at += Math.max(0.5, 1.9 - n * 0.12) + squad * 0.25;
  }
  return spawns.sort((a, b) => a.at - b.at);
}

// How hard the enemies push in a wave: fire rate and shot speed both climb.
export function waveHeat(n) {
  return {
    fireRate: 0.7 + (n - 1) * 0.12, // gentle first waves, then the guns quicken
    shotSpeed: 1 + (n - 1) * 0.045,
    sailSpeed: 1 + (n - 1) * 0.03,
  };
}
