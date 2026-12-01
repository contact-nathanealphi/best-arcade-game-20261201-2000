// game-session.js - the rules of a run: score, lives, waves, the combo
// meter and every collision. Scoring pays for risk on purpose: a kill
// inside close range counts double, and grazing a bullet feeds the
// combo, so the best line is always the dangerous one. This module owns
// the state machine (start, playing, paused, game over) and nothing
// about pixels; rendering lives in arena-renderer and hud-painter.

import { ARENA, ENEMY_SCORES, PALETTE, TUNING, distanceBetween, formatScore } from './settings.js';
import { PlayerShip } from './player-ship.js';
import { EnemyFleet } from './enemy-fleet.js';
import { BossTyrant } from './boss-tyrant.js';
import { PowerupDrops, POWERUP_KINDS } from './powerup-drops.js';
import { ParticleField } from './particle-field.js';
import { WaveDirector, WAVE_INTROS } from './wave-director.js';

export class GameSession {
  constructor(rng, audio) {
    this.rng = rng;
    this.audio = audio;
    this.player = new PlayerShip();
    this.fleet = new EnemyFleet(rng);
    this.boss = new BossTyrant(rng);
    this.drops = new PowerupDrops(rng);
    this.particles = new ParticleField(rng);
    this.director = new WaveDirector(rng);
    this.playerBullets = [];
    this.enemyBullets = [];
    this.state = 'start';
    this.now = 0;
    this.score = 0;
    this.bestScore = 0;
    this.lives = TUNING.startLives;
    this.wave = 1;
    this.kills = 0;
    this.comboStep = 0;
    this.comboTimer = 0;
    this.bestCombo = 1;
    this.banner = '';
    this.bannerTimer = 0;
    this.shake = 0;
    this.hitFlash = 0;
    this.betweenWaves = 0;
    this.finalStats = null;
    this.loadBest();
  }

  loadBest() {
    try {
      this.bestScore = Number(window.localStorage.getItem('voidbloom-best')) || 0;
    } catch {
      this.bestScore = 0;
    }
  }

  saveBest() {
    try {
      window.localStorage.setItem('voidbloom-best', String(this.bestScore));
    } catch {
      // A blocked storage never blocks the game.
    }
  }

  comboMultiplier() {
    return 1 + Math.floor(this.comboStep / 4);
  }

  startRun() {
    this.player.reset();
    this.fleet.enemies = [];
    this.boss.active = false;
    this.drops.drops = [];
    this.particles.sparks = [];
    this.particles.rings = [];
    this.particles.popups = [];
    this.playerBullets = [];
    this.enemyBullets = [];
    this.score = 0;
    this.lives = TUNING.startLives;
    this.kills = 0;
    this.comboStep = 0;
    this.comboTimer = 0;
    this.bestCombo = 1;
    this.wave = 1;
    this.betweenWaves = 0;
    this.finalStats = null;
    this.state = 'playing';
    this.beginWave(1);
  }

  beginWave(wave) {
    this.wave = wave;
    this.director.startWave(wave);
    if (this.director.isBossWave(wave)) {
      this.boss.summon(wave);
      this.banner = `WAVE ${wave} - THE HOLLOW MOTHER`;
      this.audio.bossAlarm();
    } else {
      this.banner = WAVE_INTROS[wave] ? `WAVE ${wave} - ${WAVE_INTROS[wave]}` : `WAVE ${wave}`;
    }
    this.bannerTimer = 2.4;
  }

  addCombo(amount = 1) {
    this.comboStep = Math.min(TUNING.maxComboStep, this.comboStep + amount);
    this.comboTimer = TUNING.comboWindow;
    this.bestCombo = Math.max(this.bestCombo, this.comboMultiplier());
  }

  awardKill(enemy, x, y) {
    const base = enemy.kind === 'boss' ? ENEMY_SCORES.boss : enemy.score;
    const closeRange = distanceBetween(x, y, this.player.x, this.player.y) <= TUNING.closeKillDistance;
    const riskBonus = closeRange ? 2 : 1;
    const points = base * this.comboMultiplier() * riskBonus;
    this.score += points;
    this.kills += 1;
    this.addCombo(1);
    const label = closeRange ? `+${formatScore(points)} RISK` : `+${formatScore(points)}`;
    this.particles.popup(x, y - 18, label, closeRange ? PALETTE.amber : PALETTE.gold, closeRange ? 1.1 : 0.95);
    const big = enemy.kind === 'splitter' || enemy.kind === 'boss';
    this.particles.burst(x, y, enemy.kind === 'boss' ? PALETTE.magenta : this.fleet.colorOf(enemy.kind), big ? 46 : 20, big ? 380 : 270, big ? 4 : 3);
    this.particles.ring(x, y, enemy.kind === 'boss' ? PALETTE.amber : PALETTE.rose, big ? 110 : 56);
    this.audio.enemyDown(big);
    if (enemy.kind !== 'boss') {
      const drop = this.drops.maybeDrop(x, y, this.lives);
      if (drop) this.particles.popup(x, y + 22, POWERUP_KINDS[drop.kind].label, POWERUP_KINDS[drop.kind].color, 0.8);
    }
  }

