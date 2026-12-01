// boot.js - the page entry point: it sizes the canvas, wires input,
// audio and the session together, and runs a fixed-timestep loop so the
// game answers in the same frame on any refresh rate. A ?scene= query
// (cover, boss, start, gameover) stages a deterministic tableau for the
// entry screenshots instead of starting live play.

import { VIEW } from './settings.js';
import { SeededRandom } from './rng.js';
import { InputControls } from './input-controls.js';
import { AudioSynth } from './audio-synth.js';
import { GameSession } from './game-session.js';
import { ArenaRenderer } from './arena-renderer.js';
import { drawHud } from './hud-painter.js';
import { stageScene, sceneRng } from './staged-scenes.js';

const STEP_SECONDS = 1 / 60;

function main() {
  const canvas = document.getElementById('game-canvas');
  const fallback = document.getElementById('fallback');
  if (!canvas || !canvas.getContext) {
    if (fallback) fallback.style.display = 'block';
    return;
  }
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const ctx = canvas.getContext('2d');

  const params = new URLSearchParams(window.location.search);
  const scene = params.get('scene');
  const rng = scene ? sceneRng() : new SeededRandom((Date.now() % 2147483647) || 1);
  const audio = new AudioSynth();
  const session = new GameSession(rng, audio);
  const renderer = new ArenaRenderer(new SeededRandom(777));
  const input = new InputControls(canvas);

  window.addEventListener('pointerdown', () => audio.unlock(), { once: false });
  window.addEventListener('keydown', () => audio.unlock());

  function render() {
    renderer.drawBackground(ctx, session.now);
    renderer.drawWorld(ctx, session);
    drawHud(ctx, session);
    if (session.state === 'start') renderer.drawStartScreen(ctx, session, session.now);
    if (session.state === 'gameover') renderer.drawGameOverScreen(ctx, session);
    if (session.state === 'paused') renderer.drawPauseScreen(ctx);
  }

  if (scene && stageScene(session, scene)) {
    render();
    window.__sceneReady = true;
    window.__voidbloom = { session, render };
    return;
  }

  window.__voidbloom = { session, render };
  let lastTimestamp = performance.now();
  let accumulator = 0;
  function frame(timestamp) {
    accumulator += Math.min(0.25, (timestamp - lastTimestamp) / 1000);
    lastTimestamp = timestamp;
    while (accumulator >= STEP_SECONDS) {
      session.update(STEP_SECONDS, input);
      input.endFrame();
      accumulator -= STEP_SECONDS;
    }
    render();
    window.requestAnimationFrame(frame);
  }
  window.requestAnimationFrame(frame);
}

main();
