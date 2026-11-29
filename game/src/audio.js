// All sound is synthesized with WebAudio — no audio files, no network. Each
// effect is a short oscillator or filtered-noise burst shaped by a gain envelope.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.enabled = true;
    this.musicTimer = null;
    this.musicStep = 0;
  }

  /** Create the AudioContext on the first user gesture (browsers require one). */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.42;
    this.master.connect(this.ctx.destination);
  }

  /** A single oscillator note with a fast attack and an exponential decay. */
  tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || !this.enabled) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  /** A burst of filtered noise: whooshes, impacts and the crowd's gasp. */
  noise(dur, vol, filterFreq, type = 'bandpass') {
    if (!this.ctx || !this.enabled) return;
    const t0 = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = filterFreq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t0);
    src.stop(t0 + dur);
  }

  punch() { this.noise(0.09, 0.5, 900); this.tone(170, 0.1, 'square', 0.22, 70); }
  kick() { this.noise(0.12, 0.55, 550); this.tone(120, 0.14, 'square', 0.26, 55); }
  block() { this.tone(520, 0.06, 'triangle', 0.2, 380); this.noise(0.05, 0.18, 2400); }
  whiff() { this.noise(0.07, 0.14, 1800, 'highpass'); }
  jump() { this.tone(300, 0.12, 'sine', 0.14, 620); }
  special() { this.tone(220, 0.3, 'sawtooth', 0.2, 880); this.noise(0.28, 0.25, 1400, 'highpass'); }
  fireballHit() { this.noise(0.22, 0.5, 700); this.tone(90, 0.25, 'sawtooth', 0.3, 40); }
  ko() { this.tone(65, 0.7, 'sawtooth', 0.4, 30); this.noise(0.5, 0.4, 300, 'lowpass'); }
  round() { this.tone(392, 0.16, 'square', 0.2); this.tone(523, 0.16, 'square', 0.2); }
  fight() { this.tone(523, 0.1, 'square', 0.24); this.tone(659, 0.1, 'square', 0.24); this.tone(784, 0.22, 'square', 0.26); }
  win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this.tone(f, 0.28, 'triangle', 0.22), i * 130)); }
  select() { this.tone(660, 0.08, 'triangle', 0.2, 990); }

  /** A quiet bass-and-pluck loop under the title and the fight. */
  startMusic() {
    if (!this.ctx || this.musicTimer) return;
    const bass = [110, 110, 130.8, 98, 110, 110, 146.8, 164.8];
    const lead = [440, 0, 523, 0, 659, 0, 587, 0, 440, 0, 523, 0, 784, 659, 587, 523];
    this.musicTimer = setInterval(() => {
      if (!this.enabled) return;
      const i = this.musicStep % 8;
      this.tone(bass[i], 0.32, 'triangle', 0.1);
      const l = lead[this.musicStep % 16];
      if (l) this.tone(l, 0.16, 'square', 0.045);
      this.musicStep++;
    }, 190);
  }

  stopMusic() {
    if (this.musicTimer) { clearInterval(this.musicTimer); this.musicTimer = null; }
  }
}
