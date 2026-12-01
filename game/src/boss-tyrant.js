// boss-tyrant.js - THE HOLLOW MOTHER, the boss that closes every fifth
// wave. She drifts toward the player, exhales radial petal bursts, calls
// drifter children, and below half health adds a rotating spiral stream.
// Her name and health bar are drawn by the HUD so the fight reads as a
// boss fight in a single screenshot.

import { ARENA, ENEMY_RADII, PALETTE, clamp } from './settings.js';

export const BOSS_NAME = 'THE HOLLOW MOTHER';

export class BossTyrant {
  constructor(rng) {
    this.rng = rng;
    this.active = false;
    this.x = 0;
    this.y = 0;
    this.radius = ENEMY_RADII.boss;
    this.hp = 0;
    this.maxHp = 0;
    this.flash = 0;
    this.spin = 0;
    this.burstTimer = 0;
    this.summonTimer = 0;
    this.spiralAngle = 0;
    this.spiralTimer = 0;
  }

  summon(wave) {
    this.active = true;
    this.x = ARENA.x + ARENA.width / 2;
    this.y = ARENA.y + 150;
    this.maxHp = 46 + wave * 7;
    this.hp = this.maxHp;
    this.flash = 0;
    this.spin = 0;
    this.burstTimer = 1.4;
    this.summonTimer = 4.5;
    this.spiralTimer = 0;
  }

  healthFraction() {
    return this.maxHp === 0 ? 0 : clamp(this.hp / this.maxHp, 0, 1);
  }

  enraged() {
    return this.healthFraction() < 0.5;
  }

  update(dt, player, hooks) {
    if (!this.active) return;
    this.flash = Math.max(0, this.flash - dt * 6);
    this.spin += dt * (this.enraged() ? 1.1 : 0.65);

    const dx = player.x - this.x;
    const dy = player.y - this.y;
    const dist = Math.hypot(dx, dy) || 1;
    const drift = this.enraged() ? 62 : 44;
    this.x = clamp(this.x + (dx / dist) * drift * dt, ARENA.x + this.radius, ARENA.x + ARENA.width - this.radius);
    this.y = clamp(this.y + (dy / dist) * drift * dt, ARENA.y + this.radius, ARENA.y + ARENA.height - this.radius);

    this.burstTimer -= dt;
    if (this.burstTimer <= 0) {
      this.burstTimer = this.enraged() ? 1.7 : 2.3;
      const petals = this.enraged() ? 22 : 16;
      const offset = this.rng.angle();
      for (let i = 0; i < petals; i += 1) {
        const angle = offset + (i * Math.PI * 2) / petals;
        hooks.onEnemyBullet({
          x: this.x + Math.cos(angle) * (this.radius + 8),
          y: this.y + Math.sin(angle) * (this.radius + 8),
          vx: Math.cos(angle) * 205,
          vy: Math.sin(angle) * 205,
          radius: 6,
          grazed: false,
        });
      }
      hooks.onBurst(this.x, this.y);
    }

    if (this.enraged()) {
      this.spiralTimer -= dt;
      if (this.spiralTimer <= 0) {
        this.spiralTimer = 0.09;
        this.spiralAngle += 0.42;
        for (const arm of [0, Math.PI]) {
          const angle = this.spiralAngle + arm;
          hooks.onEnemyBullet({
            x: this.x + Math.cos(angle) * (this.radius + 6),
            y: this.y + Math.sin(angle) * (this.radius + 6),
            vx: Math.cos(angle) * 240,
            vy: Math.sin(angle) * 240,
            radius: 5.5,
            grazed: false,
          });
        }
      }
    }

    this.summonTimer -= dt;
    if (this.summonTimer <= 0) {
      this.summonTimer = 6;
      for (let i = 0; i < 3; i += 1) {
        const angle = this.rng.angle();
        hooks.onSummon(this.x + Math.cos(angle) * 90, this.y + Math.sin(angle) * 90);
      }
    }
  }

  // Returns true on the killing hit.
  damage() {
    if (!this.active) return false;
    this.hp -= 1;
    this.flash = 1;
    if (this.hp > 0) return false;
    this.active = false;
    return true;
  }

  draw(ctx, now) {
    if (!this.active) return;
    ctx.save();
    ctx.translate(this.x, this.y);

    ctx.globalAlpha = 0.18;
    ctx.fillStyle = PALETTE.magenta;
    ctx.beginPath();
    ctx.arc(0, 0, this.radius + 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    const petalColor = this.flash > 0.4 ? PALETTE.paper : PALETTE.magenta;
    ctx.strokeStyle = petalColor;
    ctx.lineWidth = 3.4;
    ctx.lineJoin = 'round';
    ctx.rotate(this.spin);
    ctx.beginPath();
    const teeth = 14;
    for (let i = 0; i <= teeth * 2; i += 1) {
      const angle = (i * Math.PI) / teeth;
      const r = i % 2 === 0 ? this.radius : this.radius * 0.68;
      const px = Math.cos(angle) * r;
      const py = Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.rotate(-this.spin * 1.7);
    ctx.strokeStyle = this.flash > 0.4 ? PALETTE.paper : PALETTE.amber;
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const angle = (i * Math.PI * 2) / 6 - Math.PI / 2;
      const px = Math.cos(angle) * this.radius * 0.52;
      const py = Math.sin(angle) * this.radius * 0.52;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();

    const pulse = 1 + Math.sin(now * 5) * 0.08;
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.arc(0, 0, 17 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.paper;
    ctx.beginPath();
    ctx.arc(0, 0, 8 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
