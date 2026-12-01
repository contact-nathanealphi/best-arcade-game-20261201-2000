// wave-director.js - decides what each wave sends and when. Waves grow
// by budget, new enemy kinds unlock on a readable schedule (and the
// banner names them), and every fifth wave hands the arena to the boss
// with a thin trickle of children instead of a full fleet.

import { ARENA } from './settings.js';

export const WAVE_INTROS = {
  2: 'NEW THREAT: WEAVER - IT SWAYS',
  3: 'NEW THREAT: SPLITTER - IT BURSTS INTO MITES',
  4: 'NEW THREAT: LANCER - DODGE THE FLASH',
};

export class WaveDirector {
  constructor(rng) {
    this.rng = rng;
    this.queue = [];
    this.spawnTimer = 0;
    this.spawnInterval = 0.7;
    this.bossWave = false;
    this.trickleTimer = 0;
  }

  isBossWave(wave) {
    return wave % 5 === 0;
  }

  startWave(wave) {
    this.bossWave = this.isBossWave(wave);
    this.queue = this.bossWave ? [] : this.buildQueue(wave);
    this.spawnTimer = 0.4;
    this.spawnInterval = Math.max(0.32, 0.78 - wave * 0.035);
    this.trickleTimer = 3;
  }

  buildQueue(wave) {
    const budget = 7 + wave * 3;
    const weights = [['drifter', 10]];
    if (wave >= 2) weights.push(['weaver', 5 + wave]);
    if (wave >= 3) weights.push(['splitter', 3 + wave]);
    if (wave >= 4) weights.push(['lancer', 2 + wave]);
    const total = weights.reduce((sum, [, w]) => sum + w, 0);
    const queue = [];
    for (let i = 0; i < budget; i += 1) {
      let roll = this.rng.next() * total;
      for (const [kind, weight] of weights) {
        roll -= weight;
        if (roll <= 0) {
          queue.push(kind);
          break;
        }
      }
      if (queue.length === i) queue.push('drifter');
    }
    return queue;
  }

  waveScale(wave) {
    return 1 + Math.min(0.65, wave * 0.045);
  }

  edgeSpawnPoint(player) {
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const side = this.rng.integer(0, 3);
      const along = this.rng.next();
      let x = ARENA.x + 30;
      let y = ARENA.y + 30;
      if (side === 0) { x = ARENA.x + along * ARENA.width; y = ARENA.y + 30; }
      if (side === 1) { x = ARENA.x + along * ARENA.width; y = ARENA.y + ARENA.height - 30; }
      if (side === 2) { x = ARENA.x + 30; y = ARENA.y + along * ARENA.height; }
      if (side === 3) { x = ARENA.x + ARENA.width - 30; y = ARENA.y + along * ARENA.height; }
      if (Math.hypot(x - player.x, y - player.y) > 240) return { x, y };
    }
    return { x: ARENA.x + 40, y: ARENA.y + 40 };
  }

  update(dt, wave, fleet, player) {
    if (this.bossWave) {
      this.trickleTimer -= dt;
      if (this.trickleTimer <= 0 && fleet.enemies.length < 5) {
        this.trickleTimer = 4.2;
        const point = this.edgeSpawnPoint(player);
        fleet.spawn(this.rng.chance(0.5) ? 'drifter' : 'weaver', point.x, point.y, this.waveScale(wave));
      }
      return;
    }
    if (this.queue.length === 0) return;
    this.spawnTimer -= dt;
    if (this.spawnTimer > 0) return;
    this.spawnTimer = this.spawnInterval;
    const kind = this.queue.shift();
    const point = this.edgeSpawnPoint(player);
    fleet.spawn(kind, point.x, point.y, this.waveScale(wave));
  }

  pendingCount() {
    return this.queue.length;
  }

  waveCleared(fleet, boss) {
    if (this.bossWave) return !boss.active && fleet.enemies.length === 0;
    return this.queue.length === 0 && fleet.enemies.length === 0;
  }
}
