// Text for the HUD, the screens and the floating numbers: a heavy sans-serif with a thick dark outline, so every
// label stays readable when a screenshot is shrunk. `scale` keeps the old pixel-font sizing (1 = 5 px tall caps),
// so layouts read the same. Each label is rendered once at the screen's resolution and cached.

const FAMILY = '"Trebuchet MS", Tahoma, Verdana, "Segoe UI", sans-serif';
const cache = new Map();
let measurer = null;

function fontFor(scale) {
  return `bold ${Math.round(7 * scale)}px ${FAMILY}`;
}

function measure(text, scale) {
  if (!measurer) measurer = document.createElement('canvas').getContext('2d');
  measurer.font = fontFor(scale);
  return measurer.measureText(text).width;
}

/** Width in logical pixels of `text` at `scale`. */
export function textWidth(text, scale = 1) {
  return Math.ceil(measure(String(text).toUpperCase(), scale));
}

function renderText(text, color, scale, outline, res) {
  const size = Math.round(7 * scale);
  const pad = Math.ceil(Math.max(2, scale * 1.4)) + 1;
  const w = Math.ceil(measure(text, scale)) + pad * 2;
  const h = Math.ceil(size * 1.3) + pad * 2;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(w * res));
  canvas.height = Math.ceil(h * res);
  const g = canvas.getContext('2d');
  g.scale(res, res);
  g.font = fontFor(scale);
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  if (outline) {
    g.strokeStyle = outline;
    g.lineWidth = Math.max(2.5, scale * 1.6);
    g.strokeText(text, pad, h / 2);
  }
  g.fillStyle = color;
  g.fillText(text, pad, h / 2);
  return { canvas, w, h, pad };
}

/**
 * Draws `text` with its caps box top-left at (x,y) in logical pixels (the old 5*scale tall box).
 * align: 'left' | 'center' | 'right'. shadow is the outline colour, or null for none.
 */
export function drawText(ctx, text, x, y, { color = '#f4ecd8', scale = 1, align = 'left', shadow = '#120d1c' } = {}) {
  const str = String(text).toUpperCase();
  const t = ctx.getTransform();
  const res = Math.max(1, Math.round(Math.hypot(t.a, t.b)));
  const key = `${str}|${color}|${scale}|${shadow}|${res}`;
  let img = cache.get(key);
  if (!img) {
    if (cache.size > 600) cache.clear();
    img = renderText(str, color, scale, shadow, res);
    cache.set(key, img);
  }
  const width = img.w - img.pad * 2;
  let dx = x;
  if (align === 'center') dx = x - width / 2;
  else if (align === 'right') dx = x - width;
  const cy = y + 2.5 * scale; // middle of the old 5-pixel caps box
  const smooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(img.canvas, Math.round(dx - img.pad), Math.round(cy - img.h / 2), img.w, img.h);
  ctx.imageSmoothingEnabled = smooth;
}
