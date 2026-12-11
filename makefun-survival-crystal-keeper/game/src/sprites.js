// Pixel art drawn with code for everything the hand-made sheets do not cover: trees, rocks, berry bushes,
// walls, campfires, crystal wards, wisps and the HUD icons. Each sprite is painted on a small grid, given a
// dark outline and scaled up with hard edges, so it sits beside the 2x stage art.

const OUTLINE = '#1c1424';

export function makeSprite(w, h, paint, { scale = 2, outline = OUTLINE } = {}) {
  const grid = new Array(w * h).fill(null);
  const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
  const api = {
    px(x, y, c) {
      x = Math.round(x);
      y = Math.round(y);
      if (inside(x, y)) grid[y * w + x] = c;
    },
    rect(x, y, rw, rh, c) {
      for (let j = 0; j < rh; j++) for (let i = 0; i < rw; i++) api.px(x + i, y + j, typeof c === 'function' ? c(i, j) : c);
    },
    disc(cx, cy, r, c) {
      for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++)
        for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
          const dx = x - cx;
          const dy = y - cy;
          if (dx * dx + dy * dy <= r * r + 0.5) api.px(x, y, typeof c === 'function' ? c(dx, dy) : c);
        }
    },
  };
  paint(api);
  if (outline) {
    const edge = [];
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (grid[y * w + x]) continue;
        const n = [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ].some(([dx, dy]) => inside(x + dx, y + dy) && grid[(y + dy) * w + x + dx] && grid[(y + dy) * w + x + dx] !== 'glow');
        if (n) edge.push(y * w + x);
      }
    for (const i of edge) grid[i] = outline;
  }
  const canvas = document.createElement('canvas');
  canvas.width = w * scale;
  canvas.height = h * scale;
  const g = canvas.getContext('2d');
  for (let i = 0; i < grid.length; i++) {
    if (!grid[i] || grid[i] === 'glow') continue;
    g.fillStyle = grid[i];
    g.fillRect((i % w) * scale, Math.floor(i / w) * scale, scale, scale);
  }
  return canvas;
}

const TREE_PALETTES = [
  { dark: '#2b5d63', mid: '#3d7f80', light: '#79b9b0', cap: '#eef7ff' }, // frost pine
  { dark: '#56702a', mid: '#7b9634', light: '#b6cd5c', cap: null }, // dune acacia
  { dark: '#3f4136', mid: '#5c604c', light: '#8d9275', cap: '#c9c6bd' }, // ash tree
];
const ROCK_PALETTES = [
  { dark: '#5e6b80', mid: '#8796ad', light: '#c6d3e6' },
  { dark: '#8a5034', mid: '#b87650', light: '#e8b17e' },
  { dark: '#4a4750', mid: '#6d6a75', light: '#a6a3ad' },
];
const TRUNK = { dark: '#5a3620', mid: '#85552f', light: '#b07a45' };

function tree(p) {
  return makeSprite(18, 24, ({ rect, disc, px }) => {
    rect(7, 15, 4, 8, (i) => (i === 0 ? TRUNK.dark : i === 3 ? TRUNK.dark : TRUNK.mid));
    px(8, 22, TRUNK.light);
    const shade = (dx, dy) => (dy > 2.5 ? p.dark : dx < -1 && dy < -1 ? p.light : p.mid);
    disc(9, 10, 7, shade);
    disc(5, 12, 4.5, (dx, dy) => (dy > 1.5 ? p.dark : p.mid));
    disc(13, 12, 4.5, (dx, dy) => (dy > 1.5 ? p.dark : dx < 0 && dy < 0 ? p.light : p.mid));
    disc(9, 6, 4, (dx, dy) => (dx < 0 && dy < 0 ? p.light : p.mid));
    if (p.cap) {
      for (const [x, y] of [[7, 2], [8, 2], [9, 2], [10, 2], [6, 3], [11, 3], [3, 8], [4, 8], [14, 8], [15, 9]]) px(x, y, p.cap);
    }
  });
}

function stump() {
  return makeSprite(12, 8, ({ rect }) => {
    rect(3, 2, 6, 5, (i) => (i === 0 || i === 5 ? TRUNK.dark : TRUNK.mid));
    rect(3, 2, 6, 1, TRUNK.light);
    rect(5, 2, 2, 1, '#d9a86a');
  });
}

function rock(p) {
  return makeSprite(16, 12, ({ disc, rect }) => {
    disc(8, 7, 6, (dx, dy) => (dy > 2 ? p.dark : dx < 0 && dy < -1 ? p.light : p.mid));
    disc(4, 8, 3.5, (dx, dy) => (dy > 1 ? p.dark : p.mid));
    rect(2, 11, 12, 1, p.dark);
  });
}

