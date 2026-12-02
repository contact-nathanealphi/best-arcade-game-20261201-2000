// enemy-fleet.js - the five enemy kinds and how each one moves:
// drifters chase, weavers sway on a sine, splitters burst into mites,
// lancers telegraph then dash, and mites are fast splinters. Every kind
// has its own silhouette and colour so the nearest threat reads at a
// glance, and a white flash marks the exact frame a hit lands.

import { ARENA, ENEMY_HITPOINTS, ENEMY_RADII, ENEMY_SCORES, PALETTE, bodyGradient, clamp, shade, withAlpha } from './settings.js';

const KIND_COLORS = {
  drifter: PALETTE.magenta,
  weaver: PALETTE.violet,
  splitter: PALETTE.amber,
  lancer: PALETTE.rose,
  mite: PALETTE.rose,
};

export class EnemyFleet {
  constructor(rng) {
    this.rng = rng;
    this.enemies = [];
  }

  spawn(kind, x, y, waveScale = 1) {
    const enemy = {
      kind,
      x: clamp(x, ARENA.x + 24, ARENA.x + ARENA.width - 24),
      y: clamp(y, ARENA.y + 24, ARENA.y + ARENA.height - 24),
      vx: 0,
      vy: 0,
      radius: ENEMY_RADII[kind],
      hp: ENEMY_HITPOINTS[kind],
      maxHp: ENEMY_HITPOINTS[kind],
      score: ENEMY_SCORES[kind],
      speed: this.baseSpeed(kind) * waveScale,
      phase: this.rng.angle(),
      age: 0,
      flash: 0,
      state: 'approach',
      stateTimer: 0,
      dashAngle: 0,
    };
    this.enemies.push(enemy);
    return enemy;
  }

  baseSpeed(kind) {
    switch (kind) {
      case 'drifter': return 118;
      case 'weaver': return 132;
      case 'splitter': return 84;
      case 'lancer': return 104;
      case 'mite': return 215;
      default: return 110;
    }
  }

  update(dt, player) {
    for (const enemy of this.enemies) {
      enemy.age += dt;
      enemy.flash = Math.max(0, enemy.flash - dt * 6);
      const dx = player.x - enemy.x;
      const dy = player.y - enemy.y;
      const dist = Math.hypot(dx, dy) || 1;
      const ux = dx / dist;
      const uy = dy / dist;

      if (enemy.kind === 'weaver') {
        const sway = Math.sin(enemy.age * 3.4 + enemy.phase) * 150;
        enemy.vx = ux * enemy.speed + -uy * sway;
        enemy.vy = uy * enemy.speed + ux * sway;
      } else if (enemy.kind === 'lancer') {
        this.updateLancer(enemy, dt, ux, uy, dist);
      } else {
        enemy.vx = ux * enemy.speed;
        enemy.vy = uy * enemy.speed;
      }

      enemy.x = clamp(enemy.x + enemy.vx * dt, ARENA.x + enemy.radius * 0.6, ARENA.x + ARENA.width - enemy.radius * 0.6);
      enemy.y = clamp(enemy.y + enemy.vy * dt, ARENA.y + enemy.radius * 0.6, ARENA.y + ARENA.height - enemy.radius * 0.6);
    }
  }

  updateLancer(enemy, dt, ux, uy, dist) {
    enemy.stateTimer -= dt;
    if (enemy.state === 'approach') {
      enemy.vx = ux * enemy.speed;
      enemy.vy = uy * enemy.speed;
      if (dist < 330 && enemy.stateTimer <= 0) {
        enemy.state = 'telegraph';
        enemy.stateTimer = 0.55;
        enemy.dashAngle = Math.atan2(uy, ux);
      }
    } else if (enemy.state === 'telegraph') {
      enemy.vx *= 0.8;
      enemy.vy *= 0.8;
      enemy.dashAngle = Math.atan2(uy, ux);
      if (enemy.stateTimer <= 0) {
        enemy.state = 'dash';
        enemy.stateTimer = 0.34;
      }
    } else if (enemy.state === 'dash') {
      enemy.vx = Math.cos(enemy.dashAngle) * 560;
      enemy.vy = Math.sin(enemy.dashAngle) * 560;
      if (enemy.stateTimer <= 0) {
        enemy.state = 'approach';
        enemy.stateTimer = 1.1;
      }
    }
  }

