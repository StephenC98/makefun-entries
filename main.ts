// BTC Ledger bot entrypoint: reads one candle line per asset per 15-minute step on stdin and answers each with exactly
// one decision line on stdout ({"action":"hold"} | {"action":"buy","pct":N} | {"action":"sell","pct":N}).
// The decisions come from strategy.ts. Any line it cannot read is answered with a hold, so it stays in lockstep.

import { Strategy } from './strategy.ts';

const strategy = new Strategy();
const HOLD = '{"action":"hold"}';

function answer(line: string): string {
  let c: unknown;
  try {
    c = JSON.parse(line);
  } catch {
    return HOLD;
  }
  if (c === null || typeof c !== 'object') return HOLD;
  const { asset, t, open, close } = c as { asset?: unknown; t?: unknown; open?: unknown; close?: unknown };
  if (typeof asset !== 'string' || typeof t !== 'number' || !Number.isSafeInteger(t)) return HOLD;
  if (typeof open !== 'string' || typeof close !== 'string' || !/^[0-9]{1,30}$/.test(open) || !/^[0-9]{1,30}$/.test(close)) return HOLD;
  try {
    const d = strategy.onCandle(asset, t, Number(open), Number(close));
    if (d.action === 'hold') return HOLD;
    const pct = Math.min(100, Math.max(20, Math.round(d.pct)));
    return JSON.stringify({ action: d.action, pct });
  } catch {
    return HOLD;
  }
}

async function* stdinLines(): AsyncGenerator<string> {
  let rest: Buffer = Buffer.alloc(0);
  for await (const chunk of process.stdin as AsyncIterable<Buffer>) {
    rest = rest.length === 0 ? chunk : Buffer.concat([rest, chunk]);
    for (let nl = rest.indexOf(0x0a); nl !== -1; nl = rest.indexOf(0x0a)) {
      yield rest.subarray(0, nl).toString('utf8');
      rest = rest.subarray(nl + 1);
    }
  }
  if (rest.length > 0) yield rest.toString('utf8');
}

for await (const line of stdinLines()) {
  if (!process.stdout.write(`${answer(line)}\n`)) await new Promise<void>((resolve) => process.stdout.once('drain', resolve));
}