function bush(withBerries) {
  return makeSprite(14, 12, ({ disc, px }) => {
    const shade = (dx, dy) => (dy > 1.5 ? '#2d5a2b' : dx < 0 && dy < -1 ? '#7fb85a' : '#4f8a3a');
    disc(7, 7, 5, shade);
    disc(4, 8, 3.5, shade);
    disc(10, 8, 3.5, shade);
    if (withBerries) {
      for (const [x, y] of [[4, 6], [8, 5], [10, 8], [6, 9], [3, 9], [11, 6]]) {
        px(x, y, '#d2304b');
        px(x + 1, y, '#9c1c36');
        px(x, y - 1, '#ff8aa0');
      }
    }
  });
}

function wall(cracked) {
  return makeSprite(16, 20, ({ rect, px }) => {
    for (let k = 0; k < 4; k++) {
      const x = k * 4;
      rect(x, 3, 4, 17, (i) => (i === 0 ? TRUNK.dark : i === 1 ? TRUNK.light : TRUNK.mid));
      px(x + 1, 1, TRUNK.mid);
      px(x + 2, 1, TRUNK.mid);
      px(x + 1, 2, TRUNK.light);
      px(x + 2, 2, TRUNK.mid);
      px(x + 1, 0, '#d9a86a');
    }
    rect(0, 7, 16, 1, '#c9b27a');
    rect(0, 14, 16, 1, '#c9b27a');
    if (cracked) {
      for (const [x, y] of [[5, 9], [6, 10], [6, 11], [11, 4], [10, 5], [13, 16], [12, 17]]) px(x, y, '#2a1a12');
    }
  });
}

function campfireBase(lit) {
  return makeSprite(18, 12, ({ rect, disc, px }) => {
    for (const [x, y] of [[2, 6], [5, 9], [9, 10], [13, 9], [15, 6], [9, 4], [5, 4], [13, 4]]) {
      disc(x, y, 1.6, (dx, dy) => (dy < 0 ? '#a7a3ad' : '#6d6a75'));
    }
    const log = lit ? '#7a4a2a' : '#3b3438';
    rect(4, 6, 10, 2, log);
    rect(8, 3, 2, 7, lit ? '#93603a' : '#2f2a2e');
    px(6, 6, lit ? '#ffb347' : '#555');
    px(11, 7, lit ? '#ffcf6b' : '#555');
  });
}

function flame(frame) {
  return makeSprite(10, 14, ({ disc, px }) => {
    const sway = [0, 1, -1][frame];
    disc(5, 9, 4, '#e2462b');
    disc(5 + sway * 0.5, 7, 3.2, '#ff8a2a');
    disc(5 + sway, 6, 2.2, '#ffd34d');
    px(5 + sway, 2, '#ff8a2a');
    px(5 + sway, 3, '#ffb347');
    px(5 + sway * 2, 1, '#e2462b');
    px(5, 10, '#fff2b0');
  }, { outline: null });
}

function ward() {
  return makeSprite(12, 26, ({ rect, px }) => {
    rect(1, 20, 10, 6, (i, j) => (j === 0 ? '#b7b3be' : i < 2 ? '#8e8a96' : '#6d6a75'));
    for (let y = 2; y < 20; y++) {
      const half = y < 6 ? (y - 1) * 0.8 : y > 16 ? (20 - y) * 0.8 : 3;
      for (let x = Math.round(6 - half); x <= Math.round(5 + half); x++) px(x, y, x < 6 ? '#9ff3ff' : '#38b7d6');
    }
    px(5, 6, '#ffffff');
    px(5, 7, '#ffffff');
    px(4, 9, '#e8fdff');
  });
}

function wisp(frame) {
  return makeSprite(12, 14, ({ disc, px }) => {
    disc(6, 5, 4, (dx, dy) => (dx < 0 && dy < 0 ? '#e9dcff' : '#a58be0'));
    disc(6, 5, 1.6, '#ffffff');
    const t = frame ? 1 : -1;
    px(5 + t, 10, '#a58be0');
    px(6, 10, '#a58be0');
    px(6 - t, 11, '#7c62c2');
    px(6 + t, 12, '#7c62c2');
    px(4, 4, '#2a1050');
    px(8, 4, '#2a1050');
  });
}

// ---- HUD icons (10x10 grid) ----

function icon(paint) {
  return makeSprite(10, 10, paint, { scale: 2 });
}

