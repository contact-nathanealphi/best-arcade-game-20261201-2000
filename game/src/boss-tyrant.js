// boss-tyrant.js - THE HOLLOW MOTHER, the boss that closes every fifth
// wave. She drifts toward the player, exhales radial petal bursts, calls
// drifter children, and below half health adds a rotating spiral stream.
// Her name and health bar are drawn by the HUD so the fight reads as a
// boss fight in a single screenshot.

import { ARENA, ENEMY_RADII, PALETTE, bodyGradient, clamp, shade, withAlpha } from './settings.js';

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

  // The Mother is drawn as three nested blooms: a ring of fourteen
  // filled petals turning one way, a counter-turning ring of eight
  // amber petals, then a hexagonal armour plate around a pulsing gold
  // heart with three sparks orbiting it. Below half health her petals
  // deepen toward rose and the heart beats faster.
  draw(ctx, now) {
    if (!this.active) return;
    const flashing = this.flash > 0.4;
    const enraged = this.enraged();
    ctx.save();
    ctx.translate(this.x, this.y);

    ctx.fillStyle = 'rgba(2,1,8,0.45)';
    ctx.beginPath();
    ctx.ellipse(5, this.radius * 0.62, this.radius * 0.95, this.radius * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();

    const aura = ctx.createRadialGradient(0, 0, this.radius * 0.3, 0, 0, this.radius + 34);
    aura.addColorStop(0, withAlpha(PALETTE.magenta, 0.22));
    aura.addColorStop(0.6, withAlpha(PALETTE.magenta, 0.08));
    aura.addColorStop(1, withAlpha(PALETTE.magenta, 0));
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, this.radius + 34, 0, Math.PI * 2);
    ctx.fill();

    const outerBase = flashing ? PALETTE.paper : (enraged ? PALETTE.rose : PALETTE.magenta);
    this.drawPetalRing(ctx, 14, this.radius, this.spin, outerBase, flashing);
    const innerBase = flashing ? PALETTE.paper : PALETTE.amber;
    this.drawPetalRing(ctx, 8, this.radius * 0.62, -this.spin * 1.7, innerBase, flashing);

    // Hexagonal armour plate.
    ctx.save();
    ctx.rotate(this.spin * 0.4);
    ctx.fillStyle = flashing ? PALETTE.paper : bodyGradient(ctx, PALETTE.violet, this.radius * 0.44);
    ctx.strokeStyle = shade(PALETTE.violet, -0.5);
    ctx.lineWidth = 2.4;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const angle = (i * Math.PI * 2) / 6 - Math.PI / 2;
      const px = Math.cos(angle) * this.radius * 0.44;
      const py = Math.sin(angle) * this.radius * 0.44;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = withAlpha(PALETTE.paper, 0.4);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const angle = (i * Math.PI * 2) / 6 - Math.PI / 2;
      const px = Math.cos(angle) * this.radius * 0.33;
      const py = Math.sin(angle) * this.radius * 0.33;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.restore();

    // The heart: a radial gold orb, beating, with orbiting sparks.
    const beat = enraged ? 7.5 : 5;
    const pulse = 1 + Math.sin(now * beat) * 0.09;
    const heart = ctx.createRadialGradient(-5, -6, 2, 0, 0, 19 * pulse);
    heart.addColorStop(0, PALETTE.paper);
    heart.addColorStop(0.35, PALETTE.gold);
    heart.addColorStop(0.72, PALETTE.amber);
    heart.addColorStop(1, shade(PALETTE.amber, -0.4));
    ctx.fillStyle = heart;
    ctx.strokeStyle = shade(PALETTE.amber, -0.55);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 18 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.arc(-6, -6.5, 3.4, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 3; i += 1) {
      const angle = now * 2.4 + (i * Math.PI * 2) / 3;
      const orbit = 27 * pulse;
      ctx.fillStyle = withAlpha(PALETTE.gold, 0.85);
      ctx.beginPath();
      ctx.arc(Math.cos(angle) * orbit, Math.sin(angle) * orbit, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // One ring of teardrop petals, each shaded crown-to-tip with a pale
  // centre vein, all sharing the ring's rotation.
  drawPetalRing(ctx, count, radius, rotation, base, flashing) {
    ctx.save();
    ctx.rotate(rotation);
    for (let i = 0; i < count; i += 1) {
      const angle = (i * Math.PI * 2) / count;
      ctx.save();
      ctx.rotate(angle);
      ctx.translate(radius * 0.52, 0);
      const length = radius * 0.52;
      const width = radius * 0.21;
      ctx.fillStyle = flashing ? PALETTE.paper : bodyGradient(ctx, base, length);
      ctx.strokeStyle = shade(base, -0.5);
      ctx.lineWidth = 2;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-length * 0.55, 0);
      ctx.quadraticCurveTo(0, -width, length, 0);
      ctx.quadraticCurveTo(0, width, -length * 0.55, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = withAlpha(PALETTE.paper, 0.45);
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-length * 0.35, 0);
      ctx.quadraticCurveTo(length * 0.3, -width * 0.12, length * 0.8, 0);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }
}
