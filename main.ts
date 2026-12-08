// Entry for make.fun's "Boost make.fun's newest posts on X" bounty (boost-x-daily-20261207-2000).
// The real entry is the list of X posts in POSTS.json; this program only hands that list to the grader
// by copying it into the output directory, after checking its shape. Node 22, standard library only.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const botDir = process.env.MAKEFUN_BOT_DIR ?? '/bot';
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// An X post address as the bounty reads it: x.com or twitter.com, a handle, /status/ and digits.
const POST_URL = /^https:\/\/(www\.|mobile\.)?(x|twitter)\.com\/[A-Za-z0-9_]{1,15}\/status\/\d+$/;

function fail(message: string): never {
  console.error(`POSTS.json: ${message}`);
  process.exit(1);
}

let raw: string;
try {
  raw = readFileSync(join(botDir, 'POSTS.json'), 'utf8');
} catch (err) {
  fail(`cannot be read from ${botDir} (${(err as Error).message})`);
}

let parsed: unknown;
try {
  parsed = JSON.parse(raw);
} catch {
  fail('is not valid JSON');
}

const posts = (parsed as { posts?: unknown }).posts;
if (!Array.isArray(posts) || posts.length < 1 || posts.length > 4) {
  fail('needs {"posts": [...]} with 1 to 4 post addresses');
}
for (const url of posts) {
  if (typeof url !== 'string' || !POST_URL.test(url)) fail(`not an X post address: ${String(url)}`);
}

// Write the file exactly as it is in the repository, so both runs produce the same bytes.
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'POSTS.json'), raw);
console.log(`POSTS.json: ${posts.length} post(s) handed in`);
