// The world: game state, the fixed-step update, collisions, scoring and
// wave flow. Rendering reads this state but never mutates it. The update
// takes a control object (from live input or the screenshot autopilot), so
// the exact same simulation drives play and the staged screenshots.

import { ARENA, PLAYER, COMBO, POWERUP, COLORS } from './config.js';
import { createRng, clamp, angleTo, distanceSquared } from './random.js';
import { createPlayer, createBullet, createPowerup, createMini } from './entities.js';
import { ParticleSystem } from './particles.js';
import { SpawnDirector, isBossWave } from './waves.js';
import { SoundBank } from './audio.js';

const ENEMY_COLORS = {
  chaser: COLORS.chaser,
  splitter: COLORS.splitter,
  weaver: COLORS.weaver,
  shooter: COLORS.shooter,
  mini: COLORS.splitter,
  boss: COLORS.boss,
};

export function loadBestScore() {
  try {
    return Number(localStorage.getItem('voidbloom-best')) || 0;
  } catch (err) {
    return 0;
  }
}

export function saveBestScore(value) {
  try {
    localStorage.setItem('voidbloom-best', String(Math.floor(value)));
  } catch (err) {
    // Storage can be unavailable (private mode, file origins); the best
    // score simply stays session-local then.
  }
}

export class World {
  constructor(seed) {
    this.rng = createRng(seed);
    this.audio = new SoundBank();
    this.particles = new ParticleSystem(this.rng);
    this.director = new SpawnDirector(this.rng);
    this.state = 'start'; // start | playing | paused | gameover
    this.time = 0;
    this.best = loadBestScore();
    this.stars = this.buildStarfield();
    this.nebulae = this.buildNebulae();
    this.resetRun();
    this.setupStartScene();
  }

  buildStarfield() {
    const stars = [];
    for (let layer = 0; layer < 3; layer++) {
      const count = 70 - layer * 16;
      for (let i = 0; i < count; i++) {
        stars.push({
          x: this.rng.range(0, 1280),
          y: this.rng.range(0, 720),
          size: 0.8 + layer * 0.7,
          layer,
          twinkle: this.rng.range(0, Math.PI * 2),
        });
      }
    }
    return stars;
  }

  buildNebulae() {
    const tints = ['#2a1660', '#123a5e', '#4a1450', '#0d3b3a'];
    const nebulae = [];
    for (let i = 0; i < 6; i++) {
      nebulae.push({
        x: this.rng.range(80, 1200),
        y: this.rng.range(80, 640),
        radius: this.rng.range(140, 300),
        color: tints[i % tints.length],
      });
    }
    return nebulae;
  }

  resetRun() {
    this.player = createPlayer(640, 420);
    this.enemies = [];
    this.bullets = [];
    this.powerups = [];
    this.boss = null;
    this.score = 0;
    this.lives = PLAYER.startLives;
    this.wave = 1;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.comboMultiplier = 1;
    this.shake = 0;
    this.bannerText = '';
    this.bannerTimer = 0;
    this.waveClearTimer = 0;
    this.hintTimer = 7;
    this.stats = { kills: 0, shotsFired: 0, timeAlive: 0, wavesCleared: 0 };
    this.particles.clear();
  }

  // The start screen shows the drone idling in a quiet arena with a few
  // pests drifting at the edges — a living backdrop behind the title.
  setupStartScene() {
    this.resetRun();
    this.state = 'start';
    // The drone idles left of the title panel so the hero is visible.
    this.player.x = 225;
    this.player.y = 415;
    this.player.aimAngle = -0.25;
    const drifters = [
      ['chaser', 150, 170], ['weaver', 1130, 180], ['splitter', 200, 600],
      ['shooter', 1090, 590], ['chaser', 150, 330], ['weaver', 420, 620],
    ];
    for (const [kind, x, y] of drifters) {
      const enemy = { kind, x, y, vx: 0, vy: 0, radius: kind === 'splitter' ? 21 : 14, hp: 99, maxHp: 99, score: 0, speed: 0, age: this.rng.range(0, 6), flash: 0, spin: 0, phase: this.rng.angle(), fireTimer: 99, wave: 1, decorative: true };
      this.enemies.push(enemy);
    }
  }

  startRun() {
    this.resetRun();
    this.state = 'playing';
    this.beginWave(1);
  }

