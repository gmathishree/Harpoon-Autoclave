(function (global) {
  'use strict';

  const HA = (global.HarpoonAutoclave = global.HarpoonAutoclave || {});
  const C = HA.CONFIG;
  const U = HA.Utils;

  class Player {
    constructor(x, y, maxIntegrity = 3) {
      this.spawnX = x;
      this.spawnY = y;
      this.x = x;
      this.y = y;
      this.vx = 0;
      this.vy = 0;
      this.radius = C.PLAYER_RADIUS;
      this.aimAngle = 0;
      this.facing = 0;
      this.walkCycle = 0;
      this.maxIntegrity = maxIntegrity;
      this.integrity = maxIntegrity;
      this.invulnTimer = 0;
      this.hurtFlash = 0;
      this.actionPulse = 0;
    }

    reset() {
      this.x = this.spawnX;
      this.y = this.spawnY;
      this.vx = 0;
      this.vy = 0;
      this.walkCycle = 0;
      this.integrity = this.maxIntegrity;
      this.invulnTimer = 0;
      this.hurtFlash = 0;
      this.actionPulse = 0;
    }

    damage(amount = 1) {
      if (this.invulnTimer > 0) return false;
      this.integrity = Math.max(0, this.integrity - amount);
      this.invulnTimer = C.PLAYER_INVULN_TIME;
      this.hurtFlash = 0.45;
      return true;
    }

    updateTimers(dt) {
      if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
      if (this.hurtFlash > 0) this.hurtFlash = Math.max(0, this.hurtFlash - dt);
      if (this.actionPulse > 0) this.actionPulse = Math.max(0, this.actionPulse - dt);
    }

    applyMovement(moveVec, dt) {
      this.vx += moveVec.x * C.PLAYER_ACCEL * dt;
      this.vy += moveVec.y * C.PLAYER_ACCEL * dt;
      const drag = Math.pow(C.PLAYER_DRAG, dt * 60);
      this.vx *= drag;
      this.vy *= drag;

      const speed = Math.hypot(this.vx, this.vy);
      if (speed > C.PLAYER_MAX_SPEED) {
        const s = C.PLAYER_MAX_SPEED / speed;
        this.vx *= s;
        this.vy *= s;
      }

      this.x += this.vx * dt;
      this.y += this.vy * dt;

      if (speed > 18) {
        this.walkCycle += (speed / C.PLAYER_MAX_SPEED) * dt * 11;
        this.facing = Math.atan2(this.vy, this.vx);
      }
    }
  }

  class SealedTray {
    constructor(def) {
      this.id = def.id;
      this.label = def.label || def.id;
      this.spawnX = def.x;
      this.spawnY = def.y;
      this.x = def.x;
      this.y = def.y;
      this.vx = 0;
      this.vy = 0;
      this.radius = C.TRAY_RADIUS;
      this.lane = def.lane || 'main';
      this.state = 'loose'; // 'loose' | 'docked' | 'sterilized'
      this.dockedAutoclaveId = null;
      this.sterilizeProgress = 0; // 0..1
      this.pulse = Math.random() * Math.PI * 2;
      this.highlight = 0;
      this.completeFlash = 0;
    }

    reset() {
      this.x = this.spawnX;
      this.y = this.spawnY;
      this.vx = 0;
      this.vy = 0;
      this.state = 'loose';
      this.dockedAutoclaveId = null;
      this.sterilizeProgress = 0;
      this.highlight = 0;
      this.completeFlash = 0;
    }

    updatePhysics(dt) {
      this.pulse += dt * 3.2;
      if (this.highlight > 0) this.highlight = Math.max(0, this.highlight - dt * 2.5);
      if (this.completeFlash > 0) this.completeFlash = Math.max(0, this.completeFlash - dt * 1.4);

      if (this.state === 'loose') {
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        const drag = Math.pow(C.TRAY_DRAG, dt * 60);
        this.vx *= drag;
        this.vy *= drag;
        const sp = Math.hypot(this.vx, this.vy);
        if (sp < 4) {
          this.vx = 0;
          this.vy = 0;
        } else if (sp > 390) {
          const s = 390 / sp;
          this.vx *= s;
          this.vy *= s;
        }
      } else {
        this.vx = 0;
        this.vy = 0;
      }
    }

    applyImpulse(fx, fy) {
      if (this.state !== 'loose') return;
      this.vx += fx;
      this.vy += fy;
    }

    dockInto(autoclave) {
      this.state = 'docked';
      this.dockedAutoclaveId = autoclave.id;
      this.x = autoclave.x;
      this.y = autoclave.y;
      this.vx = 0;
      this.vy = 0;
    }

    undock(pushX = 0, pushY = 38) {
      if (this.state !== 'docked') return;
      this.state = 'loose';
      this.dockedAutoclaveId = null;
      this.vx = pushX;
      this.vy = pushY;
    }

    markSterilized() {
      this.state = 'sterilized';
      this.sterilizeProgress = 1;
      this.completeFlash = 1;
    }
  }

  class AnchorBolt {
    constructor(def) {
      this.id = def.id;
      this.x = def.x;
      this.y = def.y;
      this.radius = def.radius || 14;
      this.label = def.label || '';
      this.pulse = Math.random() * Math.PI * 2;
      this.activeGlow = 0;
    }

    update(dt, isLatched) {
      this.pulse += dt * 2.5;
      const target = isLatched ? 1 : 0;
      this.activeGlow = U.lerp(this.activeGlow, target, Math.min(1, dt * 8));
    }
  }

  HA.Player = Player;
  HA.SealedTray = SealedTray;
  HA.AnchorBolt = AnchorBolt;
})(typeof window !== 'undefined' ? window : globalThis);
