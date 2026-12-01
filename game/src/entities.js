// Entity factories. Every actor in the arena is a plain object built here:
// the player drone, the five void-pest kinds, bullets and powerups. Stats
// scale gently with the wave number so later waves stay dangerous.

import { PLAYER, POWERUP } from './config.js';

export const ENEMY_KINDS = ['chaser', 'splitter', 'weaver', 'shooter', 'mini', 'boss'];

export function createPlayer(x, y) {
  return {
    kind: 'player',
    x,
    y,
    vx: 0,
    vy: 0,
    radius: PLAYER.radius,
    aimAngle: -Math.PI / 2,
    fireTimer: 0,
    dashTimer: 0,
    dashCooldown: 0,
    dashDirX: 1,
    dashDirY: 0,
    invulnerable: 0,
    shield: false,
    spreadTimer: 0,
    petalSpin: 0,
    trailTimer: 0,
    alive: true,
  };
}

function baseEnemy(kind, x, y, wave) {
  return {
    kind,
    x,
    y,
    vx: 0,
    vy: 0,
    radius: 14,
    hp: 1,
    maxHp: 1,
    score: 100,
    speed: 120,
    age: 0,
    flash: 0,
    spin: 0,
    phase: 0, // set by the spawner from the seeded stream, never Math.random
    fireTimer: 1.5,
    touchDamage: 1,
    wave,
  };
}

export function createChaser(x, y, wave) {
  const enemy = baseEnemy('chaser', x, y, wave);
  enemy.radius = 14;
  enemy.hp = enemy.maxHp = 1 + Math.floor(wave / 6);
  enemy.speed = 128 + wave * 7;
  enemy.score = 100;
  return enemy;
}

export function createMini(x, y, wave, vx, vy) {
  const enemy = baseEnemy('mini', x, y, wave);
  enemy.radius = 9;
  enemy.hp = enemy.maxHp = 1;
  enemy.speed = 190 + wave * 6;
  enemy.score = 50;
  enemy.vx = vx;
  enemy.vy = vy;
  return enemy;
}

export function createSplitter(x, y, wave) {
  const enemy = baseEnemy('splitter', x, y, wave);
  enemy.radius = 21;
  enemy.hp = enemy.maxHp = 3 + Math.floor(wave / 4);
  enemy.speed = 82 + wave * 4;
  enemy.score = 150;
  return enemy;
}

export function createWeaver(x, y, wave) {
  const enemy = baseEnemy('weaver', x, y, wave);
  enemy.radius = 13;
  enemy.hp = enemy.maxHp = 2 + Math.floor(wave / 5);
  enemy.speed = 150 + wave * 6;
  enemy.score = 200;
  return enemy;
}

export function createShooter(x, y, wave) {
  const enemy = baseEnemy('shooter', x, y, wave);
  enemy.radius = 16;
  enemy.hp = enemy.maxHp = 3 + Math.floor(wave / 4);
  enemy.speed = 105 + wave * 4;
  enemy.score = 300;
  enemy.fireTimer = 1.2;
  enemy.preferredRange = 270;
  return enemy;
}

export function createBoss(x, y, wave) {
  const enemy = baseEnemy('boss', x, y, wave);
  enemy.radius = 62;
  enemy.hp = enemy.maxHp = 70 + wave * 14;
  enemy.speed = 46;
  enemy.score = 5000;
  enemy.fireTimer = 1.0;
  enemy.spiralAngle = 0;
  enemy.burstTimer = 2.2;
  enemy.minionTimer = 5.0;
  enemy.name = 'THE HOLLOW MOTHER';
  return enemy;
}

export function createEnemyOfKind(kind, x, y, wave) {
  switch (kind) {
    case 'splitter': return createSplitter(x, y, wave);
    case 'weaver': return createWeaver(x, y, wave);
    case 'shooter': return createShooter(x, y, wave);
    case 'boss': return createBoss(x, y, wave);
    case 'mini': return createMini(x, y, wave, 0, 0);
    default: return createChaser(x, y, wave);
  }
}

export function createBullet(x, y, angle, speed, fromPlayer) {
  return {
    x,
    y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    radius: fromPlayer ? PLAYER.bulletRadius : 6,
    fromPlayer,
    damage: 1,
    life: fromPlayer ? 1.1 : 4.5,
    angle,
  };
}

export const POWERUP_KINDS = ['spread', 'shield', 'bomb', 'life'];

export function createPowerup(x, y, kind, rng) {
  const angle = rng.angle();
  return {
    kind,
    x,
    y,
    vx: Math.cos(angle) * POWERUP.driftSpeed,
    vy: Math.sin(angle) * POWERUP.driftSpeed,
    radius: POWERUP.radius,
    age: 0,
    lifetime: POWERUP.lifetimeSeconds,
  };
}
