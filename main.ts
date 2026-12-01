// Rubik's Cube solver for make.fun's rubiks-cube-solver-01: a two-phase search (Kociemba's method) that does not stop
// at its first solution. It keeps searching for shorter ones across six views of the cube (three axes, the cube and its
// inverse) until a fixed node budget is spent, then writes the shortest solution found.
//
// Deterministic: the search counts nodes, never the clock, so two runs on the same input write the same bytes.
// Node 22 runs this file as it is (standard library only). Local run on the kit's practice set:
//   MAKEFUN_INPUT_DIR=practice/input MAKEFUN_OUTPUT_DIR=out node main.ts
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// ---------------------------------------------------------------------------------------------------------------------
// Cubie model. Corners URF UFL ULB UBR DFR DLF DBL DRB, edges UR UF UL UB DR DF DL DB FR FL BL BR. A cube is a permutation
// and orientation of both; c * m applies move m to c.

type Cubie = { cp: number[]; co: number[]; ep: number[]; eo: number[] };

const solvedCube = (): Cubie => ({
  cp: [0, 1, 2, 3, 4, 5, 6, 7],
  co: [0, 0, 0, 0, 0, 0, 0, 0],
  ep: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
  eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
});

function multiply(a: Cubie, b: Cubie): Cubie {
  const cp = new Array(8), co = new Array(8), ep = new Array(12), eo = new Array(12);
  for (let i = 0; i < 8; i++) {
    cp[i] = a.cp[b.cp[i]];
    co[i] = (a.co[b.cp[i]] + b.co[i]) % 3;
  }
  for (let i = 0; i < 12; i++) {
    ep[i] = a.ep[b.ep[i]];
    eo[i] = (a.eo[b.ep[i]] + b.eo[i]) % 2;
  }
  return { cp, co, ep, eo };
}

function inverse(c: Cubie): Cubie {
  const r = solvedCube();
  for (let i = 0; i < 8; i++) {
    r.cp[c.cp[i]] = i;
    r.co[c.cp[i]] = (3 - c.co[i]) % 3;
  }
  for (let i = 0; i < 12; i++) {
    r.ep[c.ep[i]] = i;
    r.eo[c.ep[i]] = c.eo[i];
  }
  return r;
}

const sameCube = (a: Cubie, b: Cubie): boolean =>
  a.cp.every((v, i) => v === b.cp[i]) && a.co.every((v, i) => v === b.co[i]) &&
  a.ep.every((v, i) => v === b.ep[i]) && a.eo.every((v, i) => v === b.eo[i]);

