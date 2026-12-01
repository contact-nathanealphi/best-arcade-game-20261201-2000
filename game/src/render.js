// Canvas rendering: the starfield garden, every sprite, bullets and the
// screen-shake camera. Shapes are drawn as bold neon geometry — no image
// assets — with a translucent halo pass instead of shadowBlur so the frame
// stays cheap. The HUD lives in hud.js and is drawn after this.

import { VIEW_WIDTH, VIEW_HEIGHT, ARENA, COLORS } from './config.js';

export function drawWorld(ctx, world) {
  ctx.save();
  drawBackground(ctx, world);
  if (world.shake > 0.01) {
    const magnitude = world.shake * world.shake * 16;
    const dx = (Math.random() * 2 - 1) * magnitude;
    const dy = (Math.random() * 2 - 1) * magnitude;
    ctx.translate(dx, dy);
  }
  drawArenaFrame(ctx, world);
  drawSpawnWarnings(ctx, world);
  // Clip everything that lives inside the arena to the arena interior, so
  // bullets, glows and particles never paint stray marks outside the frame.
  ctx.save();
  ctx.beginPath();
  ctx.rect(ARENA.left + 1, ARENA.top + 1, ARENA.right - ARENA.left - 2, ARENA.bottom - ARENA.top - 2);
  ctx.clip();
  for (const powerup of world.powerups) drawPowerup(ctx, powerup, world.time);
  for (const enemy of world.enemies) drawEnemy(ctx, enemy, world.time);
  drawBullets(ctx, world);
  if (world.player.alive) drawPlayer(ctx, world.player, world.time);
  world.particles.draw(ctx);
  ctx.restore();
  ctx.restore();
  drawVignette(ctx, world);
}

