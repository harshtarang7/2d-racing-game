// Procedural Web Audio API synthesizer for futuristic cyber-bike engine & SFX

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.engineFilter = null;
    this.initialized = false;
  }

  init() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.engineOsc = this.ctx.createOscillator();
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineGain = this.ctx.createGain();

    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 55;

    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 180;

    this.engineGain.gain.value = 0;

    this.engineOsc.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.ctx.destination);
    this.engineOsc.start();

    this.initialized = true;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.engineGain && this.ctx) {
      this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
    }
  }

  updateEngine(speedRatio, isBoosting, active) {
    if (!this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.muted || !active) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.06);
      return;
    }

    const baseFreq = 52 + speedRatio * 115 + (isBoosting ? 42 : 0);
    const cutoff = 160 + speedRatio * 680 + (isBoosting ? 400 : 0);
    const vol = 0.045 + speedRatio * 0.045 + (isBoosting ? 0.025 : 0);

    this.engineOsc.frequency.setTargetAtTime(baseFreq, now, 0.05);
    this.engineFilter.frequency.setTargetAtTime(cutoff, now, 0.05);
    this.engineGain.gain.setTargetAtTime(vol, now, 0.05);
  }

  _tone(freqStart, freqEnd, duration, type = 'sine', vol = 0.14) {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);

    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playJump() {
    this._tone(180, 440, 0.16, 'triangle', 0.14);
  }

  playLand(intensity = 0.5) {
    this._tone(120, 42, 0.14, 'sine', 0.12 + intensity * 0.1);
  }

  playOrb() {
    this._tone(660, 1320, 0.14, 'sine', 0.11);
  }

  playFlip() {
    this._tone(440, 880, 0.18, 'triangle', 0.14);
    setTimeout(() => this._tone(660, 1320, 0.2, 'sine', 0.12), 70);
  }

  playBoost() {
    this._tone(220, 620, 0.25, 'sawtooth', 0.1);
  }

  playCrash() {
    this._tone(160, 32, 0.45, 'sawtooth', 0.22);
    this._tone(95, 25, 0.5, 'square', 0.14);
  }
}
