// powerup-drops.js - the four pickups a kill can drop: SPREAD triples
// the shot, RAPID doubles the fire rate, AEGIS blocks one hit, and the
// rare LIFE adds a hull. Chips drift toward the ship when it comes
// close, so collecting one is a small risk taken on purpose.

import { PALETTE, TUNING, bodyGradient, clamp, shade, withAlpha } from './settings.js';

export const POWERUP_KINDS = {
  spread: { letter: 'S', label: 'SPREAD', color: PALETTE.amber },
  rapid: { letter: 'R', label: 'RAPID', color: PALETTE.cyan },
  aegis: { letter: 'A', label: 'AEGIS', color: PALETTE.mint },
  life: { letter: '+', label: 'EXTRA LIFE', color: PALETTE.rose },
};

export class PowerupDrops {
  constructor(rng) {
    this.rng = rng;
    this.drops = [];
  }

  maybeDrop(x, y, lives) {
    const roll = this.rng.next();
    if (roll > 0.16) return null;
    let kind = 'spread';
    if (roll < 0.02 && lives < TUNING.maxLives) kind = 'life';
    else if (roll < 0.06) kind = 'aegis';
    else if (roll < 0.11) kind = 'rapid';
    const drop = { kind, x, y, vx: 0, vy: 0, age: 0, life: 11, radius: 15 };
    this.drops.push(drop);
    return drop;
  }

  place(kind, x, y) {
    const drop = { kind, x, y, vx: 0, vy: 0, age: 0, life: 999, radius: 15 };
    this.drops.push(drop);
    return drop;
  }

  update(dt, player, hooks) {
    for (const drop of this.drops) {
      drop.age += dt;
      const dx = player.x - drop.x;
      const dy = player.y - drop.y;
      const dist = Math.hypot(dx, dy) || 1;
      if (dist < 110) {
        drop.vx += (dx / dist) * 900 * dt;
        drop.vy += (dy / dist) * 900 * dt;
      }
      drop.vx *= 0.94;
      drop.vy *= 0.94;
      drop.x += drop.vx * dt;
      drop.y += drop.vy * dt;
      if (dist < player.radius + drop.radius + 4) {
        drop.collected = true;
        hooks.onCollect(drop);
      }
    }
    this.drops = this.drops.filter((drop) => !drop.collected && drop.age < drop.life);
  }

  // Each chip is a glowing diamond token: a pulsing halo, a shaded
  // face with corner ticks, and the kind's letter struck in bold with
  // a dark drop shadow so it reads over any background.
  draw(ctx, now) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const drop of this.drops) {
      const meta = POWERUP_KINDS[drop.kind];
      const bob = Math.sin(now * 4 + drop.x * 0.05) * 3;
      const blink = drop.life - drop.age < 2.5 && Math.floor(now * 8) % 2 === 0;
      ctx.save();
      ctx.translate(drop.x, drop.y + bob);
      ctx.globalAlpha = blink ? 0.3 : 1;

      const pulse = 1 + Math.sin(now * 5 + drop.x * 0.05) * 0.08;
      const halo = ctx.createRadialGradient(0, 0, 4, 0, 0, 26 * pulse);
      halo.addColorStop(0, withAlpha(meta.color, 0.28));
      halo.addColorStop(1, withAlpha(meta.color, 0));
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, 26 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(2,1,8,0.4)';
      ctx.beginPath();
      ctx.ellipse(1.5, 12, 13, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(Math.PI / 4);
      const half = drop.radius * 0.82;
      ctx.fillStyle = bodyGradient(ctx, shade(meta.color, -0.55), half);
      ctx.strokeStyle = meta.color;
      ctx.lineWidth = 2.4;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.rect(-half, -half, half * 2, half * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = withAlpha(PALETTE.paper, 0.5);
      ctx.lineWidth = 1.2;
      ctx.strokeRect(-half * 0.68, -half * 0.68, half * 1.36, half * 1.36);
      ctx.fillStyle = meta.color;
      const tick = half * 0.92;
      for (const [tx, ty] of [[-tick, -tick], [tick, -tick], [-tick, tick], [tick, tick]]) {
        ctx.beginPath();
        ctx.arc(tx, ty, 1.7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.rotate(-Math.PI / 4);
      ctx.font = '900 18px "Segoe UI", Arial, sans-serif';
      ctx.fillStyle = 'rgba(2,1,8,0.6)';
      ctx.fillText(meta.letter, 1.5, 2.5);
      ctx.fillStyle = PALETTE.paper;
      ctx.fillText(meta.letter, 0, 1);
      ctx.fillStyle = meta.color;
      ctx.globalAlpha = blink ? 0.3 : 0.9;
      ctx.fillText(meta.letter, 0, 1);
      ctx.restore();
    }
    ctx.globalAlpha = clamp(1, 0, 1);
  }
}
