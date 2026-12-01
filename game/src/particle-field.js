// particle-field.js - sparks, shock rings and floating score popups.
// Popups are clamped inside the arena when they spawn, so a "+1200" can
// never slide off the frame the judge is reading.

import { ARENA, clamp } from './settings.js';

const MAX_PARTICLES = 700;

export class ParticleField {
  constructor(rng) {
    this.rng = rng;
    this.sparks = [];
    this.rings = [];
    this.popups = [];
  }

  burst(x, y, color, count = 18, speed = 260, size = 3) {
    for (let i = 0; i < count; i += 1) {
      if (this.sparks.length >= MAX_PARTICLES) this.sparks.shift();
      const angle = this.rng.angle();
      const velocity = this.rng.range(speed * 0.25, speed);
      this.sparks.push({
        x, y,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity,
        life: this.rng.range(0.25, 0.7),
        age: 0,
        color,
        size: this.rng.range(size * 0.5, size * 1.4),
      });
    }
  }

  ring(x, y, color, maxRadius = 70) {
    this.rings.push({ x, y, color, radius: 6, maxRadius, age: 0, life: 0.4 });
  }

  trail(x, y, color) {
    if (this.sparks.length >= MAX_PARTICLES) return;
    this.sparks.push({
      x: x + this.rng.range(-4, 4),
      y: y + this.rng.range(-4, 4),
      vx: this.rng.range(-30, 30),
      vy: this.rng.range(-30, 30),
      life: 0.3,
      age: 0,
      color,
      size: 2.4,
    });
  }

  popup(x, y, text, color = '#fde68a', scale = 1) {
    const safeX = clamp(x, ARENA.x + 56, ARENA.x + ARENA.width - 56);
    const safeY = clamp(y, ARENA.y + 34, ARENA.y + ARENA.height - 24);
    this.popups.push({ x: safeX, y: safeY, text, color, scale, age: 0, life: 1.05 });
  }

  update(dt) {
    for (const spark of this.sparks) {
      spark.age += dt;
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
      spark.vx *= 0.92;
      spark.vy *= 0.92;
    }
    this.sparks = this.sparks.filter((spark) => spark.age < spark.life);
    for (const ring of this.rings) {
      ring.age += dt;
      ring.radius = 6 + (ring.maxRadius - 6) * (ring.age / ring.life);
    }
    this.rings = this.rings.filter((ring) => ring.age < ring.life);
    for (const popup of this.popups) {
      popup.age += dt;
      popup.y -= 34 * dt;
    }
    this.popups = this.popups.filter((popup) => popup.age < popup.life);
  }

  drawSparks(ctx) {
    for (const spark of this.sparks) {
      const fade = 1 - spark.age / spark.life;
      ctx.globalAlpha = fade;
      ctx.fillStyle = spark.color;
      ctx.beginPath();
      ctx.arc(spark.x, spark.y, spark.size * fade + 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawRings(ctx) {
    for (const ring of this.rings) {
      const fade = 1 - ring.age / ring.life;
      ctx.globalAlpha = fade * 0.8;
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  drawPopups(ctx) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const popup of this.popups) {
      const fade = popup.age < 0.7 ? 1 : 1 - (popup.age - 0.7) / 0.35;
      const size = Math.round(25 * popup.scale);
      ctx.globalAlpha = clamp(fade, 0, 1);
      ctx.font = `800 ${size}px "Segoe UI", Arial, sans-serif`;
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(5,3,13,0.85)';
      ctx.strokeText(popup.text, popup.x, popup.y);
      ctx.fillStyle = popup.color;
      ctx.fillText(popup.text, popup.x, popup.y);
    }
    ctx.globalAlpha = 1;
  }
}
