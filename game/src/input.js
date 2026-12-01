// Keyboard + mouse input. The raw browser state is folded into one control
// object per frame (move vector, aim point, fire, dash) so the world update
// never touches DOM events directly — the screenshot autopilot feeds the
// same control shape.

import { VIEW_WIDTH, VIEW_HEIGHT } from './config.js';
import { clamp } from './random.js';

export function createInput(canvas) {
  const input = {
    keysDown: new Set(),
    keysPressed: new Set(),
    mouseX: VIEW_WIDTH / 2,
    mouseY: VIEW_HEIGHT / 2,
    mouseDown: false,
    mouseClicked: false,
    anyGesture: false,
  };

  function canvasPoint(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = VIEW_WIDTH / rect.width;
    const scaleY = VIEW_HEIGHT / rect.height;
    return {
      x: clamp((clientX - rect.left) * scaleX, 0, VIEW_WIDTH),
      y: clamp((clientY - rect.top) * scaleY, 0, VIEW_HEIGHT),
    };
  }

  window.addEventListener('keydown', (event) => {
    const code = event.code;
    if (code === 'Space' || code.startsWith('Arrow')) event.preventDefault();
    if (!event.repeat) {
      input.keysDown.add(code);
      input.keysPressed.add(code);
    }
    input.anyGesture = true;
  });
  window.addEventListener('keyup', (event) => {
    input.keysDown.delete(event.code);
  });
  window.addEventListener('blur', () => {
    input.keysDown.clear();
    input.mouseDown = false;
  });

  canvas.addEventListener('mousemove', (event) => {
    const point = canvasPoint(event.clientX, event.clientY);
    input.mouseX = point.x;
    input.mouseY = point.y;
  });
  canvas.addEventListener('mousedown', (event) => {
    const point = canvasPoint(event.clientX, event.clientY);
    input.mouseX = point.x;
    input.mouseY = point.y;
    input.mouseDown = true;
    input.mouseClicked = true;
    input.anyGesture = true;
  });
  window.addEventListener('mouseup', () => {
    input.mouseDown = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  // Touch fallback: a finger drags the aim point and fires while held.
  canvas.addEventListener('touchstart', (event) => {
    const touch = event.touches[0];
    const point = canvasPoint(touch.clientX, touch.clientY);
    input.mouseX = point.x;
    input.mouseY = point.y;
    input.mouseDown = true;
    input.mouseClicked = true;
    input.anyGesture = true;
    event.preventDefault();
  }, { passive: false });
  canvas.addEventListener('touchmove', (event) => {
    const touch = event.touches[0];
    const point = canvasPoint(touch.clientX, touch.clientY);
    input.mouseX = point.x;
    input.mouseY = point.y;
    event.preventDefault();
  }, { passive: false });
  canvas.addEventListener('touchend', () => {
    input.mouseDown = false;
  });

  return input;
}

export function wasPressed(input, code) {
  return input.keysPressed.has(code);
}

export function clearPressed(input) {
  input.keysPressed.clear();
  input.mouseClicked = false;
}

// Fold the raw input state into the control object the world consumes.
export function controlFromInput(input) {
  let moveX = 0;
  let moveY = 0;
  if (input.keysDown.has('KeyA') || input.keysDown.has('ArrowLeft')) moveX -= 1;
  if (input.keysDown.has('KeyD') || input.keysDown.has('ArrowRight')) moveX += 1;
  if (input.keysDown.has('KeyW') || input.keysDown.has('ArrowUp')) moveY -= 1;
  if (input.keysDown.has('KeyS') || input.keysDown.has('ArrowDown')) moveY += 1;
  const length = Math.hypot(moveX, moveY);
  if (length > 0) {
    moveX /= length;
    moveY /= length;
  }
  return {
    moveX,
    moveY,
    aimX: input.mouseX,
    aimY: input.mouseY,
    firing: input.mouseDown || input.keysDown.has('Space'),
    dashPressed: wasPressed(input, 'ShiftLeft') || wasPressed(input, 'ShiftRight'),
  };
}