function drawBackground(ctx, world) {
  const gradient = ctx.createRadialGradient(640, 360, 120, 640, 360, 820);
  gradient.addColorStop(0, COLORS.backgroundEdge);
  gradient.addColorStop(1, COLORS.backgroundDeep);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  // Nebula blobs: soft radial tints behind everything.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const nebula of world.nebulae) {
    const glow = ctx.createRadialGradient(nebula.x, nebula.y, 0, nebula.x, nebula.y, nebula.radius);
    glow.addColorStop(0, nebula.color);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(nebula.x, nebula.y, nebula.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Parallax starfield: deeper layers drift less with the player.
  const px = world.player.x - 640;
  const py = world.player.y - 360;
  for (const star of world.stars) {
    const depth = 0.012 + star.layer * 0.014;
    const twinkle = 0.55 + 0.45 * Math.sin(world.time * 1.7 + star.twinkle);
    ctx.globalAlpha = twinkle * (0.35 + star.layer * 0.25);
    ctx.fillStyle = star.layer === 2 ? '#cfe8ff' : '#8f86c9';
    ctx.beginPath();
    ctx.arc(star.x - px * depth, star.y - py * depth, star.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Faint garden grid inside the arena.
  ctx.strokeStyle = 'rgba(122, 92, 255, 0.07)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = ARENA.left + 64; x < ARENA.right; x += 64) {
    ctx.moveTo(x, ARENA.top);
    ctx.lineTo(x, ARENA.bottom);
  }
  for (let y = ARENA.top + 64; y < ARENA.bottom; y += 64) {
    ctx.moveTo(ARENA.left, y);
    ctx.lineTo(ARENA.right, y);
  }
  ctx.stroke();
}

function drawArenaFrame(ctx, world) {
  const pulse = 0.55 + 0.2 * Math.sin(world.time * 2.2);
  ctx.save();
  ctx.strokeStyle = COLORS.arenaGlow;
  ctx.globalAlpha = pulse * 0.35;
  ctx.lineWidth = 7;
  ctx.strokeRect(ARENA.left, ARENA.top, ARENA.right - ARENA.left, ARENA.bottom - ARENA.top);
  ctx.globalAlpha = 0.95;
  ctx.lineWidth = 2;
  ctx.strokeRect(ARENA.left, ARENA.top, ARENA.right - ARENA.left, ARENA.bottom - ARENA.top);
  // Corner brackets, brighter than the frame.
  ctx.strokeStyle = COLORS.playerCore;
  ctx.lineWidth = 3;
  const corners = [
    [ARENA.left, ARENA.top, 1, 1], [ARENA.right, ARENA.top, -1, 1],
    [ARENA.left, ARENA.bottom, 1, -1], [ARENA.right, ARENA.bottom, -1, -1],
  ];
  ctx.beginPath();
  for (const [x, y, sx, sy] of corners) {
    ctx.moveTo(x + sx * 26, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + sy * 26);
  }
  ctx.stroke();
  ctx.restore();
}

function drawSpawnWarnings(ctx, world) {
  ctx.save();
  for (const warning of world.director.warnings) {
    const t = 1 - warning.timer / 0.55;
    ctx.globalAlpha = 0.35 + 0.5 * Math.abs(Math.sin(world.time * 14));
    ctx.strokeStyle = '#ff5470';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(warning.x, warning.y, 20 - t * 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(warning.x - 7, warning.y);
    ctx.lineTo(warning.x + 7, warning.y);
    ctx.moveTo(warning.x, warning.y - 7);
    ctx.lineTo(warning.x, warning.y + 7);
    ctx.stroke();
  }
  ctx.restore();
}

function polygonPath(ctx, x, y, radius, sides, rotation) {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const angle = rotation + (i / sides) * Math.PI * 2;
    const px = x + Math.cos(angle) * radius;
    const py = y + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function glowShape(ctx, x, y, radius, color, drawPath) {
  ctx.save();
  ctx.globalAlpha = 0.18;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius * 1.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  drawPath();
  ctx.fillStyle = 'rgba(10, 6, 26, 0.92)';
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.restore();
}

export function drawEnemy(ctx, enemy, time) {
  const flash = enemy.flash > 0;
  ctx.save();
  if (enemy.kind === 'chaser' || enemy.kind === 'mini') {
    const color = flash ? '#ffffff' : (enemy.kind === 'mini' ? COLORS.splitter : COLORS.chaser);
    glowShape(ctx, enemy.x, enemy.y, enemy.radius, color, () => {
      polygonPath(ctx, enemy.x, enemy.y, enemy.radius, 3, enemy.spin);
    });
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(enemy.x, enemy.y, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (enemy.kind === 'splitter') {
    const color = flash ? '#ffffff' : COLORS.splitter;
    glowShape(ctx, enemy.x, enemy.y, enemy.radius, color, () => {
      polygonPath(ctx, enemy.x, enemy.y, enemy.radius, 6, enemy.spin);
    });
    // Inner core shows the three minis waiting inside.
    ctx.fillStyle = color;
    for (let i = 0; i < 3; i++) {
      const angle = enemy.spin * 1.6 + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.arc(enemy.x + Math.cos(angle) * 7, enemy.y + Math.sin(angle) * 7, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    drawHealthPips(ctx, enemy);
  } else if (enemy.kind === 'weaver') {
    const color = flash ? '#ffffff' : COLORS.weaver;
    glowShape(ctx, enemy.x, enemy.y, enemy.radius, color, () => {
      polygonPath(ctx, enemy.x, enemy.y, enemy.radius, 4, enemy.spin);
    });
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(enemy.x - 6, enemy.y);
    ctx.lineTo(enemy.x + 6, enemy.y);
    ctx.moveTo(enemy.x, enemy.y - 6);
    ctx.lineTo(enemy.x, enemy.y + 6);
    ctx.stroke();
  } else if (enemy.kind === 'shooter') {
    const color = flash ? '#ffffff' : COLORS.shooter;
    glowShape(ctx, enemy.x, enemy.y, enemy.radius, color, () => {
      polygonPath(ctx, enemy.x, enemy.y, enemy.radius, 4, enemy.spin + Math.PI / 4);
    });
    // Barrel points at the player; it glows brighter right before firing.
    const charge = enemy.fireTimer < 0.35 ? 1 : 0.45;
    ctx.strokeStyle = color;
    ctx.globalAlpha = charge;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(enemy.x, enemy.y);
    ctx.lineTo(enemy.x + Math.cos(enemy.spin) * (enemy.radius + 7), enemy.y + Math.sin(enemy.spin) * (enemy.radius + 7));
    ctx.stroke();
    ctx.globalAlpha = 1;
    drawHealthPips(ctx, enemy);
  } else if (enemy.kind === 'boss') {
    drawBoss(ctx, enemy, time, flash);
  }
  ctx.restore();
}

function drawHealthPips(ctx, enemy) {
  if (enemy.hp >= enemy.maxHp) return;
  const width = enemy.radius * 1.7;
  const x = enemy.x - width / 2;
  const y = enemy.y - enemy.radius - 11;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 1, y - 1, width + 2, 5);
  ctx.fillStyle = '#ff5470';
  ctx.fillRect(x, y, width * Math.max(0, enemy.hp / enemy.maxHp), 3);
}

function drawBoss(ctx, boss, time, flash) {
  const color = flash ? '#ffffff' : COLORS.boss;
  const breathe = 1 + Math.sin(time * 2.4) * 0.04;
  // Outer spiked crown, rotating slowly.
  glowShape(ctx, boss.x, boss.y, boss.radius, color, () => {
    ctx.beginPath();
    const spikes = 12;
    for (let i = 0; i < spikes * 2; i++) {
      const angle = boss.spin + (i / (spikes * 2)) * Math.PI * 2;
      const radius = boss.radius * breathe * (i % 2 === 0 ? 1 : 0.74);
      const px = boss.x + Math.cos(angle) * radius;
      const py = boss.y + Math.sin(angle) * radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  });
  // Inner ring counter-rotating.
  ctx.strokeStyle = COLORS.bossCore;
  ctx.lineWidth = 3;
  polygonPath(ctx, boss.x, boss.y, boss.radius * 0.58, 6, -boss.spin * 1.4);
  ctx.stroke();
  // Glowing core eye.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const coreGlow = ctx.createRadialGradient(boss.x, boss.y, 0, boss.x, boss.y, 30);
  coreGlow.addColorStop(0, '#fff3c4');
  coreGlow.addColorStop(0.4, COLORS.bossCore);
  coreGlow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = coreGlow;
  ctx.beginPath();
  ctx.arc(boss.x, boss.y, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawPlayer(ctx, player, time) {
  ctx.save();
  // Invulnerability blink.
  if (player.invulnerable > 0 && Math.floor(time * 14) % 2 === 0) ctx.globalAlpha = 0.35;

  // Shield bubble.
  if (player.shield) {
    ctx.save();
    ctx.globalAlpha = 0.5 + 0.2 * Math.sin(time * 5);
    ctx.strokeStyle = COLORS.shieldCyan;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.radius + 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Halo.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const halo = ctx.createRadialGradient(player.x, player.y, 0, player.x, player.y, 46);
  halo.addColorStop(0, 'rgba(95,242,200,0.35)');
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(player.x, player.y, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Spinning petals: the drone is a mechanical flower.
  ctx.fillStyle = COLORS.playerPetal;
  for (let i = 0; i < 6; i++) {
    const angle = player.petalSpin + (i * Math.PI) / 3;
    const px = player.x + Math.cos(angle) * 13;
    const py = player.y + Math.sin(angle) * 13;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(angle + Math.PI / 2);
    ctx.beginPath();
    ctx.ellipse(0, 0, 4.6, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Core.
  ctx.fillStyle = COLORS.playerCore;
  ctx.beginPath();
  ctx.arc(player.x, player.y, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#eafff6';
  ctx.beginPath();
  ctx.arc(player.x, player.y, 3.6, 0, Math.PI * 2);
  ctx.fill();

  // Aim cannon.
  ctx.strokeStyle = COLORS.playerBullet;
  ctx.lineWidth = 4.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(player.x + Math.cos(player.aimAngle) * 9, player.y + Math.sin(player.aimAngle) * 9);
  ctx.lineTo(player.x + Math.cos(player.aimAngle) * 21, player.y + Math.sin(player.aimAngle) * 21);
  ctx.stroke();
  ctx.restore();
}

function drawBullets(ctx, world) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (const bullet of world.bullets) {
    if (bullet.fromPlayer) {
      ctx.strokeStyle = COLORS.playerBullet;
      ctx.lineWidth = 4.6;
      ctx.beginPath();
      ctx.moveTo(bullet.x - bullet.vx * 0.016, bullet.y - bullet.vy * 0.016);
      ctx.lineTo(bullet.x, bullet.y);
      ctx.stroke();
      ctx.fillStyle = '#fffbe0';
      ctx.beginPath();
      ctx.arc(bullet.x, bullet.y, 2.4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = COLORS.enemyBullet;
      ctx.beginPath();
      ctx.arc(bullet.x, bullet.y, bullet.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd7de';
      ctx.beginPath();
      ctx.arc(bullet.x, bullet.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

const POWERUP_STYLE = {
  spread: { color: COLORS.powerSpread, label: 'S' },
  shield: { color: COLORS.shieldCyan, label: 'O' },
  bomb: { color: COLORS.powerBomb, label: 'B' },
  life: { color: COLORS.powerLife, label: '+' },
};

export function drawPowerup(ctx, powerup, time) {
  const style = POWERUP_STYLE[powerup.kind];
  const blink = powerup.lifetime - powerup.age < 2.2 && Math.floor(time * 8) % 2 === 0;
  ctx.save();
  if (blink) ctx.globalAlpha = 0.3;
  const bob = Math.sin(time * 4 + powerup.x) * 2.5;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const glow = ctx.createRadialGradient(powerup.x, powerup.y + bob, 0, powerup.x, powerup.y + bob, 30);
  glow.addColorStop(0, style.color);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = 0.4;
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(powerup.x, powerup.y + bob, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = 'rgba(8,5,22,0.92)';
  ctx.strokeStyle = style.color;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(powerup.x, powerup.y + bob, powerup.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = style.color;
  ctx.font = '800 15px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(style.label, powerup.x, powerup.y + bob + 1);
  ctx.restore();
}

function drawVignette(ctx, world) {
  const gradient = ctx.createRadialGradient(640, 360, 420, 640, 360, 860);
  gradient.addColorStop(0, 'rgba(0,0,0,0)');
  gradient.addColorStop(1, 'rgba(2,0,10,0.55)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  // Last-life warning: the edges breathe red.
  if (world.state === 'playing' && world.lives === 1) {
    const pulse = 0.1 + 0.08 * Math.sin(world.time * 6);
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.strokeStyle = '#ff2e63';
    ctx.lineWidth = 26;
    ctx.strokeRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.restore();
  }
}
