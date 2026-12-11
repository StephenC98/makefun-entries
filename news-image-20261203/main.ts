// "The World in One Day — Thursday 3 December 2026": make.fun news-image entry.
// The picture is pre-rendered and committed as entry.png (see build/ and README.md), so this program only
// copies those exact bytes to the output folder: no network, no randomness, identical output on every run.
// Node 22, standard library only. Locally: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { copyFileSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const source = new URL('./entry.png', import.meta.url);
const target = join(process.env.MAKEFUN_OUTPUT_DIR ?? '/output', 'entry.png');

copyFileSync(source, target);

// Self-check against the bounty's gate limits; it only warns on stderr and never changes the copied bytes.
const MAX_BYTES = 1024 * 1024;
const MAX_SIDE = 1024;
const head = readFileSync(source).subarray(0, 24);
const isPng = head.length === 24 && head.readUInt32BE(0) === 0x89504e47 && head.toString('latin1', 12, 16) === 'IHDR';
const bytes = statSync(source).size;
if (!isPng) {
  console.error('entry.png: not a PNG file');
} else {
  const width = head.readUInt32BE(16);
  const height = head.readUInt32BE(20);
  if (width > MAX_SIDE || height > MAX_SIDE) console.error(`entry.png: ${width}x${height} px is over ${MAX_SIDE}x${MAX_SIDE}`);
}
if (bytes > MAX_BYTES) console.error(`entry.png: ${bytes} bytes is over the ${MAX_BYTES}-byte cap`);