// Clockwise quarter turns of U, R, F, D, L, B.
const FACE_TURNS: Cubie[] = [
  { cp: [3, 0, 1, 2, 4, 5, 6, 7], co: [0, 0, 0, 0, 0, 0, 0, 0], ep: [3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { cp: [4, 1, 2, 0, 7, 5, 6, 3], co: [2, 0, 0, 1, 1, 0, 0, 2], ep: [8, 1, 2, 3, 11, 5, 6, 7, 4, 9, 10, 0], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { cp: [1, 5, 2, 3, 0, 4, 6, 7], co: [1, 2, 0, 0, 2, 1, 0, 0], ep: [0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11], eo: [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0] },
  { cp: [0, 1, 2, 3, 5, 6, 7, 4], co: [0, 0, 0, 0, 0, 0, 0, 0], ep: [0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { cp: [0, 2, 6, 3, 4, 1, 5, 7], co: [0, 1, 2, 0, 0, 2, 1, 0], ep: [0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { cp: [0, 1, 3, 7, 4, 5, 2, 6], co: [0, 0, 1, 2, 0, 0, 2, 1], ep: [0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7], eo: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1] },
];

// Move m = 3 * face + power: power 0 a quarter turn, 1 a half turn, 2 a counter-clockwise quarter turn.
const N_MOVES = 18;
const MOVES: Cubie[] = [];
for (let f = 0; f < 6; f++) {
  let c = FACE_TURNS[f];
  for (let p = 0; p < 3; p++) {
    MOVES.push(c);
    c = multiply(c, FACE_TURNS[f]);
  }
}
const MOVE_NAME = (m: number): string => 'URFDLB'[(m / 3) | 0] + ['', '2', "'"][m % 3];
const invertMove = (m: number): number => 3 * ((m / 3) | 0) + (2 - (m % 3));
/** Moves that keep a cube inside phase 2's group <U, D, R2, L2, F2, B2>. */
const PHASE2_MOVES = [0, 1, 2, 4, 7, 9, 10, 11, 13, 16];
const IN_PHASE2 = new Array(N_MOVES).fill(false);
for (const m of PHASE2_MOVES) IN_PHASE2[m] = true;

const applyMoves = (c: Cubie, moves: number[]): Cubie => moves.reduce((acc, m) => multiply(acc, MOVES[m]), c);

// ---------------------------------------------------------------------------------------------------------------------
// Facelets (cube.txt): 54 letters, faces U R F D L B, nine each.

const CORNER_FACELETS = [[8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11], [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51]];
const EDGE_FACELETS = [[5, 10], [7, 19], [3, 37], [1, 46], [32, 16], [28, 25], [30, 43], [34, 52], [23, 12], [21, 41], [50, 39], [48, 14]];
const CORNER_COLORS = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
const EDGE_COLORS = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];

function fromFacelets(text: string): Cubie {
  if (text.length !== 54) throw new Error('a facelet string has 54 letters');
  // Name every facelet by the face whose centre shares its colour.
  const faceOf = new Map<string, string>();
  for (let f = 0; f < 6; f++) faceOf.set(text[9 * f + 4], 'URFDLB'[f]);
  const s = Array.from(text, (ch) => {
    const face = faceOf.get(ch);
    if (face === undefined) throw new Error(`facelet ${ch} matches no centre`);
    return face;
  });
  const c = solvedCube();
  for (let i = 0; i < 8; i++) {
    const fl = CORNER_FACELETS[i];
    let ori = 0;
    while (ori < 3 && s[fl[ori]] !== 'U' && s[fl[ori]] !== 'D') ori++;
    if (ori === 3) throw new Error('a corner holds no U or D facelet');
    const a = s[fl[(ori + 1) % 3]], b = s[fl[(ori + 2) % 3]];
    const j = CORNER_COLORS.findIndex((col) => col[1] === a && col[2] === b);
    if (j < 0) throw new Error('a corner matches no cubie');
    c.cp[i] = j;
    c.co[i] = ori;
  }
  for (let i = 0; i < 12; i++) {
    const [p, q] = EDGE_FACELETS[i];
    const j0 = EDGE_COLORS.findIndex((col) => col[0] === s[p] && col[1] === s[q]);
    const j1 = EDGE_COLORS.findIndex((col) => col[0] === s[q] && col[1] === s[p]);
    if (j0 >= 0) { c.ep[i] = j0; c.eo[i] = 0; }
    else if (j1 >= 0) { c.ep[i] = j1; c.eo[i] = 1; }
    else throw new Error('an edge matches no cubie');
  }
  return c;
}

// ---------------------------------------------------------------------------------------------------------------------
// Coordinates. Every one is 0 on the solved cube.

const twistOf = (c: Cubie): number => { let t = 0; for (let i = 0; i < 7; i++) t = 3 * t + c.co[i]; return t; };
const flipOf = (c: Cubie): number => { let f = 0; for (let i = 0; i < 11; i++) f = 2 * f + c.eo[i]; return f; };

const BINOM: number[][] = [];
for (let n = 0; n <= 12; n++) {
  BINOM.push([]);
  for (let k = 0; k <= 12; k++) BINOM[n].push(k === 0 ? 1 : n === 0 ? 0 : BINOM[n - 1][k - 1] + (k <= n - 1 ? BINOM[n - 1][k] : 0));
}
/** Where the four middle-layer edges (FR FL BL BR) sit, order ignored: 0 to 494. */
const sliceOf = (c: Cubie): number => {
  let a = 0, x = 0;
  for (let j = 11; j >= 0; j--) if (c.ep[j] >= 8) { a += BINOM[11 - j][x + 1]; x++; }
  return a;
};

/** The rank of a permutation of 0..n-1 among the n! (Lehmer code), identity 0. */
function permRank(p: number[]): number {
  let r = 0;
  for (let i = 0; i < p.length; i++) {
    let smaller = 0;
    for (let j = i + 1; j < p.length; j++) if (p[j] < p[i]) smaller++;
    r = r * (p.length - i) + smaller;
  }
  return r;
}
const cornerPermOf = (c: Cubie): number => permRank(c.cp);
/** Phase 2 only: the U and D layer edges' permutation (40320). */
const udEdgePermOf = (c: Cubie): number => permRank(c.ep.slice(0, 8));
/** Phase 2 only: the middle-layer edges' permutation (24). */
const slicePermOf = (c: Cubie): number => permRank(c.ep.slice(8).map((e) => e - 8));

const N_TWIST = 2187, N_FLIP = 2048, N_SLICE = 495, N_PERM8 = 40320, N_PERM4 = 24;

/** A move table found by walking the coordinate's states from the solved cube. */
function moveTable(size: number, coordOf: (c: Cubie) => number, moves: number[]): Uint16Array {
  const table = new Uint16Array(size * N_MOVES).fill(0xffff);
  const reps: (Cubie | undefined)[] = new Array(size);
  reps[0] = solvedCube();
  const queue = [0];
  for (let head = 0; head < queue.length; head++) {
    const k = queue[head];
    for (const m of moves) {
      const next = multiply(reps[k] as Cubie, MOVES[m]);
      const j = coordOf(next);
      table[k * N_MOVES + m] = j;
      if (reps[j] === undefined) { reps[j] = next; queue.push(j); }
    }
  }
  if (queue.length !== size) throw new Error(`a move table reached ${queue.length} of ${size} states`);
  return table;
}

/** Distances to solved over the product of two coordinates (a breadth-first search). */
function pruneTable(sizeA: number, moveA: Uint16Array, sizeB: number, moveB: Uint16Array, moves: number[]): Uint8Array {
  const table = new Uint8Array(sizeA * sizeB).fill(255);
  table[0] = 0;
  let done = 1, depth = 0;
  while (done < sizeA * sizeB) {
    let added = 0;
    for (let i = 0; i < table.length; i++) {
      if (table[i] !== depth) continue;
      const a = (i / sizeB) | 0, b = i - a * sizeB;
      for (const m of moves) {
        const j = moveA[a * N_MOVES + m] * sizeB + moveB[b * N_MOVES + m];
        if (table[j] === 255) { table[j] = depth + 1; added++; }
      }
    }
    if (added === 0) break;
    done += added;
    depth++;
  }
  return table;
}

const ALL_MOVES = Array.from({ length: N_MOVES }, (_, m) => m);
const twistMove = moveTable(N_TWIST, twistOf, ALL_MOVES);
const flipMove = moveTable(N_FLIP, flipOf, ALL_MOVES);
const sliceMove = moveTable(N_SLICE, sliceOf, ALL_MOVES);
const cornerPermMove = moveTable(N_PERM8, cornerPermOf, ALL_MOVES);
const udEdgePermMove = moveTable(N_PERM8, udEdgePermOf, PHASE2_MOVES);
const slicePermMove = moveTable(N_PERM4, slicePermOf, PHASE2_MOVES);

const sliceTwistPrune = pruneTable(N_SLICE, sliceMove, N_TWIST, twistMove, ALL_MOVES);
const sliceFlipPrune = pruneTable(N_SLICE, sliceMove, N_FLIP, flipMove, ALL_MOVES);
const twistFlipPrune = pruneTable(N_TWIST, twistMove, N_FLIP, flipMove, ALL_MOVES);
const cornerSlicePrune = pruneTable(N_PERM8, cornerPermMove, N_PERM4, slicePermMove, PHASE2_MOVES);
const edgeSlicePrune = pruneTable(N_PERM8, udEdgePermMove, N_PERM4, slicePermMove, PHASE2_MOVES);

/** A lower bound on phase 2's length from the corner permutation alone. */
const cornerMin = new Uint8Array(N_PERM8);
for (let c = 0; c < N_PERM8; c++) {
  let best = 255;
  for (let s = 0; s < N_PERM4; s++) best = Math.min(best, cornerSlicePrune[c * N_PERM4 + s]);
  cornerMin[c] = best;
}

// ---------------------------------------------------------------------------------------------------------------------
// Six views of a cube: turned so each axis is the phase-1 axis, and inverted. A solution of a view maps back to one of
// the cube.

/** The 120-degree turn about the URF-DBL diagonal. */
const URF3: Cubie = { cp: [0, 4, 5, 1, 3, 7, 6, 2], co: [1, 2, 1, 2, 2, 1, 2, 1], ep: [1, 8, 5, 9, 3, 11, 7, 10, 0, 4, 6, 2], eo: [1, 0, 1, 0, 1, 0, 1, 0, 1, 1, 1, 1] };
const ROTATIONS = [solvedCube(), URF3, multiply(URF3, URF3)];
/** BACK[k][j]: the cube's move that view k's move j stands for (S_k * M_j * S_k^-1). */
const BACK: number[][] = ROTATIONS.map((s) => {
  const sInv = inverse(s);
  return ALL_MOVES.map((j) => {
    const target = multiply(multiply(s, MOVES[j]), sInv);
    const k = MOVES.findIndex((m) => sameCube(m, target));
    if (k < 0) throw new Error('a turned move matches no move');
    return k;
  });
});

interface View { cube: Cubie; rotation: number; inverted: boolean }

function viewsOf(cube: Cubie): View[] {
  const out: View[] = [];
  for (const inverted of [false, true]) {
    const x = inverted ? inverse(cube) : cube;
    for (let k = 0; k < 3; k++) out.push({ cube: multiply(multiply(inverse(ROTATIONS[k]), x), ROTATIONS[k]), rotation: k, inverted });
  }
  return out;
}

function backToCube(view: View, moves: number[]): number[] {
  const mapped = moves.map((m) => BACK[view.rotation][m]);
  return view.inverted ? mapped.reverse().map(invertMove) : mapped;
}

// ---------------------------------------------------------------------------------------------------------------------
// The search.

const FACE = ALL_MOVES.map((m) => (m / 3) | 0);
/** Skip a move on the same face as the last, and the second of two opposite faces turned in the order D U, L R, B F. */
const redundant = (face: number, lastFace: number): boolean => face === lastFace || face === lastFace - 3;

class Search {
  best: number[] | null = null;
  bestLen = 99;
  nodes = 0;
  stopped = false;
  private budget: number;
  private view!: View;
  private path1 = new Array<number>(30);
  private path2 = new Array<number>(30);

  constructor(budget: number) { this.budget = budget; }

  run(cube: Cubie): number[] {
    const views = viewsOf(cube);
    for (let depth1 = 0; depth1 < this.bestLen && !this.stopped; depth1++) {
      for (const view of views) {
        if (this.stopped || depth1 >= this.bestLen) break;
        this.view = view;
        const c = view.cube;
        this.phase1(twistOf(c), flipOf(c), sliceOf(c), cornerPermOf(c), depth1, 0, -1);
      }
    }
    if (this.best === null) throw new Error('no solution found inside the node budget');
    return this.best;
  }

  private phase1(twist: number, flip: number, slice: number, corners: number, togo: number, n: number, lastFace: number): void {
    if (++this.nodes > this.budget) { this.stopped = true; return; }
    if (togo === 0) {
      if (twist === 0 && flip === 0 && slice === 0 && (n === 0 || !IN_PHASE2[this.path1[n - 1]])) this.startPhase2(corners, n, lastFace);
      return;
    }
    const h = Math.max(sliceTwistPrune[slice * N_TWIST + twist], sliceFlipPrune[slice * N_FLIP + flip], twistFlipPrune[twist * N_FLIP + flip]);
    if (h > togo || (h === 0 && togo < 5)) return;
    for (let m = 0; m < N_MOVES; m++) {
      if (redundant(FACE[m], lastFace)) continue;
      this.path1[n] = m;
      this.phase1(twistMove[twist * N_MOVES + m], flipMove[flip * N_MOVES + m], sliceMove[slice * N_MOVES + m],
        cornerPermMove[corners * N_MOVES + m], togo - 1, n + 1, FACE[m]);
      if (this.stopped) return;
    }
  }

  private startPhase2(corners: number, n: number, lastFace: number): void {
    const room = this.bestLen - 1 - n;
    if (room < 0 || cornerMin[corners] > room) return;
    const c = applyMoves(this.view.cube, this.path1.slice(0, n));
    const edges = udEdgePermOf(c), sl = slicePermOf(c);
    const h = Math.max(cornerSlicePrune[corners * N_PERM4 + sl], edgeSlicePrune[edges * N_PERM4 + sl]);
    for (let depth2 = h; depth2 <= room; depth2++) {
      if (this.phase2(corners, edges, sl, depth2, 0, lastFace)) {
        const moves = this.path1.slice(0, n).concat(this.path2.slice(0, depth2));
        this.best = backToCube(this.view, moves);
        this.bestLen = moves.length;
        return;
      }
      if (this.stopped) return;
    }
  }

  private phase2(corners: number, edges: number, sl: number, togo: number, n: number, lastFace: number): boolean {
    if (++this.nodes > this.budget) { this.stopped = true; return false; }
    if (togo === 0) return corners === 0 && edges === 0 && sl === 0;
    const h = Math.max(cornerSlicePrune[corners * N_PERM4 + sl], edgeSlicePrune[edges * N_PERM4 + sl]);
    if (h > togo) return false;
    for (const m of PHASE2_MOVES) {
      if (redundant(FACE[m], lastFace)) continue;
      this.path2[n] = m;
      if (this.phase2(cornerPermMove[corners * N_MOVES + m], udEdgePermMove[edges * N_MOVES + m],
        slicePermMove[sl * N_MOVES + m], togo - 1, n + 1, FACE[m])) return true;
      if (this.stopped) return false;
    }
    return false;
  }
}

// ---------------------------------------------------------------------------------------------------------------------

/** Search nodes per cube: sized so ten cubes stay well inside the 60-second budget on one slow CPU. */
const NODE_BUDGET = Number(process.env.SOLVER_NODES ?? 6_000_000);

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
for (const id of readdirSync(I).sort()) {
  const cube = fromFacelets(readFileSync(join(I, id, 'cube.txt'), 'utf8').trim());
  const moves = new Search(NODE_BUDGET).run(cube);
  if (!sameCube(applyMoves(cube, moves), solvedCube())) throw new Error(`${id}: the solution does not solve the cube`);
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), moves.map(MOVE_NAME).join(' ') + '\n');
}