  beginWave(wave) {
    this.wave = wave;
    this.director.startWave(wave);
    this.bannerText = isBossWave(wave) ? 'WAVE ' + wave + ' — BOSS' : 'WAVE ' + wave;
    this.bannerTimer = 1.9;
    this.waveClearTimer = 0;
    this.audio.waveStart();
  }

  togglePause() {
    if (this.state === 'playing') this.state = 'paused';
    else if (this.state === 'paused') this.state = 'playing';
  }

  addShake(amount) {
    this.shake = Math.min(1, this.shake + amount);
  }

  // ---- main update -------------------------------------------------------

  update(dt, control) {
    this.time += dt;
    this.shake = Math.max(0, this.shake - dt * 1.7);
    if (this.bannerTimer > 0) this.bannerTimer -= dt;

    if (this.state === 'start') {
      this.updateStartScene(dt);
      this.particles.update(dt);
      return;
    }
    if (this.state !== 'playing') {
      this.particles.update(dt);
      return;
    }

    this.stats.timeAlive += dt;
    if (this.hintTimer > 0) this.hintTimer -= dt;
    this.updateCombo(dt);
    this.updatePlayer(dt, control);
    this.director.update(dt, this);
    this.updateEnemies(dt);
    this.updateBullets(dt);
    this.updatePowerups(dt);
    this.resolveCollisions();
    this.particles.update(dt);
    this.checkWaveClear(dt);
  }

  updateStartScene(dt) {
    this.player.petalSpin += dt * 1.4;
    this.player.y = 415 + Math.sin(this.time * 1.6) * 8;
    for (const enemy of this.enemies) {
      enemy.age += dt;
      enemy.spin += dt * 0.7;
      enemy.x += Math.cos(enemy.phase + this.time * 0.3) * 12 * dt;
      enemy.y += Math.sin(enemy.phase * 1.7 + this.time * 0.4) * 12 * dt;
    }
    if (this.rng.chance(dt * 2.2)) {
      this.particles.trailPuff(this.rng.range(60, 1220), this.rng.range(120, 680), '#5ff2c8');
    }
  }

