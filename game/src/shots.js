// Staged screenshot scenes. With ?shot=<name>&seed=<n> the game builds a
// deterministic moment — real simulation with an autopilot at the controls,
// never a mock-up — then freezes it and raises window.__shotReady so the
// screenshot tool can capture the frame. The four scenes are the cover
// action shot, the boss fight, the title screen and the game-over panel.

import { createEnemyOfKind, createPowerup, createBullet } from './entities.js';
import { angleTo } from './random.js';

const STEP = 1 / 60;

// A simple pilot: aim at the nearest pest with a little lead, hold a
// fighting distance, strafe, and keep the trigger down.
function autopilotControl(world, t, dashAt = -1) {
  const player = world.player;
  let nearest = null;
  let nearestDist = Infinity;
  for (const enemy of world.enemies) {
    const d = Math.hypot(enemy.x - player.x, enemy.y - player.y);
    if (d < nearestDist) {
      nearestDist = d;
      nearest = enemy;
    }
  }
  let aimX = player.x + 200;
  let aimY = player.y;
  let moveX = Math.cos(t * 0.9) * 0.4;
  let moveY = Math.sin(t * 0.9) * 0.4;
  if (nearest) {
    const lead = nearestDist / 780;
    aimX = nearest.x + nearest.vx * lead;
    aimY = nearest.y + nearest.vy * lead;
    const away = angleTo(nearest.x, nearest.y, player.x, player.y);
    const radial = nearestDist < 185 ? 1 : nearestDist > 300 ? -0.55 : 0;
    const strafe = Math.sin(t * 1.9) * 0.75;
    moveX = Math.cos(away) * radial + Math.cos(away + Math.PI / 2) * strafe;
    moveY = Math.sin(away) * radial + Math.sin(away + Math.PI / 2) * strafe;
    const length = Math.hypot(moveX, moveY) || 1;
    moveX /= length;
    moveY /= length;
  }
  return {
    moveX,
    moveY,
    aimX,
    aimY,
    firing: true,
    dashPressed: dashAt >= 0 && Math.abs(t - dashAt) < STEP / 2,
  };
}

function simulate(world, seconds, controlAt) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i++) {
    world.update(STEP, controlAt(world, i * STEP));
  }
}

function placeEnemy(world, kind, x, y) {
  const enemy = createEnemyOfKind(kind, x, y, world.wave);
  enemy.phase = world.rng.angle();
  world.enemies.push(enemy);
  return enemy;
}

// Freeze on a frame where blinking prompts are in their visible phase.
function freeze(world) {
  const phase = Math.floor(world.time * 1.8);
  if (phase % 2 === 1) world.time += 0.56;
  world.shake = 0; // a still capture, not a mid-shake smear
  world.frozen = true;
}

