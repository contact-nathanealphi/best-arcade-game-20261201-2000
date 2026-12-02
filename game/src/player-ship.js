// player-ship.js - the bloom-ship the player flies: a six-petal flower
// with a bright core and an aim nose. It owns movement, the dash, the
// fire cadence and the shield; the session owns what its bullets hit.

import { ARENA, PALETTE, TUNING, bodyGradient, clamp, shade, withAlpha } from './settings.js';

export class PlayerShip {
  constructor() {
    this.reset();
  }

  reset() {
    this.x = ARENA.x + ARENA.width / 2;
    this.y = ARENA.y + ARENA.height / 2;
    this.vx = 0;
    this.vy = 0;
    this.radius = TUNING.playerRadius;
    this.aimAngle = -Math.PI / 2;
    this.fireTimer = 0;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.dashDirection = { x: 0, y: -1 };
    this.invulnerable = 0;
    this.shielded = false;
    this.spreadUntil = 0;
    this.rapidUntil = 0;
    this.petalSpin = 0;
    this.alive = true;
  }

  dashReadyFraction() {
    if (this.dashCooldown <= 0) return 1;
    return clamp(1 - this.dashCooldown / TUNING.dashCooldown, 0, 1);
  }

  isDashing() {
    return this.dashTimer > 0;
  }

  update(dt, input, now, hooks) {
    const move = input.moveVector();
    this.aimAngle = Math.atan2(input.mouse.y - this.y, input.mouse.x - this.x);
    this.petalSpin += dt * 1.6;
    this.invulnerable = Math.max(0, this.invulnerable - dt);
    this.dashCooldown = Math.max(0, this.dashCooldown - dt);

    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      this.vx = this.dashDirection.x * TUNING.dashSpeed;
      this.vy = this.dashDirection.y * TUNING.dashSpeed;
      hooks.onTrail(this.x, this.y, PALETTE.cyan);
    } else {
      this.vx += move.x * TUNING.playerAccel * dt;
      this.vy += move.y * TUNING.playerAccel * dt;
      const damping = Math.pow(0.0001, dt);
      if (move.x === 0) this.vx *= damping;
      if (move.y === 0) this.vy *= damping;
      const speed = Math.hypot(this.vx, this.vy);
      if (speed > TUNING.playerSpeed) {
        this.vx = (this.vx / speed) * TUNING.playerSpeed;
        this.vy = (this.vy / speed) * TUNING.playerSpeed;
      }
      if (speed > 40) hooks.onTrail(this.x - this.vx * 0.03, this.y - this.vy * 0.03, PALETTE.mint);
    }

    this.x = clamp(this.x + this.vx * dt, ARENA.x + this.radius, ARENA.x + ARENA.width - this.radius);
    this.y = clamp(this.y + this.vy * dt, ARENA.y + this.radius, ARENA.y + ARENA.height - this.radius);

