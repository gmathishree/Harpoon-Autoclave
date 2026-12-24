(function (global) {
  'use strict';

  const HA = (global.HarpoonAutoclave = global.HarpoonAutoclave || {});
  const C = HA.CONFIG;
  const U = HA.Utils;

  class WinchCable {
    constructor(maxLength = 340, snapSensitivity = 1.0) {
      this.maxLength = maxLength;
      this.snapSensitivity = snapSensitivity;
      this.state = 'idle'; // 'idle' | 'flying' | 'latched' | 'retracting' | 'snapped'
      this.tipX = 0;
      this.tipY = 0;
      this.dirX = 1;
      this.dirY = 0;
      this.restLength = maxLength;
      this.tension = 0; // 0..1
      this.snapCooldown = 0;
      this.targetType = null; // 'tray' | 'valve' | 'anchor'
      this.targetId = null;
      this.vibePhase = 0;
      this.lastSnapPoints = []; // recent broken cable ghost markers
      this.snapCount = 0;
    }

    configure(maxLength, snapSensitivity = 1.0) {
      this.maxLength = maxLength;
      this.snapSensitivity = snapSensitivity;
    }

    reset() {
      this.state = 'idle';
      this.tension = 0;
      this.snapCooldown = 0;
      this.targetType = null;
      this.targetId = null;
      this.lastSnapPoints = [];
      this.snapCount = 0;
    }

    isActive() {
      return this.state === 'flying' || this.state === 'latched' || this.state === 'retracting';
    }

    isLatchedTo(type, id) {
      return this.state === 'latched' && this.targetType === type && this.targetId === id;
    }

    fire(originX, originY, targetX, targetY) {
      if (this.state === 'snapped' || this.snapCooldown > 0) return false;
      const n = U.normalize(targetX - originX, targetY - originY);
      if (n.len < 6) return false;
      this.state = 'flying';
      this.tipX = originX + n.x * 16;
      this.tipY = originY + n.y * 16;
      this.dirX = n.x;
      this.dirY = n.y;
      this.tension = 0;
      this.targetType = null;
      this.targetId = null;
      return true;
    }

    release() {
      if (this.state === 'latched' || this.state === 'flying') {
        this.state = 'retracting';
        this.targetType = null;
        this.targetId = null;
        this.tension *= 0.4;
      }
    }

    forceSnap(playerX, playerY, midX, midY) {
      const sx = midX !== undefined ? midX : (playerX + this.tipX) * 0.5;
      const sy = midY !== undefined ? midY : (playerY + this.tipY) * 0.5;
      const angle = Math.atan2(this.tipY - playerY, this.tipX - playerX);
      this.state = 'snapped';
      this.snapCooldown = C.WINCH_SNAP_COOLDOWN;
      this.tension = 0;
      this.targetType = null;
      this.targetId = null;
      this.snapCount += 1;
      this.lastSnapPoints.push({
        x1: playerX,
        y1: playerY,
        x2: this.tipX,
        y2: this.tipY,
        midX: sx,
        midY: sy,
        angle,
        life: 0,
        duration: 5.5,
      });
      if (this.lastSnapPoints.length > 6) {
        this.lastSnapPoints.shift();
      }
      return { x: sx, y: sy, angle };
    }

    _updateSnapMarkers(dt) {
      for (let i = this.lastSnapPoints.length - 1; i >= 0; i--) {
        const m = this.lastSnapPoints[i];
        m.life += dt;
        if (m.life >= m.duration) {
          this.lastSnapPoints.splice(i, 1);
        }
      }
    }

    update(dt, player, context) {
      this._updateSnapMarkers(dt);
      this.vibePhase += dt * (18 + this.tension * 48);

      const events = {
        latched: null,
        snapped: null,
        cycledValve: null,
        creak: 0,
      };

      if (this.snapCooldown > 0) {
        this.snapCooldown = Math.max(0, this.snapCooldown - dt);
        if (this.snapCooldown === 0 && this.state === 'snapped') {
          this.state = 'idle';
        }
      }

      if (this.state === 'idle' || this.state === 'snapped') {
        this.tipX = player.x;
        this.tipY = player.y;
        this.tension = Math.max(0, this.tension - C.WINCH_TENSION_DECAY * dt);
        return events;
      }

      if (this.state === 'flying') {
        this.tipX += this.dirX * C.WINCH_MAX_SPEED * dt;
        this.tipY += this.dirY * C.WINCH_MAX_SPEED * dt;

        // Check latch against loose trays first (most fun & forgiving)
        for (const tray of context.trays) {
          if (tray.state === 'sterilized') continue;
          const d = U.dist(this.tipX, this.tipY, tray.x, tray.y);
          if (d <= tray.radius + C.WINCH_GRAB_RADIUS * 0.65) {
            if (tray.state === 'docked') {
              // Allow pulling unsterilized tray back out only if player is far away? Keep docked safe.
              continue;
            }
            this.state = 'latched';
            this.targetType = 'tray';
            this.targetId = tray.id;
            this.tipX = tray.x;
            this.tipY = tray.y;
            this.restLength = Math.max(60, U.dist(player.x, player.y, tray.x, tray.y));
            events.latched = { type: 'tray', x: tray.x, y: tray.y };
            return events;
          }
        }

        // Check latch against steam valves -> cycles valve on harpoon impact!
        for (const valve of context.valves) {
          const d = U.dist(this.tipX, this.tipY, valve.x, valve.y);
          if (d <= valve.radius + 14) {
            const newMode = valve.cycle();
            this.state = 'retracting';
            this.tipX = valve.x;
            this.tipY = valve.y;
            events.cycledValve = { valve, mode: newMode };
            return events;
          }
        }

        // Check latch against anchor bolts (winch zip/swing!)
        for (const anchor of context.anchors) {
          const d = U.dist(this.tipX, this.tipY, anchor.x, anchor.y);
          if (d <= anchor.radius + 16) {
            this.state = 'latched';
            this.targetType = 'anchor';
            this.targetId = anchor.id;
            this.tipX = anchor.x;
            this.tipY = anchor.y;
            this.restLength = Math.max(54, U.dist(player.x, player.y, anchor.x, anchor.y));
            events.latched = { type: 'anchor', x: anchor.x, y: anchor.y };
            return events;
          }
        }

        // Check bulkhead obstacles
        for (const wall of context.obstacles) {
          if (U.pointInRect(this.tipX, this.tipY, wall)) {
            this.state = 'retracting';
            return events;
          }
        }

        // Max cable reach check
        if (U.dist(player.x, player.y, this.tipX, this.tipY) >= this.maxLength) {
          this.state = 'retracting';
        }
        return events;
      }

      if (this.state === 'retracting') {
        const dx = player.x - this.tipX;
        const dy = player.y - this.tipY;
        const d = Math.hypot(dx, dy);
        if (d <= 24) {
          this.state = 'idle';
          this.tipX = player.x;
          this.tipY = player.y;
          this.tension = 0;
        } else {
          const step = Math.min(d, C.WINCH_RETRACT_SPEED * dt);
          this.tipX += (dx / d) * step;
          this.tipY += (dy / d) * step;
        }
        return events;
      }

      if (this.state === 'latched') {
        let target = null;
        if (this.targetType === 'tray') {
          target = context.trays.find((t) => t.id === this.targetId);
          if (!target || target.state !== 'loose') {
            this.release();
            return events;
          }
        } else if (this.targetType === 'anchor') {
          target = context.anchors.find((a) => a.id === this.targetId);
          if (!target) {
            this.release();
            return events;
          }
        }

        this.tipX = target.x;
        this.tipY = target.y;

        const dx = target.x - player.x;
        const dy = target.y - player.y;
        const dist = Math.hypot(dx, dy) || 1;
        const nx = dx / dist;
        const ny = dy / dist;

        // Reeling shortens desired cable length
        if (context.reelHeld) {
          this.restLength = Math.max(46, this.restLength - C.WINCH_REEL_SHORTEN_RATE * dt);
        }

        if (this.targetType === 'tray') {
          // Pull tray toward player when stretched or reeling
          const pullStrength = context.reelHeld ? 1.55 : dist > this.restLength ? 1.1 : 0.35;
          const accel = C.WINCH_PULL_FORCE * 60 * pullStrength;
          if (dist > 40) {
            target.vx -= nx * accel * dt * (context.reelHeld ? 1.4 : 1.0);
            target.vy -= ny * accel * dt * (context.reelHeld ? 1.4 : 1.0);
          }
          // Gentle counter-pull on player when dragging heavy tray at high stretch
          if (dist > this.maxLength * 0.72) {
            const stretch = (dist - this.maxLength * 0.72) / (this.maxLength * 0.28);
            player.vx += nx * 190 * stretch * dt;
            player.vy += ny * 190 * stretch * dt;
          }
        } else if (this.targetType === 'anchor') {
          // Winch player swiftly toward anchor bolt when reeling!
          if (context.reelHeld && dist > 42) {
            player.vx += nx * 980 * dt;
            player.vy += ny * 980 * dt;
          } else if (dist > this.restLength) {
            player.vx += nx * 520 * dt;
            player.vy += ny * 520 * dt;
          }
        }

        // Tension accumulation: over-extension + steam-shear hazards
        let tensionDelta = -C.WINCH_TENSION_DECAY;
        const stretchRatio = dist / this.maxLength;
        if (stretchRatio > 0.78) {
          tensionDelta = C.WINCH_TENSION_RISE * (1 + (stretchRatio - 0.78) * 3.8) * this.snapSensitivity;
        }

        // Check if cable crosses any steam-shear cutter vent (Level 2 hazard)
        let shearHit = null;
        for (const shear of context.shears) {
          const hitDist = U.pointToSegmentDist(shear.x, shear.y, player.x, player.y, this.tipX, this.tipY);
          if (hitDist < shear.radius) {
            shearHit = shear;
            tensionDelta = Math.max(tensionDelta, 1.45 * this.snapSensitivity);
            break;
          }
        }

        this.tension = U.clamp(this.tension + tensionDelta * dt, 0, 1.05);
        if (this.tension > 0.35) {
          events.creak = this.tension;
        }

        // Snap if tension maxes out or wildly over-stretched
        if (this.tension >= 1.0 || dist > this.maxLength * 1.18) {
          const snapPos = shearHit
            ? { x: shearHit.x, y: shearHit.y }
            : { x: (player.x + this.tipX) * 0.5, y: (player.y + this.tipY) * 0.5 };
          events.snapped = this.forceSnap(player.x, player.y, snapPos.x, snapPos.y);
          // Recoil kick
          player.vx -= nx * 135;
          player.vy -= ny * 135;
        }
      }

      return events;
    }
  }

  HA.WinchCable = WinchCable;
})(typeof window !== 'undefined' ? window : globalThis);