function stageAction(world) {
  world.startRun();
  world.beginWave(4);
  world.score = 18750;
  world.comboCount = 15;
  world.comboMultiplier = 3;
  world.comboTimer = 3;
  world.hintTimer = 0;
  world.player.x = 520;
  world.player.y = 420;
  world.player.spreadTimer = 9;
  world.player.shield = true;

  placeEnemy(world, 'chaser', 300, 215);
  placeEnemy(world, 'chaser', 985, 235);
  placeEnemy(world, 'chaser', 420, 565);
  placeEnemy(world, 'chaser', 905, 545);
  placeEnemy(world, 'chaser', 640, 165);
  placeEnemy(world, 'splitter', 235, 405);
  placeEnemy(world, 'splitter', 1045, 420);
  placeEnemy(world, 'weaver', 515, 195);
  placeEnemy(world, 'weaver', 790, 605);
  placeEnemy(world, 'shooter', 175, 185);
  placeEnemy(world, 'shooter', 1105, 300);
  world.powerups.push(createPowerup(820, 330, 'bomb', world.rng));

  simulate(world, 2.4, (w, t) => autopilotControl(w, t, 1.0));

  // Re-center the drone and refill the field so the cover frame is crowded:
  // wave 4 at its peak, not its tail.
  world.player.x = 500;
  world.player.y = 430;
  world.player.vx = 0;
  world.player.vy = 0;
  const refills = [
    ['chaser', 780, 290], ['weaver', 900, 480], ['chaser', 290, 290],
    ['splitter', 1020, 260], ['weaver', 650, 590], ['shooter', 210, 470],
    ['chaser', 1080, 600], ['weaver', 350, 180], ['chaser', 860, 360],
    ['weaver', 700, 300], ['splitter', 960, 620], ['chaser', 430, 300],
    ['shooter', 760, 180], ['weaver', 560, 640], ['chaser', 1150, 400],
    ['splitter', 250, 600],
  ];
  let refillIndex = 0;
  while (world.enemies.length < 18 && refillIndex < refills.length) {
    const [kind, x, y] = refills[refillIndex];
    placeEnemy(world, kind, x, y);
    refillIndex++;
  }

  // Pop two pests at opposite ends of the arena so fresh explosions and
  // their score popups hang in the air without overlapping each other.
  const nearestTo = (x, y) => [...world.enemies].sort((a, b) =>
    Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
  const leftVictim = nearestTo(320, 310);
  if (leftVictim) world.killEnemy(leftVictim, true);
  const rightVictim = nearestTo(1000, 520);
  if (rightVictim) world.killEnemy(rightVictim, true);
  const midVictim = nearestTo(660, 580);
  if (midVictim) world.killEnemy(midVictim, true);
  world.powerups.push(createPowerup(660, 240, 'life', world.rng));
  simulate(world, 0.25, (w, t) => autopilotControl(w, t));

  // Three late arrivals at the quiet edges, already turned toward the drone.
  for (const [kind, x, y] of [['chaser', 185, 300], ['weaver', 1145, 475], ['chaser', 705, 635]]) {
    const enemy = placeEnemy(world, kind, x, y);
    enemy.spin = angleTo(x, y, world.player.x, world.player.y);
  }

  world.lives = 3;
  world.player.alive = true;
  world.player.invulnerable = 0;
  world.comboCount = 17;
  world.comboMultiplier = 3;
  world.comboTimer = 2.6;
  world.hintTimer = 0;
  freeze(world);
}

function stageBoss(world) {
  world.startRun();
  world.beginWave(5);
  world.score = 26300;
  world.comboCount = 8;
  world.comboMultiplier = 2;
  world.comboTimer = 3;
  world.hintTimer = 0;
  world.player.x = 480;
  world.player.y = 520;
  world.player.spreadTimer = 8;

  simulate(world, 3.0, (w, t) => autopilotControl(w, t, 1.6));

  // Refill the minions and finish on a frame where the drone is pouring
  // spread fire into the boss.
  placeEnemy(world, 'chaser', 240, 560);
  placeEnemy(world, 'weaver', 1080, 520);
  placeEnemy(world, 'chaser', 1060, 190);
  placeEnemy(world, 'splitter', 180, 240);
  placeEnemy(world, 'weaver', 920, 620);
  placeEnemy(world, 'chaser', 880, 330);
  placeEnemy(world, 'weaver', 980, 430);
  placeEnemy(world, 'shooter', 1140, 560);
  placeEnemy(world, 'chaser', 760, 620);
  world.player.x = 470;
  world.player.y = 500;
  world.player.vx = 0;
  world.player.vy = 0;
  if (world.boss) {
    const boss = world.boss;
    simulate(world, 0.35, () => ({
      moveX: 0.15,
      moveY: -0.1,
      aimX: boss.x,
      aimY: boss.y,
      firing: true,
      dashPressed: false,
    }));
    boss.hp = Math.round(boss.maxHp * 0.62);
    boss.flash = 0; // freeze on the crimson crown, not the white hit-flash
    // Make sure a full spiral curtain is visibly in flight on every side:
    // two complete rings around the boss, whatever the simulation left.
    for (let i = 0; i < 20; i++) {
      const angle = (i / 20) * Math.PI * 2 + 0.4;
      world.bullets.push(createBullet(boss.x + Math.cos(angle) * 112, boss.y + Math.sin(angle) * 112, angle, 172, false));
    }
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2 + 0.9;
      world.bullets.push(createBullet(boss.x + Math.cos(angle) * 68, boss.y + Math.sin(angle) * 68, angle, 148, false));
    }
  }

  world.lives = 3;
  world.player.alive = true;
  world.player.invulnerable = 0;
  world.comboCount = 9;
  world.comboMultiplier = 2;
  world.comboTimer = 2.6;
  world.hintTimer = 0;
  freeze(world);
}

function stageStart(world) {
  world.setupStartScene();
  world.best = 61400;
  simulate(world, 1.4, () => ({ moveX: 0, moveY: 0, aimX: 640, aimY: 300, firing: false, dashPressed: false }));
  freeze(world);
}

function stageGameOver(world) {
  world.startRun();
  world.beginWave(6);
  world.score = 48250;
  world.best = 61400;
  world.stats.kills = 137;
  world.stats.wavesCleared = 5;
  world.player.x = 640;
  world.player.y = 430;
  world.player.invulnerable = 5;

  placeEnemy(world, 'chaser', 300, 240);
  placeEnemy(world, 'weaver', 980, 230);
  placeEnemy(world, 'splitter', 240, 520);
  placeEnemy(world, 'shooter', 1050, 500);
  placeEnemy(world, 'chaser', 520, 180);
  placeEnemy(world, 'weaver', 800, 600);
  placeEnemy(world, 'chaser', 640, 620);

  simulate(world, 0.7, () => ({ moveX: 0, moveY: 0, aimX: 900, aimY: 300, firing: false, dashPressed: false }));

  world.bannerTimer = 0;
  world.lives = 1;
  world.player.invulnerable = 0;
  world.damagePlayer();
  // Let the death shockwave finish expanding so the panel sits clean.
  simulate(world, 0.78, () => ({ moveX: 0, moveY: 0, aimX: 900, aimY: 300, firing: false, dashPressed: false }));
  freeze(world);
}

export function stageShot(world, name) {
  if (name === 'action') stageAction(world);
  else if (name === 'boss') stageBoss(world);
  else if (name === 'gameover') stageGameOver(world);
  else stageStart(world);
}
