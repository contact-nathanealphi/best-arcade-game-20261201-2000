// Boot and game loop. A fixed 60 Hz simulation step keeps gameplay identical
// on every display; rendering happens once per animation frame. State
// changes that need a keypress (start, pause, restart) are handled here so
// the world update only ever sees the folded control object.

import { World } from './world.js';
import { createInput, controlFromInput, wasPressed, clearPressed } from './input.js';
import { drawWorld } from './render.js';
import { drawHud, drawStartScreen, drawPauseScreen, drawGameOverScreen } from './hud.js';
import { stageShot } from './shots.js';

const STEP_SECONDS = 1 / 60;

function querySeed() {
  const params = new URLSearchParams(window.location.search);
  const seed = Number(params.get('seed'));
  return Number.isFinite(seed) && seed > 0 ? seed : Date.now() % 2147483647;
}

function render(ctx, world) {
  drawWorld(ctx, world);
  drawHud(ctx, world);
  if (world.state === 'start') drawStartScreen(ctx, world);
  else if (world.state === 'paused') drawPauseScreen(ctx, world);
  else if (world.state === 'gameover') drawGameOverScreen(ctx, world);
}

function handleStateKeys(world, input) {
  if (input.anyGesture) {
    world.audio.unlock();
    input.anyGesture = false;
  }
  if (wasPressed(input, 'KeyM')) world.audio.toggleMute();

  if (world.state === 'start') {
    if (input.mouseClicked || wasPressed(input, 'Space') || wasPressed(input, 'Enter')) {
      world.startRun();
    }
  } else if (world.state === 'playing') {
    if (wasPressed(input, 'KeyP') || wasPressed(input, 'Escape')) world.togglePause();
  } else if (world.state === 'paused') {
    if (wasPressed(input, 'KeyP') || wasPressed(input, 'Escape')) world.togglePause();
    else if (wasPressed(input, 'KeyR')) world.startRun();
  } else if (world.state === 'gameover') {
    if (wasPressed(input, 'KeyR')) world.startRun();
    else if (wasPressed(input, 'Enter')) world.setupStartScene();
  }
}

function main() {
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');
  const world = new World(querySeed());
  const input = createInput(canvas);

  // Small read-only hook for the screenshot tool's smoke test.
  window.__gameState = () => {
    let nearest = null;
    let nearestDist = Infinity;
    for (const enemy of world.enemies) {
      const d = Math.hypot(enemy.x - world.player.x, enemy.y - world.player.y);
      if (d < nearestDist) {
        nearestDist = d;
        nearest = enemy;
      }
    }
    return {
      state: world.state,
      score: Math.floor(world.score),
      kills: world.stats.kills,
      lives: world.lives,
      wave: world.wave,
      enemies: world.enemies.length,
      playerX: Math.round(world.player.x),
      playerY: Math.round(world.player.y),
      nearestX: nearest ? Math.round(nearest.x) : null,
      nearestY: nearest ? Math.round(nearest.y) : null,
    };
  };

  const params = new URLSearchParams(window.location.search);
  const shotName = params.get('shot');
  if (shotName) {
    stageShot(world, shotName);
    render(ctx, world);
    window.__shotReady = true;
    const redraw = () => {
      render(ctx, world);
      requestAnimationFrame(redraw);
    };
    requestAnimationFrame(redraw);
    return;
  }

  let lastTime = performance.now();
  let accumulator = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    let elapsed = (now - lastTime) / 1000;
    lastTime = now;
    if (elapsed > 0.25) elapsed = 0.25;
    accumulator += elapsed;

    handleStateKeys(world, input);
    const control = controlFromInput(input);
    let steps = 0;
    while (accumulator >= STEP_SECONDS && steps < 5) {
      world.update(STEP_SECONDS, control);
      accumulator -= STEP_SECONDS;
      steps++;
    }
    if (steps === 5) accumulator = 0;
    clearPressed(input);
    render(ctx, world);
  }
  requestAnimationFrame(frame);
}

main();
