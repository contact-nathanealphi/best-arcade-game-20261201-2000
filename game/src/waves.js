// Wave director: decides what spawns, where, and how fast. Each wave is a
// shuffled queue of enemy kinds; a warning marker flashes at the spawn point
// half a second before the enemy materializes so deaths always feel fair.
// Every fifth wave is a boss wave with a trickle of minions.

import { ARENA } from './config.js';
import { createEnemyOfKind } from './entities.js';

export function isBossWave(wave) {
  return wave % 5 === 0;
}

export function waveComposition(wave, rng) {
  if (isBossWave(wave)) return ['boss'];
  const queue = [];
  const chasers = 5 + wave * 2;
  for (let i = 0; i < chasers; i++) queue.push('chaser');
  if (wave >= 2) {
    const splitters = Math.min(2 + wave, 9);
    for (let i = 0; i < splitters; i++) queue.push('splitter');
  }
  if (wave >= 3) {
    const weavers = Math.min(1 + wave, 8);
    for (let i = 0; i < weavers; i++) queue.push('weaver');
  }
  if (wave >= 4) {
    const shooters = Math.min(wave - 2, 6);
    for (let i = 0; i < shooters; i++) queue.push('shooter');
  }
  // Fisher-Yates shuffle with the seeded stream keeps the order reproducible.
  for (let i = queue.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    const swap = queue[i];
    queue[i] = queue[j];
    queue[j] = swap;
  }
  return queue;
}

export class SpawnDirector {
  constructor(rng) {
    this.rng = rng;
    this.queue = [];
    this.warnings = [];
    this.spawnTimer = 0;
    this.spawnInterval = 0.9;
    this.bossMinionTimer = 0;
  }

  startWave(wave) {
    this.queue = waveComposition(wave, this.rng);
    this.warnings.length = 0;
    this.spawnTimer = 0.4;
    this.spawnInterval = Math.max(0.32, 0.95 - wave * 0.05);
    this.bossMinionTimer = 6;
  }

  get pendingCount() {
    return this.queue.length + this.warnings.length;
  }

  // Pick a spawn point on the arena edge, at least 220px from the player.
  edgePoint(player) {
    for (let attempt = 0; attempt < 12; attempt++) {
      const side = this.rng.int(0, 3);
      let x;
      let y;
      if (side === 0) { x = this.rng.range(ARENA.left + 30, ARENA.right - 30); y = ARENA.top + 30; }
      else if (side === 1) { x = this.rng.range(ARENA.left + 30, ARENA.right - 30); y = ARENA.bottom - 30; }
      else if (side === 2) { x = ARENA.left + 30; y = this.rng.range(ARENA.top + 30, ARENA.bottom - 30); }
      else { x = ARENA.right - 30; y = this.rng.range(ARENA.top + 30, ARENA.bottom - 30); }
      const dx = x - player.x;
      const dy = y - player.y;
      if (dx * dx + dy * dy > 220 * 220) return { x, y };
    }
    return { x: ARENA.left + 40, y: ARENA.top + 40 };
  }

  update(dt, world) {
    // Warnings count down, then materialize into real enemies.
    for (let i = this.warnings.length - 1; i >= 0; i--) {
      const warning = this.warnings[i];
      warning.timer -= dt;
      if (warning.timer <= 0) {
        const enemy = createEnemyOfKind(warning.kind, warning.x, warning.y, world.wave);
        enemy.phase = this.rng.angle();
        world.enemies.push(enemy);
        world.particles.ring(warning.x, warning.y, '#b388ff', 26, 0.3, 2);
        this.warnings.splice(i, 1);
      }
    }

    if (this.queue.length > 0) {
      this.spawnTimer -= dt;
      const aliveCap = 26;
      if (this.spawnTimer <= 0 && world.enemies.length + this.warnings.length < aliveCap) {
        this.spawnTimer = this.spawnInterval * this.rng.range(0.7, 1.3);
        const kind = this.queue.shift();
        if (kind === 'boss') {
          const boss = createEnemyOfKind('boss', (ARENA.left + ARENA.right) / 2, ARENA.top + 130, world.wave);
          world.enemies.push(boss);
          world.boss = boss;
          world.audio.bossWarn();
          world.particles.ring(boss.x, boss.y, '#ff2e63', 150, 0.7, 5);
        } else {
          const point = this.edgePoint(world.player);
          this.warnings.push({ kind, x: point.x, y: point.y, timer: 0.55 });
        }
      }
    }

    // During a boss fight, a slow trickle of minions keeps the pressure on.
    if (world.boss && world.boss.hp > 0) {
      this.bossMinionTimer -= dt;
      if (this.bossMinionTimer <= 0) {
        this.bossMinionTimer = 5.5;
        const kinds = ['chaser', 'chaser', 'weaver'];
        for (let i = 0; i < 2; i++) {
          const point = this.edgePoint(world.player);
          this.warnings.push({ kind: this.rng.pick(kinds), x: point.x, y: point.y, timer: 0.55 });
        }
      }
    }
  }
}
