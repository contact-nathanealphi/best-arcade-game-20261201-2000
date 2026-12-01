// input-controls.js - keyboard and mouse state for the twin-stick
// controls: WASD/arrows steer, the mouse aims, holding fire shoots, and
// Shift, E or the right mouse button dashes. Presses that must fire once
// (dash, pause, restart) are edge-detected through consumePress.

const MOVE_KEYS = {
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
};

export class InputControls {
  constructor(canvas) {
    this.canvas = canvas;
    this.held = new Set();
    this.pressedThisFrame = new Set();
    this.mouse = { x: 640, y: 400, down: false, rightDown: false };
    this.clickedThisFrame = false;
    this.attach();
  }

  attach() {
    window.addEventListener('keydown', (event) => {
      if (event.repeat) return;
      this.held.add(event.code);
      this.pressedThisFrame.add(event.code);
      if (event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault();
    });
    window.addEventListener('keyup', (event) => this.held.delete(event.code));
    window.addEventListener('blur', () => {
      this.held.clear();
      this.mouse.down = false;
      this.mouse.rightDown = false;
    });
    this.canvas.addEventListener('mousemove', (event) => {
      const rect = this.canvas.getBoundingClientRect();
      this.mouse.x = ((event.clientX - rect.left) / rect.width) * this.canvas.width;
      this.mouse.y = ((event.clientY - rect.top) / rect.height) * this.canvas.height;
    });
    this.canvas.addEventListener('mousedown', (event) => {
      if (event.button === 0) {
        this.mouse.down = true;
        this.clickedThisFrame = true;
      }
      if (event.button === 2) {
        this.mouse.rightDown = true;
        this.pressedThisFrame.add('MouseRight');
      }
    });
    window.addEventListener('mouseup', (event) => {
      if (event.button === 0) this.mouse.down = false;
      if (event.button === 2) this.mouse.rightDown = false;
    });
    this.canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  moveVector() {
    let x = 0;
    let y = 0;
    for (const code of MOVE_KEYS.left) if (this.held.has(code)) x -= 1;
    for (const code of MOVE_KEYS.right) if (this.held.has(code)) x += 1;
    for (const code of MOVE_KEYS.up) if (this.held.has(code)) y -= 1;
    for (const code of MOVE_KEYS.down) if (this.held.has(code)) y += 1;
    const length = Math.hypot(x, y);
    if (length === 0) return { x: 0, y: 0 };
    return { x: x / length, y: y / length };
  }

  firing() {
    return this.mouse.down || this.held.has('Space');
  }

  consumePress(...codes) {
    for (const code of codes) {
      if (this.pressedThisFrame.has(code)) {
        this.pressedThisFrame.delete(code);
        return true;
      }
    }
    return false;
  }

  consumeClick() {
    const clicked = this.clickedThisFrame;
    this.clickedThisFrame = false;
    return clicked;
  }

  endFrame() {
    this.pressedThisFrame.clear();
    this.clickedThisFrame = false;
  }
}
