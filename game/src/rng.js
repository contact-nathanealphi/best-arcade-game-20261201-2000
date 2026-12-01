// rng.js - a tiny seeded random source (mulberry32). A fixed seed makes
// the staged screenshot scenes and the smoke test reproducible, while a
// clock seed keeps real runs unpredictable.

export class SeededRandom {
  constructor(seed = 1) {
    this.state = seed >>> 0;
  }

  reseed(seed) {
    this.state = seed >>> 0;
  }

  next() {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  range(low, high) {
    return low + this.next() * (high - low);
  }

  integer(low, high) {
    return Math.floor(this.range(low, high + 1));
  }

  chance(probability) {
    return this.next() < probability;
  }

  pick(items) {
    return items[Math.floor(this.next() * items.length)];
  }

  angle() {
    return this.next() * Math.PI * 2;
  }
}
