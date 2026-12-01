// player-ship.js - the bloom-ship the player flies: a six-petal flower
// with a bright core and an aim nose. It owns movement, the dash, the
// fire cadence and the shield; the session owns what its bullets hit.

import { ARENA, PALETTE, TUNING, clamp } from './settings.js';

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

    if (this.shielded) {
      ctx.strokeStyle = PALETTE.cyan;
      ctx.lineWidth = 3;
      ctx.globalAlpha = 0.75 + Math.sin(now * 6) * 0.2;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius + 11, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = blink ? 0.35 : 1;
    }

    // Six petals turn slowly; the core and nose stay locked to the aim.
    for (let i = 0; i < 6; i += 1) {
      const angle = this.petalSpin + (i * Math.PI) / 3;
      const px = Math.cos(angle) * 13;
      const py = Math.sin(angle) * 13;
      ctx.fillStyle = i % 2 === 0 ? PALETTE.magenta : PALETTE.rose;
      ctx.beginPath();
      ctx.ellipse(px, py, 11, 6.5, angle, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.rotate(this.aimAngle);
    ctx.fillStyle = PALETTE.mint;
    ctx.beginPath();
    ctx.moveTo(24, 0);
    ctx.lineTo(8, -6);
    ctx.lineTo(8, 6);
    ctx.closePath();
    ctx.fill();
    ctx.rotate(-this.aimAngle);
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.paper;
    ctx.beginPath();
    ctx.arc(0, 0, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
