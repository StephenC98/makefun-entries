// The player's gunboat: steering, cannon aim, spread shot, homing torpedo launcher and the tidal salvo.

import { VIEW, PLAYER } from './config.js';
import { sfx } from './audio.js';

const { width: W } = VIEW;

export function createPlayer() {
  return {
    x: W / 2,
    y: PLAYER.y,
    vx: 0,
    aim: 0,
    tilt: 0,
    cooldown: 0,
    homingCooldown: 0,
    homingSide: 1,
    recoil: 0,
    invuln: 0,
    shield: 0,
    spread: 0,
    homing: 0,
    dead: false,
  };
}

export function turretTip(p) {
  const tx = p.x + 16;
  const ty = p.y - 14;
  return { x: tx + Math.sin(p.aim) * 44, y: ty - Math.cos(p.aim) * 44, tx, ty };
}

// Aim, steer and fire from a control frame { move, aim, fire } that either a person or the autopilot fills.
export function updatePlayer(world, control, dt) {
  const p = world.player;
  if (p.dead) return;
  p.vx = control.move * PLAYER.speed;
  p.x = Math.max(PLAYER.minX, Math.min(PLAYER.maxX, p.x + p.vx * dt));
  p.tilt += (control.move * 0.06 - p.tilt) * Math.min(1, dt * 8);
  p.aim += (control.aim - p.aim) * Math.min(1, dt * 30);
  p.cooldown -= dt;
  p.homingCooldown -= dt;
  p.recoil = Math.max(0, p.recoil - dt * 6);
  p.invuln = Math.max(0, p.invuln - dt);
  p.spread = Math.max(0, p.spread - dt);
  p.homing = Math.max(0, p.homing - dt);
  if (control.fire && p.cooldown <= 0) {
    fireCannon(world);
    p.cooldown = PLAYER.fireDelay;
  }
  if (control.fire && p.homing > 0 && p.homingCooldown <= 0) {
    launchHomingTorpedo(world);
    p.homingCooldown = PLAYER.homingDelay;
  }
  if (Math.abs(p.vx) > 10 && world.rng.chance(0.5)) world.fx.wake(p.x - Math.sign(p.vx) * 54, p.y + 12, 1.1);
}

function fireCannon(world) {
  const p = world.player;
  const tip = turretTip(p);
  const offsets = p.spread > 0 ? [-0.3, -0.15, 0, 0.15, 0.3] : [0];
  const angles = offsets.map((o) => p.aim + o);
  for (const o of offsets) {
    const a = p.aim + o;
    // Spread pellets (every barrel but the centre one) hit lighter than the main shell.
    world.shells.push({ x: tip.x, y: tip.y, vx: Math.sin(a) * PLAYER.shellSpeed, vy: -Math.cos(a) * PLAYER.shellSpeed, big: false, pellet: o !== 0 });
  }
  world.stats.shotsFired += angles.length;
  p.recoil = 1;
  world.fx.muzzle(tip.x, tip.y, p.aim);
  world.fx.addShake(0.8);
  if (!world.silent) sfx.cannon();
}

// Homing torpedoes leave from alternate sides of the hull and curve onto the nearest ship.
function launchHomingTorpedo(world) {
  const p = world.player;
  p.homingSide = -p.homingSide;
  const x = p.x + p.homingSide * 40;
  world.shells.push({ x, y: p.y - 6, vx: p.homingSide * 160, vy: -260, homing: true, big: false, life: 3.2 });
  world.fx.sparks(x, p.y - 6, '#ff4fd8', 5);
  if (!world.silent) sfx.torpedo();
}

export function fireSalvo(world) {
  const p = world.player;
  const tip = turretTip(p);
  for (let i = 0; i < 13; i++) {
    const a = -1.0 + (i / 12) * 2.0;
    world.shells.push({ x: tip.tx, y: tip.ty, vx: Math.sin(a) * PLAYER.shellSpeed * 0.9, vy: -Math.cos(a) * PLAYER.shellSpeed * 0.9, big: true });
  }
  for (const b of world.shots) {
    world.fx.sparks(b.x, b.y, '#8fe8ff', 6);
    world.score += 10;
  }
  world.shots.length = 0;
  world.fx.shock(p.x, p.y - 10, '#7ef9ff', 900, 10, 0.9);
  world.fx.shock(p.x, p.y - 10, '#ffffff', 500, 4, 0.5);
  world.fx.text(p.x, p.y - 90, 'TIDAL SALVO!', '#7ef9ff', 28);
  world.fx.flash = 0.35;
  world.fx.flashColor = '#7ef9ff';
  world.fx.addShake(14);
  if (!world.silent) sfx.salvo();
}
