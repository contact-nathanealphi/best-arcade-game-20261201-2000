// arena-renderer.js - the look of VOIDBLOOM: a deep-violet arena with
// nebula glow, a faint grid and twinkling stars, neon bullets with
// trails, and the start, pause and game-over screens. All world drawing
// is clipped to the arena rectangle, so no bullet or spark can ever
// appear outside the frame in a screenshot.

import { ARENA, PALETTE, VIEW, clamp, formatScore } from './settings.js';

const FONT = '"Segoe UI", Arial, sans-serif';

export class ArenaRenderer {
  constructor(rng) {
    this.stars = [];
    for (let i = 0; i < 130; i += 1) {
      this.stars.push({
        x: ARENA.x + rng.next() * ARENA.width,
        y: ARENA.y + rng.next() * ARENA.height,
        size: rng.range(0.7, 2.2),
        twinkle: rng.angle(),
      });
    }
    this.nebulae = [
      { x: 360, y: 470, radius: 300, color: '124,58,237' },
      { x: 920, y: 360, radius: 320, color: '34,211,238' },
      { x: 640, y: 640, radius: 260, color: '255,46,136' },
    ];
  }

  drawBackground(ctx, now) {
    const gradient = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    gradient.addColorStop(0, '#0a0520');
    gradient.addColorStop(1, '#05030d');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    ctx.save();
    ctx.beginPath();
    ctx.rect(ARENA.x, ARENA.y, ARENA.width, ARENA.height);
    ctx.clip();
    for (const nebula of this.nebulae) {
      const glow = ctx.createRadialGradient(nebula.x, nebula.y, 0, nebula.x, nebula.y, nebula.radius);
      glow.addColorStop(0, `rgba(${nebula.color},0.20)`);
      glow.addColorStop(1, `rgba(${nebula.color},0)`);
      ctx.fillStyle = glow;
      ctx.fillRect(ARENA.x, ARENA.y, ARENA.width, ARENA.height);
    }
    ctx.strokeStyle = 'rgba(124,58,237,0.13)';
    ctx.lineWidth = 1;
    for (let x = ARENA.x + 60; x < ARENA.x + ARENA.width; x += 60) {
      ctx.beginPath();
      ctx.moveTo(x, ARENA.y);
      ctx.lineTo(x, ARENA.y + ARENA.height);
      ctx.stroke();
    }
    for (let y = ARENA.y + 60; y < ARENA.y + ARENA.height; y += 60) {
      ctx.beginPath();
      ctx.moveTo(ARENA.x, y);
      ctx.lineTo(ARENA.x + ARENA.width, y);
      ctx.stroke();
    }
    for (const star of this.stars) {
      ctx.globalAlpha = 0.35 + Math.abs(Math.sin(now * 1.3 + star.twinkle)) * 0.55;
      ctx.fillStyle = PALETTE.paper;
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    ctx.strokeStyle = PALETTE.violet;
    ctx.lineWidth = 2.4;
    ctx.strokeRect(ARENA.x, ARENA.y, ARENA.width, ARENA.height);
    ctx.strokeStyle = PALETTE.mint;
    ctx.lineWidth = 3.4;
    const corner = 26;
    const corners = [
      [ARENA.x, ARENA.y, 1, 1],
      [ARENA.x + ARENA.width, ARENA.y, -1, 1],
      [ARENA.x, ARENA.y + ARENA.height, 1, -1],
      [ARENA.x + ARENA.width, ARENA.y + ARENA.height, -1, -1],
    ];
    for (const [cx, cy, sx, sy] of corners) {
      ctx.beginPath();
      ctx.moveTo(cx + sx * corner, cy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx, cy + sy * corner);
      ctx.stroke();
    }
  }

  drawBullets(ctx, session) {
    ctx.lineCap = 'round';
    for (const bullet of session.playerBullets) {
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 4.4;
      ctx.beginPath();
      ctx.moveTo(bullet.x - bullet.vx * 0.018, bullet.y - bullet.vy * 0.018);
      ctx.lineTo(bullet.x, bullet.y);
      ctx.stroke();
      ctx.fillStyle = PALETTE.paper;
      ctx.beginPath();
      ctx.arc(bullet.x, bullet.y, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const bullet of session.enemyBullets) {
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = PALETTE.magenta;
      ctx.beginPath();
      ctx.arc(bullet.x, bullet.y, bullet.radius + 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = PALETTE.rose;
      ctx.beginPath();
      ctx.arc(bullet.x, bullet.y, bullet.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.paper;
      ctx.beginPath();
      ctx.arc(bullet.x, bullet.y, bullet.radius * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawWorld(ctx, session) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(ARENA.x, ARENA.y, ARENA.width, ARENA.height);
    ctx.clip();
    if (session.shake > 0) {
      const amount = session.shake;
      ctx.translate(Math.sin(session.now * 91) * amount * 0.5, Math.cos(session.now * 113) * amount * 0.5);
    }
    session.drops.draw(ctx, session.now);
    session.fleet.draw(ctx, session.now);
    session.boss.draw(ctx, session.now);
    this.drawBullets(ctx, session);
    session.particles.drawRings(ctx);
    session.particles.drawSparks(ctx);
    session.player.draw(ctx, session.now);
    session.particles.drawPopups(ctx);
    ctx.restore();

    if (session.hitFlash > 0) {
      ctx.globalAlpha = clamp(session.hitFlash, 0, 0.32);
      ctx.fillStyle = PALETTE.magenta;
      ctx.fillRect(ARENA.x, ARENA.y, ARENA.width, ARENA.height);
      ctx.globalAlpha = 1;
    }
    if (session.state === 'playing' && session.lives === 1) {
      const pulse = 0.1 + Math.abs(Math.sin(session.now * 4)) * 0.12;
      ctx.globalAlpha = pulse;
      ctx.strokeStyle = PALETTE.rose;
      ctx.lineWidth = 10;
      ctx.strokeRect(ARENA.x + 5, ARENA.y + 5, ARENA.width - 10, ARENA.height - 10);
      ctx.globalAlpha = 1;
    }
  }

  drawStartScreen(ctx, session, now) {
    ctx.save();
    ctx.fillStyle = 'rgba(5,3,13,0.62)';
    ctx.fillRect(ARENA.x, ARENA.y, ARENA.width, ARENA.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const titleGradient = ctx.createLinearGradient(340, 0, 940, 0);
    titleGradient.addColorStop(0, PALETTE.cyan);
    titleGradient.addColorStop(0.5, PALETTE.magenta);
    titleGradient.addColorStop(1, PALETTE.amber);
    ctx.font = `900 92px ${FONT}`;
    ctx.fillStyle = titleGradient;
    ctx.fillText('VOIDBLOOM', 640, 232);
    ctx.font = `700 21px ${FONT}`;
    ctx.fillStyle = PALETTE.lavender;
    ctx.fillText('A NEON TWIN-STICK ARENA - SURVIVE THE BLOOM', 640, 292);

    ctx.font = `600 20px ${FONT}`;
    ctx.fillStyle = PALETTE.paper;
    const lines = [
      'WASD or arrows to fly      Mouse to aim      Hold mouse or Space to fire',
      'Shift, E or right-click to dash through danger',
      'Kill up close for double points. Graze bullets to feed the combo.',
      'Clear each wave. Every fifth wave, THE HOLLOW MOTHER blooms.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, 640, 348 + i * 32));

    this.drawLegend(ctx, 512);

    const pulse = 0.65 + Math.abs(Math.sin(now * 3)) * 0.35;
    ctx.globalAlpha = pulse;
    ctx.font = `900 30px ${FONT}`;
    ctx.fillStyle = PALETTE.mint;
    ctx.fillText('CLICK OR PRESS ENTER TO BLOOM', 640, 640);
    ctx.globalAlpha = 1;
    if (session.bestScore > 0) {
      ctx.font = `700 19px ${FONT}`;
      ctx.fillStyle = PALETTE.amber;
      ctx.fillText(`BEST ${formatScore(session.bestScore)}`, 640, 688);
    }
    ctx.restore();
  }

  drawLegend(ctx, y) {
    const entries = [
      ['DRIFTER 100', PALETTE.magenta, 'triangle'],
      ['WEAVER 150', PALETTE.violet, 'diamond'],
      ['SPLITTER 250', PALETTE.amber, 'pentagon'],
      ['LANCER 300', PALETTE.rose, 'square'],
    ];
    ctx.font = `700 16px ${FONT}`;
    entries.forEach(([label, color, shape], i) => {
      const x = 350 + i * 195;
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      if (shape === 'triangle') {
        ctx.moveTo(x + 14, y);
        ctx.lineTo(x - 11, y - 11);
        ctx.lineTo(x - 11, y + 11);
        ctx.closePath();
      } else if (shape === 'diamond') {
        ctx.moveTo(x, y - 14);
        ctx.lineTo(x + 11, y);
        ctx.lineTo(x, y + 14);
        ctx.lineTo(x - 11, y);
        ctx.closePath();
      } else if (shape === 'pentagon') {
        for (let p = 0; p < 5; p += 1) {
          const angle = (p * Math.PI * 2) / 5 - Math.PI / 2;
          const px = x + Math.cos(angle) * 14;
          const py = y + Math.sin(angle) * 14;
          if (p === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
      } else {
        ctx.rect(x - 11, y - 11, 22, 22);
      }
      ctx.stroke();
      ctx.fillStyle = PALETTE.paper;
      ctx.textAlign = 'left';
      ctx.fillText(label, x + 24, y + 1);
      ctx.textAlign = 'center';
    });
  }

  drawGameOverScreen(ctx, session) {
    const stats = session.finalStats || { score: session.score, wave: session.wave, kills: session.kills, bestCombo: session.bestCombo, bestScore: session.bestScore };
    ctx.save();
    ctx.fillStyle = 'rgba(5,3,13,0.72)';
    ctx.fillRect(ARENA.x, ARENA.y, ARENA.width, ARENA.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 76px ${FONT}`;
    ctx.fillStyle = PALETTE.rose;
    ctx.fillText('GAME OVER', 640, 252);
    ctx.font = `700 19px ${FONT}`;
    ctx.fillStyle = PALETTE.lavender;
    ctx.fillText('FINAL SCORE', 640, 318);
    ctx.font = `900 84px ${FONT}`;
    ctx.fillStyle = PALETTE.amber;
    ctx.fillText(formatScore(stats.score), 640, 380);

    ctx.font = `700 22px ${FONT}`;
    ctx.fillStyle = PALETTE.paper;
    ctx.fillText(`WAVE REACHED ${stats.wave}      KILLS ${stats.kills}      BEST COMBO x${stats.bestCombo}`, 640, 466);
    ctx.font = `700 20px ${FONT}`;
    ctx.fillStyle = PALETTE.mint;
    ctx.fillText(stats.score >= stats.bestScore && stats.score > 0 ? 'NEW BEST!' : `BEST ${formatScore(stats.bestScore)}`, 640, 508);

    ctx.font = `900 28px ${FONT}`;
    ctx.fillStyle = PALETTE.paper;
    ctx.fillText('PRESS R OR CLICK TO BLOOM AGAIN', 640, 592);
    ctx.restore();
  }

  drawPauseScreen(ctx) {
    ctx.save();
    ctx.fillStyle = 'rgba(5,3,13,0.66)';
    ctx.fillRect(ARENA.x, ARENA.y, ARENA.width, ARENA.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 56px ${FONT}`;
    ctx.fillStyle = PALETTE.paper;
    ctx.fillText('PAUSED', 640, 400);
    ctx.font = `700 20px ${FONT}`;
    ctx.fillStyle = PALETTE.lavender;
    ctx.fillText('P or Esc to resume - M toggles sound', 640, 456);
    ctx.restore();
  }
}
