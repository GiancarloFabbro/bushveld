// Minimal headless-Chrome driver over the DevTools protocol (no npm dependencies).
// Node 22+ provides fetch and WebSocket globally.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const CANDIDATES = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean);

export function findChrome() {
  const exe = CANDIDATES.find((p) => fs.existsSync(p));
  if (!exe) throw new Error('Chrome or Edge not found; set CHROME_PATH');
  return exe;
}

/** Launches headless Chrome on `url` and returns { evaluate(expr), close() }. */
export async function launch(url) {
  const userDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bushveld-chrome-'));
  const proc = spawn(findChrome(), [
    '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${userDir}`,
    '--no-first-run', '--no-default-browser-check', '--allow-file-access-from-files',
    '--autoplay-policy=no-user-gesture-required', '--force-color-profile=srgb', url,
  ], { stdio: 'ignore' });

  let port;
  for (let i = 0; i < 200 && !port; i++) {
    await new Promise((r) => setTimeout(r, 100));
    try { port = fs.readFileSync(path.join(userDir, 'DevToolsActivePort'), 'utf8').split('\n')[0].trim(); } catch { /* not yet */ }
  }
  if (!port) { proc.kill(); throw new Error('Chrome did not open a debugging port'); }

  let page;
  for (let i = 0; i < 50 && !page; i++) {
    const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
    page = list.find((t) => t.type === 'page' && t.url.startsWith('file:'));
    if (!page) await new Promise((r) => setTimeout(r, 100));
  }
  if (!page) { proc.kill(); throw new Error('render page did not open'); }

  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let nextId = 1;
  const pending = new Map();
  ws.onmessage = (m) => {
    const msg = JSON.parse(m.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  };
  const send = (method, params) => new Promise((resolve) => {
    const id = nextId++;
    pending.set(id, resolve);
    ws.send(JSON.stringify({ id, method, params }));
  });

  async function evaluate(expression) {
    const msg = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (msg.error) throw new Error(msg.error.message);
    const r = msg.result;
    if (r.exceptionDetails) {
      const d = r.exceptionDetails;
      throw new Error((d.exception && d.exception.description) || d.text);
    }
    return r.result.value;
  }
  function close() {
    try { ws.close(); } catch { /* ignore */ }
    proc.kill();
    setTimeout(() => { try { fs.rmSync(userDir, { recursive: true, force: true }); } catch { /* locked */ } }, 500);
  }
  return { evaluate, close };
}
