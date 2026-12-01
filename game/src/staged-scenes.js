// staged-scenes.js - deterministic tableaux for the entry screenshots.
// Each scene arranges real game entities (the same classes live play
// uses), steps the simulation a few fixed frames so bullets and sparks
// sit mid-flight, and leaves the session ready to render. Nothing here
// draws pixels: the renderer paints the scene exactly as it paints a
// real run, which is what makes the screenshots honest renders.

import { ARENA, PALETTE, TUNING } from './settings.js';
import { SeededRandom } from './rng.js';

function scriptedInput(session, aimX, aimY, firing = true) {
  return {
    mouse: { x: aimX, y: aimY, down: firing, rightDown: false },
    moveVector: () => ({ x: 0, y: 0 }),
    firing: () => firing,
    consumePress: () => false,
    consumeClick: () => false,
    endFrame: () => {},
  };
}

function step(session, frames, aimX, aimY) {
  const input = scriptedInput(session, aimX, aimY);
  for (let i = 0; i < frames; i += 1) {
    session.player.invulnerable = 999;
    session.update(1 / 60, input);
    session.player.invulnerable = 999;
  }
}

function seedBullets(session, fromX, fromY, angle, count, spacing = 26) {
  for (let i = 0; i < count; i += 1) {
    const back = i * spacing;
    session.playerBullets.push({
      x: fromX + Math.cos(angle) * back,
      y: fromY + Math.sin(angle) * back,
      vx: Math.cos(angle) * TUNING.bulletSpeed,
      vy: Math.sin(angle) * TUNING.bulletSpeed,
      life: TUNING.bulletLife,
    });
  }
}

function seedEnemyRing(session, cx, cy, radius, count, speed = 190) {
  for (let i = 0; i < count; i += 1) {
    const angle = (i * Math.PI * 2) / count + 0.3;
    session.enemyBullets.push({
      x: cx + Math.cos(angle) * radius,
      y: cy + Math.sin(angle) * radius,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: 6,
      grazed: false,
    });
  }
}

function stageCover(session) {
  session.rng.reseed(20261202);
  session.startRun();
  session.beginWave(4);
  session.score = 28400;
  session.lives = 3;
  session.kills = 41;
  session.comboStep = 12;
  session.comboTimer = 2.6;
  session.bannerTimer = 0;
  session.player.x = 545;
  session.player.y = 505;
  session.player.shielded = true;
  session.player.spreadUntil = session.now + 7;
  session.director.queue = [];

  const cast = [
    ['drifter', 150, 210], ['weaver', 330, 180], ['splitter', 1095, 255],
    ['lancer', 860, 190], ['drifter', 1180, 430], ['weaver', 1120, 640],
    ['splitter', 250, 660], ['drifter', 430, 300], ['weaver', 700, 260],
    ['lancer', 980, 520], ['drifter', 180, 470], ['splitter', 760, 660],
    ['weaver', 620, 150], ['drifter', 920, 350], ['mite', 480, 620],
    ['mite', 1080, 300], ['lancer', 300, 540], ['drifter', 640, 420],
    ['weaver', 1060, 720], ['drifter', 125, 605], ['mite', 1190, 175],
    ['weaver', 880, 725], ['drifter', 1150, 565],
  ];
  for (const [kind, x, y] of cast) session.fleet.spawn(kind, x, y, 1.15);
  session.fleet.enemies[3].state = 'telegraph';
  session.fleet.enemies[3].stateTimer = 0.5;
  session.fleet.enemies[3].dashAngle = Math.atan2(session.player.y - 190, session.player.x - 860);

  session.drops.place('spread', 760, 470);
  session.drops.place('aegis', 205, 330);

  seedBullets(session, 585, 465, -0.72, 5);
  seedBullets(session, 570, 480, -0.72 + 0.16, 4);
  seedBullets(session, 560, 488, -0.72 - 0.16, 4);
  seedEnemyRing(session, 920, 350, 64, 10, 120);

  session.particles.burst(430, 300, PALETTE.magenta, 26, 300, 3.4);
  session.particles.burst(760, 660, PALETTE.amber, 22, 280, 3.2);
  session.particles.burst(1080, 300, PALETTE.rose, 18, 260, 3);
  session.particles.ring(430, 300, PALETTE.rose, 58);
  session.particles.popup(430, 262, '+600 RISK', PALETTE.amber, 1.05);
  session.particles.popup(975, 250, '+1200', PALETTE.gold, 1);
  session.particles.popup(250, 612, '+500', PALETTE.gold, 0.95);
  session.particles.popup(920, 300, '+900', PALETTE.gold, 0.95);

  step(session, 14, 920, 300);
  session.bannerTimer = 0;
  session.player.invulnerable = 0;
  for (const enemy of session.fleet.enemies) enemy.flash = 0;
}

