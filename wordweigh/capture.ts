// Takes the entry's screenshots from the real game (Node 22+, standard library only): serves
// game/ on a local port, opens each scene from shots.json in headless Edge or Chrome at
// 1280x800, waits for the game's window.__shotReady, and saves a JPEG into screenshots/.
// No editing afterwards: the bytes are the browser's own capture.
//
//   node capture.ts            (finds Edge or Chrome in the usual places)
//   BROWSER=<path> node capture.ts
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const shots: { name: string; query: string }[] = JSON.parse(readFileSync(join(here, 'shots.json'), 'utf8'));
const GAME_PORT = 8790;
const DEBUG_PORT = 9333;
const WIDTH = 1280;
const HEIGHT = 800;
const MAX_BYTES = 256 * 1024;

const candidates = [
  process.env.BROWSER,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean) as string[];
const browserPath = candidates.find((p) => existsSync(p));
if (!browserPath) throw new Error('No Edge or Chrome found: set BROWSER to its path.');

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const server = spawn(process.execPath, [join(here, 'serve.ts'), '--port', String(GAME_PORT)], { stdio: 'ignore' });
const profile = mkdtempSync(join(tmpdir(), 'wordweigh-shots-'));
const browser = spawn(browserPath, [
  '--headless=new', `--remote-debugging-port=${DEBUG_PORT}`, `--user-data-dir=${profile}`,
  `--window-size=${WIDTH},${HEIGHT}`, '--hide-scrollbars', '--mute-audio', '--no-first-run', '--disable-extensions', '--disable-component-extensions-with-background-pages', 'about:blank',
], { stdio: 'ignore' });

async function connect(): Promise<WebSocket> {
  for (let i = 0; i < 50; i += 1) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/list`)).json();
      const page = list.find((t: { type: string }) => t.type === 'page');
      if (page) {
        const ws = new WebSocket(page.webSocketDebuggerUrl);
        await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
        return ws;
      }
    } catch { /* not up yet */ }
    await sleep(200);
  }
  throw new Error('The browser did not open its debugging port.');
}

let nextId = 1;
const pending = new Map<number, (v: any) => void>();
const consoleErrors: string[] = [];
function send(ws: WebSocket, method: string, params: object = {}): Promise<any> {
  const id = nextId++;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((res) => pending.set(id, res));
}

try {
  const ws = await connect();
  ws.onmessage = (e) => {
    const msg = JSON.parse(String(e.data));
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)!(msg.result ?? msg.error);
      pending.delete(msg.id);
    } else if (msg.method === 'Runtime.exceptionThrown') consoleErrors.push(msg.params.exceptionDetails.text + ' ' + (msg.params.exceptionDetails.exception?.description ?? ''));
    else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') consoleErrors.push(msg.params.args.map((a: any) => a.value ?? a.description).join(' '));
  };
  await send(ws, 'Runtime.enable');
  await send(ws, 'Page.enable');
  await send(ws, 'Emulation.setDeviceMetricsOverride', { width: WIDTH, height: HEIGHT, deviceScaleFactor: 1, mobile: false });
  mkdirSync(join(here, 'screenshots'), { recursive: true });
  for (const shot of shots) {
    await send(ws, 'Page.navigate', { url: `http://127.0.0.1:${GAME_PORT}/${shot.query}` });
    let ok = false;
    for (let i = 0; i < 100 && !ok; i += 1) {
      await sleep(150);
      const r = await send(ws, 'Runtime.evaluate', { expression: 'window.__shotReady === true' });
      ok = r?.result?.value === true;
    }
    if (!ok) throw new Error(`${shot.name}: the scene never became ready`);
    // Browser extensions installed by machine policy load even with --disable-extensions and inject
    // overlays into the page: take out every node the game did not put there before the capture.
    await send(ws, 'Runtime.evaluate', { expression: "for (const el of [...document.documentElement.children, ...document.body.children]) if (!['HEAD', 'BODY', 'SCRIPT'].includes(el.tagName) && !['viewport', 'status'].includes(el.id)) el.remove()" });
    await sleep(100);
    let quality = 88;
    let bytes: Buffer;
    do {
      const r = await send(ws, 'Page.captureScreenshot', { format: 'jpeg', quality, clip: { x: 0, y: 0, width: WIDTH, height: HEIGHT, scale: 1 } });
      bytes = Buffer.from(r.data, 'base64');
      quality -= 6;
    } while (bytes.length > MAX_BYTES && quality > 40);
    writeFileSync(join(here, 'screenshots', shot.name), bytes);
    console.log(`${shot.name}: ${statSync(join(here, 'screenshots', shot.name)).size} bytes (quality ${quality + 6})`);
  }
  ws.close();
  if (consoleErrors.length) {
    console.error('Console errors:\n' + consoleErrors.join('\n'));
    process.exitCode = 1;
  } else console.log('No console errors.');
} finally {
  browser.kill();
  server.kill();
  await sleep(500);
  try { rmSync(profile, { recursive: true, force: true }); } catch { /* the browser may still hold it */ }
}
