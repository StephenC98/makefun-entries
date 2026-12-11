// Entry for make.fun's "Bring the most people to the bounties you make on make.fun".
// The entry is the bounty listed in BOUNTY.json; this program only hands that list to the grader
// by checking it reads as a bounty list and writing it to the output directory unchanged.
//
// Local run (outside the grader's container):
//   MAKEFUN_BOT_DIR=. MAKEFUN_OUTPUT_DIR=out node main.ts

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const botDir = process.env.MAKEFUN_BOT_DIR ?? '/bot';
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const source = join(botDir, 'BOUNTY.json');

function fail(reason: string): never {
  console.error(`main.ts: ${reason}`);
  process.exit(1);
}

let raw: string;
try {
  raw = readFileSync(source, 'utf8');
} catch (err) {
  fail(`cannot read ${source}: ${(err as Error).message}`);
}

let parsed: unknown;
try {
  parsed = JSON.parse(raw);
} catch (err) {
  fail(`BOUNTY.json is not valid JSON: ${(err as Error).message}`);
}

if (raw.length > 16384) fail('BOUNTY.json is over the 16384-byte cap');
if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
  fail('BOUNTY.json must be a JSON object');
}

// The rules accept {"bounties": [...]} or the one-bounty form {"url": "..."}, never both.
const { bounties, url } = parsed as { bounties?: unknown; url?: unknown };
if (bounties !== undefined && url !== undefined) fail('BOUNTY.json names both "bounties" and "url"');
const list: unknown = url !== undefined ? [url] : bounties;
if (!Array.isArray(list) || list.length < 1 || list.length > 100) {
  fail('BOUNTY.json must hold a "bounties" array of 1 to 100 items (or a single "url")');
}
for (const item of list) {
  if (typeof item !== 'string' || item.length === 0 || item.length > 2048) {
    fail(`not a bounty address: ${JSON.stringify(item)}`);
  }
}

mkdirSync(outDir, { recursive: true });
// Written byte for byte as committed, so the gate reads exactly the repository's file.
writeFileSync(join(outDir, 'BOUNTY.json'), raw);
console.log(`main.ts: handed in ${list.length} bounty address(es)`);
