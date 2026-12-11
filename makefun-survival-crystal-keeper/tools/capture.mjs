// Takes the entry's screenshots: serves game/, opens each scene of shots.json (?shot=...) in headless Chrome
// over the DevTools protocol, waits for the scene to settle and saves a JPEG of the 960x600 page.
// Usage: node tools/capture.mjs [--chrome <path>] [--out screenshots] [--only name]
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i === -1 ? fallback : args[i + 1];
};
const chrome = opt('chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe');
const outDir = resolve(root, opt('out', 'screenshots'));
const only = opt('only', null);
const port = 8091;
const debugPort = 9333;
const shots = JSON.parse(readFileSync(join(root, 'shots.json'), 'utf8')).filter((s) => !only || s.name.startsWith(only));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const server = spawn(process.execPath, [join(root, 'serve.ts'), '--port', String(port)], { stdio: 'ignore' });
const profile = mkdtempSync(join(tmpdir(), 'ck-chrome-'));
const browser = spawn(chrome, ['--headless=new', `--remote-debugging-port=${debugPort}`, `--user-data-dir=${profile}`, '--window-size=960,600', '--hide-scrollbars', '--mute-audio', 'about:blank'], { stdio: 'ignore' });

async function pageSocket() {
  for (let i = 0; i < 60; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json();
      const page = list.find((t) => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch {
      // Chrome is still starting
    }
    await sleep(250);
  }
  throw new Error('headless Chrome did not start');
}

function cdp(url) {
  const ws = new WebSocket(url);
  let id = 0;
  const waiting = new Map();
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && waiting.has(msg.id)) {
      const { ok, fail } = waiting.get(msg.id);
      waiting.delete(msg.id);
      if (msg.error) fail(new Error(msg.error.message));
      else ok(msg.result);
    }
  };
  const ready = new Promise((r) => (ws.onopen = r));
  return {
    ready,
    send: (method, params = {}) =>
      new Promise((ok, fail) => {
        const n = ++id;
        waiting.set(n, { ok, fail });
        ws.send(JSON.stringify({ id: n, method, params }));
      }),
    close: () => ws.close(),
  };
}

try {
  const client = cdp(await pageSocket());
  await client.ready;
  await client.send('Emulation.setDeviceMetricsOverride', { width: 960, height: 600, deviceScaleFactor: 1, mobile: false });
  mkdirSync(outDir, { recursive: true });
  for (const shot of shots) {
    await client.send('Page.navigate', { url: `http://localhost:${port}/${shot.query}` });
    let ready = false;
    for (let i = 0; i < 80 && !ready; i++) {
      await sleep(150);
      const r = await client.send('Runtime.evaluate', { expression: 'window.__shotReady === true' });
      ready = r.result.value === true;
    }
    if (!ready) throw new Error(`scene ${shot.name} never became ready`);
    await sleep(400);
    let quality = 90;
    let bytes;
    do {
      const { data } = await client.send('Page.captureScreenshot', { format: 'jpeg', quality, clip: { x: 0, y: 0, width: 960, height: 600, scale: 1 } });
      bytes = Buffer.from(data, 'base64');
      quality -= 5;
    } while (bytes.length > 250 * 1024 && quality > 40);
    writeFileSync(join(outDir, shot.name), bytes);
    console.log(`${shot.name}: ${bytes.length} bytes (quality ${quality + 5})`);
  }
  client.close();
} finally {
  browser.kill();
  server.kill();
  await sleep(500);
  try {
    rmSync(profile, { recursive: true, force: true });
  } catch {
    // Chrome may still hold the profile for a moment
  }
}
