(function (global) {
  'use strict';

  const HA = (global.HarpoonAutoclave = global.HarpoonAutoclave || {});
  const C = HA.CONFIG;
  const U = HA.Utils;

  class Autoclave {
    constructor(def) {
      this.id = def.id;
      this.label = def.label || def.id;
      this.x = def.x;
      this.y = def.y;
      this.radius = def.radius || 44;
      this.lane = def.lane || 'main';
      this.safeMin = def.safeMin ?? 55;
      this.safeMax = def.safeMax ?? 85;
      this.initialPressure = def.initialPressure ?? 40;
      this.pressure = this.initialPressure;
      this.ambientDrift = def.ambientDrift ?? -1.6;
      this.sterilizeRate = def.sterilizeRate ?? 0.22; // ~4.5s inside safe band
      this.coolDecayRate = def.coolDecayRate ?? 0.0;
      this.spikeInterval = def.spikeInterval || 0; // optional dynamic pressure pulse (Level 2)
      this.spikeAmount = def.spikeAmount || 0;
      this.spikeTimer = this.spikeInterval > 0 ? this.spikeInterval : 0;

      this.dockedTrayId = null;
      this.overpressureTimer = 0;
      this.blowoutFlash = 0;
      this.steamEmitTimer = 0;
      this.pulsePhase = Math.random() * Math.PI * 2;
      this.displayPressure = this.pressure;
    }

    reset() {
      this.pressure = this.initialPressure;
      this.displayPressure = this.initialPressure;
      this.dockedTrayId = null;
      this.overpressureTimer = 0;
      this.blowoutFlash = 0;
      this.steamEmitTimer = 0;
      this.spikeTimer = this.spikeInterval > 0 ? this.spikeInterval : 0;
    }

    isInSafeBand() {
      return this.pressure >= this.safeMin && this.pressure <= this.safeMax;
    }

    isOverpressure() {
      return this.pressure > this.safeMax;
    }

    isCritical() {
      return this.pressure > this.safeMax + 10 || this.overpressureTimer > C.OVERPRESSURE_BLOWOUT_TIME * 0.45;
    }

    getPressureDeltaFromValves(valves) {
      let delta = this.ambientDrift;
      for (const v of valves) {
        const targets = v.getActiveTargets();
        if (!targets.includes(this.id)) continue;
        if (v.mode === 'BUILD') {
          delta += v.buildRate;
        } else if (v.mode === 'HOLD') {
          // Hold stabilizes drift gently toward midpoint of safe band
          const mid = (this.safeMin + this.safeMax) * 0.5;
          delta += (mid - this.pressure) * 0.08 - this.ambientDrift * 0.72;
        } else if (v.mode === 'VENT') {
          delta -= v.ventRate;
        }
      }
      return delta;
    }

    update(dt, valves) {
      this.pulsePhase += dt * 3.0;
      if (this.blowoutFlash > 0) this.blowoutFlash = Math.max(0, this.blowoutFlash - dt * 1.8);

      const events = {
        blowout: false,
        spiked: false,
        emitSteam: false,
        inSafeBand: false,
      };

      const delta = this.getPressureDeltaFromValves(valves);
      this.pressure = U.clamp(this.pressure + delta * dt, C.PRESSURE_MIN, C.PRESSURE_MAX);

      // Periodic pressure surges on hard stages (Level 2)
      if (this.spikeInterval > 0) {
        this.spikeTimer -= dt;
        if (this.spikeTimer <= 0) {
          this.spikeTimer = this.spikeInterval;
          this.pressure = U.clamp(this.pressure + this.spikeAmount, C.PRESSURE_MIN, C.PRESSURE_MAX);
          events.spiked = true;
        }
      }

      this.displayPressure = U.lerp(this.displayPressure, this.pressure, Math.min(1, dt * 8));
      events.inSafeBand = this.isInSafeBand();

      // Overpressure blowout countdown
      if (this.pressure > this.safeMax) {
        const severity = this.pressure >= C.PRESSURE_MAX - 1 ? 2.2 : 1 + (this.pressure - this.safeMax) / 28;
        this.overpressureTimer += dt * severity;
        if (this.overpressureTimer >= C.OVERPRESSURE_BLOWOUT_TIME) {
          this.overpressureTimer = 0;
          this.blowoutFlash = 1.0;
          this.pressure = Math.max(this.safeMin * 0.45, this.pressure - 48);
          events.blowout = true;
        }
      } else {
        this.overpressureTimer = Math.max(0, this.overpressureTimer - dt * 1.4);
      }

      // Ambient steam puff rhythm scales with pressure
      this.steamEmitTimer -= dt;
      if (this.steamEmitTimer <= 0) {
        const pNorm = this.pressure / C.PRESSURE_MAX;
        this.steamEmitTimer = U.lerp(0.95, 0.16, pNorm);
        events.emitSteam = this.pressure > 24;
      }

      return events;
    }
  }

  class SteamValve {
    constructor(def) {
      this.id = def.id;
      this.label = def.label || def.id;
      this.x = def.x;
      this.y = def.y;
      this.radius = def.radius || 24;
      this.kind = def.kind || 'standard'; // 'standard' | 'manifold'
      this.targets = def.targets ? [...def.targets] : [];
      this.manifoldRoutes = def.manifoldRoutes || null; // e.g. [['A'], ['B'], ['A','B']]
      this.routeIndex = def.initialRouteIndex || 0;
      this.allowedModes = def.allowedModes ? [...def.allowedModes] : [...C.VALVE_MODES];
      this.initialMode = def.initialMode || this.allowedModes[0];
      this.mode = this.initialMode;
      this.buildRate = def.buildRate ?? 14;
      this.ventRate = def.ventRate ?? 20;
      this.ventDir = def.ventDir || { x: 0, y: -1 };
      this.wheelAngle = 0;
      this.targetWheelAngle = 0;
      this.cycleFlash = 0;
      this.ventPulseTimer = 0;
      this.hoverGlow = 0;
    }

    reset() {
      this.mode = this.initialMode;
      this.routeIndex = 0;
      this.wheelAngle = 0;
      this.targetWheelAngle = 0;
      this.cycleFlash = 0;
      this.ventPulseTimer = 0;
    }

    getActiveTargets() {
      if (this.kind === 'manifold' && this.manifoldRoutes && this.manifoldRoutes.length > 0) {
        return this.manifoldRoutes[this.routeIndex] || [];
      }
      return this.targets;
    }

    getDisplayMode() {
      if (this.kind === 'manifold') {
        const active = this.getActiveTargets();
        if (active.length === 2) return 'BOTH';
        if (active.length === 1) return active[0] === 'port' ? 'PORT' : 'STBD';
        return 'OFF';
      }
      return this.mode;
    }

    cycle() {
      this.targetWheelAngle += Math.PI * 0.65;
      this.cycleFlash = 1.0;

      if (this.kind === 'manifold' && this.manifoldRoutes && this.manifoldRoutes.length > 0) {
        this.routeIndex = (this.routeIndex + 1) % this.manifoldRoutes.length;
        return this.getDisplayMode();
      }

      const idx = this.allowedModes.indexOf(this.mode);
      const nextIdx = (idx + 1) % this.allowedModes.length;
      this.mode = this.allowedModes[nextIdx];
      return this.mode;
    }

    update(dt, isHighlighted) {
      if (this.mode === 'BUILD') {
        this.targetWheelAngle += dt * 1.4;
      } else if (this.mode === 'VENT') {
        this.targetWheelAngle -= dt * 2.1;
      }
      this.wheelAngle = U.lerp(this.wheelAngle, this.targetWheelAngle, Math.min(1, dt * 12));
      if (this.cycleFlash > 0) this.cycleFlash = Math.max(0, this.cycleFlash - dt * 2.4);
      this.hoverGlow = U.lerp(this.hoverGlow, isHighlighted ? 1 : 0, Math.min(1, dt * 10));

      let emitVent = false;
      if (this.mode === 'VENT') {
        this.ventPulseTimer -= dt;
        if (this.ventPulseTimer <= 0) {
          this.ventPulseTimer = 0.085;
          emitVent = true;
        }
      }
      return { emitVent };
    }
  }

  HA.Autoclave = Autoclave;
  HA.SteamValve = SteamValve;
})(typeof window !== 'undefined' ? window : globalThis);