  updateCombo(dt) {
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.comboCount = 0;
        this.comboMultiplier = 1;
      }
    }
  }

  registerKill() {
    this.comboCount += 1;
    this.comboTimer = COMBO.windowSeconds;
    const tier = 1 + Math.floor(this.comboCount / COMBO.killsPerTier);
    this.comboMultiplier = Math.min(COMBO.maxMultiplier, tier);
  }

  updatePlayer(dt, control) {
    const player = this.player;
    if (!player.alive) return;
    player.petalSpin += dt * (control.firing ? 9 : 3.2);
    player.aimAngle = angleTo(player.x, player.y, control.aimX, control.aimY);
    if (player.invulnerable > 0) player.invulnerable -= dt;
    if (player.spreadTimer > 0) player.spreadTimer -= dt;
    if (player.dashCooldown > 0) player.dashCooldown -= dt;

    if (control.dashPressed && player.dashCooldown <= 0 && player.dashTimer <= 0) {
      player.dashTimer = PLAYER.dashSeconds;
      player.dashCooldown = PLAYER.dashCooldown;
      const moving = Math.hypot(control.moveX, control.moveY) > 0.1;
      player.dashDirX = moving ? control.moveX : Math.cos(player.aimAngle);
      player.dashDirY = moving ? control.moveY : Math.sin(player.aimAngle);
      this.audio.dash();
      this.particles.ring(player.x, player.y, COLORS.playerCore, 34, 0.3, 3);
    }

    if (player.dashTimer > 0) {
      player.dashTimer -= dt;
      player.vx = player.dashDirX * PLAYER.dashSpeed;
      player.vy = player.dashDirY * PLAYER.dashSpeed;
    } else {
      player.vx += control.moveX * PLAYER.accel * dt;
      player.vy += control.moveY * PLAYER.accel * dt;
      const damping = Math.max(0, 1 - 7.5 * dt);
      if (Math.abs(control.moveX) < 0.05) player.vx *= damping;
      if (Math.abs(control.moveY) < 0.05) player.vy *= damping;
      const speed = Math.hypot(player.vx, player.vy);
      if (speed > PLAYER.speed) {
        player.vx = (player.vx / speed) * PLAYER.speed;
        player.vy = (player.vy / speed) * PLAYER.speed;
      }
    }

    player.x = clamp(player.x + player.vx * dt, ARENA.left + player.radius, ARENA.right - player.radius);
    player.y = clamp(player.y + player.vy * dt, ARENA.top + player.radius, ARENA.bottom - player.radius);

    player.trailTimer -= dt;
    if (player.trailTimer <= 0 && (Math.abs(player.vx) > 30 || Math.abs(player.vy) > 30)) {
      player.trailTimer = 0.024;
      this.particles.trailPuff(player.x - player.vx * 0.03, player.y - player.vy * 0.03, player.dashTimer > 0 ? COLORS.playerPetal : COLORS.playerCore);
    }

    player.fireTimer -= dt;
    if (control.firing && player.fireTimer <= 0) {
      player.fireTimer = PLAYER.fireInterval;
      this.firePlayerBullets();
    }
  }

  firePlayerBullets() {
    const player = this.player;
    const muzzleX = player.x + Math.cos(player.aimAngle) * 20;
    const muzzleY = player.y + Math.sin(player.aimAngle) * 20;
    const spread = player.spreadTimer > 0;
    const angles = spread
      ? [-0.24, -0.12, 0, 0.12, 0.24]
      : [this.rng.range(-0.012, 0.012)];
    for (const offset of angles) {
      this.bullets.push(createBullet(muzzleX, muzzleY, player.aimAngle + offset, PLAYER.bulletSpeed, true));
      this.stats.shotsFired += 1;
    }
    this.particles.sparks(muzzleX, muzzleY, COLORS.playerBullet, 2);
    this.audio.shoot();
  }

  updateEnemies(dt) {
    const player = this.player;
    for (const enemy of this.enemies) {
      enemy.age += dt;
      if (enemy.flash > 0) enemy.flash -= dt;
      const toPlayer = angleTo(enemy.x, enemy.y, player.x, player.y);
      const distToPlayer = Math.hypot(player.x - enemy.x, player.y - enemy.y);

      if (enemy.kind === 'chaser' || enemy.kind === 'mini') {
        enemy.vx += Math.cos(toPlayer) * enemy.speed * 3.2 * dt;
        enemy.vy += Math.sin(toPlayer) * enemy.speed * 3.2 * dt;
        const speed = Math.hypot(enemy.vx, enemy.vy);
        if (speed > enemy.speed) {
          enemy.vx = (enemy.vx / speed) * enemy.speed;
          enemy.vy = (enemy.vy / speed) * enemy.speed;
        }
        enemy.spin = toPlayer;
      } else if (enemy.kind === 'splitter') {
        enemy.vx = Math.cos(toPlayer) * enemy.speed;
        enemy.vy = Math.sin(toPlayer) * enemy.speed;
        enemy.spin += dt * 0.9;
      } else if (enemy.kind === 'weaver') {
        const weave = Math.sin(enemy.age * 4.4 + enemy.phase) * 0.85;
        const heading = toPlayer + weave;
        enemy.vx = Math.cos(heading) * enemy.speed;
        enemy.vy = Math.sin(heading) * enemy.speed;
        enemy.spin += dt * 2.4;
      } else if (enemy.kind === 'shooter') {
        const rangeError = distToPlayer - enemy.preferredRange;
        const radial = clamp(rangeError / 90, -1, 1);
        const strafe = Math.sin(enemy.age * 1.3 + enemy.phase) * 0.55;
        enemy.vx = (Math.cos(toPlayer) * radial + Math.cos(toPlayer + Math.PI / 2) * strafe) * enemy.speed;
        enemy.vy = (Math.sin(toPlayer) * radial + Math.sin(toPlayer + Math.PI / 2) * strafe) * enemy.speed;
        enemy.spin = toPlayer;
        enemy.fireTimer -= dt;
        if (enemy.fireTimer <= 0 && distToPlayer < 560) {
          enemy.fireTimer = this.rng.range(1.9, 2.6);
          const lead = 0.22;
          const aim = angleTo(enemy.x, enemy.y, player.x + player.vx * lead, player.y + player.vy * lead);
          this.bullets.push(createBullet(enemy.x, enemy.y, aim, 285, false));
          this.particles.sparks(enemy.x, enemy.y, COLORS.enemyBullet, 3);
        }
      } else if (enemy.kind === 'boss') {
        this.updateBoss(enemy, dt, toPlayer, distToPlayer);
      }

      enemy.x = clamp(enemy.x + enemy.vx * dt, ARENA.left + enemy.radius * 0.5, ARENA.right - enemy.radius * 0.5);
      enemy.y = clamp(enemy.y + enemy.vy * dt, ARENA.top + enemy.radius * 0.5, ARENA.bottom - enemy.radius * 0.5);
    }
    this.separateEnemies();
  }

  updateBoss(boss, dt, toPlayer, distToPlayer) {
    // The Hollow Mother drifts toward a point above the player, sweeping
    // slow spiral curtains and aimed volleys.
    const anchorX = clamp(this.player.x, ARENA.left + 140, ARENA.right - 140);
    const anchorY = ARENA.top + 150 + Math.sin(boss.age * 0.5) * 40;
    boss.vx = clamp((anchorX - boss.x) * 0.55, -boss.speed, boss.speed);
    boss.vy = clamp((anchorY - boss.y) * 0.55, -boss.speed, boss.speed);
    boss.spin += dt * 0.45;
    boss.spiralAngle += dt * 1.9;

    boss.fireTimer -= dt;
    if (boss.fireTimer <= 0) {
      boss.fireTimer = 0.34;
      for (let arm = 0; arm < 3; arm++) {
        const angle = boss.spiralAngle + (arm * Math.PI * 2) / 3;
        this.bullets.push(createBullet(boss.x, boss.y, angle, 185, false));
      }
    }
    boss.burstTimer -= dt;
    if (boss.burstTimer <= 0 && distToPlayer < 720) {
      boss.burstTimer = 2.4;
      for (let i = -2; i <= 2; i++) {
        this.bullets.push(createBullet(boss.x, boss.y, toPlayer + i * 0.13, 320, false));
      }
      this.particles.ring(boss.x, boss.y, COLORS.boss, 80, 0.35, 3);
    }
  }

  separateEnemies() {
    const list = this.enemies;
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i];
        const b = list[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const minDist = (a.radius + b.radius) * 0.82;
        const distSq = dx * dx + dy * dy;
        if (distSq > 0.01 && distSq < minDist * minDist) {
          const dist = Math.sqrt(distSq);
          const push = ((minDist - dist) / dist) * 0.32;
          a.x -= dx * push;
          a.y -= dy * push;
          b.x += dx * push;
          b.y += dy * push;
        }
      }
    }
  }

  updateBullets(dt) {
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const bullet = this.bullets[i];
      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;
      bullet.life -= dt;
      if (bullet.life <= 0 || bullet.x < ARENA.left - 12 || bullet.x > ARENA.right + 12 || bullet.y < ARENA.top - 12 || bullet.y > ARENA.bottom + 12) {
        this.bullets.splice(i, 1);
      }
    }
  }

  updatePowerups(dt) {
    const player = this.player;
    for (let i = this.powerups.length - 1; i >= 0; i--) {
      const powerup = this.powerups[i];
      powerup.age += dt;
      // Gentle magnet: nearby orbs drift toward the drone.
      const distSq = distanceSquared(powerup.x, powerup.y, player.x, player.y);
      if (distSq < 130 * 130) {
        const angle = angleTo(powerup.x, powerup.y, player.x, player.y);
        powerup.vx += Math.cos(angle) * 340 * dt;
        powerup.vy += Math.sin(angle) * 340 * dt;
      }
      powerup.vx *= Math.max(0, 1 - 1.6 * dt);
      powerup.vy *= Math.max(0, 1 - 1.6 * dt);
      powerup.x = clamp(powerup.x + powerup.vx * dt, ARENA.left + 16, ARENA.right - 16);
      powerup.y = clamp(powerup.y + powerup.vy * dt, ARENA.top + 16, ARENA.bottom - 16);
      if (powerup.age > powerup.lifetime) this.powerups.splice(i, 1);
    }
  }

  // ---- collisions & damage ----------------------------------------------

  resolveCollisions() {
    const player = this.player;

    // Player bullets vs enemies.
    for (let bi = this.bullets.length - 1; bi >= 0; bi--) {
      const bullet = this.bullets[bi];
      if (!bullet.fromPlayer) continue;
      for (let ei = this.enemies.length - 1; ei >= 0; ei--) {
        const enemy = this.enemies[ei];
        const reach = enemy.radius + bullet.radius;
        if (distanceSquared(bullet.x, bullet.y, enemy.x, enemy.y) <= reach * reach) {
          this.bullets.splice(bi, 1);
          this.damageEnemy(enemy, bullet.damage, bullet.angle);
          break;
        }
      }
    }

    // Enemy bullets vs player.
    for (let bi = this.bullets.length - 1; bi >= 0; bi--) {
      const bullet = this.bullets[bi];
      if (bullet.fromPlayer) continue;
      const reach = player.radius + bullet.radius - 2;
      if (player.alive && distanceSquared(bullet.x, bullet.y, player.x, player.y) <= reach * reach) {
        this.bullets.splice(bi, 1);
        this.damagePlayer();
      }
    }

    // Enemies touching the player.
    if (player.alive) {
      for (const enemy of this.enemies) {
        const reach = enemy.radius + player.radius - 3;
        if (distanceSquared(enemy.x, enemy.y, player.x, player.y) <= reach * reach) {
          this.damagePlayer();
          // The pest that lands a hit burns itself out, so one touch costs
          // exactly one life and the reason for the death stays readable.
          if (enemy.kind !== 'boss') this.killEnemy(enemy, false);
          break;
        }
      }
    }

    // Powerup pickup.
    for (let i = this.powerups.length - 1; i >= 0; i--) {
      const powerup = this.powerups[i];
      const reach = powerup.radius + player.radius + 4;
      if (player.alive && distanceSquared(powerup.x, powerup.y, player.x, player.y) <= reach * reach) {
        this.powerups.splice(i, 1);
        this.applyPowerup(powerup);
      }
    }
  }

  damageEnemy(enemy, amount, fromAngle) {
    enemy.hp -= amount;
    enemy.flash = 0.09;
    this.particles.sparks(enemy.x, enemy.y, ENEMY_COLORS[enemy.kind], 4);
    if (enemy.kind !== 'boss') {
      enemy.vx += Math.cos(fromAngle) * 90;
      enemy.vy += Math.sin(fromAngle) * 90;
    }
    if (enemy.hp <= 0) {
      this.killEnemy(enemy, true);
    } else {
      this.audio.enemyHit();
    }
  }

  killEnemy(enemy, awardScore) {
    const index = this.enemies.indexOf(enemy);
    if (index < 0) return;
    this.enemies.splice(index, 1);
    const color = ENEMY_COLORS[enemy.kind];
    const big = enemy.kind === 'boss' || enemy.kind === 'splitter';
    this.particles.burst(enemy.x, enemy.y, color, big ? 46 : 20, big ? 330 : 260, 0.55, 3.4);
    this.particles.burst(enemy.x, enemy.y, '#ffffff', 6, 180, 0.25, 2);
    this.particles.ring(enemy.x, enemy.y, color, big ? 90 : 42, 0.4, 3);
    this.audio.explosion(big);
    this.addShake(enemy.kind === 'boss' ? 0.85 : 0.16);

    if (awardScore) {
      this.registerKill();
      const gained = enemy.score * this.comboMultiplier;
      this.score += gained;
      this.stats.kills += 1;
      this.particles.floatText(enemy.x, enemy.y - 16, '+' + gained, this.comboMultiplier > 1 ? COLORS.comboAmber : COLORS.textMain, this.comboMultiplier > 2 ? 23 : 18);
      this.maybeDropPowerup(enemy);
    }

    if (enemy.kind === 'splitter') {
      for (let i = 0; i < 3; i++) {
        const angle = this.rng.angle();
        const mini = createMini(enemy.x, enemy.y, this.wave, Math.cos(angle) * 170, Math.sin(angle) * 170);
        mini.phase = this.rng.angle();
        this.enemies.push(mini);
      }
    }
    if (enemy.kind === 'boss') {
      this.boss = null;
      this.bullets = this.bullets.filter((b) => b.fromPlayer);
      this.powerups.push(createPowerup(enemy.x - 30, enemy.y, 'spread', this.rng));
      this.powerups.push(createPowerup(enemy.x + 30, enemy.y, 'shield', this.rng));
      this.bannerText = 'BOSS DOWN  +' + (enemy.score * this.comboMultiplier);
      this.bannerTimer = 1.6;
    }
  }

  maybeDropPowerup(enemy) {
    if (enemy.kind === 'boss') return;
    if (this.rng.chance(POWERUP.lifeChance)) {
      this.powerups.push(createPowerup(enemy.x, enemy.y, 'life', this.rng));
      return;
    }
    if (!this.rng.chance(POWERUP.dropChance)) return;
    const kind = this.rng.pick(['spread', 'spread', 'shield', 'bomb']);
    this.powerups.push(createPowerup(enemy.x, enemy.y, kind, this.rng));
  }

  applyPowerup(powerup) {
    const player = this.player;
    this.audio.pickup();
    this.particles.ring(powerup.x, powerup.y, COLORS.playerCore, 40, 0.35, 3);
    if (powerup.kind === 'spread') {
      player.spreadTimer = PLAYER.spreadSeconds;
      this.particles.floatText(player.x, player.y - 30, 'SPREAD SHOT', COLORS.powerSpread, 21);
    } else if (powerup.kind === 'shield') {
      player.shield = true;
      this.particles.floatText(player.x, player.y - 30, 'SHIELD UP', COLORS.shieldCyan, 21);
    } else if (powerup.kind === 'life') {
      this.lives = Math.min(PLAYER.maxLives, this.lives + 1);
      this.particles.floatText(player.x, player.y - 30, 'EXTRA LIFE', COLORS.powerLife, 21);
    } else if (powerup.kind === 'bomb') {
      this.detonateBomb();
    }
  }

  detonateBomb() {
    this.audio.bomb();
    this.addShake(0.7);
    this.particles.ring(this.player.x, this.player.y, COLORS.powerBomb, 620, 0.6, 7);
    this.particles.floatText(this.player.x, this.player.y - 34, 'VOID BOMB', COLORS.powerBomb, 24);
    const victims = this.enemies.filter((e) => e.kind !== 'boss');
    for (const enemy of victims) {
      this.registerKill();
      this.score += enemy.score * this.comboMultiplier;
      this.stats.kills += 1;
      this.particles.burst(enemy.x, enemy.y, ENEMY_COLORS[enemy.kind], 16, 260, 0.5, 3);
    }
    this.enemies = this.enemies.filter((e) => e.kind === 'boss');
    if (this.boss) this.damageEnemy(this.boss, 12, 0);
    this.bullets = this.bullets.filter((b) => b.fromPlayer);
  }

  damagePlayer() {
    const player = this.player;
    if (!player.alive || player.invulnerable > 0 || player.dashTimer > 0) return;
    if (player.shield) {
      player.shield = false;
      player.invulnerable = 1.2;
      this.audio.shieldBreak();
      this.particles.ring(player.x, player.y, COLORS.shieldCyan, 60, 0.4, 4);
      this.particles.floatText(player.x, player.y - 30, 'SHIELD DOWN', COLORS.shieldCyan, 19);
      this.addShake(0.3);
      return;
    }
    this.lives -= 1;
    this.comboCount = 0;
    this.comboMultiplier = 1;
    this.comboTimer = 0;
    this.addShake(0.65);
    this.particles.burst(player.x, player.y, COLORS.playerPetal, 30, 300, 0.6, 3.4);
    this.particles.ring(player.x, player.y, COLORS.lifeHeart, 70, 0.45, 4);
    this.audio.playerHit();
    if (this.lives <= 0) {
      this.gameOver();
    } else {
      player.invulnerable = PLAYER.invulnerableSeconds;
      this.particles.floatText(player.x, player.y - 32, 'HIT! ' + this.lives + ' LEFT', COLORS.lifeHeart, 21);
    }
  }

  gameOver() {
    this.player.alive = false;
    this.state = 'gameover';
    this.particles.burst(this.player.x, this.player.y, COLORS.playerCore, 60, 360, 0.9, 4);
    this.particles.burst(this.player.x, this.player.y, COLORS.playerPetal, 40, 280, 0.8, 3.4);
    this.particles.ring(this.player.x, this.player.y, COLORS.playerCore, 160, 0.7, 5);
    this.addShake(1);
    this.audio.gameOver();
    if (this.score > this.best) {
      this.best = this.score;
      saveBestScore(this.best);
    }
  }

  checkWaveClear(dt) {
    if (this.enemies.length > 0 || this.director.pendingCount > 0) {
      this.waveClearTimer = 0;
      return;
    }
    this.waveClearTimer += dt;
    if (this.waveClearTimer > 1.1) {
      const bonus = 250 * this.wave;
      this.score += bonus;
      this.stats.wavesCleared += 1;
      this.particles.floatText(640, 300, 'WAVE CLEAR  +' + bonus, COLORS.scoreGold, 26);
      this.beginWave(this.wave + 1);
    }
  }
}