  collectPowerup(drop) {
    if (drop.kind === 'spread') this.player.spreadUntil = this.now + TUNING.powerupSeconds;
    if (drop.kind === 'rapid') this.player.rapidUntil = this.now + TUNING.powerupSeconds;
    if (drop.kind === 'aegis') this.player.shielded = true;
    if (drop.kind === 'life') this.lives = Math.min(TUNING.maxLives, this.lives + 1);
    this.particles.popup(this.player.x, this.player.y - 34, POWERUP_KINDS[drop.kind].label, POWERUP_KINDS[drop.kind].color, 1.05);
    this.particles.ring(this.player.x, this.player.y, POWERUP_KINDS[drop.kind].color, 60);
    this.audio.powerup();
  }

  playerStruck(sourceX, sourceY) {
    const outcome = this.player.takeHit();
    if (outcome === 'safe') return;
    this.particles.ring(sourceX, sourceY, PALETTE.paper, 44);
    if (outcome === 'blocked') {
      this.particles.popup(this.player.x, this.player.y - 34, 'AEGIS BLOCKED', PALETTE.cyan, 1);
      this.audio.shieldBlock();
      return;
    }
    this.lives -= 1;
    this.comboStep = 0;
    this.comboTimer = 0;
    this.shake = 14;
    this.hitFlash = 0.35;
    this.particles.burst(this.player.x, this.player.y, PALETTE.magenta, 34, 340, 3.6);
    this.particles.popup(this.player.x, this.player.y - 36, this.lives > 0 ? 'HULL LOST' : 'SHIP DOWN', PALETTE.rose, 1.15);
    this.audio.playerHit();
    if (this.lives <= 0) this.endRun();
  }

  endRun() {
    this.state = 'gameover';
    this.player.alive = false;
    this.particles.burst(this.player.x, this.player.y, PALETTE.gold, 70, 460, 4.4);
    this.particles.ring(this.player.x, this.player.y, PALETTE.magenta, 150);
    this.bestScore = Math.max(this.bestScore, this.score);
    this.saveBest();
    this.finalStats = {
      score: this.score,
      wave: this.wave,
      kills: this.kills,
      bestCombo: this.bestCombo,
      bestScore: this.bestScore,
    };
    this.audio.gameOver();
  }

  update(dt, input) {
    this.now += dt;
    this.bannerTimer = Math.max(0, this.bannerTimer - dt);
    this.shake = Math.max(0, this.shake - dt * 30);
    this.hitFlash = Math.max(0, this.hitFlash - dt);

    if (this.state === 'start') {
      if (input.consumePress('Enter', 'Space') || input.consumeClick()) {
        this.audio.unlock();
        this.startRun();
      }
      this.particles.update(dt);
      return;
    }
    if (this.state === 'gameover') {
      this.particles.update(dt);
      this.fleet.update(dt * 0.35, this.player);
      if (input.consumePress('KeyR', 'Enter', 'Space') || input.consumeClick()) {
        this.audio.unlock();
        this.startRun();
      }
      return;
    }
    if (this.state === 'paused') {
      if (input.consumePress('KeyP', 'Escape')) this.state = 'playing';
      return;
    }

    if (input.consumePress('KeyP', 'Escape')) {
      this.state = 'paused';
      return;
    }
    if (input.consumePress('ShiftLeft', 'ShiftRight', 'KeyE', 'MouseRight')) {
      this.player.tryDash(input, { onDashSound: () => this.audio.dash() });
    }
    if (input.consumePress('KeyM')) this.audio.toggleMute();

    this.player.update(dt, input, this.now, {
      onBullet: (bullet) => this.playerBullets.push(bullet),
      onShootSound: () => this.audio.shoot(),
      onTrail: (x, y, color) => this.particles.trail(x, y, color),
    });

    this.director.update(dt, this.wave, this.fleet, this.player);
    this.fleet.update(dt, this.player);
    this.boss.update(dt, this.player, {
      onEnemyBullet: (bullet) => this.enemyBullets.push(bullet),
      onBurst: () => this.audio.enemyDown(false),
      onSummon: (x, y) => this.fleet.spawn('drifter', x, y, this.director.waveScale(this.wave)),
    });
    this.drops.update(dt, this.player, { onCollect: (drop) => this.collectPowerup(drop) });

    this.updateBullets(dt);
    this.resolveCollisions();
    this.particles.update(dt);

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.comboStep = 0;
    }

