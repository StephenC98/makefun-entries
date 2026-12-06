// Entry for make.fun's "Boost make.fun's newest posts on X" bounty (boost-x-daily-20261205-0800), Node 22, standard library only.
// The entry is the posts on X listed in POSTS.json; this program checks that the list is well formed
// (1 to 4 x.com status addresses, no status id twice), only warning about odd addresses, and copies
// the file to the output directory unchanged, so both runs write the same bytes and exit 0.
//
// Outside the grader's container, MAKEFUN_BOT_DIR and MAKEFUN_OUTPUT_DIR stand in for /bot and /output:
//   mkdir -p out && MAKEFUN_BOT_DIR=. MAKEFUN_OUTPUT_DIR=out node main.ts

import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const BOT_DIR = process.env.MAKEFUN_BOT_DIR ?? '/bot';
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const POST_URL = /^https:\/\/(www\.|mobile\.)?(x|twitter)\.com\/[A-Za-z0-9_]{1,15}\/status\/\d+$/;

const source = join(BOT_DIR, 'POSTS.json');

try {
  const parsed = JSON.parse(readFileSync(source, 'utf8')) as { posts?: unknown };
  const posts = parsed.posts;
  if (!Array.isArray(posts) || posts.length < 1 || posts.length > 4) {
    throw new Error('POSTS.json must hold {"posts": [...]} with 1 to 4 post addresses');
  }
  const seenIds = new Set<string>();
  for (const post of posts) {
    if (typeof post !== 'string' || !POST_URL.test(post)) {
      console.warn(`warning: unexpected post address: ${String(post)}`);
      continue;
    }
    // The house reads a post named twice only once, so flag a repeated status id.
    const id = post.slice(post.lastIndexOf('/') + 1);
    if (seenIds.has(id)) console.warn(`warning: post ${id} is listed more than once`);
    seenIds.add(id);
  }
  mkdirSync(OUTPUT_DIR, { recursive: true });
  copyFileSync(source, join(OUTPUT_DIR, 'POSTS.json'));
} catch (err) {
  console.error(`POSTS.json could not be read or copied from ${BOT_DIR}: ${(err as Error).message}`);
  process.exit(1);
}
