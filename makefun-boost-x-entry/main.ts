// make.fun boost-x entry: hands the list of X posts in POSTS.json to the grader.
// It reads POSTS.json from the bot directory and writes an identical copy to the output directory.
// No network, no clock: two runs write the same bytes.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const botDir = process.env.MAKEFUN_BOT_DIR ?? '/bot';
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const POST_URL = /^https:\/\/(www\.|mobile\.)?(x|twitter)\.com\/(\w+\/status|i\/web\/status)\/\d+/;

function fail(message: string): never {
  console.error(`POSTS.json: ${message}`);
  process.exit(1);
}

let raw: Buffer;
try {
  raw = readFileSync(join(botDir, 'POSTS.json'));
} catch (err) {
  fail(`cannot read it from ${botDir}: ${(err as Error).message}`);
}

// Sanity-check the list shape so a broken file is caught locally, not by the house.
const parsed = JSON.parse(raw.toString('utf8')) as { posts?: unknown };
if (!Array.isArray(parsed.posts)) fail('expected {"posts": [...]}');
if (parsed.posts.length < 1 || parsed.posts.length > 4) fail('list must name 1 to 4 posts');
for (const url of parsed.posts) {
  if (typeof url !== 'string' || !POST_URL.test(url)) fail(`not an X post address: ${String(url)}`);
}

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'POSTS.json'), raw);
