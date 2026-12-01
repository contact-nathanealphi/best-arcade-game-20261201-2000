// audio-synth.js - every sound in VOIDBLOOM is synthesized with the Web
// Audio API: no audio files, no network. The context starts on the first
// user gesture, and each effect is a short oscillator or noise burst so
// a death, a dash and a powerup are audible without looking.

export class AudioSynth {
  constructor() {
    this.context = null;
    this.master = null;
    this.muted = false;
    this.lastShotAt = 0;
  }

  unlock() {
    if (this.context) {
      if (this.context.state === 'suspended') this.context.resume();
      return;
    }
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return;
      this.context = new Ctor();
      this.master = this.context.createGain();
      this.master.gain.value = 0.32;
      this.master.connect(this.context.destination);
    } catch {
      this.context = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.32;
    return this.muted;
  }

  tone({ frequency = 440, endFrequency = null, seconds = 0.12, type = 'square', volume = 0.5, delay = 0 }) {
    if (!this.context || this.muted) return;
    const start = this.context.currentTime + delay;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, start);
    if (endFrequency) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFrequency), start + seconds);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  }

  noise({ seconds = 0.25, volume = 0.5, delay = 0, lowpass = 1200 }) {
    if (!this.context || this.muted) return;
    const start = this.context.currentTime + delay;
    const length = Math.max(1, Math.floor(this.context.sampleRate * seconds));
    const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    const filter = this.context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start(start);
  }

  shoot() {
    const now = performance.now();
    if (now - this.lastShotAt < 45) return;
    this.lastShotAt = now;
    this.tone({ frequency: 880, endFrequency: 320, seconds: 0.07, type: 'square', volume: 0.16 });
  }

  enemyDown(big = false) {
    this.noise({ seconds: big ? 0.4 : 0.18, volume: big ? 0.6 : 0.32, lowpass: big ? 900 : 1600 });
    this.tone({ frequency: big ? 140 : 240, endFrequency: 40, seconds: big ? 0.4 : 0.16, type: 'sawtooth', volume: 0.3 });
  }

  playerHit() {
    this.noise({ seconds: 0.35, volume: 0.7, lowpass: 700 });
    this.tone({ frequency: 320, endFrequency: 55, seconds: 0.4, type: 'sawtooth', volume: 0.45 });
  }

  dash() {
    this.noise({ seconds: 0.16, volume: 0.28, lowpass: 2600 });
    this.tone({ frequency: 300, endFrequency: 900, seconds: 0.14, type: 'sine', volume: 0.22 });
  }

  powerup() {
    this.tone({ frequency: 660, seconds: 0.09, type: 'triangle', volume: 0.35 });
    this.tone({ frequency: 990, seconds: 0.12, type: 'triangle', volume: 0.35, delay: 0.07 });
  }

  shieldBlock() {
    this.tone({ frequency: 520, endFrequency: 780, seconds: 0.12, type: 'triangle', volume: 0.35 });
  }

  graze() {
    this.tone({ frequency: 1400, endFrequency: 1900, seconds: 0.05, type: 'sine', volume: 0.12 });
  }

  waveClear() {
    for (let i = 0; i < 3; i += 1) {
      this.tone({ frequency: 523 + i * 131, seconds: 0.14, type: 'triangle', volume: 0.3, delay: i * 0.09 });
    }
  }

  bossAlarm() {
    for (let i = 0; i < 3; i += 1) {
      this.tone({ frequency: 196, seconds: 0.18, type: 'sawtooth', volume: 0.4, delay: i * 0.22 });
      this.tone({ frequency: 147, seconds: 0.18, type: 'sawtooth', volume: 0.4, delay: i * 0.22 + 0.11 });
    }
  }

  gameOver() {
    const notes = [392, 330, 262, 196];
    notes.forEach((frequency, i) => {
      this.tone({ frequency, seconds: 0.32, type: 'triangle', volume: 0.4, delay: i * 0.2 });
    });
  }
}
