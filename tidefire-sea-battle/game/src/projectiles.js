// Everything in flight: cannon shells, homing torpedoes that steer onto ships, and the enemy's shells,
// torpedoes and bombs.

import { VIEW, PLAYER } from './config.js';

const { width: W, height: H } = VIEW;

function nearestTarget(world, s) {
  let best = null;
  let bestD = Infinity;
  for (const e of world.enemies) {
    if (e.dead || (e.type === 'sub' && e.surface < 0.5) || e.x < 0 || e.x > W) continue;
    const d = Math.hypot(e.x - s.x, e.y - 20 * e.scale - s.y);
    if (d < bestD) {
      bestD = d;
      best = e;
    }
  }
  return best;
}

function steerHoming(world, s, dt) {
  s.life -= dt;
  const target = nearestTarget(world, s);
  const speed = PLAYER.homingSpeed;
  if (target) {
    const want = Math.atan2(target.y - 20 * target.scale - s.y, target.x - s.x);
    const have = Math.atan2(s.vy, s.vx);
    let turn = want - have;
    while (turn > Math.PI) turn -= Math.PI * 2;
    while (turn < -Math.PI) turn += Math.PI * 2;
    const a = have + Math.max(-4 * dt, Math.min(4 * dt, turn));
    s.vx = Math.cos(a) * speed;
    s.vy = Math.sin(a) * speed;
  }
  world.fx.trail(s.x, s.y, '#ff4fd8', 3.5);
}

export function updateProjectiles(world, dt) {
  for (const s of world.shells) {
    if (s.homing) steerHoming(world, s, dt);
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (!s.homing && world.rng.chance(0.7)) world.fx.trail(s.x, s.y, s.big ? '#8fd9ff' : '#bff9ff', s.big ? 4 : 2.5);
  }
  for (const b of world.shots) {
    if (b.gravity) b.vy += b.gravity * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.kind === 'shell' && world.rng.chance(0.5)) world.fx.trail(b.x, b.y, '#ff7a2e', 3);
    if (b.kind === 'torpedo' && world.rng.chance(0.5)) world.fx.wake(b.x, b.y - 18, 0.4);
  }
  world.shots = world.shots.filter((b) => b.y < H + 30 && b.x > -40 && b.x < W + 40);
}
