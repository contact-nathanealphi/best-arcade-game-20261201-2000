// shots.mjs - renders the four entry screenshots from the game's own
// staged scenes (?scene=cover|boss|start|gameover). It serves game/
// from a throwaway local HTTP server, opens each scene in headless
// Chromium at 1280x800, waits for the scene-ready flag the game sets
// after rendering, and saves a JPEG per scene into screenshots/.
// These are real renders of the game's code - nothing is composited.

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '..');
const gameDir = join(repoRoot, 'game');
const shotsDir = join(repoRoot, 'screenshots');

const SCENES = [
  ['cover', '1-action.jpg'],
  ['boss', '2-boss.jpg'],
  ['start', '3-start.jpg'],
  ['gameover', '4-gameover.jpg'],
];

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
};

async function loadPlaywright() {
  try {
    return await import('playwright-core');
  } catch {
    const fallback = resolve(repoRoot, '..', 'best-survival-game-20261130-2200', 'node_modules', 'playwright-core', 'index.mjs');
    if (existsSync(fallback)) return import(fallback);
    throw new Error('playwright-core not found (install devDependencies or keep the survival build beside this one)');
  }
}

function startServer() {
  const server = createServer(async (request, response) => {
    const url = new URL(request.url, 'http://127.0.0.1');
    const relative = url.pathname === '/' ? 'index.html' : url.pathname.replace(/^\/+/, '');
    const filePath = join(gameDir, relative);
    if (!filePath.startsWith(gameDir)) {
      response.writeHead(403).end('forbidden');
      return;
    }
    try {
      const body = await readFile(filePath);
      response.writeHead(200, { 'content-type': MIME[extname(filePath)] || 'application/octet-stream' });
      response.end(body);
    } catch {
      response.writeHead(404).end('not found');
    }
  });
  return new Promise((resolvePromise) => {
    server.listen(0, '127.0.0.1', () => resolvePromise({ server, port: server.address().port }));
  });
}

async function main() {
  const { chromium } = await loadPlaywright();
  const { server, port } = await startServer();
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    page.on('pageerror', (error) => console.error(`page error: ${error.message}`));
    for (const [scene, fileName] of SCENES) {
      await page.goto(`http://127.0.0.1:${port}/index.html?scene=${scene}`, { waitUntil: 'load' });
      await page.waitForFunction(() => window.__sceneReady === true, null, { timeout: 15000 });
      await page.screenshot({ path: join(shotsDir, fileName), type: 'jpeg', quality: 82 });
      console.log(`wrote screenshots/${fileName} (scene=${scene})`);
    }
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
