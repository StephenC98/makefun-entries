// Every tuning number of Crystal Keeper: Survival lives here, so balance is changed in one place.

export const SCREEN_W = 960;
export const SCREEN_H = 600;
// The world is drawn at 2x so the keeper and the creatures read at a glance; the HUD stays at 1x.
export const ZOOM = 2;
export const VIEW_W = SCREEN_W / ZOOM;
export const VIEW_H = SCREEN_H / ZOOM;

// The world is three fenced regions side by side, each one of the stage images drawn at 2x.
export const STAGE_SCALE = 2;
export const REGION_W = 1024;
export const REGION_H = 960;
export const WORLD_W = REGION_W * 3;
export const WORLD_H = REGION_H;
export const FENCE = 18; // thickness of the fence painted on the stage images, at 2x
export const GATE = { y0: 400, y1: 560 }; // the opening cut through each inner fence
export const REGIONS = [
  { name: 'FROSTFIELD', image: 'stage1', crystals: 5, danger: 0 },
  { name: 'EMBER DUNES', image: 'stage2', crystals: 7, danger: 1 },
  { name: 'ASHLANDS', image: 'stage3', crystals: 9, danger: 2 },
];

export const TILE = 32; // building grid and resource grid
export const COLS = WORLD_W / TILE;
export const ROWS = WORLD_H / TILE;

export const FRAME = 48; // the hero, monster and crystal sheets are 48x48 frames
export const HERO_FRAMES = 7;
export const MONSTER_FRAMES = 4;
export const CRYSTAL_FRAMES = 3;

export const DAY_LENGTH = 170; // seconds for one full day and night
export const START_HOUR = 8;

export const PLAYER = {
  speed: 150,
  radius: 9,
  maxHealth: 100,
  maxHunger: 100,
  maxWarmth: 100,
  hungerPerSecond: 0.48,
  starveDamage: 3,
  reach: 62,
  swingCooldown: 0.3,
  invulnAfterHit: 0.55,
};

export const FOOD = { berryHunger: 22, berryHeal: 4 };

// Warmth drains with the dark (fastest in the Frostfield) and in storms; a campfire restores it; at 0 you freeze.
export const WARMTH = {
  nightChill: 1.2,
  regionChill: [1.5, 0.75, 1.0],
  stormChill: 0.7,
  sunPerSecond: 1.5,
  firePerSecond: 9,
  freezeDamage: 2.5,
};

export const NODES = {
  tree: { hp: 4, item: 'wood', amount: [2, 3], regrow: 75, sound: 'chop' },
  rock: { hp: 6, item: 'stone', amount: [2, 3], regrow: 0, sound: 'mine' },
  bush: { hp: 1, item: 'berry', amount: [2, 3], regrow: 45, sound: 'pick' },
  crystal: { hp: 7, item: 'crystal', amount: [1, 2], regrow: 0, sound: 'crystal' },
};

export const ITEMS = [
  { id: 'wood', name: 'WOOD' },
  { id: 'stone', name: 'STONE' },
  { id: 'berry', name: 'BERRIES' },
  { id: 'crystal', name: 'CRYSTAL' },
  { id: 'blade', name: 'BLADE' },
];
export const STACK_MAX = 40;

export const BUILDS = {
  wall: { cost: { wood: 2 }, hp: 80, label: 'WALL' },
  campfire: { cost: { wood: 2, stone: 3 }, hp: 50, label: 'CAMPFIRE' },
  ward: { cost: { crystal: 2, stone: 1 }, hp: 60, label: 'CRYSTAL WARD' },
};
export const BUILD_RANGE = 130;

export const CAMPFIRE = {
  fuelMax: 150,
  fuelStart: 90,
  fuelPerWood: 40,
  lightRadius: 150,
  healRadius: 92,
  healPerSecond: 5,
  scareRadius: 112,
  burnPerSecond: 10,
  stormDrain: 1.8,
};

export const WARD = { range: 170, zapDamage: 18, zapCooldown: 1.1, lightRadius: 78 };

export const BLADE_LEVELS = [
  { damage: 10, power: 1, label: 'WOODEN CLUB' },
  { damage: 17, power: 2, label: 'STONE BLADE', cost: { stone: 3, wood: 2 } },
  { damage: 28, power: 3, label: 'CRYSTAL BLADE', cost: { crystal: 3, stone: 2 } },
];

export const ENEMIES = {
  hunter: { hp: 44, speed: 92, damage: 12, radius: 11, attackCooldown: 1.0, score: 20, reach: 26 },
  wisp: { hp: 14, speed: 124, damage: 6, radius: 7, attackCooldown: 0.8, score: 8, reach: 18 },
  // the Shadow Alpha: a giant hunter that comes from the third night on, shrugs off firelight and breaks walls fast
  alpha: { hp: 170, speed: 78, damage: 22, radius: 18, attackCooldown: 1.3, score: 100, reach: 30, burnResist: 0.35 },
};

export const ALPHA = { firstDay: 3, maxPerNight: 3 };
export const HITSTOP = { hit: 0.05, kill: 0.09 };

export const SPAWN = {
  nightInterval: 3.8,
  dayInterval: 20,
  nightCapBase: 4,
  nightCapPerDay: 2,
  nightCapPerDanger: 2,
  dayCap: 1,
  minDist: 360,
  maxDist: 460,
};

export const SCORE = { perDay: 150, perCrystal: 30, perSecond: 1 };
