// arena-renderer.js - the look of VOIDBLOOM: a deep-violet arena with
// layered nebula glow, two parallax star fields, a depth grid and
// giant faint bloom silhouettes in the corners, neon bullets with
// trails, and the start, pause and game-over screens. All world
// drawing is clipped to the arena rectangle, so no bullet or spark
// can ever appear outside the frame in a screenshot.

import { ARENA, PALETTE, VIEW, clamp, formatScore, shade, withAlpha } from './settings.js';

const FONT = '"Segoe UI", Arial, sans-serif';

export class ArenaRenderer {
  constructor(rng) {
    // Far stars: many, small, dim. Near stars: fewer, brighter, some
    // with a four-point sparkle. Both layers twinkle out of phase.
    this.farStars = [];
    for (let i = 0; i < 170; i += 1) {
      this.farStars.push({
        x: ARENA.x + rng.next() * ARENA.width,
        y: ARENA.y + rng.next() * ARENA.height,
        size: rng.range(0.5, 1.3),
        twinkle: rng.angle(),
      });
    }
    this.nearStars = [];
    for (let i = 0; i < 46; i += 1) {
      this.nearStars.push({
        x: ARENA.x + rng.next() * ARENA.width,
        y: ARENA.y + rng.next() * ARENA.height,
        size: rng.range(1.4, 2.6),
        twinkle: rng.angle(),
        sparkle: rng.next() < 0.4,
      });
    }
    // Each nebula is a cluster of overlapping washes so the colour
    // pools and thins like gas instead of one flat disc.
    this.nebulae = [
      { x: 350, y: 480, radius: 330, color: PALETTE.violet },
      { x: 470, y: 390, radius: 190, color: PALETTE.magenta },
      { x: 940, y: 350, radius: 340, color: PALETTE.cyan },
      { x: 830, y: 470, radius: 180, color: PALETTE.mint },
      { x: 640, y: 660, radius: 280, color: PALETTE.magenta },
      { x: 180, y: 190, radius: 170, color: PALETTE.violet },
    ];
  }

