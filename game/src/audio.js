// audio.js — all sound is synthesised with WebAudio: engine, skid, pickups, boosts,
// hits, countdown beeps and the finish fanfare. No audio files, starts on first input.

export class GameAudio {
  constructor() {
    this.context = null;
    this.master = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.skidSource = null;
    this.skidGain = null;
  }

  // Browsers only allow audio after a user gesture; call this from the first key or click.
  unlock() {
    if (this.context) {
      if (this.context.state === 'suspended') this.context.resume();
      return;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    this.context = new AudioCtor();
    this.master = this.context.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.context.destination);
    this.startEngine();
    this.startSkid();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.5;
  }

  startEngine() {
    const ctx = this.context;
    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 55;
    const sub = ctx.createOscillator();
    sub.type = 'square';
    sub.frequency.value = 28;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 620;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(filter);
    sub.connect(filter);
    filter.connect(this.engineGain);
    this.engineGain.connect(this.master);
    this.engineOsc.start();
    sub.start();
    this.engineSub = sub;
    this.engineFilter = filter;
  }

  startSkid() {
    const ctx = this.context;
    const length = ctx.sampleRate;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buffer;
    this.skidSource = ctx.createBufferSource();
    this.skidSource.buffer = buffer;
    this.skidSource.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 1400;
    band.Q.value = 1.4;
    this.skidGain = ctx.createGain();
    this.skidGain.gain.value = 0;
    this.skidSource.connect(band);
    band.connect(this.skidGain);
    this.skidGain.connect(this.master);
    this.skidSource.start();
  }

  // Called every frame with the player's speed fraction and whether the tyres are sliding.
  updateEngine(speedFraction, drifting, racing) {
    if (!this.context) return;
    const t = this.context.currentTime;
    const freq = 52 + speedFraction * 165;
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.05);
    this.engineSub.frequency.setTargetAtTime(freq / 2, t, 0.05);
    this.engineFilter.frequency.setTargetAtTime(500 + speedFraction * 1500, t, 0.08);
    this.engineGain.gain.setTargetAtTime(racing ? 0.05 + speedFraction * 0.05 : 0.012, t, 0.09);
    this.skidGain.gain.setTargetAtTime(drifting && racing ? 0.055 : 0, t, 0.05);
  }

  tone(freq, duration, type = 'square', volume = 0.16, slideTo = null, delay = 0) {
    if (!this.context) return;
    const ctx = this.context;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), start + duration);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  noiseBurst(duration, volume, filterFreq, slideTo = null, delay = 0) {
    if (!this.context) return;
    const ctx = this.context;
    const start = ctx.currentTime + delay;
    const source = ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, start);
    if (slideTo) filter.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start(start);
    source.stop(start + duration + 0.02);
  }

  countdownBeep(final) {
    this.tone(final ? 880 : 440, final ? 0.42 : 0.18, 'square', 0.2);
    if (final) this.tone(1320, 0.42, 'square', 0.1, null, 0.02);
  }

  itemPickup() {
    [660, 880, 1100, 1320].forEach((freq, i) => this.tone(freq, 0.11, 'square', 0.13, null, i * 0.055));
  }

  rouletteTick() {
    this.tone(980, 0.04, 'square', 0.06);
  }

  itemReady() {
    this.tone(1175, 0.14, 'triangle', 0.18);
    this.tone(1568, 0.2, 'triangle', 0.16, null, 0.07);
  }

  boost() {
    this.noiseBurst(0.55, 0.16, 500, 2600);
    this.tone(220, 0.5, 'sawtooth', 0.08, 720);
  }

  driftTier(tier) {
    this.tone(620 + tier * 260, 0.13, 'triangle', 0.16);
  }

  hit() {
    this.noiseBurst(0.28, 0.22, 320, 90);
    this.tone(160, 0.3, 'square', 0.18, 55);
  }

  shieldBlock() {
    this.tone(1046, 0.16, 'sine', 0.2);
    this.tone(1568, 0.24, 'sine', 0.16, null, 0.05);
    this.noiseBurst(0.16, 0.08, 2400, 3400);
  }

  warning() {
    this.tone(880, 0.11, 'square', 0.14);
    this.tone(880, 0.11, 'square', 0.14, null, 0.14);
  }

  overtake() {
    this.tone(784, 0.1, 'square', 0.12);
    this.tone(1046, 0.16, 'square', 0.12, null, 0.07);
  }

  lapBell(finalLap) {
    this.tone(finalLap ? 1318 : 988, 0.3, 'triangle', 0.18);
    if (finalLap) this.tone(1318, 0.3, 'triangle', 0.18, null, 0.22);
  }

  fanfare(won) {
    const notes = won ? [523, 659, 784, 1046, 784, 1046] : [392, 494, 587, 784];
    notes.forEach((freq, i) => {
      this.tone(freq, 0.24, 'square', 0.14, null, i * 0.15);
      this.tone(freq / 2, 0.24, 'triangle', 0.12, null, i * 0.15);
    });
  }
}
