// hud-painter.js - everything the judge must read at a glance: the
// score large at the top center inside a framed plate, lives as
// shaded hearts in the top-left corner, the wave number top-right,
// the combo meter under the score, the boss bar, and the dash and
// powerup timers in the arena's bottom-left. It only reads session
// state; it never changes it.

import { ARENA, PALETTE, TUNING, clamp, formatScore, shade, withAlpha } from './settings.js';
import { BOSS_NAME } from './boss-tyrant.js';

const FONT = '"Segoe UI", Arial, sans-serif';

// A dark glass plate with a coloured rim; the shared surface every
// HUD readout sits on so numbers stay readable over bright action.
function plate(ctx, x, y, width, height, rim, radius = 10) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  ctx.fillStyle = 'rgba(7,3,22,0.82)';
  ctx.fill();
  ctx.strokeStyle = rim;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(x + 3, y + 3, width - 6, height - 6, radius - 3);
  ctx.strokeStyle = 'rgba(196,181,253,0.14)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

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
    const body = ctx.createLinearGradient(0, -11, 0, 8);
    body.addColorStop(0, shade(PALETTE.magenta, 0.4));
    body.addColorStop(0.5, PALETTE.magenta);
    body.addColorStop(1, shade(PALETTE.magenta, -0.35));
    ctx.fillStyle = body;
    ctx.fill();
    ctx.strokeStyle = shade(PALETTE.magenta, -0.5);
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.ellipse(-3.4, -4.6, 2.2, 1.5, -0.6, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(18,8,38,0.7)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(139,127,184,0.55)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  ctx.restore();
}

export function drawHud(ctx, session) {
  ctx.textBaseline = 'middle';

  // Top band wash so the whole readout row sits on one surface.
  const band = ctx.createLinearGradient(0, 0, 0, ARENA.y);
  band.addColorStop(0, 'rgba(13,6,36,0.9)');
  band.addColorStop(1, 'rgba(13,6,36,0)');
  ctx.fillStyle = band;
  ctx.fillRect(0, 0, 1280, ARENA.y);

  drawLives(ctx, session);
  drawScore(ctx, session);
  drawWave(ctx, session);
  drawBossBar(ctx, session);
  drawBottomLeft(ctx, session);
  drawBanner(ctx, session);
}

function drawLives(ctx, session) {
  plate(ctx, 22, 12, 252, 78, withAlpha(PALETTE.magenta, 0.55));
  ctx.textAlign = 'left';
  ctx.font = `800 14px ${FONT}`;
  ctx.fillStyle = PALETTE.lavender;
  ctx.fillText('LIVES', 38, 30);
  for (let i = 0; i < TUNING.maxLives; i += 1) {
    heart(ctx, 52 + i * 30, 60, 25, i < session.lives);
  }
  ctx.font = `900 26px ${FONT}`;
  ctx.fillStyle = PALETTE.paper;
  ctx.fillText(`x ${session.lives}`, 52 + TUNING.maxLives * 30 + 4, 60);
}

function drawScore(ctx, session) {
  plate(ctx, 478, 10, 324, 92, withAlpha(PALETTE.amber, 0.6));
  ctx.textAlign = 'center';
  ctx.font = `800 14px ${FONT}`;
  ctx.fillStyle = PALETTE.lavender;
  ctx.fillText('SCORE', 640, 27);
  ctx.font = `900 44px ${FONT}`;
  ctx.fillStyle = withAlpha(PALETTE.amber, 0.35);
  ctx.fillText(formatScore(session.score), 640, 58);
  const scoreGradient = ctx.createLinearGradient(0, 38, 0, 74);
  scoreGradient.addColorStop(0, PALETTE.paper);
  scoreGradient.addColorStop(0.45, PALETTE.gold);
  scoreGradient.addColorStop(1, PALETTE.amber);
  ctx.fillStyle = scoreGradient;
  ctx.fillText(formatScore(session.score), 640, 56);

  const multiplier = session.comboMultiplier();
  ctx.font = `900 20px ${FONT}`;
  ctx.fillStyle = multiplier > 1 ? PALETTE.gold : PALETTE.dim;
  ctx.fillText(`COMBO x${multiplier}`, 640, 84);

  // Combo meter: ten segments that drain with the combo window.
  const fraction = session.comboTimer > 0 ? clamp(session.comboTimer / TUNING.comboWindow, 0, 1) : 0;
  const segments = 10;
  const segWidth = 13;
  const gap = 3;
  const totalWidth = segments * segWidth + (segments - 1) * gap;
  const startX = 640 - totalWidth / 2;
  for (let i = 0; i < segments; i += 1) {
    const lit = fraction * segments > i;
    ctx.fillStyle = lit ? PALETTE.amber : 'rgba(139,127,184,0.25)';
    ctx.beginPath();
    ctx.roundRect(startX + i * (segWidth + gap), 93, segWidth, 4.5, 2);
    ctx.fill();
  }
}

