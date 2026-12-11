// Combat rules: shells against ships, enemy fire against the gunboat, grazes, chains and score popups.

import { VIEW, PLAYER, CHAIN, SCORE, LANES } from './config.js';
import { sfx } from './audio.js';
import { dropPowerup, collectPowerup } from './powerups.js';

const { width: W, height: H } = VIEW;

export function multiplier(world) {
  return Math.min(CHAIN.maxMult, 1 + Math.floor(world.chain / CHAIN.perStep));
}

function addChain(world) {
  const before = multiplier(world);
  world.chain++;
  world.stats.bestChain = Math.max(world.stats.bestChain, world.chain);
  const after = multiplier(world);
  if (after > before) {
    // One chain popup at a time, centred under the HUD.
    world.fx.texts = world.fx.texts.filter((t) => !t.msg.startsWith('CHAIN x'));
    world.fx.text(W / 2, 200, `CHAIN x${after}!`, after >= 6 ? '#ff4fd8' : '#ffe14d', 30 + after * 3);
    world.fx.addShake(3);
  }
}

function breakChain(world) {
  if (world.chain >= CHAIN.perStep) world.fx.text(world.player.x, world.player.y - 70, 'CHAIN BROKEN', '#ff7a7a', 16);
  world.chain = 0;
}

function hitEnemy(world, e, shell) {
  if (e.type === 'sub' && e.surface < 0.45) return false; // dived: the shell passes over
  if (e.intro > 0) {
    // IRONMAW's armour holds while it steams in: shells glance off.
    world.fx.sparks(shell.x, shell.y, '#ffffff', 6);
    return true;
  }
  e.hp -= shell.big || shell.homing ? 2 : shell.pellet ? 0.6 : 1;
  e.flash = 0.08;
  world.stats.hits++;
  addChain(world);
  world.fx.sparks(shell.x, shell.y, '#fff6a8', 10);
  world.fx.addShake(e.type === 'ironmaw' ? 1.2 : 0.6);
  if (!world.silent) sfx.hit();
  if (e.hp <= 0) sinkEnemy(world, e);
  return true;
}

function sinkEnemy(world, e) {
  const laneWorth = e.type === 'bomber' ? 1.8 : e.type === 'ironmaw' ? 1 : LANES[Math.max(0, e.lane)].worth;
  const mult = multiplier(world);
  const points = Math.round(e.def.points * laneWorth * mult * (e.elite ? 2 : 1));
  world.score += points;
  world.stats.kills++;
  const big = e.type === 'ironmaw' || e.type === 'destroyer';
  world.fx.explosion(e.x, e.y - 10 * e.scale, e.scale * (e.type === 'ironmaw' ? 2.2 : 1), big);
  world.fx.text(e.x, e.y - 44 * e.scale, `+${points}${mult > 1 ? ` x${mult}` : ''}`, mult >= 4 ? '#ff6bd5' : '#ffe14d', 18 + mult * 2);
  if (e.type === 'ironmaw') {
    for (let i = 0; i < 8; i++) world.fx.explosion(e.x + world.rng.range(-170, 170), e.y - world.rng.range(0, 100), 1.2, true);
    world.banner = { text: 'IRONMAW SUNK', sub: `+${points}`, life: 2.8, max: 2.8, color: '#ff6bd5' };
    world.boss = null;
    world.stats.bossesSunk++;
  }
  if (!world.silent) sfx.explode(big);
  e.dead = true;
  if (e.type === 'ironmaw') {
    dropPowerup(world, e.x - 60, e.y, 'repair');
    dropPowerup(world, e.x + 60, e.y, 'salvo');
  } else if (world.rng.chance(0.09) || world.stats.kills % 10 === 0) dropPowerup(world, e.x, e.y - 10);
}

