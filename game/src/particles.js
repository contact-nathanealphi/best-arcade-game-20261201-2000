// Particle system: explosion bursts, sparks, shockwave rings, engine trail
// and floating score text. All particles share one capped pool so a busy
// screen stays at 60 fps; drawing uses additive blending for the neon look.

const MAX_PARTICLES = 750;

export class ParticleSystem {
  constructor(rng) {
    this.rng = rng;
    this.particles = [];
    this.rings = [];
    this.texts = [];
  }

  clear() {
    this.particles.length = 0;
    this.rings.length = 0;
    this.texts.length = 0;
  }

  burst(x, y, color, count, speed, life, size) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= MAX_PARTICLES) this.particles.shift();
      const angle = this.rng.angle();
      const velocity = speed * this.rng.range(0.25, 1);
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity,
        life: life * this.rng.range(0.5, 1.1),
        maxLife: life,
        size: size * this.rng.range(0.6, 1.4),
        color,
        drag: 2.6,
      });
    }
  }

  sparks(x, y, color, count) {
    this.burst(x, y, color, count, 320, 0.28, 2.2);
  }

  trailPuff(x, y, color) {
    if (this.particles.length >= MAX_PARTICLES) this.particles.shift();
    this.particles.push({
      x: x + this.rng.range(-3, 3),
      y: y + this.rng.range(-3, 3),
      vx: this.rng.range(-14, 14),
      vy: this.rng.range(-14, 14),
      life: 0.42,
      maxLife: 0.42,
      size: this.rng.range(3, 6),
      color,
      drag: 1.2,
    });
  }

  ring(x, y, color, maxRadius, seconds = 0.45, width = 4) {
    this.rings.push({ x, y, color, maxRadius, age: 0, seconds, width });
  }

  floatText(x, y, text, color, size = 19) {
    // Keep popups readable in a crowd: lift a new one above its neighbours,
    // and skip a score popup entirely when three are already floating in
    // the same patch of sky (the points still count, the clutter does not).
    let lift = 0;
    let neighbours = 0;
    for (const other of this.texts) {
      if (Math.abs(other.x - x) < 84 && Math.abs(other.y - y) < 30) neighbours++;
      if (Math.abs(other.x - x) < 84 && Math.abs(other.y - (y - lift)) < 26) lift += 24;
    }
    if (text.startsWith('+') && neighbours >= 3) return;
    // Clamp popups inside the arena frame (top edge y=86) so a score popup
    // never straddles the border or slides under the HUD strip.
    const clampedX = Math.max(76, Math.min(1204, x));
    const clampedY = Math.max(122, y - lift);
    this.texts.push({ x: clampedX, y: clampedY, text, color, size, age: 0, seconds: 0.95 });
    if (this.texts.length > 24) this.texts.shift();
  }

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      const dragFactor = Math.max(0, 1 - p.drag * dt);
      p.vx *= dragFactor;
      p.vy *= dragFactor;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const ring = this.rings[i];
      ring.age += dt;
      if (ring.age >= ring.seconds) this.rings.splice(i, 1);
    }
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const text = this.texts[i];
      text.age += dt;
      text.y = Math.max(122, text.y - 44 * dt);
      if (text.age >= text.seconds) this.texts.splice(i, 1);
    }
  }

  draw(ctx) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of this.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
      ctx.fill();
    }
    for (const ring of this.rings) {
      const t = ring.age / ring.seconds;
      ctx.globalAlpha = (1 - t) * 0.85;
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = ring.width * (1 - t * 0.6);
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.maxRadius * (1 - Math.pow(1 - t, 3)), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const text of this.texts) {
      const alpha = 1 - text.age / text.seconds;
      ctx.globalAlpha = Math.min(1, alpha * 1.6);
      ctx.font = '700 ' + text.size + 'px "Segoe UI", Arial, sans-serif';
      ctx.fillStyle = text.color;
      ctx.fillText(text.text, text.x, text.y);
    }
    ctx.restore();
  }
}
