// All sound is synthesized with WebAudio oscillators and filtered noise —
// the game ships no audio files. The context is created lazily on the first
// user gesture, as browsers require, and every effect is a few nodes with a
// short envelope so hundreds of shots never pile up.

export class SoundBank {
  constructor() {
    this.context = null;
    this.master = null;
    this.noiseBuffer = null;
    this.muted = false;
    this.lastShotAt = 0;
  }

  unlock() {
    if (this.context) {
      if (this.context.state === 'suspended') this.context.resume();
      return;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    this.context = new AudioCtor();
    this.master = this.context.createGain();
    this.master.gain.value = 0.22;
    this.master.connect(this.context.destination);
    const length = this.context.sampleRate;
    this.noiseBuffer = this.context.createBuffer(1, length, this.context.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.22;
    return this.muted;
  }

  tone({ type = 'square', from = 440, to = null, seconds = 0.12, volume = 0.5, delay = 0 }) {
    if (!this.context || this.muted) return;
    const start = this.context.currentTime + delay;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    if (to !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + seconds);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    osc.connect(gain).connect(this.master);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  }

  noise({ seconds = 0.2, volume = 0.5, cutoff = 1200, delay = 0 }) {
    if (!this.context || this.muted || !this.noiseBuffer) return;
    const start = this.context.currentTime + delay;
    const source = this.context.createBufferSource();
    source.buffer = this.noiseBuffer;
    source.loop = true;
    const filter = this.context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, start);
    filter.frequency.exponentialRampToValueAtTime(80, start + seconds);
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    source.connect(filter).connect(gain).connect(this.master);
    source.start(start);
    source.stop(start + seconds + 0.02);
  }

  shoot() {
    if (!this.context) return;
    const now = this.context.currentTime;
    if (now - this.lastShotAt < 0.03) return;
    this.lastShotAt = now;
    this.tone({ type: 'square', from: 880, to: 240, seconds: 0.07, volume: 0.16 });
  }

  enemyHit() {
    this.tone({ type: 'triangle', from: 300, to: 180, seconds: 0.05, volume: 0.12 });
  }

  explosion(big = false) {
    this.noise({ seconds: big ? 0.5 : 0.22, volume: big ? 0.7 : 0.4, cutoff: big ? 900 : 1400 });
    this.tone({ type: 'sine', from: big ? 160 : 220, to: 40, seconds: big ? 0.45 : 0.2, volume: 0.5 });
  }

  playerHit() {
    this.noise({ seconds: 0.35, volume: 0.6, cutoff: 700 });
    this.tone({ type: 'sawtooth', from: 320, to: 60, seconds: 0.35, volume: 0.4 });
  }

  shieldBreak() {
    this.tone({ type: 'sine', from: 1200, to: 300, seconds: 0.25, volume: 0.35 });
    this.noise({ seconds: 0.15, volume: 0.25, cutoff: 3000 });
  }

  dash() {
    this.noise({ seconds: 0.16, volume: 0.2, cutoff: 2400 });
  }

  pickup() {
    this.tone({ type: 'sine', from: 660, seconds: 0.09, volume: 0.3 });
    this.tone({ type: 'sine', from: 990, seconds: 0.12, volume: 0.3, delay: 0.07 });
  }

  bomb() {
    this.noise({ seconds: 0.7, volume: 0.8, cutoff: 600 });
    this.tone({ type: 'sine', from: 120, to: 30, seconds: 0.6, volume: 0.7 });
  }

  waveStart() {
    this.tone({ type: 'triangle', from: 440, seconds: 0.12, volume: 0.3 });
    this.tone({ type: 'triangle', from: 660, seconds: 0.18, volume: 0.3, delay: 0.1 });
  }

  bossWarn() {
    for (let i = 0; i < 3; i++) {
      this.tone({ type: 'sawtooth', from: 196, seconds: 0.16, volume: 0.3, delay: i * 0.22 });
    }
  }

  gameOver() {
    const notes = [392, 330, 262, 196];
    notes.forEach((freq, i) => {
      this.tone({ type: 'triangle', from: freq, seconds: 0.28, volume: 0.35, delay: i * 0.2 });
    });
  }
}