  // Applies one bullet hit. Returns the enemy when it dies so the
  // session can score it and, for a splitter, seed its mites.
  damage(enemy) {
    enemy.hp -= 1;
    enemy.flash = 1;
    if (enemy.hp > 0) return null;
    this.enemies = this.enemies.filter((other) => other !== enemy);
    if (enemy.kind === 'splitter') {
      for (let i = 0; i < 2; i += 1) {
        const angle = this.rng.angle();
        this.spawn('mite', enemy.x + Math.cos(angle) * 16, enemy.y + Math.sin(angle) * 16);
      }
    }
    return enemy;
  }

  colorOf(kind) {
    return KIND_COLORS[kind];
  }

  draw(ctx, now) {
    for (const enemy of this.enemies) this.drawOne(ctx, enemy, now);
  }

  // Every hull is painted the same way: a ground shadow, a soft glow,
  // a gradient-filled body with a dark rim, then kind-specific surface
  // detail. The white hit-flash swaps the body fill for paper white so
  // the impact frame still pops.
  drawOne(ctx, enemy, now) {
    const base = KIND_COLORS[enemy.kind];
    const flashing = enemy.flash > 0.4;
    ctx.save();
    ctx.translate(enemy.x, enemy.y);

    ctx.fillStyle = 'rgba(2,1,8,0.4)';
    ctx.beginPath();
    ctx.ellipse(2.5, enemy.radius * 0.55, enemy.radius * 0.95, enemy.radius * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();

    const glow = ctx.createRadialGradient(0, 0, enemy.radius * 0.4, 0, 0, enemy.radius + 13);
    glow.addColorStop(0, withAlpha(base, 0.20));
    glow.addColorStop(1, withAlpha(base, 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, enemy.radius + 13, 0, Math.PI * 2);
    ctx.fill();

    const facing = Math.atan2(enemy.vy, enemy.vx);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    if (enemy.kind === 'drifter') this.drawDrifter(ctx, enemy, base, flashing, facing, now);
    else if (enemy.kind === 'weaver') this.drawWeaver(ctx, enemy, base, flashing, now);
    else if (enemy.kind === 'splitter') this.drawSplitter(ctx, enemy, base, flashing, now);
    else if (enemy.kind === 'lancer') this.drawLancer(ctx, enemy, base, flashing, facing, now);
    else this.drawMite(ctx, enemy, base, flashing, facing);

    if (enemy.maxHp > 1 && enemy.hp < enemy.maxHp) this.drawHealthPips(ctx, enemy);
    ctx.restore();
  }

  hullFill(ctx, base, flashing, radius) {
    return flashing ? PALETTE.paper : bodyGradient(ctx, base, radius);
  }

  // Drifter: an armoured dart - swept wings, a spine ridge and a
  // single hunting eye that tracks its heading.
  drawDrifter(ctx, enemy, base, flashing, facing, now) {
    const r = enemy.radius;
    ctx.rotate(facing);
    ctx.fillStyle = this.hullFill(ctx, base, flashing, r);
    ctx.strokeStyle = shade(base, -0.55);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(r + 3, 0);
    ctx.quadraticCurveTo(r * 0.1, -r * 0.62, -r * 0.85, -r * 0.95);
    ctx.lineTo(-r * 0.45, -r * 0.28);
    ctx.lineTo(-r * 0.45, r * 0.28);
    ctx.lineTo(-r * 0.85, r * 0.95);
    ctx.quadraticCurveTo(r * 0.1, r * 0.62, r + 3, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = withAlpha(PALETTE.paper, 0.5);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(r * 0.75, 0);
    ctx.lineTo(-r * 0.4, 0);
    ctx.stroke();
    const eye = ctx.createRadialGradient(r * 0.3, -1.5, 0.5, r * 0.32, 0, 5);
    eye.addColorStop(0, PALETTE.paper);
    eye.addColorStop(0.55, PALETTE.gold);
    eye.addColorStop(1, shade(PALETTE.amber, -0.3));
    ctx.fillStyle = eye;
    ctx.beginPath();
    ctx.arc(r * 0.32, 0, 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = withAlpha(PALETTE.paper, 0.35 + Math.sin(now * 9 + enemy.phase) * 0.15);
    ctx.beginPath();
    ctx.arc(-r * 0.62, -r * 0.55, 1.8, 0, Math.PI * 2);
    ctx.arc(-r * 0.62, r * 0.55, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Weaver: a cut crystal diamond with facet seams and a violet core
  // that pulses as it sways.
  drawWeaver(ctx, enemy, base, flashing, now) {
    const r = enemy.radius;
    ctx.rotate(now * 2 + enemy.phase);
    ctx.fillStyle = this.hullFill(ctx, base, flashing, r);
    ctx.strokeStyle = shade(base, -0.55);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -r - 2);
    ctx.lineTo(r * 0.78, 0);
    ctx.lineTo(0, r + 2);
    ctx.lineTo(-r * 0.78, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = withAlpha(PALETTE.paper, 0.45);
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(0, -r - 2);
    ctx.lineTo(0, r + 2);
    ctx.moveTo(-r * 0.78, 0);
    ctx.lineTo(r * 0.78, 0);
    ctx.moveTo(0, -r * 0.55);
    ctx.lineTo(r * 0.42, 0);
    ctx.lineTo(0, r * 0.55);
    ctx.lineTo(-r * 0.42, 0);
    ctx.closePath();
    ctx.stroke();
    const pulse = 0.85 + Math.sin(now * 6 + enemy.phase) * 0.15;
    const core = ctx.createRadialGradient(0, -1.5, 0.5, 0, 0, 6.5 * pulse);
    core.addColorStop(0, PALETTE.paper);
    core.addColorStop(0.5, PALETTE.lavender);
    core.addColorStop(1, shade(base, -0.2));
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, 0, 5.6 * pulse, 0, Math.PI * 2);
    ctx.fill();
  }

  // Splitter: a riveted amber pentagon carrying three glowing seeds -
  // the mites it will burst into, visible before it dies.
  drawSplitter(ctx, enemy, base, flashing, now) {
    const r = enemy.radius;
    ctx.rotate(now * 0.7 + enemy.phase);
    ctx.fillStyle = this.hullFill(ctx, base, flashing, r);
    ctx.strokeStyle = shade(base, -0.55);
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let i = 0; i < 5; i += 1) {
      const angle = (i * Math.PI * 2) / 5 - Math.PI / 2;
      const px = Math.cos(angle) * r;
      const py = Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = withAlpha(shade(base, -0.5), 0.8);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i < 5; i += 1) {
      const angle = (i * Math.PI * 2) / 5 - Math.PI / 2;
      ctx.moveTo(Math.cos(angle) * r * 0.98, Math.sin(angle) * r * 0.98);
      ctx.lineTo(Math.cos(angle) * r * 0.55, Math.sin(angle) * r * 0.55);
    }
    ctx.stroke();
    const seeds = [[-8, 4], [8, 4], [0, -9]];
    for (const [sx, sy] of seeds) {
      const seed = ctx.createRadialGradient(sx - 1, sy - 1.5, 0.5, sx, sy, 5.5);
      seed.addColorStop(0, PALETTE.paper);
      seed.addColorStop(0.5, PALETTE.gold);
      seed.addColorStop(1, shade(PALETTE.amber, -0.35));
      ctx.fillStyle = seed;
      ctx.beginPath();
      ctx.arc(sx, sy, 4.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = shade(base, -0.45);
    for (let i = 0; i < 5; i += 1) {
      const angle = (i * Math.PI * 2) / 5 - Math.PI / 2 + Math.PI / 5;
      ctx.beginPath();
      ctx.arc(Math.cos(angle) * r * 0.78, Math.sin(angle) * r * 0.78, 1.9, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Lancer: a rose hull block with corner bolts and a lance barrel.
  // While telegraphing it throws a striped warning beam with a
  // chevron tip so the coming dash lane is unmistakable.
  drawLancer(ctx, enemy, base, flashing, facing, now) {
    const r = enemy.radius;
    if (enemy.state === 'telegraph') {
      ctx.save();
      ctx.rotate(enemy.dashAngle);
      const beam = ctx.createLinearGradient(r, 0, r + 108, 0);
      beam.addColorStop(0, withAlpha(PALETTE.paper, 0.75));
      beam.addColorStop(0.25, withAlpha(PALETTE.rose, 0.5));
      beam.addColorStop(1, withAlpha(PALETTE.rose, 0.05));
      ctx.fillStyle = beam;
      ctx.fillRect(r + 4, -3.5, 108, 7);
      ctx.fillStyle = withAlpha(PALETTE.paper, 0.5 + Math.sin(now * 24) * 0.25);
      for (const offset of [26, 52, 78]) {
        ctx.beginPath();
        ctx.moveTo(r + offset, -6);
        ctx.lineTo(r + offset + 8, 0);
        ctx.lineTo(r + offset, 6);
        ctx.lineTo(r + offset + 3, 0);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.rotate(enemy.state === 'approach' ? facing : enemy.dashAngle);
    const half = r * 0.82;
    ctx.fillStyle = enemy.state === 'telegraph' ? PALETTE.paper : this.hullFill(ctx, base, flashing, r);
    ctx.strokeStyle = shade(base, -0.55);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.rect(-half, -half, half * 2, half * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = withAlpha(PALETTE.paper, 0.45);
    ctx.lineWidth = 1.3;
    ctx.strokeRect(-half * 0.62, -half * 0.62, half * 1.24, half * 1.24);
    ctx.fillStyle = shade(base, -0.45);
    for (const [bx, by] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      ctx.beginPath();
      ctx.arc(bx * half * 0.78, by * half * 0.78, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = bodyGradient(ctx, PALETTE.rose, 6);
    ctx.strokeStyle = shade(base, -0.55);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(half, -4);
    ctx.lineTo(r + 9, 0);
    ctx.lineTo(half, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    const eye = ctx.createRadialGradient(-1, -1.5, 0.5, 0, 0, 5);
    eye.addColorStop(0, PALETTE.paper);
    eye.addColorStop(0.55, PALETTE.rose);
    eye.addColorStop(1, shade(base, -0.3));
    ctx.fillStyle = eye;
    ctx.beginPath();
    ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mite: a tiny filled splinter with a bright heart.
  drawMite(ctx, enemy, base, flashing, facing) {
    const r = enemy.radius;
    ctx.rotate(facing);
    ctx.fillStyle = this.hullFill(ctx, base, flashing, r);
    ctx.strokeStyle = shade(base, -0.55);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(r + 2, 0);
    ctx.lineTo(-r, -r * 0.72);
    ctx.lineTo(-r * 0.35, 0);
    ctx.lineTo(-r, r * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.paper;
    ctx.beginPath();
    ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Damage pips above multi-hit hulls: one segment per hitpoint, lit
  // amber while it lasts, dim once spent.
  drawHealthPips(ctx, enemy) {
    const width = enemy.radius * 2;
    const segment = width / enemy.maxHp;
    const y = -enemy.radius - 14;
    ctx.fillStyle = 'rgba(5,3,13,0.8)';
    ctx.fillRect(-enemy.radius - 1, y - 1, width + 2, 6);
    for (let i = 0; i < enemy.maxHp; i += 1) {
      ctx.fillStyle = i < enemy.hp ? PALETTE.amber : 'rgba(139,127,184,0.35)';
      ctx.fillRect(-enemy.radius + i * segment + 0.5, y, segment - 1, 4);
    }
  }
}