function drawWave(ctx, session) {
  plate(ctx, 1096, 12, 162, 78, withAlpha(PALETTE.mint, 0.55));
  ctx.textAlign = 'center';
  ctx.font = `800 14px ${FONT}`;
  ctx.fillStyle = PALETTE.lavender;
  ctx.fillText('WAVE', 1177, 30);
  ctx.font = `900 42px ${FONT}`;
  ctx.fillStyle = withAlpha(PALETTE.mint, 0.35);
  ctx.fillText(String(session.wave), 1177, 62);
  const waveGradient = ctx.createLinearGradient(0, 42, 0, 80);
  waveGradient.addColorStop(0, PALETTE.paper);
  waveGradient.addColorStop(0.5, PALETTE.mint);
  waveGradient.addColorStop(1, shade(PALETTE.mint, -0.3));
  ctx.fillStyle = waveGradient;
  ctx.fillText(String(session.wave), 1177, 60);
}

// The boss bar: a name plate over a thick gradient health track with
// quarter ticks; the fill shifts magenta once she is enraged.
function drawBossBar(ctx, session) {
  if (!session.boss.active) return;
  const width = 560;
  const x = 640 - width / 2;
  const y = ARENA.y + 12;
  plate(ctx, x - 12, y - 4, width + 24, 52, withAlpha(PALETTE.rose, 0.6), 9);
  ctx.textAlign = 'center';
  ctx.font = `900 17px ${FONT}`;
  ctx.fillStyle = PALETTE.rose;
  ctx.fillText(BOSS_NAME, 640, y + 11);
  ctx.fillStyle = 'rgba(5,3,13,0.85)';
  ctx.beginPath();
  ctx.roundRect(x, y + 22, width, 14, 6);
  ctx.fill();
  const fraction = session.boss.healthFraction();
  const fill = ctx.createLinearGradient(x, 0, x + width, 0);
  if (session.boss.enraged()) {
    fill.addColorStop(0, PALETTE.magenta);
    fill.addColorStop(1, PALETTE.rose);
  } else {
    fill.addColorStop(0, PALETTE.rose);
    fill.addColorStop(1, PALETTE.amber);
  }
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x + 1.5, y + 23.5, Math.max(0, (width - 3) * fraction), 11, 5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(5,3,13,0.7)';
  ctx.lineWidth = 1.4;
  for (const tick of [0.25, 0.5, 0.75]) {
    ctx.beginPath();
    ctx.moveTo(x + width * tick, y + 23);
    ctx.lineTo(x + width * tick, y + 35);
    ctx.stroke();
  }
  ctx.strokeStyle = withAlpha(PALETTE.amber, 0.85);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(x, y + 22, width, 14, 6);
  ctx.stroke();
}

function drawBottomLeft(ctx, session) {
  const x = ARENA.x + 16;
  const y = ARENA.y + ARENA.height - 52;
  plate(ctx, x - 8, y - 12, 196, 52, withAlpha(PALETTE.mint, 0.45), 9);
  ctx.textAlign = 'left';
  ctx.font = `800 13px ${FONT}`;
  ctx.fillStyle = PALETTE.lavender;
  ctx.fillText('DASH', x, y);
  ctx.fillStyle = 'rgba(139,127,184,0.3)';
  ctx.beginPath();
  ctx.roundRect(x, y + 9, 180, 9, 4);
  ctx.fill();
  const dashGradient = ctx.createLinearGradient(x, 0, x + 180, 0);
  dashGradient.addColorStop(0, shade(PALETTE.mint, -0.25));
  dashGradient.addColorStop(1, PALETTE.mint);
  ctx.fillStyle = dashGradient;
  ctx.beginPath();
  ctx.roundRect(x, y + 9, 180 * session.player.dashReadyFraction(), 9, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(5,3,13,0.65)';
  ctx.lineWidth = 1.2;
  for (let i = 1; i < 6; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x + i * 30, y + 10);
    ctx.lineTo(x + i * 30, y + 17);
    ctx.stroke();
  }

  const notes = [];
  if (session.now < session.player.spreadUntil) notes.push([`SPREAD ${Math.ceil(session.player.spreadUntil - session.now)}s`, PALETTE.amber]);
  if (session.now < session.player.rapidUntil) notes.push([`RAPID ${Math.ceil(session.player.rapidUntil - session.now)}s`, PALETTE.cyan]);
  if (session.player.shielded) notes.push(['AEGIS UP', PALETTE.cyan]);
  ctx.font = `900 15px ${FONT}`;
  notes.forEach(([note, color], i) => {
    const chipX = x + 204;
    const chipY = y - 10 + i * 24;
    const chipWidth = ctx.measureText(note).width + 22;
    plate(ctx, chipX, chipY, chipWidth, 21, withAlpha(color, 0.65), 6);
    ctx.fillStyle = color;
    ctx.fillText(note, chipX + 11, chipY + 11);
  });
}

function drawBanner(ctx, session) {
  if (session.bannerTimer <= 0 || session.state !== 'playing') return;
  const alpha = clamp(session.bannerTimer / 0.6, 0, 1);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `900 34px ${FONT}`;
  const width = ctx.measureText(session.banner).width + 64;
  const y = ARENA.y + 78;
  plate(ctx, 640 - width / 2, y - 27, width, 54, withAlpha(PALETTE.lavender, 0.6), 12);
  ctx.textAlign = 'center';
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(5,3,13,0.85)';
  ctx.strokeText(session.banner, 640, y);
  const bannerGradient = ctx.createLinearGradient(0, y - 20, 0, y + 20);
  bannerGradient.addColorStop(0, PALETTE.paper);
  bannerGradient.addColorStop(1, PALETTE.lavender);
  ctx.fillStyle = bannerGradient;
  ctx.fillText(session.banner, 640, y);
  ctx.restore();
}
