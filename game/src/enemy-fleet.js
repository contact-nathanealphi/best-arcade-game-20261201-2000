// enemy-fleet.js - the five enemy kinds and how each one moves:
// drifters chase, weavers sway on a sine, splitters burst into mites,
// lancers telegraph then dash, and mites are fast splinters. Every kind
// has its own silhouette and colour so the nearest threat reads at a
// glance, and a white flash marks the exact frame a hit lands.

import { ARENA, ENEMY_HITPOINTS, ENEMY_RADII, ENEMY_SCORES, PALETTE, clamp } from './settings.js';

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

  drawOne(ctx, enemy, now) {
    const color = enemy.flash > 0.4 ? PALETTE.paper : KIND_COLORS[enemy.kind];
    ctx.save();
    ctx.translate(enemy.x, enemy.y);

    // Soft halo keeps each threat readable against the dark arena.
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = KIND_COLORS[enemy.kind];
    ctx.beginPath();
    ctx.arc(0, 0, enemy.radius + 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    const facing = Math.atan2(enemy.vy, enemy.vx);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 3.2;
    ctx.lineJoin = 'round';

    if (enemy.kind === 'drifter') {
      ctx.rotate(facing);
      ctx.beginPath();
      ctx.moveTo(enemy.radius, 0);
      ctx.lineTo(-enemy.radius * 0.8, -enemy.radius * 0.75);
      ctx.lineTo(-enemy.radius * 0.8, enemy.radius * 0.75);
      ctx.closePath();
      ctx.stroke();
    } else if (enemy.kind === 'weaver') {
      ctx.rotate(now * 2 + enemy.phase);
      ctx.beginPath();
      ctx.moveTo(0, -enemy.radius);
      ctx.lineTo(enemy.radius * 0.75, 0);
      ctx.lineTo(0, enemy.radius);
      ctx.lineTo(-enemy.radius * 0.75, 0);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-6, 0);
      ctx.lineTo(6, 0);
      ctx.moveTo(0, -6);
      ctx.lineTo(0, 6);
      ctx.stroke();
    } else if (enemy.kind === 'splitter') {
      ctx.rotate(now * 0.7 + enemy.phase);
      ctx.beginPath();
      for (let i = 0; i < 5; i += 1) {
        const angle = (i * Math.PI * 2) / 5 - Math.PI / 2;
        const px = Math.cos(angle) * enemy.radius;
        const py = Math.sin(angle) * enemy.radius;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-6, 2, 3, 0, Math.PI * 2);
      ctx.arc(6, 2, 3, 0, Math.PI * 2);
      ctx.arc(0, -7, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (enemy.kind === 'lancer') {
      const telegraphing = enemy.state === 'telegraph';
      if (telegraphing) {
        ctx.save();
        ctx.rotate(enemy.dashAngle);
        ctx.globalAlpha = 0.3 + Math.sin(now * 30) * 0.12;
        ctx.fillStyle = PALETTE.rose;
        ctx.fillRect(enemy.radius + 4, -1.5, 105, 3);
        ctx.restore();
        ctx.strokeStyle = PALETTE.paper;
      }
      ctx.rotate(enemy.state === 'approach' ? facing : enemy.dashAngle);
      ctx.strokeRect(-enemy.radius * 0.8, -enemy.radius * 0.8, enemy.radius * 1.6, enemy.radius * 1.6);
      ctx.beginPath();
      ctx.moveTo(enemy.radius * 0.8, 0);
      ctx.lineTo(enemy.radius + 7, 0);
      ctx.stroke();
    } else {
      ctx.rotate(facing);
      ctx.beginPath();
      ctx.moveTo(enemy.radius, 0);
      ctx.lineTo(-enemy.radius, -enemy.radius * 0.7);
      ctx.lineTo(-enemy.radius * 0.4, 0);
      ctx.lineTo(-enemy.radius, enemy.radius * 0.7);
      ctx.closePath();
      ctx.fill();
    }

    if (enemy.maxHp > 1 && enemy.hp < enemy.maxHp) {
      ctx.rotate(-(enemy.kind === 'weaver' ? now * 2 + enemy.phase : facing));
      ctx.fillStyle = 'rgba(5,3,13,0.8)';
      ctx.fillRect(-enemy.radius, -enemy.radius - 13, enemy.radius * 2, 5);
      ctx.fillStyle = PALETTE.amber;
      ctx.fillRect(-enemy.radius, -enemy.radius - 13, enemy.radius * 2 * (enemy.hp / enemy.maxHp), 5);
    }
    ctx.restore();
  }
}
