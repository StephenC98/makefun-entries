// Harvesting: chopping trees, breaking rocks, picking berries and prying crystals loose, with their drops.

import { TILE, NODES, PLAYER, SCORE, ITEMS, ZOOM } from './config.js';
import { objectAt, setObject } from './world.js';
import { addItem, blade } from './inventory.js';
import { burst, floatText, flyToSlot } from './particles.js';
import { slotCenter } from './hud.js';
import { SPRITES } from './sprites.js';
import { playSound } from './audio.js';

const CHIP_COLORS = { tree: '#b07a45', rock: '#a6a3ad', bush: '#d2304b', crystal: '#7dffb0' };
const ITEM_NAMES = { wood: 'WOOD', stone: 'STONE', berry: 'BERRIES', crystal: 'CRYSTAL' };

/** Strikes the resource node at world point (x,y) if the player can reach it. Returns true when it hit one. */
export function harvestAt(game, x, y) {
  const c = Math.floor(x / TILE);
  const r = Math.floor(y / TILE);
  const node = objectAt(game.world, c, r);
  if (!node || !NODES[node.type] || node.depleted) return false;
  const cx = c * TILE + TILE / 2;
  const cy = r * TILE + TILE / 2;
  const p = game.player;
  if (Math.hypot(cx - p.x, cy - p.y) > PLAYER.reach + TILE * 0.6) {
    floatText(game.fx, cx, cy - 30, 'TOO FAR', '#ffb3c0');
    return false;
  }
  const spec = NODES[node.type];
  node.hp -= blade(game.inv).power;
  node.flash = 0.12;
  burst(game.fx, cx, cy - 10, CHIP_COLORS[node.type], 6, 80, game.rng.next);
  playSound(game.audio, spec.sound);
  if (node.hp > 0) return true;

  const amount = game.rng.int(spec.amount[0], spec.amount[1]);
  const got = addItem(game.inv, spec.item, amount);
  if (got > 0) {
    floatText(game.fx, cx, cy - 34, `+${got} ${ITEM_NAMES[spec.item]}`, spec.item === 'crystal' ? '#7dffb0' : '#fff6d6');
    const slot = ITEMS.findIndex((it) => it.id === spec.item);
    const target = slotCenter(slot);
    flyToSlot(game.fx, SPRITES.icons[spec.item], (cx - game.cam.x) * ZOOM, (cy - 10 - game.cam.y) * ZOOM, slot, target.x, target.y, got);
    playSound(game.audio, spec.item === 'crystal' ? 'gem' : 'pickup');
  } else {
    floatText(game.fx, cx, cy - 34, 'SATCHEL FULL', '#ffb3c0');
  }
  if (spec.item === 'crystal') {
    game.stats.crystals += got;
    game.stats.score += SCORE.perCrystal * got;
    game.world.crystalsLeft--;
    burst(game.fx, cx, cy - 16, '#ffffff', 14, 140, game.rng.next);
  }
  if (spec.regrow > 0) {
    node.depleted = true;
    node.regrow = spec.regrow;
  } else {
    setObject(game.world, c, r, null);
  }
  return true;
}
