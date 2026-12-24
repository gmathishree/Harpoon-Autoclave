(function (global) {
  'use strict';

  const HA = (global.HarpoonAutoclave = global.HarpoonAutoclave || {});

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.noiseBuffer = null;
      this._lastCreakTime = 0;
      this._lastTickTime = 0;
    }

    unlock() {
      if (this.muted) return;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this._buildNoiseBuffer();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    setMuted(flag) {
      this.muted = Boolean(flag);
    }

    toggleMute() {
      this.muted = !this.muted;
      if (!this.muted) this.unlock();
      return this.muted;
    }

    _buildNoiseBuffer() {
      if (!this.ctx) return;
      const sampleRate = this.ctx.sampleRate;
      const length = Math.floor(sampleRate * 1.2);
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }

    _ready() {
      return !this.muted && this.ctx && this.ctx.state === 'running';
    }

    _tone({ freqStart, freqEnd, duration, type = 'triangle', gain = 0.12, delay = 0 }) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const amp = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now);
      if (freqEnd !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
      }
      amp.gain.setValueAtTime(0.0001, now);
      amp.gain.linearRampToValueAtTime(gain, now + 0.012);
      amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(amp);
      amp.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    _noise({ duration, filterFreq = 1200, filterType = 'bandpass', q = 1.6, gain = 0.12, delay = 0 }) {
      if (!this._ready() || !this.noiseBuffer) return;
      const now = this.ctx.currentTime + delay;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(filterFreq, now);
      filter.Q.setValueAtTime(q, now);

      const amp = this.ctx.createGain();
      amp.gain.setValueAtTime(0.0001, now);
      amp.gain.linearRampToValueAtTime(gain, now + 0.02);
      amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      src.connect(filter);
      filter.connect(amp);
      amp.connect(this.ctx.destination);
      src.start(now);
      src.stop(now + duration + 0.03);
    }

    playHarpoonFire() {
      this._tone({ freqStart: 320, freqEnd: 110, duration: 0.14, type: 'sawtooth', gain: 0.09 });
      this._noise({ duration: 0.12, filterFreq: 1800, q: 2.2, gain: 0.08 });
    }

    playHarpoonLatch() {
      this._tone({ freqStart: 540, freqEnd: 780, duration: 0.08, type: 'square', gain: 0.08 });
      this._tone({ freqStart: 220, freqEnd: 150, duration: 0.11, type: 'triangle', gain: 0.12, delay: 0.02 });
    }

    playCableCreak(tension) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      if (now - this._lastCreakTime < Math.max(0.09, 0.28 - tension * 0.18)) return;
      this._lastCreakTime = now;
      this._tone({
        freqStart: 240 + tension * 340,
        freqEnd: 200 + tension * 410,
        duration: 0.06,
        type: 'sawtooth',
        gain: 0.03 + tension * 0.04,
      });
    }

    playCableSnap() {
      this._tone({ freqStart: 920, freqEnd: 95, duration: 0.24, type: 'sawtooth', gain: 0.18 });
      this._tone({ freqStart: 420, freqEnd: 62, duration: 0.3, type: 'triangle', gain: 0.14 });
      this._noise({ duration: 0.18, filterFreq: 2600, q: 1.2, gain: 0.15 });
    }

    playValveCycle(mode) {
      const pitch = mode === 'BUILD' ? 420 : mode === 'HOLD' ? 520 : mode === 'VENT' ? 320 : 250;
      this._tone({ freqStart: pitch, freqEnd: pitch * 1.15, duration: 0.09, type: 'triangle', gain: 0.1 });
      if (mode === 'VENT') {
        this._noise({ duration: 0.35, filterFreq: 1600, filterType: 'highpass', q: 0.8, gain: 0.11 });
      } else if (mode === 'BUILD') {
        this._noise({ duration: 0.18, filterFreq: 750, q: 1.8, gain: 0.08 });
      }
    }

    playSteamVent() {
      this._noise({ duration: 0.42, filterFreq: 1300, filterType: 'bandpass', q: 0.9, gain: 0.09 });
    }

    playTrayDock() {
      this._tone({ freqStart: 260, freqEnd: 390, duration: 0.12, type: 'triangle', gain: 0.13 });
      this._tone({ freqStart: 520, freqEnd: 660, duration: 0.16, type: 'sine', gain: 0.1, delay: 0.07 });
    }

    playSterilizeTick(progress) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      if (now - this._lastTickTime < 0.28) return;
      this._lastTickTime = now;
      this._tone({
        freqStart: 420 + progress * 460,
        freqEnd: 460 + progress * 480,
        duration: 0.055,
        type: 'sine',
        gain: 0.045,
      });
    }

    playTraySterilized() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, i) => {
        this._tone({ freqStart: f, freqEnd: f * 1.01, duration: 0.26, type: 'sine', gain: 0.11, delay: i * 0.075 });
      });
    }

    playBlowout() {
      this._noise({ duration: 0.65, filterFreq: 520, filterType: 'lowpass', q: 1.2, gain: 0.22 });
      this._tone({ freqStart: 165, freqEnd: 48, duration: 0.55, type: 'sawtooth', gain: 0.16 });
    }

    playShadowHit() {
      this._tone({ freqStart: 190, freqEnd: 58, duration: 0.34, type: 'sawtooth', gain: 0.16 });
      this._noise({ duration: 0.26, filterFreq: 420, q: 2.0, gain: 0.14 });
    }

    playShadowStun() {
      this._tone({ freqStart: 640, freqEnd: 240, duration: 0.22, type: 'sine', gain: 0.09 });
    }

    playVictory() {
      const notes = [440, 554.37, 659.25, 880, 1108.73];
      notes.forEach((f, i) => {
        this._tone({ freqStart: f, freqEnd: f, duration: 0.38, type: 'triangle', gain: 0.12, delay: i * 0.09 });
      });
    }

    playDefeat() {
      const notes = [329.63, 293.66, 233.08, 174.61];
      notes.forEach((f, i) => {
        this._tone({ freqStart: f, freqEnd: f * 0.94, duration: 0.35, type: 'sawtooth', gain: 0.1, delay: i * 0.12 });
      });
    }
  }

  HA.SoundEngine = SoundEngine;
})(typeof window !== 'undefined' ? window : globalThis);
