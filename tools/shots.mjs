// Screenshot + smoke-test tool for VOIDBLOOM.
//
// Serves game/ on a local port, drives headless Chromium (playwright-core)
// to each staged scene (?shot=...), waits for window.__shotReady, and saves
// 1280x720 JPEGs into screenshots/. Then it plays the live game briefly —
// click to start, steer with WASD, aim and fire with the mouse — and fails
// hard if the score never moves or the page logs a console error.
//
// Run: node tools/shots.mjs

import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoDir = dirname(dirname(fileURLToPath(import.meta.url)));
const gameDir = join(repoDir, 'game');
const shotsDir = join(repoDir, 'screenshots');

function loadPlaywright() {
  const attempts = [
    () => createRequire(join(repoDir, 'package.json'))('playwright-core'),
    () => createRequire('/home/hatch/workspace/makefun-builds/best-survival-game-20261130-2200/package.json')('playwright-core'),
  ];
  for (const attempt of attempts) {
    try {
      return attempt();
    } catch (err) {
      // fall through to the next location
    }
  }
  throw new Error('playwright-core not found (looked in repo and survival entry node_modules)');
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
};

function startServer() {
  const server = createServer(async (req, res) => {
    try {
      const urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
      const relative = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
      const filePath = normalize(join(gameDir, relative));
      if (!filePath.startsWith(gameDir)) {
        res.writeHead(403).end('forbidden');
        return;
      }
      const info = await stat(filePath);
      if (!info.isFile()) throw new Error('not a file');
      const body = await readFile(filePath);
      res.writeHead(200, { 'content-type': MIME[extname(filePath)] || 'application/octet-stream' });
      res.end(body);
    } catch (err) {
      res.writeHead(404).end('not found');
    }
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

const SHOTS = [
  { name: '1-action.jpg', query: '?shot=action&seed=7' },
  { name: '2-boss.jpg', query: '?shot=boss&seed=7' },
  { name: '3-start.jpg', query: '?shot=start&seed=7' },
  { name: '4-gameover.jpg', query: '?shot=gameover&seed=7' },
];

async function captureShots(browser, baseUrl, problems) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push('console error: ' + message.text());
  });
  page.on('pageerror', (err) => problems.push('page error: ' + err.message));

  for (const shot of SHOTS) {
    await page.goto(baseUrl + '/' + shot.query, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 20000 });
    await page.waitForTimeout(120);
    const state = await page.evaluate(() => window.__gameState());
    const path = join(shotsDir, shot.name);
    await page.screenshot({ path, type: 'jpeg', quality: 82 });
    const info = await stat(path);
    console.log(shot.name + '  ' + info.size + ' bytes  state=' + JSON.stringify(state));
    if (info.size > 262144) problems.push(shot.name + ' exceeds 256 KiB: ' + info.size);
  }
  await page.close();
}

async function smokeTest(browser, baseUrl, problems) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push('smoke console error: ' + message.text());
  });
  page.on('pageerror', (err) => problems.push('smoke page error: ' + err.message));

  await page.goto(baseUrl + '/?seed=11', { waitUntil: 'load' });
  await page.waitForFunction(() => typeof window.__gameState === 'function', null, { timeout: 10000 });
  const before = await page.evaluate(() => window.__gameState());
  if (before.state !== 'start') problems.push('smoke: expected start state, got ' + before.state);

  await page.mouse.click(640, 360);
  await page.waitForTimeout(300);
  const started = await page.evaluate(() => window.__gameState());
  if (started.state !== 'playing') problems.push('smoke: click did not start the game, state=' + started.state);

  // Play for a few seconds like a person would: hold fire, keep the aim on
  // the nearest pest (read back through the game's own state hook), strafe
  // toward it with WASD, and dash once.
  await page.mouse.down();
  for (let tick = 0; tick < 42; tick++) {
    const snapshot = await page.evaluate(() => window.__gameState());
    if (snapshot.nearestX !== null) {
      await page.mouse.move(snapshot.nearestX, snapshot.nearestY);
      const key = snapshot.nearestX >= snapshot.playerX ? 'KeyD' : 'KeyA';
      await page.keyboard.down(key);
      await page.waitForTimeout(60);
      await page.keyboard.up(key);
    }
    if (tick === 14) await page.keyboard.press('ShiftLeft');
    await page.waitForTimeout(60);
  }
  await page.mouse.up();

  const after = await page.evaluate(() => window.__gameState());
  console.log('smoke: after play ' + JSON.stringify(after));
  if (after.score <= 0 && after.kills <= 0) {
    problems.push('smoke: no score and no kills after 3s of firing — shooting may be broken');
  }

  await page.keyboard.press('KeyP');
  await page.waitForTimeout(150);
  const paused = await page.evaluate(() => window.__gameState());
  if (paused.state !== 'paused') problems.push('smoke: P did not pause, state=' + paused.state);
  await page.keyboard.press('KeyP');
  await page.waitForTimeout(150);
  const resumed = await page.evaluate(() => window.__gameState());
  if (resumed.state !== 'playing') problems.push('smoke: P did not resume, state=' + resumed.state);

  await page.close();
}

async function main() {
  const { chromium } = loadPlaywright();
  const { server, port } = await startServer();
  const baseUrl = 'http://127.0.0.1:' + port;
  const problems = [];
  let browser;
  try {
    browser = await chromium.launch({
      executablePath: '/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome',
      args: ['--no-sandbox'],
    });
    await captureShots(browser, baseUrl, problems);
    await smokeTest(browser, baseUrl, problems);
  } finally {
    if (browser) await browser.close();
    server.close();
  }
  if (problems.length > 0) {
    console.error('SHOTS FAILED:\n' + problems.map((p) => '  - ' + p).join('\n'));
    process.exitCode = 1;
  } else {
    console.log('SHOTS OK: 4 screenshots captured, smoke test passed');
  }
}

main().catch((err) => {
  console.error('shots.mjs crashed: ' + (err && err.stack ? err.stack : err));
  process.exitCode = 1;
});