function hitPlayer(world, b) {
  const p = world.player;
  if (p.invuln > 0 || p.dead) return;
  if (p.shield > 0) {
    p.shield = 0;
    p.invuln = 0.8;
    world.fx.shock(p.x, p.y - 8, '#7ef9ff', 400, 6, 0.5);
    world.fx.text(p.x, p.y - 90, 'SHIELD BROKEN', '#7ef9ff', 20);
    if (!world.silent) sfx.hit();
    return;
  }
  world.waveHits++;
  breakChain(world);
  world.fx.explosion(p.x, p.y - 6, 1.3, true);
  world.fx.flashColor = '#ff2f5e';
  world.fx.flash = 0.6;
  if (!world.silent) sfx.playerHit();
  // Clear the shots around the wreck so a respawn is never an instant second death.
  world.shots = world.shots.filter((s) => Math.hypot(s.x - p.x, s.y - p.y) > 220);
  world.deathReason = b.source || 'ENEMY FIRE';
  world.fx.text(p.x, p.y - 80, `HIT BY ${world.deathReason}`, '#ff2f5e', 20);
  if (world.demo) {
    p.invuln = PLAYER.invulnTime;
    return;
  }
  world.lives--;
  if (world.lives <= 0) {
    p.dead = true;
    world.deathTimer = 1.4;
  } else p.invuln = PLAYER.invulnTime;
}

function inHull(s, e) {
  const half = (e.def.length / 2) * e.scale;
  const top = e.type === 'bomber' ? 14 : e.type === 'ironmaw' ? 130 : 40;
  return Math.abs(s.x - e.x) < half && s.y > e.y - top * e.scale && s.y < e.y + 14 * e.scale;
}

export function resolveCollisions(world) {
  const p = world.player;

  // Player shells and torpedoes against ships, planes, enemy torpedoes and bombs.
  for (const s of world.shells) {
    for (const e of world.enemies) {
      if (!e.dead && inHull(s, e) && hitEnemy(world, e, s)) {
        s.dead = true;
        break;
      }
    }
    if (s.dead) continue;
    for (const b of world.shots) {
      if (b.hp && Math.hypot(s.x - b.x, s.y - b.y) < b.r + 8) {
        b.dead = true;
        s.dead = true;
        addChain(world);
        world.score += SCORE.torpedo * multiplier(world);
        world.fx.explosion(b.x, b.y, 0.45);
        if (!world.silent) sfx.explode(false);
        break;
      }
    }
    const gone = s.y < -10 || s.x < -10 || s.x > W + 10 || (s.homing && s.life <= 0);
    if (!s.dead && gone) {
      s.dead = true;
      if (!s.homing) breakChain(world);
    }
  }

  // Enemy fire against the player: a hit, or a graze that pays for sailing close.
  if (!p.dead) {
    const cx = p.x;
    const cy = p.y - 8;
    for (const b of world.shots) {
      if (b.dead) continue;
      const d = Math.hypot(b.x - cx, (b.y - cy) * 1.4);
      if (d < PLAYER.hitRadius + b.r) {
        b.dead = true;
        hitPlayer(world, b);
      } else if (d < PLAYER.grazeRadius && !b.grazed && p.invuln <= 0) {
        b.grazed = true;
        world.stats.grazes++;
        world.score += SCORE.graze * multiplier(world);
        world.fx.sparks(b.x, b.y, '#7ef9ff', 6);
        world.fx.text(cx + (b.x < cx ? -46 : 46), cy - 44, 'GRAZE', '#7ef9ff', 15);
        if (!world.silent) sfx.graze();
      }
    }
    for (const c of world.powerups) {
      if (!c.taken && Math.hypot(c.x - cx, c.y - cy) < 60) collectPowerup(world, c);
    }
  }

  for (const b of world.shots) {
    if (!b.dead && b.kind !== 'shell' && b.y > H - 26) {
      b.dead = true;
      world.fx.splash(b.x, b.y, 1);
    }
  }

  world.shells = world.shells.filter((s) => !s.dead);
  world.shots = world.shots.filter((b) => !b.dead);
  world.powerups = world.powerups.filter((c) => !c.taken);
  world.enemies = world.enemies.filter((e) => !e.dead);
}
