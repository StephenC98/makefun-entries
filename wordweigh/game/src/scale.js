// The brass balance: an SVG drawing whose beam is driven by a damped spring. The left pan holds
// the target weight, the right pan the letters typed so far; every key press moves the spring's
// goal, so the beam swings, overshoots a little and settles. Level means exact balance.
import { weightClass } from './weights.js';

const NS = 'http://www.w3.org/2000/svg';
const PIVOT = { x: 640, y: 64 };
const ARM = 330; // pivot to pan hook
const CHAIN = 118; // hook to pan rim
const MAX_TILT = 19; // degrees
const STIFFNESS = 70;
const DAMPING = 7.5;
const DAMPING_REDUCED = 17; // critically damped: no wobble

function el(name, attrs = {}, parent = null) {
  const node = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  if (parent) parent.appendChild(node);
  return node;
}

/** The beam angle, in degrees, for a word `diff` units heavier (+) or lighter (-) than the target. */
export function tiltFor(diff) {
  return MAX_TILT * Math.tanh(diff / 7);
}

export function createScale(host) {
  const svg = el('svg', { viewBox: '0 0 1280 380', class: 'scale-svg', 'aria-hidden': 'true' }, host);
  const defs = el('defs', {}, svg);
  const brass = el('linearGradient', { id: 'brass', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
  el('stop', { offset: '0', 'stop-color': '#f7dc8a' }, brass);
  el('stop', { offset: '0.45', 'stop-color': '#d4a640' }, brass);
  el('stop', { offset: '1', 'stop-color': '#8a6420' }, brass);
  const brassSide = el('linearGradient', { id: 'brass-side', x1: 0, y1: 0, x2: 1, y2: 0 }, defs);
  el('stop', { offset: '0', 'stop-color': '#8a6420' }, brassSide);
  el('stop', { offset: '0.5', 'stop-color': '#f2d27a' }, brassSide);
  el('stop', { offset: '1', 'stop-color': '#8a6420' }, brassSide);
  const iron = el('linearGradient', { id: 'iron', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
  el('stop', { offset: '0', 'stop-color': '#6b7180' }, iron);
  el('stop', { offset: '1', 'stop-color': '#2b2f39' }, iron);

  // Stand: base, column and the level dial at the top.
  el('ellipse', { cx: 640, cy: 362, rx: 190, ry: 14, fill: '#00000055' }, svg);
  el('path', { d: 'M500 360 Q640 318 780 360 Z', fill: 'url(#brass)', stroke: '#5b3f10', 'stroke-width': 2 }, svg);
  el('rect', { x: 628, y: 92, width: 24, height: 250, rx: 6, fill: 'url(#brass-side)', stroke: '#5b3f10', 'stroke-width': 2 }, svg);
  el('rect', { x: 612, y: 330, width: 56, height: 14, rx: 4, fill: 'url(#brass)', stroke: '#5b3f10', 'stroke-width': 2 }, svg);
  const dial = el('g', { class: 'dial' }, svg);
  el('path', { d: 'M570 150 A80 80 0 0 1 710 150', fill: 'none', stroke: '#3a2a10', 'stroke-width': 16, 'stroke-linecap': 'round' }, dial);
  el('path', { d: 'M570 150 A80 80 0 0 1 710 150', fill: 'none', stroke: '#f1d27e', 'stroke-width': 10, 'stroke-linecap': 'round', opacity: 0.35 }, dial);
  el('rect', { x: 636, y: 100, width: 8, height: 22, rx: 3, fill: '#7dffb0', class: 'dial-zero' }, dial);
  const dialLabelL = el('text', { x: 556, y: 182, class: 'dial-label' }, dial);
  dialLabelL.textContent = 'LIGHT';
  const dialLabelR = el('text', { x: 724, y: 182, class: 'dial-label', 'text-anchor': 'end' }, dial);
  dialLabelR.textContent = 'HEAVY';

  // Beam (rotates) with its needle pointing up through the dial.
  const beam = el('g', {}, svg);
  el('line', { x1: PIVOT.x, y1: PIVOT.y, x2: PIVOT.x, y2: PIVOT.y + 80, stroke: '#e8343f', 'stroke-width': 5, 'stroke-linecap': 'round', class: 'needle' }, beam);
  el('path', {
    d: `M${PIVOT.x - ARM - 14} ${PIVOT.y - 6} L${PIVOT.x + ARM + 14} ${PIVOT.y - 6} L${PIVOT.x + ARM + 4} ${PIVOT.y + 8} L${PIVOT.x - ARM - 4} ${PIVOT.y + 8} Z`,
    fill: 'url(#brass)', stroke: '#5b3f10', 'stroke-width': 2,
  }, beam);
  for (const s of [-1, 1]) el('circle', { cx: PIVOT.x + s * ARM, cy: PIVOT.y, r: 9, fill: 'url(#brass)', stroke: '#5b3f10', 'stroke-width': 2 }, beam);
  el('circle', { cx: PIVOT.x, cy: PIVOT.y, r: 18, fill: 'url(#brass)', stroke: '#5b3f10', 'stroke-width': 3 }, svg);
  el('circle', { cx: PIVOT.x, cy: PIVOT.y, r: 6, fill: '#5b3f10' }, svg);

  function makePan(side) {
    const g = el('g', { class: `pan pan-${side}` }, svg);
    el('line', { x1: 0, y1: 0, x2: -140, y2: CHAIN, stroke: '#a88838', 'stroke-width': 3 }, g);
    el('line', { x1: 0, y1: 0, x2: 140, y2: CHAIN, stroke: '#a88838', 'stroke-width': 3 }, g);
    el('path', { d: `M-160 ${CHAIN} Q0 ${CHAIN + 70} 160 ${CHAIN} Z`, fill: 'url(#brass)', stroke: '#5b3f10', 'stroke-width': 3 }, g);
    const load = el('g', { class: 'load' }, g);
    return { g, load };
  }
  const left = makePan('left');
  const right = makePan('right');

  // Target weight: a cast-iron block with the number on it.
  const block = el('g', { class: 'target-block' }, left.load);
  el('path', { d: `M-62 ${CHAIN - 2} L-46 ${CHAIN - 92} L46 ${CHAIN - 92} L62 ${CHAIN - 2} Z`, fill: 'url(#iron)', stroke: '#14161c', 'stroke-width': 3 }, block);
  el('rect', { x: -18, y: CHAIN - 106, width: 36, height: 16, rx: 6, fill: 'url(#iron)', stroke: '#14161c', 'stroke-width': 3 }, block);
  const targetText = el('text', { x: 0, y: CHAIN - 30, class: 'target-number', 'text-anchor': 'middle' }, block);
  const targetUnit = el('text', { x: 0, y: CHAIN - 12, class: 'target-unit', 'text-anchor': 'middle' }, block);
  targetUnit.textContent = 'TARGET';

  let angle = tiltFor(-20);
  let velocity = 0;
  let goal = angle;
  let damping = DAMPING;
  let tilesKey = '';
  let prevLetters = '';

  function setTarget(n) {
    targetText.textContent = String(n);
  }

  /** Lay the typed letters on the right pan as small weighted tiles, two rows at most. */
  function setLetters(letters, table) {
    const key = letters + JSON.stringify(table);
    if (key === tilesKey) return;
    const added = letters.length > prevLetters.length;
    tilesKey = key;
    prevLetters = letters;
    right.load.replaceChildren();
    const perRow = 7;
    const size = 38;
    letters.split('').forEach((ch, i) => {
      const row = Math.floor(i / perRow);
      const inRow = Math.min(perRow, letters.length - row * perRow);
      const col = i % perRow;
      const x = (col - (inRow - 1) / 2) * (size + 4);
      const y = CHAIN - 8 - size - row * (size + 4);
      const w = table[ch];
      const t = el('g', { class: `pan-tile w-${weightClass(w)}${added && i === letters.length - 1 ? ' drop' : ''}`, transform: `translate(${x} ${y})` }, right.load);
      el('rect', { x: -size / 2, y: 0, width: size, height: size, rx: 6 }, t);
      const letter = el('text', { x: -2, y: 27, 'text-anchor': 'middle', class: 'pan-letter' }, t);
      letter.textContent = ch;
      const sub = el('text', { x: size / 2 - 4, y: size - 4, 'text-anchor': 'end', class: 'pan-weight' }, t);
      sub.textContent = String(w);
    });
  }

  /** Point the spring at the tilt for `diff`; `kick` adds a jolt for a landing letter. */
  function setBalance(diff, kick = 0) {
    goal = tiltFor(diff);
    velocity += kick;
  }

  /** Jump straight to the tilt for `diff` (new rounds, screenshots). */
  function snap(diff) {
    goal = tiltFor(diff);
    angle = goal;
    velocity = 0;
  }

  function update(dt) {
    const steps = Math.max(1, Math.ceil(dt / (1 / 120)));
    const h = dt / steps;
    for (let i = 0; i < steps; i += 1) {
      const accel = STIFFNESS * (goal - angle) - damping * velocity;
      velocity += accel * h;
      angle += velocity * h;
    }
    draw();
  }

  function draw() {
    const rad = (angle * Math.PI) / 180;
    beam.setAttribute('transform', `rotate(${angle.toFixed(3)} ${PIVOT.x} ${PIVOT.y})`);
    const dx = ARM * Math.cos(rad);
    const dy = ARM * Math.sin(rad);
    left.g.setAttribute('transform', `translate(${(PIVOT.x - dx).toFixed(2)} ${(PIVOT.y - dy).toFixed(2)})`);
    right.g.setAttribute('transform', `translate(${(PIVOT.x + dx).toFixed(2)} ${(PIVOT.y + dy).toFixed(2)})`);
  }

  /** Reduced motion: the beam glides to its tilt without swinging past it. */
  function setReducedMotion(on) {
    damping = on ? DAMPING_REDUCED : DAMPING;
  }

  function setLevelGlow(on) {
    svg.classList.toggle('balanced', on);
  }

  draw();
  return { setTarget, setLetters, setBalance, snap, update, setLevelGlow, setReducedMotion, get angle() { return angle; } };
}
