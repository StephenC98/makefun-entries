// A simple captain that plays the attract-mode demo: picks the nearest threat, leads its shots and dodges fire.

import { PLAYER, VIEW } from './config.js';
import { turretTip } from './player.js';

export function autopilotControl(world, { dodge = true } = {}) {
  const p = world.player;
  const tip = turretTip(p);
  const control = { move: 0, aim: 0, fire: false, salvo: false };
  if (p.dead) return control;

  // Target: the ship nearest the shore first, surfaced subs and planes included.
  let target = null;
  let best = -Infinity;
  for (const e of world.enemies) {
    if (e.x < 20 || e.x > VIEW.width - 20) continue;
    if (e.type === 'sub' && e.surface < 0.5) continue;
    const score = e.y - Math.abs(e.x - p.x) * 0.25 + (e.type === 'ironmaw' ? -200 : 0);
    if (score > best) {
      best = score;
      target = e;
    }
  }
  for (const b of world.shots) {
    if (b.hp && b.y > p.y - 260 && Math.abs(b.x - p.x) < 140) target = { x: b.x, y: b.y, vx: b.vx, vy: b.vy };
  }

  let wantX = p.x;
  if (target) {
    const vx = target.vx ?? target.dir * target.def.speed * world.heat.sailSpeed;
    const dist = Math.hypot(target.x - tip.tx, target.y - tip.ty);
    const lead = target.x + vx * (dist / PLAYER.shellSpeed);
    const aim = Math.atan2(lead - tip.tx, tip.ty - (target.y - 10));
    control.aim = Math.max(-PLAYER.maxAim, Math.min(PLAYER.maxAim, aim));
    control.fire = Math.abs(control.aim - p.aim) < 0.12;
    wantX = lead;
  }
  for (const c of world.powerups) if (c.y > p.y - 200) wantX = c.x;

  // Dodge: step away from any shot whose path crosses the boat soon.
  let threat = 0;
  if (dodge) {
    for (const b of world.shots) {
      const dy = p.y - b.y;
      if (dy < -10 || dy > 230) continue;
      const tHit = b.vy > 1 ? dy / b.vy : 9;
      const xAt = b.x + b.vx * tHit;
      if (Math.abs(xAt - p.x) < 58) {
        threat += 1;
        wantX = p.x + (xAt < p.x ? 120 : -120);
      }
    }
    if (wantX < PLAYER.minX + 20) wantX = p.x + 140;
    if (wantX > PLAYER.maxX - 20) wantX = p.x - 140;
  }
  const dx = wantX - p.x;
  control.move = Math.abs(dx) < 8 ? 0 : Math.sign(dx);
  control.salvo = dodge && threat >= 4 && world.salvos > 0;
  return control;
}
