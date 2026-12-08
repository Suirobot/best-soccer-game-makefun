// Pocket Derby sound: every effect is synthesised with WebAudio — a boot
// thump, a referee whistle, a post clang and a crowd that swells on goals.
// No audio files, so the game stays fully offline.

export class SoundBox {
  constructor() {
    this.ctx = null;
    this.crowdGain = null;
    this.enabled = true;
  }

  /** Create the context on the first user gesture (browsers require one). */
  unlock() {
    if (this.ctx || typeof window === 'undefined' || !window.AudioContext) return;
    const ctx = new window.AudioContext();
    this.ctx = ctx;
    // A looping bed of filtered noise is the crowd; its gain follows the game.
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 640;
    filter.Q.value = 0.6;
    this.crowdGain = ctx.createGain();
    this.crowdGain.gain.value = 0.015;
    source.connect(filter).connect(this.crowdGain).connect(ctx.destination);
    source.start();
  }

  setCrowd(level) {
    if (!this.ctx || !this.crowdGain) return;
    const target = 0.012 + Math.min(0.16, level * 0.16);
    this.crowdGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.25);
  }

  tone(freqFrom, freqTo, seconds, type, volume, when = 0) {
    if (!this.ctx || !this.enabled) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const start = ctx.currentTime + when;
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqTo), start + seconds);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  }

  kick(power) {
    this.tone(150 + power * 60, 45, 0.11, 'sine', 0.25 + power * 0.3);
  }

  bounce() {
    this.tone(210, 90, 0.06, 'triangle', 0.08);
  }

  post() {
    this.tone(1180, 1150, 0.35, 'square', 0.05);
    this.tone(1760, 1700, 0.22, 'square', 0.03, 0.01);
  }

  whistle(times = 1) {
    for (let i = 0; i < times; i += 1) {
      this.tone(2350, 2250, 0.16, 'square', 0.045, i * 0.22);
      this.tone(2480, 2380, 0.16, 'square', 0.03, i * 0.22 + 0.03);
    }
  }

  cheer() {
    if (!this.ctx || !this.crowdGain) return;
    const now = this.ctx.currentTime;
    this.crowdGain.gain.cancelScheduledValues(now);
    this.crowdGain.gain.setValueAtTime(0.34, now);
    this.crowdGain.gain.exponentialRampToValueAtTime(0.03, now + 2.6);
    this.tone(392, 392, 0.5, 'triangle', 0.05, 0.05);
    this.tone(523, 523, 0.5, 'triangle', 0.05, 0.12);
    this.tone(659, 659, 0.7, 'triangle', 0.05, 0.19);
  }

  tackle() {
    this.tone(120, 60, 0.09, 'sawtooth', 0.07);
  }
}