  drawBackground(ctx, now) {
    const gradient = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    gradient.addColorStop(0, '#0d0624');
    gradient.addColorStop(0.55, '#08041a');
    gradient.addColorStop(1, '#04020c');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    ctx.save();
    ctx.beginPath();
    ctx.rect(ARENA.x, ARENA.y, ARENA.width, ARENA.height);
    ctx.clip();

    for (const nebula of this.nebulae) {
      const glow = ctx.createRadialGradient(nebula.x, nebula.y, 0, nebula.x, nebula.y, nebula.radius);
      glow.addColorStop(0, withAlpha(nebula.color, 0.17));
      glow.addColorStop(0.55, withAlpha(nebula.color, 0.07));
      glow.addColorStop(1, withAlpha(nebula.color, 0));
      ctx.fillStyle = glow;
      ctx.fillRect(ARENA.x, ARENA.y, ARENA.width, ARENA.height);
    }

    // Giant ghost blooms anchored in two corners: huge petal arcs at
    // very low alpha give the flat arena a sense of depth behind play.
    this.drawGhostBloom(ctx, ARENA.x + 60, ARENA.y + ARENA.height - 40, 300, PALETTE.violet, 0.05);
    this.drawGhostBloom(ctx, ARENA.x + ARENA.width - 40, ARENA.y + 60, 260, PALETTE.cyan, 0.04);

    // Depth grid: fine lines every 30px under stronger lines every
    // 150px, both fading toward the edges via a radial mask wash.
    ctx.strokeStyle = 'rgba(124,58,237,0.07)';
    ctx.lineWidth = 1;
    for (let x = ARENA.x + 30; x < ARENA.x + ARENA.width; x += 30) {
      ctx.beginPath();
      ctx.moveTo(x, ARENA.y);
      ctx.lineTo(x, ARENA.y + ARENA.height);
      ctx.stroke();
    }
    for (let y = ARENA.y + 30; y < ARENA.y + ARENA.height; y += 30) {
      ctx.beginPath();
      ctx.moveTo(ARENA.x, y);
      ctx.lineTo(ARENA.x + ARENA.width, y);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(124,58,237,0.16)';
    for (let x = ARENA.x + 150; x < ARENA.x + ARENA.width; x += 150) {
      ctx.beginPath();
      ctx.moveTo(x, ARENA.y);
      ctx.lineTo(x, ARENA.y + ARENA.height);
      ctx.stroke();
    }
    for (let y = ARENA.y + 150; y < ARENA.y + ARENA.height; y += 150) {
      ctx.beginPath();
      ctx.moveTo(ARENA.x, y);
      ctx.lineTo(ARENA.x + ARENA.width, y);
      ctx.stroke();
    }

    for (const star of this.farStars) {
      ctx.globalAlpha = 0.22 + Math.abs(Math.sin(now * 1.1 + star.twinkle)) * 0.4;
      ctx.fillStyle = PALETTE.lavender;
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const star of this.nearStars) {
      const shine = 0.5 + Math.abs(Math.sin(now * 1.7 + star.twinkle)) * 0.5;
      ctx.globalAlpha = shine;
      ctx.fillStyle = PALETTE.paper;
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
      ctx.fill();
      if (star.sparkle) {
        ctx.globalAlpha = shine * 0.55;
        ctx.strokeStyle = PALETTE.paper;
        ctx.lineWidth = 1;
        const arm = star.size * 3.4;
        ctx.beginPath();
        ctx.moveTo(star.x - arm, star.y);
        ctx.lineTo(star.x + arm, star.y);
        ctx.moveTo(star.x, star.y - arm);
        ctx.lineTo(star.x, star.y + arm);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;

    // Vignette: darken the rim so the centre of the arena glows.
    const vignette = ctx.createRadialGradient(640, 440, 280, 640, 440, 780);
    vignette.addColorStop(0, 'rgba(2,1,8,0)');
    vignette.addColorStop(1, 'rgba(2,1,8,0.42)');
    ctx.fillStyle = vignette;
    ctx.fillRect(ARENA.x, ARENA.y, ARENA.width, ARENA.height);
    ctx.restore();

    this.drawArenaFrame(ctx);
  }

  drawGhostBloom(ctx, cx, cy, radius, color, alpha) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = withAlpha(color, alpha);
    ctx.strokeStyle = withAlpha(color, alpha * 1.8);
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i += 1) {
      const angle = (i * Math.PI) / 4;
      ctx.save();
      ctx.rotate(angle);
      ctx.translate(radius * 0.45, 0);
      ctx.beginPath();
      ctx.moveTo(-radius * 0.3, 0);
      ctx.quadraticCurveTo(0, -radius * 0.22, radius * 0.55, 0);
      ctx.quadraticCurveTo(0, radius * 0.22, -radius * 0.3, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  // Double frame: an outer violet hairline, a brighter inner line,
  // and chunky mint corner brackets with a soft glow.
  drawArenaFrame(ctx) {
    ctx.strokeStyle = withAlpha(PALETTE.violet, 0.55);
    ctx.lineWidth = 1.4;
    ctx.strokeRect(ARENA.x - 4, ARENA.y - 4, ARENA.width + 8, ARENA.height + 8);
    const frame = ctx.createLinearGradient(ARENA.x, 0, ARENA.x + ARENA.width, 0);
    frame.addColorStop(0, PALETTE.violet);
    frame.addColorStop(0.5, PALETTE.magenta);
    frame.addColorStop(1, PALETTE.cyan);
    ctx.strokeStyle = frame;
    ctx.lineWidth = 2.6;
    ctx.strokeRect(ARENA.x, ARENA.y, ARENA.width, ARENA.height);
    ctx.strokeStyle = PALETTE.mint;
    ctx.lineWidth = 4.4;
    ctx.lineCap = 'round';
    const corner = 34;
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
      ctx.fillStyle = PALETTE.mint;
      ctx.beginPath();
      ctx.arc(cx, cy, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.lineCap = 'butt';
  }

  // Player bolts are tapered golden streaks with a white core and a
  // faint halo; enemy orbs pulse with a bright heart inside a rose
  // shell so incoming fire never blends into the background.
  drawBullets(ctx, session) {
    ctx.lineCap = 'round';
    for (const bullet of session.playerBullets) {
      const speed = Math.hypot(bullet.vx, bullet.vy) || 1;
      const ux = bullet.vx / speed;
      const uy = bullet.vy / speed;
      ctx.globalAlpha = 0.22;
      ctx.strokeStyle = PALETTE.amber;
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(bullet.x - ux * 20, bullet.y - uy * 20);
      ctx.lineTo(bullet.x, bullet.y);
      ctx.stroke();
      ctx.globalAlpha = 1;
      const bolt = ctx.createLinearGradient(bullet.x - ux * 20, bullet.y - uy * 20, bullet.x + ux * 4, bullet.y + uy * 4);
      bolt.addColorStop(0, withAlpha(PALETTE.amber, 0.15));
      bolt.addColorStop(0.55, PALETTE.gold);
      bolt.addColorStop(1, PALETTE.paper);
      ctx.strokeStyle = bolt;
      ctx.lineWidth = 4.6;
      ctx.beginPath();
      ctx.moveTo(bullet.x - ux * 20, bullet.y - uy * 20);
      ctx.lineTo(bullet.x + ux * 3, bullet.y + uy * 3);
      ctx.stroke();
      ctx.fillStyle = PALETTE.paper;
      ctx.beginPath();
      ctx.arc(bullet.x + ux * 3, bullet.y + uy * 3, 2.7, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const bullet of session.enemyBullets) {
      const pulse = 1 + Math.sin(session.now * 10 + bullet.x * 0.05) * 0.12;
      ctx.globalAlpha = 0.2;
      ctx.fillStyle = PALETTE.magenta;
      ctx.beginPath();
      ctx.arc(bullet.x, bullet.y, (bullet.radius + 6) * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      const orb = ctx.createRadialGradient(bullet.x - 2, bullet.y - 2, 1, bullet.x, bullet.y, bullet.radius);
      orb.addColorStop(0, PALETTE.paper);
      orb.addColorStop(0.4, PALETTE.rose);
      orb.addColorStop(1, shade(PALETTE.magenta, -0.25));
      ctx.fillStyle = orb;
      ctx.beginPath();
      ctx.arc(bullet.x, bullet.y, bullet.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = withAlpha(PALETTE.paper, 0.75);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(bullet.x, bullet.y, bullet.radius * 0.62, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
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

  // A rounded glass panel with a gradient rim, used behind the start
  // instructions and the game-over stats so text sits on a surface.
  drawPanel(ctx, x, y, width, height, rim) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, 16);
    ctx.fillStyle = 'rgba(8,4,26,0.78)';
    ctx.fill();
    ctx.strokeStyle = rim;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(x + 5, y + 5, width - 10, height - 10, 12);
    ctx.strokeStyle = 'rgba(196,181,253,0.16)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  drawStartScreen(ctx, session, now) {
    ctx.save();
    ctx.fillStyle = 'rgba(5,3,13,0.6)';
    ctx.fillRect(ARENA.x, ARENA.y, ARENA.width, ARENA.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Title: a wide gradient wordmark with a soft magenta under-glow
    // and a thin rule with a diamond stud beneath it.
    ctx.font = `900 96px ${FONT}`;
    ctx.fillStyle = withAlpha(PALETTE.magenta, 0.35);
    ctx.fillText('VOIDBLOOM', 640, 240);
    ctx.fillStyle = withAlpha(PALETTE.cyan, 0.22);
    ctx.fillText('VOIDBLOOM', 640, 228);
    const titleGradient = ctx.createLinearGradient(320, 0, 960, 0);
    titleGradient.addColorStop(0, PALETTE.cyan);
    titleGradient.addColorStop(0.38, PALETTE.lavender);
    titleGradient.addColorStop(0.62, PALETTE.magenta);
    titleGradient.addColorStop(1, PALETTE.amber);
    ctx.fillStyle = titleGradient;
    ctx.fillText('VOIDBLOOM', 640, 234);
    ctx.strokeStyle = withAlpha(PALETTE.paper, 0.5);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(420, 286);
    ctx.lineTo(618, 286);
    ctx.moveTo(662, 286);
    ctx.lineTo(860, 286);
    ctx.stroke();
    ctx.fillStyle = PALETTE.magenta;
    ctx.save();
    ctx.translate(640, 286);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-6, -6, 12, 12);
    ctx.restore();

    ctx.font = `800 20px ${FONT}`;
    ctx.fillStyle = PALETTE.lavender;
    ctx.fillText('A NEON TWIN-STICK ARENA - SURVIVE THE BLOOM', 640, 318);

    this.drawPanel(ctx, 250, 348, 780, 158, withAlpha(PALETTE.violet, 0.8));
    ctx.font = `600 20px ${FONT}`;
    ctx.fillStyle = PALETTE.paper;
    const lines = [
      'WASD or arrows to fly      Mouse to aim      Hold mouse or Space to fire',
      'Shift, E or right-click to dash through danger',
      'Kill up close for double points. Graze bullets to feed the combo.',
      'Clear each wave. Every fifth wave, THE HOLLOW MOTHER blooms.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, 640, 380 + i * 34));

    this.drawLegend(ctx, 548);

    const pulse = 0.65 + Math.abs(Math.sin(now * 3)) * 0.35;
    ctx.globalAlpha = pulse;
    ctx.font = `900 31px ${FONT}`;
    ctx.fillStyle = withAlpha(PALETTE.mint, 0.35);
    ctx.fillText('CLICK OR PRESS ENTER TO BLOOM', 640, 652);
    ctx.fillStyle = PALETTE.mint;
    ctx.fillText('CLICK OR PRESS ENTER TO BLOOM', 640, 649);
    ctx.globalAlpha = 1;
    if (session.bestScore > 0) {
      ctx.font = `800 19px ${FONT}`;
      ctx.fillStyle = PALETTE.amber;
      ctx.fillText(`BEST ${formatScore(session.bestScore)}`, 640, 694);
    }
    ctx.restore();
  }

  // Legend entries use the same filled silhouettes as the live
  // sprites, each on its own small chip with the score beside it.
  drawLegend(ctx, y) {
    const entries = [
      ['DRIFTER 100', PALETTE.magenta, 'dart'],
      ['WEAVER 150', PALETTE.violet, 'crystal'],
      ['SPLITTER 250', PALETTE.amber, 'pentagon'],
      ['LANCER 300', PALETTE.rose, 'block'],
    ];
    ctx.font = `800 16px ${FONT}`;
    entries.forEach(([label, color, shape], i) => {
      const cx = 352 + i * 196;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(cx - 26, y - 24, 176, 48, 10);
      ctx.fillStyle = 'rgba(8,4,26,0.72)';
      ctx.fill();
      ctx.strokeStyle = withAlpha(color, 0.65);
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.translate(cx, y);
      ctx.fillStyle = color;
      ctx.strokeStyle = shade(color, -0.5);
      ctx.lineWidth = 1.8;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      if (shape === 'dart') {
        ctx.moveTo(16, 0);
        ctx.lineTo(-12, -11);
        ctx.lineTo(-6, 0);
        ctx.lineTo(-12, 11);
        ctx.closePath();
      } else if (shape === 'crystal') {
        ctx.moveTo(0, -15);
        ctx.lineTo(11, 0);
        ctx.lineTo(0, 15);
        ctx.lineTo(-11, 0);
        ctx.closePath();
      } else if (shape === 'pentagon') {
        for (let p = 0; p < 5; p += 1) {
          const angle = (p * Math.PI * 2) / 5 - Math.PI / 2;
          const px = Math.cos(angle) * 14;
          const py = Math.sin(angle) * 14;
          if (p === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
      } else {
        ctx.rect(-11, -11, 22, 22);
      }
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = PALETTE.paper;
      ctx.beginPath();
      ctx.arc(0, 0, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = PALETTE.paper;
      ctx.textAlign = 'left';
      ctx.fillText(label, cx + 24, y + 1);
      ctx.textAlign = 'center';
    });
  }

  drawGameOverScreen(ctx, session) {
    const stats = session.finalStats || { score: session.score, wave: session.wave, kills: session.kills, bestCombo: session.bestCombo, bestScore: session.bestScore };
    ctx.save();
    ctx.fillStyle = 'rgba(5,3,13,0.7)';
    ctx.fillRect(ARENA.x, ARENA.y, ARENA.width, ARENA.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = `900 80px ${FONT}`;
    ctx.fillStyle = withAlpha(PALETTE.magenta, 0.35);
    ctx.fillText('GAME OVER', 640, 240);
    const overGradient = ctx.createLinearGradient(0, 200, 0, 282);
    overGradient.addColorStop(0, PALETTE.paper);
    overGradient.addColorStop(0.45, PALETTE.rose);
    overGradient.addColorStop(1, PALETTE.magenta);
    ctx.fillStyle = overGradient;
    ctx.fillText('GAME OVER', 640, 234);

    this.drawPanel(ctx, 340, 292, 600, 252, withAlpha(PALETTE.rose, 0.75));
    ctx.font = `800 18px ${FONT}`;
    ctx.fillStyle = PALETTE.lavender;
    ctx.fillText('FINAL SCORE', 640, 332);
    ctx.font = `900 88px ${FONT}`;
    const scoreGradient = ctx.createLinearGradient(0, 356, 0, 440);
    scoreGradient.addColorStop(0, PALETTE.paper);
    scoreGradient.addColorStop(0.4, PALETTE.gold);
    scoreGradient.addColorStop(1, PALETTE.amber);
    ctx.fillStyle = scoreGradient;
    ctx.fillText(formatScore(stats.score), 640, 398);

    // Three stat chips: wave reached, kills, best combo.
    const chips = [
      ['WAVE', String(stats.wave), PALETTE.mint],
      ['KILLS', String(stats.kills), PALETTE.cyan],
      ['BEST COMBO', `x${stats.bestCombo}`, PALETTE.gold],
    ];
    chips.forEach(([label, value, color], i) => {
      const cx = 472 + i * 168;
      ctx.beginPath();
      ctx.roundRect(cx - 74, 452, 148, 62, 10);
      ctx.fillStyle = 'rgba(18,8,38,0.85)';
      ctx.fill();
      ctx.strokeStyle = withAlpha(color, 0.7);
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.font = `800 13px ${FONT}`;
      ctx.fillStyle = PALETTE.lavender;
      ctx.fillText(label, cx, 470);
      ctx.font = `900 28px ${FONT}`;
      ctx.fillStyle = color;
      ctx.fillText(value, cx, 496);
    });

    ctx.font = `800 20px ${FONT}`;
    ctx.fillStyle = PALETTE.mint;
    ctx.fillText(stats.score >= stats.bestScore && stats.score > 0 ? 'NEW BEST!' : `BEST ${formatScore(stats.bestScore)}`, 640, 578);

    ctx.font = `900 28px ${FONT}`;
    ctx.fillStyle = withAlpha(PALETTE.paper, 0.3);
    ctx.fillText('PRESS R OR CLICK TO BLOOM AGAIN', 640, 628);
    ctx.fillStyle = PALETTE.paper;
    ctx.fillText('PRESS R OR CLICK TO BLOOM AGAIN', 640, 625);
    ctx.restore();
  }

  drawPauseScreen(ctx) {
    ctx.save();
    ctx.fillStyle = 'rgba(5,3,13,0.66)';
    ctx.fillRect(ARENA.x, ARENA.y, ARENA.width, ARENA.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    this.drawPanel(ctx, 440, 330, 400, 150, withAlpha(PALETTE.lavender, 0.7));
    ctx.font = `900 52px ${FONT}`;
    ctx.fillStyle = PALETTE.paper;
    ctx.fillText('PAUSED', 640, 386);
    ctx.font = `700 19px ${FONT}`;
    ctx.fillStyle = PALETTE.lavender;
    ctx.fillText('P or Esc to resume - M toggles sound', 640, 438);
    ctx.restore();
  }
}
