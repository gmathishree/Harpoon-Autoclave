(function (global) {
  'use strict';

  const HA = (global.HarpoonAutoclave = global.HarpoonAutoclave || {});
  const C = HA.CONFIG;
  const U = HA.Utils;

  class ShadowHazard {
    constructor(delaySec = C.SHADOW_DELAY_SEC) {
      this.delaySec = delaySec;
      this.history = []; // [{ t, x, y, angle, snapped }]
      this.elapsed = 0;
      this.active = false;
      this.x = -100;
      this.y = -100;
      this.angle = 0;
      this.radius = C.SHADOW_RADIUS;
      this.stunTimer = 0;
      this.crossingSnap = false;
      this.pulse = 0;
      this.wispTimer = 0;
      this.spawnFlash = 0;
      this.pendingSnapMark = false;
      this.hitFlash = 0;
    }

    reset(startX, startY) {
      this.history = [{ t: 0, x: startX, y: startY, angle: 0, snapped: false }];
      this.elapsed = 0;
      this.active = false;
      this.x = startX;
      this.y = startY;
      this.angle = 0;
      this.stunTimer = 0;
      this.crossingSnap = false;
      this.pulse = 0;
      this.wispTimer = 0;
      this.spawnFlash = 0;
      this.pendingSnapMark = false;
      this.hitFlash = 0;
    }

    markSnapPoint() {
      // Tag the player's current moment so when the shadow retraces it 3s later,
      // it visibly flares while crossing right through the snapped cable echo!
      this.pendingSnapMark = true;
    }

    stun(duration = C.SHADOW_STUN_TIME) {
      if (!this.active) return false;
      if (this.stunTimer > 0.2) return false;
      this.stunTimer = Math.max(this.stunTimer, duration);
      this.hitFlash = 0.6;
      return true;
    }

    getRemainingDelay() {
      return Math.max(0, this.delaySec - this.elapsed);
    }

    _sampleAt(targetTime) {
      if (this.history.length === 0) return null;
      if (targetTime <= this.history[0].t) return this.history[0];
      const last = this.history[this.history.length - 1];
      if (targetTime >= last.t) return last;

      // Binary search for bracketing frames
      let lo = 0;
      let hi = this.history.length - 1;
      while (lo + 1 < hi) {
        const mid = (lo + hi) >> 1;
        if (this.history[mid].t <= targetTime) lo = mid;
        else hi = mid;
      }

      const a = this.history[lo];
      const b = this.history[hi];
      const span = b.t - a.t;
      const frac = span > 1e-5 ? (targetTime - a.t) / span : 0;
      return {
        t: targetTime,
        x: U.lerp(a.x, b.x, frac),
        y: U.lerp(a.y, b.y, frac),
        angle: a.angle,
        snapped: a.snapped || b.snapped,
      };
    }

    update(dt, player) {
      this.elapsed += dt;
      this.pulse += dt * 4.5;
      if (this.spawnFlash > 0) this.spawnFlash = Math.max(0, this.spawnFlash - dt * 1.4);
      if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt * 2.2);

      // Record current player state every fixed tick
      this.history.push({
        t: this.elapsed,
        x: player.x,
        y: player.y,
        angle: player.facing,
        snapped: this.pendingSnapMark,
      });
      this.pendingSnapMark = false;

      // Trim history older than delaySec + 1.5s margin
      const cutoff = this.elapsed - (this.delaySec + 1.5);
      while (this.history.length > 2 && this.history[1].t < cutoff) {
        this.history.shift();
      }

      const events = {
        activated: false,
        emitWisp: false,
        crossingSnap: false,
      };

      if (this.stunTimer > 0) {
        this.stunTimer = Math.max(0, this.stunTimer - dt);
      }

      if (this.elapsed >= this.delaySec) {
        if (!this.active) {
          this.active = true;
          this.spawnFlash = 1.0;
          events.activated = true;
        }
        const targetTime = this.elapsed - this.delaySec;
        const sample = this._sampleAt(targetTime);
        if (sample) {
          // Even when briefly stunned by a steam vent, its echo clock keeps advancing slowly
          const followRate = this.stunTimer > 0 ? 1.8 : 18.0;
          this.x = U.lerp(this.x, sample.x, Math.min(1, dt * followRate));
          this.y = U.lerp(this.y, sample.y, Math.min(1, dt * followRate));
          this.angle = sample.angle;
          this.crossingSnap = Boolean(sample.snapped);
          events.crossingSnap = this.crossingSnap;
        }

        this.wispTimer -= dt;
        if (this.wispTimer <= 0) {
          this.wispTimer = this.crossingSnap ? 0.035 : 0.075;
          events.emitWisp = true;
        }
      } else {
        // Stay anchored at spawn previewing awakening
        const first = this.history[0];
        if (first) {
          this.x = first.x;
          this.y = first.y;
        }
      }

      return events;
    }

    getUpcomingPathPoints(stride = 4) {
      // Points along the player's last 3s path from the shadow's current time forward to player
      if (this.history.length < 2) return [];
      const startTime = Math.max(0, this.elapsed - this.delaySec);
      const pts = [];
      for (let i = 0; i < this.history.length; i += stride) {
        const h = this.history[i];
        if (h.t >= startTime) {
          pts.push(h);
        }
      }
      const last = this.history[this.history.length - 1];
      if (last && (pts.length === 0 || pts[pts.length - 1] !== last)) {
        pts.push(last);
      }
      return pts;
    }

    checkPlayerCollision(player) {
      if (!this.active || this.stunTimer > 0.25) return false;
      const d = U.dist(this.x, this.y, player.x, player.y);
      return d <= this.radius + player.radius - 6;
    }
  }

  HA.ShadowHazard = ShadowHazard;
})(typeof window !== 'undefined' ? window : globalThis);