    if (this.state === 'playing' && this.director.waveCleared(this.fleet, this.boss)) {
      this.betweenWaves += dt;
      if (this.betweenWaves > 1.2) {
        this.betweenWaves = 0;
        this.score += 250 * this.wave;
        this.particles.popup(ARENA.x + ARENA.width / 2, ARENA.y + 90, `WAVE CLEAR +${formatScore(250 * this.wave)}`, PALETTE.mint, 1.2);
        this.audio.waveClear();
        this.beginWave(this.wave + 1);
      }
    } else {
      this.betweenWaves = 0;
    }
  }

  updateBullets(dt) {
    for (const bullet of this.playerBullets) {
      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;
      bullet.life -= dt;
    }
    this.playerBullets = this.playerBullets.filter((bullet) => bullet.life > 0
      && bullet.x > ARENA.x && bullet.x < ARENA.x + ARENA.width
      && bullet.y > ARENA.y && bullet.y < ARENA.y + ARENA.height);
    for (const bullet of this.enemyBullets) {
      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;
    }
    this.enemyBullets = this.enemyBullets.filter((bullet) => bullet.x > ARENA.x - 8 && bullet.x < ARENA.x + ARENA.width + 8
      && bullet.y > ARENA.y - 8 && bullet.y < ARENA.y + ARENA.height + 8);
  }

  resolveCollisions() {
    const player = this.player;
    for (const bullet of this.playerBullets) {
      if (bullet.spent) continue;
      if (this.boss.active && distanceBetween(bullet.x, bullet.y, this.boss.x, this.boss.y) < this.boss.radius + 4) {
        bullet.spent = true;
        if (this.boss.damage()) {
          this.awardKill({ kind: 'boss', score: ENEMY_SCORES.boss }, this.boss.x, this.boss.y);
          this.enemyBullets = [];
          this.shake = 18;
        }
        continue;
      }
      for (const enemy of this.fleet.enemies) {
        if (distanceBetween(bullet.x, bullet.y, enemy.x, enemy.y) < enemy.radius + 4) {
          bullet.spent = true;
          const killed = this.fleet.damage(enemy);
          if (killed) this.awardKill(killed, killed.x, killed.y);
          break;
        }
      }
    }
    this.playerBullets = this.playerBullets.filter((bullet) => !bullet.spent);

    for (const bullet of this.enemyBullets) {
      const dist = distanceBetween(bullet.x, bullet.y, player.x, player.y);
      if (dist < player.radius + bullet.radius - 3) {
        bullet.spent = true;
        this.playerStruck(bullet.x, bullet.y);
      } else if (!bullet.grazed && dist < TUNING.grazeDistance + player.radius) {
        bullet.grazed = true;
        this.addCombo(1);
        this.score += 10 * this.comboMultiplier();
        this.particles.popup(player.x + 26, player.y - 26, 'GRAZE', PALETTE.cyan, 0.7);
        this.audio.graze();
      }
    }
    this.enemyBullets = this.enemyBullets.filter((bullet) => !bullet.spent);

    for (const enemy of [...this.fleet.enemies]) {
      if (distanceBetween(enemy.x, enemy.y, player.x, player.y) < enemy.radius + player.radius - 2) {
        if (player.invulnerable > 0 || player.isDashing()) continue;
        // The ram destroys the enemy and costs the player: clear the
        // enemy's remaining hull, then let playerStruck settle the hit
        // (it re-checks shield and invulnerability itself).
        while (this.fleet.enemies.includes(enemy)) this.fleet.damage(enemy);
        this.particles.burst(enemy.x, enemy.y, this.fleet.colorOf(enemy.kind), 18, 260, 3);
        this.playerStruck(enemy.x, enemy.y);
      }
    }
    if (this.boss.active && distanceBetween(this.boss.x, this.boss.y, player.x, player.y) < this.boss.radius + player.radius - 4) {
      this.playerStruck(this.boss.x, this.boss.y);
    }
  }
}