    this.fireTimer -= dt;
    if (input.firing() && this.fireTimer <= 0) {
      this.fire(now, hooks);
      this.fireTimer = now < this.rapidUntil ? TUNING.rapidFireInterval : TUNING.fireInterval;
    }
  }

  fire(now, hooks) {
    const spread = now < this.spreadUntil;
    const angles = spread ? [-0.16, 0, 0.16] : [0];
    for (const offset of angles) {
      const angle = this.aimAngle + offset;
      hooks.onBullet({
        x: this.x + Math.cos(angle) * (this.radius + 6),
        y: this.y + Math.sin(angle) * (this.radius + 6),
        vx: Math.cos(angle) * TUNING.bulletSpeed,
        vy: Math.sin(angle) * TUNING.bulletSpeed,
        life: TUNING.bulletLife,
      });
    }
    hooks.onShootSound();
  }

  tryDash(input, hooks) {
    if (this.dashCooldown > 0 || this.dashTimer > 0) return false;
    const move = input.moveVector();
    if (move.x === 0 && move.y === 0) {
      this.dashDirection = { x: Math.cos(this.aimAngle), y: Math.sin(this.aimAngle) };
    } else {
      this.dashDirection = move;
    }
    this.dashTimer = TUNING.dashTime;
    this.dashCooldown = TUNING.dashCooldown;
    this.invulnerable = Math.max(this.invulnerable, TUNING.dashTime + 0.05);
    hooks.onDashSound();
    return true;
  }

  // Returns 'blocked' when the aegis eats the hit, 'hurt' when a hull is
  // lost, and 'safe' while dashing or still invulnerable.
  takeHit() {
    if (this.invulnerable > 0 || this.isDashing()) return 'safe';
    if (this.shielded) {
      this.shielded = false;
      this.invulnerable = TUNING.invulnerableAfterHit;
      return 'blocked';
    }
    this.invulnerable = TUNING.invulnerableAfterHit;
    return 'hurt';
  }

  draw(ctx, now) {
    if (!this.alive) return;
    const blink = this.invulnerable > 0 && !this.isDashing() && Math.floor(now * 14) % 2 === 0;
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.globalAlpha = blink ? 0.35 : 1;

    // Ground shadow: a soft dark ellipse slightly below the hull sells
    // the ship floating above the arena floor.
    ctx.fillStyle = 'rgba(2,1,8,0.45)';
    ctx.beginPath();
    ctx.ellipse(3, 9, 21, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Bloom halo: two translucent rings breathing around the petals.
    const breathe = 1 + Math.sin(now * 3.2) * 0.05;
    ctx.fillStyle = withAlpha(PALETTE.magenta, 0.10);
    ctx.beginPath();
    ctx.arc(0, 0, 31 * breathe, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = withAlpha(PALETTE.rose, 0.08);
    ctx.beginPath();
    ctx.arc(0, 0, 24 * breathe, 0, Math.PI * 2);
    ctx.fill();

    if (this.shielded) this.drawShield(ctx, now);

    // Engine bloom opposite the aim: a flickering petal-flame whose
    // length follows the ship's speed, longest mid-dash.
    const speed = Math.hypot(this.vx, this.vy);
    if (speed > 30) {
      const flame = (this.isDashing() ? 30 : 12 + speed * 0.03) * (0.85 + Math.sin(now * 31) * 0.15);
      ctx.save();
      ctx.rotate(this.aimAngle + Math.PI);
      const flameGradient = ctx.createLinearGradient(8, 0, 8 + flame, 0);
      flameGradient.addColorStop(0, withAlpha(PALETTE.paper, 0.9));
      flameGradient.addColorStop(0.35, withAlpha(PALETTE.cyan, 0.75));
      flameGradient.addColorStop(1, withAlpha(PALETTE.cyan, 0));
      ctx.fillStyle = flameGradient;
      ctx.beginPath();
      ctx.moveTo(8, -5.5);
      ctx.quadraticCurveTo(8 + flame * 0.6, -2.5, 8 + flame, 0);
      ctx.quadraticCurveTo(8 + flame * 0.6, 2.5, 8, 5.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Six petals turn slowly; each is a shaded teardrop with a dark rim
    // and a pale vein, alternating magenta and rose.
    for (let i = 0; i < 6; i += 1) {
      const angle = this.petalSpin + (i * Math.PI) / 3;
      const base = i % 2 === 0 ? PALETTE.magenta : PALETTE.rose;
      ctx.save();
      ctx.rotate(angle);
      ctx.translate(14.5, 0);
      ctx.fillStyle = bodyGradient(ctx, base, 13);
      ctx.strokeStyle = shade(base, -0.55);
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(-12.5, 0);
      ctx.quadraticCurveTo(-2, -9.5, 12.5, 0);
      ctx.quadraticCurveTo(-2, 9.5, -12.5, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = withAlpha(PALETTE.paper, 0.55);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-8, 0);
      ctx.quadraticCurveTo(0, -1.8, 9, 0);
      ctx.stroke();
      ctx.restore();
    }

    // Cannon nose locked to the aim: a mint barrel with a bright muzzle.
    ctx.save();
    ctx.rotate(this.aimAngle);
    ctx.fillStyle = bodyGradient(ctx, PALETTE.mint, 9);
    ctx.strokeStyle = shade(PALETTE.mint, -0.5);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(26, 0);
    ctx.lineTo(12, -5);
    ctx.lineTo(6, -7.5);
    ctx.lineTo(6, 7.5);
    ctx.lineTo(12, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.paper;
    ctx.beginPath();
    ctx.arc(24.5, 0, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Core: a radial gold orb with a specular kiss of light.
    const core = ctx.createRadialGradient(-3, -3.5, 1, 0, 0, 10);
    core.addColorStop(0, PALETTE.paper);
    core.addColorStop(0.35, PALETTE.gold);
    core.addColorStop(0.75, PALETTE.amber);
    core.addColorStop(1, shade(PALETTE.amber, -0.35));
    ctx.fillStyle = core;
    ctx.strokeStyle = shade(PALETTE.amber, -0.55);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(-3.2, -3.6, 2.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // The aegis bubble: a bright rim, a faint fill and three rotating
  // arc segments so the shield reads as energy, not a plain circle.
  drawShield(ctx, now) {
    const radius = this.radius + 12;
    ctx.fillStyle = withAlpha(PALETTE.cyan, 0.07);
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = withAlpha(PALETTE.cyan, 0.55 + Math.sin(now * 6) * 0.2);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.cyan;
    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i += 1) {
      const start = now * 1.8 + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.arc(0, 0, radius, start, start + 0.9);
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }
}