const ICON_PAINTERS = {
  wood: ({ rect, px }) => {
    rect(1, 3, 8, 4, (i, j) => (j === 0 ? TRUNK.light : j === 3 ? TRUNK.dark : TRUNK.mid));
    rect(7, 3, 2, 4, '#d9a86a');
    px(8, 4, TRUNK.mid);
    rect(2, 6, 6, 3, (i, j) => (j === 2 ? TRUNK.dark : TRUNK.mid));
    rect(7, 6, 1, 3, '#d9a86a');
  },
  stone: ({ disc }) => {
    disc(5, 5.5, 3.6, (dx, dy) => (dy > 1 ? '#5e5b66' : dx < 0 && dy < 0 ? '#c4c1cb' : '#8e8a96'));
  },
  berry: ({ disc, px }) => {
    disc(3.5, 6, 2, '#d2304b');
    disc(6.5, 6, 2, '#b72642');
    disc(5, 3.5, 2, '#e0405a');
    px(4, 3, '#ff9fb0');
    px(5, 0, '#4f8a3a');
    px(6, 1, '#4f8a3a');
  },
  crystal: ({ px }) => {
    for (let y = 1; y < 9; y++) {
      const half = y < 4 ? y - 0.5 : 9 - y - 0.5;
      for (let x = Math.round(5 - half); x < Math.round(5 + half); x++) px(x, y, x < 5 ? '#b8ffd2' : '#36c46e');
    }
    px(4, 3, '#ffffff');
  },
  club: ({ rect, px }) => {
    rect(1, 7, 2, 2, TRUNK.dark);
    for (let k = 0; k < 6; k++) px(2 + k, 7 - k, TRUNK.mid), px(3 + k, 7 - k, TRUNK.light);
    rect(6, 1, 3, 3, TRUNK.mid);
  },
  stoneBlade: ({ rect, px }) => {
    rect(1, 7, 2, 2, TRUNK.dark);
    for (let k = 0; k < 6; k++) px(3 + k, 6 - k, '#a6a3ad'), px(4 + k, 6 - k, '#6d6a75');
    px(3, 7, '#c9b27a');
  },
  crystalBlade: ({ rect, px }) => {
    rect(1, 7, 2, 2, TRUNK.dark);
    for (let k = 0; k < 6; k++) px(3 + k, 6 - k, '#b8f6ff'), px(4 + k, 6 - k, '#38b7d6');
    px(3, 7, '#ffd34d');
    px(9, 0, '#ffffff');
  },
  heart: ({ disc, rect, px }) => {
    disc(3, 3.5, 2.2, '#e8334f');
    disc(6.5, 3.5, 2.2, '#e8334f');
    for (let y = 4; y < 9; y++) rect(1 + (y - 4), y, 8 - (y - 4) * 2, 1, '#e8334f');
    px(2, 3, '#ffb3c0');
  },
  food: ({ disc, px }) => {
    disc(5, 5.5, 3.5, (dx, dy) => (dx < -1 && dy < -1 ? '#ffd38a' : '#e88a2a'));
    px(5, 1, '#4f8a3a');
    px(6, 1, '#7fb85a');
    px(5, 2, TRUNK.dark);
  },
  warmth: ({ disc, px }) => {
    disc(5, 6, 3.2, '#e2462b');
    disc(5, 6.5, 2.2, '#ff8a2a');
    disc(5, 7, 1.2, '#ffd34d');
    px(5, 1, '#e2462b');
    px(4, 2, '#e2462b');
    px(6, 2, '#ff8a2a');
  },
  sun: ({ disc, px }) => {
    disc(5, 5, 2.6, '#ffd34d');
    for (const [x, y] of [[5, 0], [5, 9], [0, 5], [9, 5], [1, 1], [8, 1], [1, 8], [8, 8]]) px(x, y, '#ffb347');
  },
  moon: ({ disc }) => {
    disc(5, 5, 3.6, (dx, dy) => (dx + 1.6) * (dx + 1.6) + (dy + 1) * (dy + 1) < 6 ? null : '#dfe6ff');
  },
  skull: ({ disc, rect, px }) => {
    disc(5, 4, 3.2, '#e9e4d8');
    rect(3, 7, 5, 2, '#e9e4d8');
    px(4, 4, '#1c1424');
    px(6, 4, '#1c1424');
    px(4, 8, '#8e8a96');
    px(6, 8, '#8e8a96');
  },
};

export const SPRITES = {};

export function buildSprites() {
  SPRITES.trees = TREE_PALETTES.map(tree);
  SPRITES.stump = stump();
  SPRITES.rocks = ROCK_PALETTES.map(rock);
  SPRITES.bush = bush(true);
  SPRITES.bushBare = bush(false);
  SPRITES.wall = wall(false);
  SPRITES.wallCracked = wall(true);
  SPRITES.campfire = campfireBase(true);
  SPRITES.campfireOut = campfireBase(false);
  SPRITES.flames = [0, 1, 2].map(flame);
  SPRITES.ward = ward();
  SPRITES.wisp = [0, 1].map(wisp);
  SPRITES.icons = {};
  for (const [k, paint] of Object.entries(ICON_PAINTERS)) SPRITES.icons[k] = icon(paint);
  return SPRITES;
}
