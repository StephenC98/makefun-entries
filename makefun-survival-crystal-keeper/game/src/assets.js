// Loads the hand-made art and sounds in game/assets/ (paths resolved from this module, so nothing leaves game/).

import { FRAME, MONSTER_FRAMES } from './config.js';

const IMAGE_URLS = {
  hero: new URL('../assets/images/hero.png', import.meta.url),
  monster: new URL('../assets/images/monster.png', import.meta.url),
  crystal: new URL('../assets/images/crystal.png', import.meta.url),
  stage1: new URL('../assets/images/stage1.png', import.meta.url),
  stage2: new URL('../assets/images/stage2.png', import.meta.url),
  stage3: new URL('../assets/images/stage3.png', import.meta.url),
};

export const SOUND_URLS = {
  coin: new URL('../assets/sounds/coin.wav', import.meta.url),
  hit: new URL('../assets/sounds/hit.mp3', import.meta.url),
  start: new URL('../assets/sounds/start.wav', import.meta.url),
  gameover: new URL('../assets/sounds/gameover.wav', import.meta.url),
};

export const ART = {};

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`could not load ${url}`));
    img.src = url.href;
  });
}

/** The monster sheet washed in violet shadow: the same frames, worn by the Shadow Hunters. */
function shadowSheet(img, wash = 'rgba(46, 14, 78, 0.22)') {
  const canvas = document.createElement('canvas');
  canvas.width = FRAME * MONSTER_FRAMES;
  canvas.height = FRAME;
  const g = canvas.getContext('2d');
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = wash;
  g.fillRect(0, 0, canvas.width, canvas.height);
  return canvas;
}

/** A white silhouette of a sheet, flashed over a sprite for one frame when it is hit. */
function flashSheet(img) {
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const g = canvas.getContext('2d');
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, canvas.width, canvas.height);
  return canvas;
}

export async function loadArt() {
  const entries = await Promise.all(Object.entries(IMAGE_URLS).map(async ([k, url]) => [k, await loadImage(url)]));
  for (const [k, img] of entries) ART[k] = img;
  ART.hunter = shadowSheet(ART.monster);
  ART.alpha = shadowSheet(ART.monster, 'rgba(70, 0, 24, 0.45)');
  ART.hunterFlash = flashSheet(ART.monster);
  ART.heroFlash = flashSheet(ART.hero);
  return ART;
}