function stageBoss(session) {
  session.rng.reseed(20261203);
  session.startRun();
  session.beginWave(5);
  session.score = 26300;
  session.lives = 3;
  session.kills = 52;
  session.comboStep = 8;
  session.comboTimer = 2.9;
  session.bannerTimer = 0;
  session.player.x = 560;
  session.player.y = 590;
  session.player.spreadUntil = session.now + 6;
  session.boss.x = 660;
  session.boss.y = 335;
  session.boss.hp = Math.round(session.boss.maxHp * 0.62);
  session.boss.burstTimer = 99;
  session.boss.summonTimer = 99;

  const cast = [
    ['drifter', 1010, 230], ['weaver', 1090, 470], ['drifter', 220, 560],
    ['weaver', 250, 270], ['splitter', 170, 410], ['drifter', 920, 640],
    ['weaver', 800, 520], ['lancer', 1140, 650], ['drifter', 420, 210],
    ['drifter', 430, 695], ['weaver', 345, 705], ['mite', 985, 565],
  ];
  for (const [kind, x, y] of cast) session.fleet.spawn(kind, x, y, 1.2);

  seedEnemyRing(session, 660, 335, 128, 20, 130);
  seedEnemyRing(session, 660, 335, 155, 14, 110);
  seedBullets(session, 575, 545, -1.25, 5);
  seedBullets(session, 560, 552, -1.25 + 0.16, 4);
  seedBullets(session, 545, 558, -1.25 - 0.16, 4);

  session.particles.burst(660, 335, PALETTE.amber, 20, 240, 3.2);
  session.particles.popup(660, 228, '+500 RISK', PALETTE.amber, 1);
  session.particles.popup(1010, 196, '+300', PALETTE.gold, 0.9);

  step(session, 12, 660, 335);
  session.bannerTimer = 0;
  session.player.invulnerable = 0;
  session.boss.burstTimer = 99;
  session.boss.summonTimer = 99;
  // The staged volley lands hits during the step; clear the hit-flash so
  // the boss renders in her own magenta, not the white impact frame.
  session.boss.flash = 0;
  for (const enemy of session.fleet.enemies) enemy.flash = 0;
}

function stageStart(session) {
  session.rng.reseed(20261204);
  session.state = 'start';
  session.score = 0;
  session.lives = TUNING.startLives;
  session.wave = 1;
  session.player.reset();
  session.player.x = 640;
  session.player.y = 700;
  session.fleet.enemies = [];
  session.boss.active = false;
  const cast = [
    ['drifter', 170, 210], ['weaver', 1110, 210], ['splitter', 150, 660],
    ['lancer', 1130, 650], ['weaver', 330, 170], ['drifter', 960, 170],
  ];
  for (const [kind, x, y] of cast) session.fleet.spawn(kind, x, y, 1);
  session.particles.burst(640, 700, PALETTE.mint, 16, 180, 2.6);
  session.particles.ring(640, 700, PALETTE.cyan, 52);
}

function stageGameOver(session) {
  session.rng.reseed(20261205);
  session.startRun();
  session.beginWave(7);
  session.director.queue = [];
  session.score = 47250;
  session.kills = 86;
  session.comboStep = 16;
  session.bestCombo = 5;
  session.lives = 0;
  session.player.x = 640;
  session.player.y = 430;
  const cast = [
    ['drifter', 210, 240], ['weaver', 1070, 250], ['splitter', 240, 640],
    ['lancer', 1040, 630], ['drifter', 850, 180], ['weaver', 420, 190],
  ];
  for (const [kind, x, y] of cast) session.fleet.spawn(kind, x, y, 1.1);
  session.endRun();
  session.particles.burst(640, 430, PALETTE.gold, 30, 320, 3.6);
  session.particles.ring(640, 430, PALETTE.magenta, 110);
  // Let the death burst burn out before the render so no spark or ring
  // crosses the final-score text; a few embers may remain at the edges.
  const idle = scriptedInput(session, 640, 300, false);
  for (let i = 0; i < 46; i += 1) session.update(1 / 60, idle);
}

export function stageScene(session, name) {
  if (name === 'cover') stageCover(session);
  else if (name === 'boss') stageBoss(session);
  else if (name === 'start') stageStart(session);
  else if (name === 'gameover') stageGameOver(session);
  else return false;
  return true;
}

export function sceneRng() {
  return new SeededRandom(424242);
}
