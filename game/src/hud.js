// Heads-up display and full-screen states. Everything a screenshot must
// prove is here and oversized on purpose: SCORE across the top, lives as
// hearts in the top-left corner, WAVE in the top-right, the combo multiplier
// under the score, a dash meter, the boss health bar, and a game-over panel
// with the final score in huge type.

import { VIEW_WIDTH, VIEW_HEIGHT, PLAYER, COLORS, FONT_STACK } from './config.js';
import { formatScore } from './random.js';

function text(ctx, value, x, y, size, color, align = 'center', weight = 800) {
  ctx.font = weight + ' ' + size + 'px ' + FONT_STACK;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(value, x, y);
}

function drawHeart(ctx, x, y, size, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 20, size / 20);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 7);
  ctx.bezierCurveTo(-11, -3, -7, -11, 0, -5);
  ctx.bezierCurveTo(7, -11, 11, -3, 0, 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawHud(ctx, world) {
  // Top strip backing so the numbers stay readable over the action.
  const strip = ctx.createLinearGradient(0, 0, 0, 84);
  strip.addColorStop(0, 'rgba(5,3,16,0.88)');
  strip.addColorStop(1, 'rgba(5,3,16,0)');
  ctx.fillStyle = strip;
  ctx.fillRect(0, 0, VIEW_WIDTH, 84);

  // SCORE, top center.
  text(ctx, 'SCORE', 640, 18, 15, COLORS.textDim, 'center', 700);
  text(ctx, formatScore(world.score), 640, 47, 40, COLORS.scoreGold);

  // Combo multiplier directly under the score.
  if (world.comboMultiplier > 1 && world.state === 'playing') {
    const pulse = 1 + 0.08 * Math.sin(world.time * 10);
    ctx.save();
    ctx.translate(640, 74);
    ctx.scale(pulse, pulse);
    text(ctx, 'COMBO x' + world.comboMultiplier, 0, 0, 21, COLORS.comboAmber);
    ctx.restore();
  }

  // LIVES, top-left corner: hearts plus a counted number.
  text(ctx, 'LIVES', 34, 18, 15, COLORS.textDim, 'left', 700);
  for (let i = 0; i < PLAYER.maxLives; i++) {
    const filled = i < world.lives;
    drawHeart(ctx, 48 + i * 30, 47, 24, filled ? COLORS.lifeHeart : 'rgba(120,110,160,0.3)');
  }
  text(ctx, 'x ' + world.lives, 48 + PLAYER.maxLives * 30 + 6, 47, 24, COLORS.textMain, 'left');

  // WAVE, top-right corner.
  text(ctx, 'WAVE', VIEW_WIDTH - 34, 18, 15, COLORS.textDim, 'right', 700);
  text(ctx, String(world.wave), VIEW_WIDTH - 34, 47, 40, COLORS.playerCore, 'right');

  drawDashMeter(ctx, world);
  if (world.boss && world.boss.hp > 0) drawBossBar(ctx, world);
  if (world.bannerTimer > 0) drawWaveBanner(ctx, world);
  if (world.state === 'playing' && world.hintTimer > 0) drawControlsHint(ctx, world);
}

function drawDashMeter(ctx, world) {
  const player = world.player;
  const x = 34;
  const y = VIEW_HEIGHT - 46;
  const width = 150;
  const ready = player.dashCooldown <= 0;
  const fraction = ready ? 1 : 1 - player.dashCooldown / PLAYER.dashCooldown;
  text(ctx, 'DASH', x, y - 14, 13, ready ? COLORS.playerCore : COLORS.textDim, 'left', 700);
  ctx.fillStyle = 'rgba(20,14,44,0.85)';
  ctx.fillRect(x, y, width, 10);
  ctx.fillStyle = ready ? COLORS.playerCore : '#4a3f7d';
  ctx.fillRect(x, y, width * Math.max(0, Math.min(1, fraction)), 10);
  ctx.strokeStyle = 'rgba(167,159,208,0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, width, 10);

  if (player.shield) {
    text(ctx, 'SHIELD', x + width + 18, y + 5, 14, COLORS.shieldCyan, 'left');
  }
  if (player.spreadTimer > 0) {
    text(ctx, 'SPREAD ' + Math.ceil(player.spreadTimer) + 's', x + width + 18, y - 14, 14, COLORS.powerSpread, 'left');
  }
}

function drawBossBar(ctx, world) {
  const boss = world.boss;
  const width = 560;
  const x = 640 - width / 2;
  const y = 112;
  const fraction = Math.max(0, boss.hp / boss.maxHp);
  text(ctx, boss.name, 640, y - 12, 16, COLORS.boss, 'center', 800);
  ctx.fillStyle = 'rgba(10,5,24,0.85)';
  ctx.fillRect(x - 2, y - 2, width + 4, 16);
  ctx.fillStyle = '#5e1030';
  ctx.fillRect(x, y, width, 12);
  const gradient = ctx.createLinearGradient(x, 0, x + width, 0);
  gradient.addColorStop(0, '#ff2e63');
  gradient.addColorStop(1, '#ff8a5c');
  ctx.fillStyle = gradient;
  ctx.fillRect(x, y, width * fraction, 12);
  ctx.strokeStyle = 'rgba(255,209,102,0.65)';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(x - 2, y - 2, width + 4, 16);
}

function drawWaveBanner(ctx, world) {
  const t = world.bannerTimer;
  const alpha = t > 1.55 ? (1.9 - t) / 0.35 : Math.min(1, t / 0.45);
  const scale = 1 + (t > 1.55 ? (t - 1.55) * 0.35 : 0);
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.translate(640, 250);
  ctx.scale(scale, scale);
  ctx.font = '900 64px ' + FONT_STACK;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(5,3,16,0.55)';
  ctx.fillText(world.bannerText, 3, 4);
  ctx.fillStyle = world.bannerText.includes('BOSS') ? COLORS.boss : COLORS.playerCore;
  ctx.fillText(world.bannerText, 0, 0);
  ctx.restore();
}

function drawControlsHint(ctx, world) {
  ctx.save();
  ctx.globalAlpha = Math.min(1, world.hintTimer / 1.2);
  text(ctx, 'WASD MOVE   •   MOUSE AIM   •   CLICK FIRE   •   SHIFT DASH', 640, VIEW_HEIGHT - 44, 16, COLORS.textDim, 'center', 700);
  ctx.restore();
}

function panel(ctx, x, y, width, height) {
  ctx.save();
  ctx.fillStyle = 'rgba(7,4,20,0.82)';
  ctx.strokeStyle = 'rgba(122,92,255,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 18);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawStartScreen(ctx, world) {
  // Title with a soft neon halo.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const halo = ctx.createRadialGradient(640, 205, 0, 640, 205, 420);
  halo.addColorStop(0, 'rgba(255,110,199,0.16)');
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(180, 40, 920, 330);
  ctx.restore();

  ctx.save();
  ctx.font = '900 96px ' + FONT_STACK;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(5,3,16,0.7)';
  ctx.fillText('VOIDBLOOM', 644, 209);
  const gradient = ctx.createLinearGradient(300, 0, 980, 0);
  gradient.addColorStop(0, COLORS.playerCore);
  gradient.addColorStop(0.55, '#8be9ff');
  gradient.addColorStop(1, COLORS.playerPetal);
  ctx.fillStyle = gradient;
  ctx.fillText('VOIDBLOOM', 640, 205);
  ctx.restore();

  text(ctx, 'DEFEND THE COSMIC GARDEN FROM THE VOID PESTS', 640, 272, 19, COLORS.textMain, 'center', 700);

  panel(ctx, 390, 300, 500, 206);
  text(ctx, 'HOW TO PLAY', 640, 332, 19, COLORS.scoreGold, 'center', 800);
  const lines = [
    'WASD / ARROWS — move',
    'MOUSE — aim      CLICK / SPACE — fire',
    'SHIFT — dash (briefly untouchable)',
    'Chain kills to raise the COMBO multiplier',
    'Grab powerups: S spread · O shield · B bomb · + life',
    'Survive the waves. Face THE HOLLOW MOTHER every 5th.',
  ];
  lines.forEach((line, i) => {
    text(ctx, line, 640, 366 + i * 24, 17, COLORS.textMain, 'center', 600);
  });

  const blink = Math.floor(world.time * 1.8) % 2 === 0;
  if (blink) text(ctx, 'CLICK / SPACE TO START', 640, 548, 30, COLORS.playerCore, 'center', 900);
  if (world.best > 0) text(ctx, 'BEST  ' + formatScore(world.best), 640, 592, 19, COLORS.scoreGold, 'center', 700);
}

export function drawPauseScreen(ctx, world) {
  ctx.fillStyle = 'rgba(4,2,12,0.62)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  text(ctx, 'PAUSED', 640, 300, 64, COLORS.textMain, 'center', 900);
  text(ctx, 'P — resume      R — restart run', 640, 356, 20, COLORS.textDim, 'center', 700);
  text(ctx, 'SCORE  ' + formatScore(world.score) + '      WAVE  ' + world.wave, 640, 402, 20, COLORS.scoreGold, 'center', 700);
}

export function drawGameOverScreen(ctx, world) {
  ctx.fillStyle = 'rgba(6,2,14,0.58)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  panel(ctx, 330, 168, 620, 392);

  ctx.save();
  ctx.font = '900 76px ' + FONT_STACK;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(5,3,16,0.7)';
  ctx.fillText('GAME OVER', 644, 244);
  ctx.fillStyle = COLORS.boss;
  ctx.fillText('GAME OVER', 640, 240);
  ctx.restore();

  text(ctx, 'FINAL SCORE', 640, 306, 19, COLORS.textDim, 'center', 700);
  text(ctx, formatScore(world.score), 640, 352, 64, COLORS.scoreGold, 'center', 900);
  text(ctx, 'BEST  ' + formatScore(world.best), 640, 398, 21, COLORS.textMain, 'center', 700);
  text(ctx, 'WAVES SURVIVED  ' + world.stats.wavesCleared + '      PESTS POPPED  ' + world.stats.kills, 640, 438, 18, COLORS.textDim, 'center', 700);

  const blink = Math.floor(world.time * 1.8) % 2 === 0;
  if (blink) text(ctx, 'PRESS R TO RESTART', 640, 492, 27, COLORS.playerCore, 'center', 900);
  text(ctx, 'ENTER — back to title', 640, 528, 16, COLORS.textDim, 'center', 600);
}
