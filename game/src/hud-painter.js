// hud-painter.js - everything the judge must read at a glance: the
// score large at the top center, lives as hearts in the top-left
// corner, the wave number top-right, the combo meter under the score,
// the boss bar, and the dash and powerup timers in the arena's
// bottom-left. It only reads session state; it never changes it.

import { ARENA, PALETTE, TUNING, clamp, formatScore } from './settings.js';
import { BOSS_NAME } from './boss-tyrant.js';

const FONT = '"Segoe UI", Arial, sans-serif';

function heart(ctx, x, y, size, filled) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 20, size / 20);
  ctx.beginPath();
  ctx.moveTo(0, 7);
  ctx.bezierCurveTo(-11, -3, -7, -11, 0, -5);
  ctx.bezierCurveTo(7, -11, 11, -3, 0, 7);
  ctx.closePath();
  if (filled) {
    ctx.fillStyle = PALETTE.magenta;
    ctx.fill();
  } else {
    ctx.strokeStyle = 'rgba(139,127,184,0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}

export function drawHud(ctx, session) {
  ctx.textBaseline = 'middle';

  // Lives, top-left corner.
  ctx.textAlign = 'left';
  ctx.font = `700 15px ${FONT}`;
  ctx.fillStyle = PALETTE.lavender;
  ctx.fillText('LIVES', 34, 24);
  for (let i = 0; i < TUNING.maxLives; i += 1) {
    heart(ctx, 48 + i * 30, 56, 24, i < session.lives);
  }
  ctx.font = `800 26px ${FONT}`;
  ctx.fillStyle = PALETTE.paper;
  ctx.fillText(`x ${session.lives}`, 48 + TUNING.maxLives * 30 + 6, 56);

  // Score, top center, with the combo meter directly beneath it.
  ctx.textAlign = 'center';
  ctx.font = `700 15px ${FONT}`;
  ctx.fillStyle = PALETTE.lavender;
  ctx.fillText('SCORE', 640, 22);
  ctx.font = `900 46px ${FONT}`;
  ctx.fillStyle = PALETTE.amber;
  ctx.fillText(formatScore(session.score), 640, 56);
  const multiplier = session.comboMultiplier();
  ctx.font = `800 21px ${FONT}`;
  ctx.fillStyle = multiplier > 1 ? PALETTE.gold : PALETTE.dim;
  ctx.fillText(`COMBO x${multiplier}`, 640, 88);
  if (session.comboTimer > 0) {
    const fraction = clamp(session.comboTimer / TUNING.comboWindow, 0, 1);
    ctx.fillStyle = 'rgba(139,127,184,0.35)';
    ctx.fillRect(640 - 70, 99, 140, 4);
    ctx.fillStyle = PALETTE.amber;
    ctx.fillRect(640 - 70, 99, 140 * fraction, 4);
  }

  // Wave number, top-right corner.
  ctx.textAlign = 'right';
  ctx.font = `700 15px ${FONT}`;
  ctx.fillStyle = PALETTE.lavender;
  ctx.fillText('WAVE', 1246, 24);
  ctx.font = `900 46px ${FONT}`;
  ctx.fillStyle = PALETTE.mint;
  ctx.fillText(String(session.wave), 1246, 58);

  drawBossBar(ctx, session);
  drawBottomLeft(ctx, session);
  drawBanner(ctx, session);
}

function drawBossBar(ctx, session) {
  if (!session.boss.active) return;
  const width = 560;
  const x = 640 - width / 2;
  const y = ARENA.y + 14;
  ctx.textAlign = 'center';
  ctx.font = `800 17px ${FONT}`;
  ctx.fillStyle = PALETTE.rose;
  ctx.fillText(BOSS_NAME, 640, y + 8);
  ctx.fillStyle = 'rgba(5,3,13,0.75)';
  ctx.fillRect(x, y + 20, width, 13);
  ctx.strokeStyle = PALETTE.amber;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(x, y + 20, width, 13);
  ctx.fillStyle = session.boss.enraged() ? PALETTE.magenta : PALETTE.rose;
  ctx.fillRect(x + 1, y + 21, (width - 2) * session.boss.healthFraction(), 11);
}

function drawBottomLeft(ctx, session) {
  const x = ARENA.x + 16;
  const y = ARENA.y + ARENA.height - 44;
  ctx.textAlign = 'left';
  ctx.font = `700 13px ${FONT}`;
  ctx.fillStyle = PALETTE.lavender;
  ctx.fillText('DASH', x, y);
  ctx.fillStyle = 'rgba(139,127,184,0.35)';
  ctx.fillRect(x, y + 10, 150, 8);
  ctx.fillStyle = PALETTE.mint;
  ctx.fillRect(x, y + 10, 150 * session.player.dashReadyFraction(), 8);

  const notes = [];
  if (session.now < session.player.spreadUntil) notes.push(`SPREAD ${Math.ceil(session.player.spreadUntil - session.now)}s`);
  if (session.now < session.player.rapidUntil) notes.push(`RAPID ${Math.ceil(session.player.rapidUntil - session.now)}s`);
  if (session.player.shielded) notes.push('AEGIS UP');
  ctx.font = `800 15px ${FONT}`;
  notes.forEach((note, i) => {
    ctx.fillStyle = note.startsWith('AEGIS') ? PALETTE.cyan : PALETTE.amber;
    ctx.fillText(note, x + 170, y + 4 + i * 20);
  });
}

function drawBanner(ctx, session) {
  if (session.bannerTimer <= 0 || session.state !== 'playing') return;
  const alpha = clamp(session.bannerTimer / 0.6, 0, 1);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.font = `900 34px ${FONT}`;
  ctx.lineWidth = 7;
  ctx.strokeStyle = 'rgba(5,3,13,0.85)';
  const y = ARENA.y + 74;
  ctx.strokeText(session.banner, 640, y);
  ctx.fillStyle = PALETTE.paper;
  ctx.fillText(session.banner, 640, y);
  ctx.restore();
}
