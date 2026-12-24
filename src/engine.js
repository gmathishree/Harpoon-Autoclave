(function (global) {
  'use strict';

  const HA = (global.HarpoonAutoclave = global.HarpoonAutoclave || {});
  const C = HA.CONFIG;
  const U = HA.Utils;

  class GameEngine {
    constructor(audio, particles, backdrop) {
      this.audio = audio;
      this.particles = particles;
      this.backdrop = backdrop;

      this.mode = 'title'; // 'title' | 'playing' | 'paused' | 'level_clear' | 'victory' | 'gameover'
      this.loseReason = '';
      this.levelIndex = 0;
      this.level = HA.LEVELS[0];

      this.player = new HA.Player(this.level.playerSpawn.x, this.level.playerSpawn.y, this.level.maxIntegrity);
      this.winch = new HA.WinchCable(this.level.winchMaxLength, this.level.snapSensitivity);
      this.shadow = new HA.ShadowHazard(C.SHADOW_DELAY_SEC);

      this.autoclaves = [];
      this.valves = [];
      this.anchors = [];
      this.trays = [];
      this.floatingTexts = [];

      this.timeRemaining = 150;
      this.elapsedTime = 0;
      this.hitstopTimer = 0;
      this.shakeMag = 0;
      this.shakeX = 0;
      this.shakeY = 0;

      // Run statistics
      this.stats = {
        sterilized: 0,
        totalTrays: 0,
        valvesCycled: 0,
        cablesSnapped: 0,
        blowouts: 0,
        shadowHits: 0,
        shadowStuns: 0,
      };

      // Guided onboarding stage flags (Level 1 especially)
      this.guide = {
        hasHarpoonedTray: false,
        hasDockedTray: false,
        hasCycledValve: false,
        hasSterilizedOne: false,
        shadowSeen: false,
      };

      this.onStateChange = null;
      this.loadLevel(0, false);
    }

    loadLevel(index, startPlaying = true) {
      const clampedIdx = U.clamp(index, 0, HA.LEVELS.length - 1);
      this.levelIndex = clampedIdx;
      this.level = HA.LEVELS[clampedIdx];

      this.player = new HA.Player(
        this.level.playerSpawn.x,
        this.level.playerSpawn.y,
        this.level.maxIntegrity
      );
      this.winch = new HA.WinchCable(this.level.winchMaxLength, this.level.snapSensitivity);
      this.shadow = new HA.ShadowHazard(C.SHADOW_DELAY_SEC);
      this.shadow.reset(this.player.x, this.player.y);

      this.autoclaves = this.level.autoclaves.map((d) => new HA.Autoclave(d));
      this.valves = this.level.valves.map((d) => new HA.SteamValve(d));
      this.anchors = this.level.anchors.map((d) => new HA.AnchorBolt(d));
      this.trays = this.level.trays.map((d) => new HA.SealedTray(d));

      this.particles.clear();
      this.floatingTexts = [];

      this.timeRemaining = this.level.timeLimit;
      this.elapsedTime = 0;
      this.hitstopTimer = 0;
      this.shakeMag = 0;
      this.loseReason = '';

      this.stats = {
        sterilized: 0,
        totalTrays: this.trays.length,
        valvesCycled: 0,
        cablesSnapped: 0,
        blowouts: 0,
        shadowHits: 0,
        shadowStuns: 0,
      };

      this.guide = {
        hasHarpoonedTray: false,
        hasDockedTray: false,
        hasCycledValve: false,
        hasSterilizedOne: false,
        shadowSeen: false,
      };

      this.setMode(startPlaying ? 'playing' : 'title');
    }

    setMode(newMode) {
      if (this.mode === newMode) return;
      this.mode = newMode;
      if (typeof this.onStateChange === 'function') {
        this.onStateChange(newMode, this);
      }
    }

    restartLevel() {
      this.loadLevel(this.levelIndex, true);
    }

    nextLevel() {
      if (this.levelIndex + 1 < HA.LEVELS.length) {
        this.loadLevel(this.levelIndex + 1, true);
      } else {
        this.loadLevel(0, true);
      }
    }

    togglePause() {
      if (this.mode === 'playing') this.setMode('paused');
      else if (this.mode === 'paused') this.setMode('playing');
    }

    addShake(amount) {
      this.shakeMag = Math.max(this.shakeMag, amount);
    }

    spawnText(x, y, text, color = '#f4efe3', duration = 1.25) {
      this.floatingTexts.push({
        x,
        y,
        vy: -38,
        text,
        color,
        life: 0,
        duration,
      });
    }

    _updateCameraShake(dt) {
      if (this.shakeMag > 0.2) {
        this.shakeX = (Math.random() * 2 - 1) * this.shakeMag;
        this.shakeY = (Math.random() * 2 - 1) * this.shakeMag;
        this.shakeMag *= Math.pow(0.82, dt * 60);
      } else {
        this.shakeMag = 0;
        this.shakeX = 0;
        this.shakeY = 0;
      }
    }

    _updateFloatingTexts(dt) {
      for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
        const ft = this.floatingTexts[i];
        ft.life += dt;
        ft.y += ft.vy * dt;
        ft.vy *= 0.96;
        if (ft.life >= ft.duration) {
          this.floatingTexts.splice(i, 1);
        }
      }
    }

    _isInsideAnyDeck(x, y, pad = 0) {
      for (const d of this.level.decks) {
        if (x >= d.x + pad && x <= d.x + d.w - pad && y >= d.y + pad && y <= d.y + d.h - pad) {
          return true;
        }
      }
      return false;
    }

    _constrainToDecks(entity, radius) {
      if (this._isInsideAnyDeck(entity.x, entity.y, radius * 0.45)) return;

      // Clamp to nearest point on any deck rectangle
      let bestX = entity.x;
      let bestY = entity.y;
      let bestDistSq = Infinity;
      for (const d of this.level.decks) {
        const cx = U.clamp(entity.x, d.x + radius * 0.55, d.x + d.w - radius * 0.55);
        const cy = U.clamp(entity.y, d.y + radius * 0.55, d.y + d.h - radius * 0.55);
        const d2 = U.distSq(entity.x, entity.y, cx, cy);
        if (d2 < bestDistSq) {
          bestDistSq = d2;
          bestX = cx;
          bestY = cy;
        }
      }
      const dx = bestX - entity.x;
      const dy = bestY - entity.y;
      entity.x = bestX;
      entity.y = bestY;
      // Dampen velocity heading off the deck edge
      if (dx !== 0) entity.vx *= 0.25;
      if (dy !== 0) entity.vy *= 0.25;
    }

    _resolveObstacles(entity, radius) {
      for (const wall of this.level.obstacles) {
        const res = U.circleRectResolve(entity.x, entity.y, radius, wall);
        if (res) {
          entity.x = res.x;
          entity.y = res.y;
          const dot = entity.vx * res.nx + entity.vy * res.ny;
          if (dot < 0) {
            entity.vx -= dot * res.nx * 1.15;
            entity.vy -= dot * res.ny * 1.15;
          }
        }
      }
    }

    _resolveAutoclaveBodyCollisions(entity, radius, skipAutoId = null) {
      for (const auto of this.autoclaves) {
        if (auto.id === skipAutoId) continue;
        const dx = entity.x - auto.x;
        const dy = entity.y - auto.y;
        const minDist = radius + auto.radius - 8;
        const d = Math.hypot(dx, dy);
        if (d < minDist && d > 1e-4) {
          const push = minDist - d;
          const nx = dx / d;
          const ny = dy / d;
          entity.x += nx * push;
          entity.y += ny * push;
        }
      }
    }

    _updatePlayerMovement(dt, input) {
      const move = input.getMoveVector();
      this.player.applyMovement(move, dt);
      this.player.aimAngle = U.angleBetween(this.player.x, this.player.y, input.mouseX, input.mouseY);
      this.player.updateTimers(dt);

      // Gentle ambient crosswind on Level 2 storm dock
      if (this.level.windPushX) {
        this.player.vx += this.level.windPushX * 0.45 * dt;
      }

      this._resolveObstacles(this.player, this.player.radius);
      this._constrainToDecks(this.player, this.player.radius);
    }

    _updateWinchAndTrays(dt, input) {
      const firePressed = input.mouseJustPressed || input.wasPressed('Space');
      const releasePressed = input.rightJustPressed;

      if (firePressed) {
        this.audio.unlock();
        if (this.winch.state === 'latched') {
          this.winch.release();
        } else {
          // If clicking very close to a valve within generous range, allow harpoon to hit it too
          const tx = input.hasMovedMouse
            ? input.mouseX
            : this.player.x + Math.cos(this.player.facing) * 180;
          const ty = input.hasMovedMouse
            ? input.mouseY
            : this.player.y + Math.sin(this.player.facing) * 180;
          if (this.winch.fire(this.player.x, this.player.y, tx, ty)) {
            this.audio.playHarpoonFire();
            this.player.actionPulse = 0.2;
          }
        }
      } else if (releasePressed && this.winch.isActive()) {
        this.winch.release();
      }

      const winchEvents = this.winch.update(dt, this.player, {
        trays: this.trays,
        valves: this.valves,
        anchors: this.anchors,
        obstacles: this.level.obstacles,
        shears: this.level.shears || [],
        reelHeld: input.isReelHeld(),
      });

      if (winchEvents.latched) {
        this.audio.playHarpoonLatch();
        this.particles.spawnSparks(winchEvents.latched.x, winchEvents.latched.y, 10, '#ffe09b', 60, 180);
        if (winchEvents.latched.type === 'tray') {
          this.guide.hasHarpoonedTray = true;
        }
      }

      if (winchEvents.cycledValve) {
        const { valve, mode } = winchEvents.cycledValve;
        this.stats.valvesCycled += 1;
        this.guide.hasCycledValve = true;
        this.audio.playValveCycle(mode);
        this.particles.spawnRing(valve.x, valve.y, 44, C.VALVE_COLORS[mode] || '#e7b863', 0.35, 3);
        this.spawnText(valve.x, valve.y - 34, `${valve.label}: ${mode}`, C.VALVE_COLORS[mode] || '#f4efe3', 1.1);
        if (mode === 'VENT') {
          this._applyVentImpulse(valve);
        }
      }

      if (winchEvents.creak > 0) {
        this.audio.playCableCreak(winchEvents.creak);
      }

      if (winchEvents.snapped) {
        const s = winchEvents.snapped;
        this.stats.cablesSnapped += 1;
        this.audio.playCableSnap();
        this.particles.spawnCableShreds(s.x, s.y, s.angle);
        this.addShake(9);
        this.hitstopTimer = 0.04;
        this.shadow.markSnapPoint();
        this.spawnText(s.x, s.y - 20, 'CABLE SNAPPED!', C.COLORS.crimson, 1.35);
      }

      // Update sealed trays physics, player nudge, dock-into-autoclave, and sterilization progress
      for (const tray of this.trays) {
        tray.updatePhysics(dt);

        if (tray.state === 'loose') {
          if (this.level.windPushX) {
            tray.vx += this.level.windPushX * 0.6 * dt;
          }

          // Gentle physical nudge when player walks into a loose tray
          const dx = tray.x - this.player.x;
          const dy = tray.y - this.player.y;
          const minDist = tray.radius + this.player.radius;
          const d = Math.hypot(dx, dy);
          if (d < minDist && d > 1e-4) {
            const nx = dx / d;
            const ny = dy / d;
            const overlap = minDist - d;
            tray.x += nx * overlap * 0.72;
            tray.y += ny * overlap * 0.72;
            tray.vx += nx * 42;
            tray.vy += ny * 42;
          }

          this._resolveObstacles(tray, tray.radius);
          this._constrainToDecks(tray, tray.radius);

          // Check docking into an open autoclave chamber
          for (const auto of this.autoclaves) {
            if (auto.dockedTrayId) continue;
            const distToChamber = U.dist(tray.x, tray.y, auto.x, auto.y);
            if (distToChamber <= auto.radius + C.TRAY_DOCK_SNAP_RADIUS) {
              tray.dockInto(auto);
              auto.dockedTrayId = tray.id;
              this.guide.hasDockedTray = true;
              if (this.winch.isLatchedTo('tray', tray.id)) {
                this.winch.release();
              }
              this.audio.playTrayDock();
              this.particles.spawnRing(auto.x, auto.y, auto.radius + 26, '#e7b863', 0.4, 3);
              this.spawnText(auto.x, auto.y - auto.radius - 14, `${tray.label} DOCKED`, '#ffe29c', 1.15);
              break;
            }
          }
        } else if (tray.state === 'docked') {
          const auto = this.autoclaves.find((a) => a.id === tray.dockedAutoclaveId);
          if (auto) {
            tray.x = auto.x;
            tray.y = auto.y;
            if (auto.isInSafeBand()) {
              tray.sterilizeProgress = Math.min(1, tray.sterilizeProgress + auto.sterilizeRate * dt);
              this.audio.playSterilizeTick(tray.sterilizeProgress);
              if (Math.random() < dt * 7.5) {
                this.particles.spawnSteamPuff(auto.x, auto.y - 12, 0, -44, 1, false);
              }
              if (tray.sterilizeProgress >= 1) {
                tray.markSterilized();
                auto.dockedTrayId = null;
                this.stats.sterilized += 1;
                this.guide.hasSterilizedOne = true;
                this.audio.playTraySterilized();
                this.particles.spawnSterilizeSparkles(auto.x, auto.y, 22);
                this.addShake(5);
                this.spawnText(auto.x, auto.y - auto.radius - 20, `${tray.label} STERILIZED!`, C.COLORS.tealSafe, 1.5);
                if (this.stats.sterilized >= this.stats.totalTrays) {
                  this.triggerVictory();
                  return;
                }
              }
            } else if (auto.coolDecayRate > 0 && tray.sterilizeProgress > 0) {
              tray.sterilizeProgress = Math.max(0, tray.sterilizeProgress - auto.coolDecayRate * dt);
            }
          }
        }
      }

      // Separate pairs of loose trays so they never overlap
      for (let i = 0; i < this.trays.length; i++) {
        const a = this.trays[i];
        if (a.state !== 'loose') continue;
        for (let j = i + 1; j < this.trays.length; j++) {
          const b = this.trays[j];
          if (b.state !== 'loose') continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const minD = a.radius + b.radius + 2;
          const d = Math.hypot(dx, dy);
          if (d < minD && d > 1e-4) {
            const push = (minD - d) * 0.5;
            const nx = dx / d;
            const ny = dy / d;
            a.x -= nx * push;
            a.y -= ny * push;
            b.x += nx * push;
            b.y += ny * push;
          }
        }
      }
    }

    _applyVentImpulse(valve) {
      const dir = valve.ventDir || { x: 0, y: -1 };
      const originX = valve.x + dir.x * (valve.radius + 4);
      const originY = valve.y + dir.y * (valve.radius + 4);
      this.particles.spawnSteamJet(originX, originY, dir.x, dir.y, 12, '#d8f3ff');
      this.audio.playSteamVent();

      // Push player slightly if standing right inside the vent cone
      const px = this.player.x - valve.x;
      const py = this.player.y - valve.y;
      const pDist = Math.hypot(px, py);
      if (pDist < 135 && pDist > 1) {
        const dot = (px * dir.x + py * dir.y) / pDist;
        if (dot > 0.35) {
          this.player.vx += dir.x * 160;
          this.player.vy += dir.y * 160;
        }
      }

      // Tactical reward: venting steam right into the Shadow Hazard briefly disrupts it!
      if (this.shadow.active) {
        const sx = this.shadow.x - valve.x;
        const sy = this.shadow.y - valve.y;
        const sDist = Math.hypot(sx, sy);
        if (sDist < 190 && sDist > 1) {
          const dot = (sx * dir.x + sy * dir.y) / sDist;
          if (dot > 0.25 && this.shadow.stun(C.SHADOW_STUN_TIME)) {
            this.stats.shadowStuns += 1;
            this.audio.playShadowStun();
            this.particles.spawnRing(this.shadow.x, this.shadow.y, 44, '#6ec8ff', 0.35, 3);
            this.spawnText(this.shadow.x, this.shadow.y - 26, 'SHADOW STUNNED!', '#8cd6ff', 1.1);
          }
        }
      }
    }

    _updateValvesAndAutoclaves(dt, input) {
      // Player physical solidity around autoclave casings
      this._resolveAutoclaveBodyCollisions(this.player, this.player.radius);

      const nearestValve = this.getNearestInteractableValve(C.INTERACT_RADIUS);

      // E key cycles nearest valve wheel
      if (input.wasPressed('KeyE') && nearestValve) {
        this.audio.unlock();
        const mode = nearestValve.cycle();
        this.stats.valvesCycled += 1;
        this.guide.hasCycledValve = true;
        this.audio.playValveCycle(mode);
        const col = nearestValve.kind === 'manifold' ? '#e7b863' : C.VALVE_COLORS[mode] || '#e7b863';
        this.particles.spawnRing(nearestValve.x, nearestValve.y, 46, col, 0.36, 3);
        this.spawnText(nearestValve.x, nearestValve.y - 34, `${nearestValve.label}: ${mode}`, col, 1.15);
        this.player.actionPulse = 0.22;
        if (mode === 'VENT') {
          this._applyVentImpulse(nearestValve);
        }
      }

      // Update valve wheels & continuous vent jets
      for (const valve of this.valves) {
        const hover =
          valve === nearestValve ||
          U.dist(input.mouseX, input.mouseY, valve.x, valve.y) <= valve.radius + 14;
        const vEvents = valve.update(dt, hover);
        if (vEvents.emitVent) {
          const dir = valve.ventDir || { x: 0, y: -1 };
          this.particles.spawnSteamJet(
            valve.x + dir.x * (valve.radius + 2),
            valve.y + dir.y * (valve.radius + 2),
            dir.x,
            dir.y,
            2,
            '#cdeeff'
          );
          if (this.shadow.active) {
            const sDist = U.dist(this.shadow.x, this.shadow.y, valve.x, valve.y);
            if (sDist < 120 && this.shadow.stun(0.75)) {
              this.stats.shadowStuns += 1;
              this.audio.playShadowStun();
              this.spawnText(this.shadow.x, this.shadow.y - 24, 'DISRUPTED', '#8cd6ff', 0.9);
            }
          }
        }
      }

      // Update autoclaves pressure & blowouts
      for (const auto of this.autoclaves) {
        const aEvents = auto.update(dt, this.valves);
        if (aEvents.emitSteam) {
          const hot = auto.isOverpressure();
          this.particles.spawnSteamPuff(
            auto.x,
            auto.y - auto.radius * 0.72,
            (Math.random() - 0.5) * 18,
            hot ? -78 : -38,
            hot ? 2 : 1,
            hot
          );
        }

        if (aEvents.spiked) {
          this.addShake(4);
          this.particles.spawnRing(auto.x, auto.y, auto.radius + 32, C.COLORS.amberWarn, 0.45, 3);
          this.spawnText(auto.x, auto.y - auto.radius - 18, 'PRESSURE SURGE!', C.COLORS.amberWarn, 1.3);
        }

        if (aEvents.blowout) {
          this.stats.blowouts += 1;
          this.audio.playBlowout();
          this.particles.spawnBlowoutBurst(auto.x, auto.y);
          this.addShake(14);
          this.hitstopTimer = 0.08;
          this.spawnText(auto.x, auto.y - auto.radius - 22, 'BLOWOUT!', C.COLORS.crimson, 1.6);

          // Eject any docked tray slightly outward
          if (auto.dockedTrayId) {
            const docked = this.trays.find((t) => t.id === auto.dockedTrayId);
            if (docked && docked.state === 'docked') {
              const ang = Math.random() * Math.PI * 2;
              docked.undock(Math.cos(ang) * 140, Math.sin(ang) * 140);
            }
            auto.dockedTrayId = null;
          }

          // Damage suit integrity on blowout
          this.player.damage(1);
          if (this.player.integrity <= 0) {
            this.triggerDefeat('AUTOCLAVE BLOWOUT');
            return;
          }
        }
      }
    }

    _updateShadowHazard(dt) {
      const sEvents = this.shadow.update(dt, this.player);

      if (sEvents.activated) {
        this.guide.shadowSeen = true;
        this.particles.spawnRing(this.shadow.x, this.shadow.y, 72, C.COLORS.shadowGlow, 0.6, 3.5);
        this.spawnText(this.shadow.x, this.shadow.y - 30, 'ECHO SHADOW ACTIVE', '#c59bff', 1.45);
      }

      if (sEvents.emitWisp) {
        this.particles.spawnShadowWisp(this.shadow.x, this.shadow.y);
      }

      if (this.shadow.checkPlayerCollision(this.player)) {
        const hit = this.player.damage(1);
        if (hit) {
          this.stats.shadowHits += 1;
          this.audio.playShadowHit();
          this.addShake(13);
          this.hitstopTimer = 0.07;
          this.particles.spawnRing(this.player.x, this.player.y, 64, C.COLORS.shadowEye, 0.45, 4);
          this.particles.spawnSparks(this.player.x, this.player.y, 16, C.COLORS.shadowGlow, 90, 240);

          const dx = this.player.x - this.shadow.x;
          const dy = this.player.y - this.shadow.y;
          const n = U.normalize(dx, dy);
          this.player.vx += (n.len > 0 ? n.x : 1) * 260;
          this.player.vy += (n.len > 0 ? n.y : 0) * 260;

          this.spawnText(this.player.x, this.player.y - 30, 'SHADOW STRIKE!', C.COLORS.shadowEye, 1.3);
          // Give the player a clean breather after a strike so they cannot be chain-hit on the spot
          this.shadow.stun(0.85);

          if (this.player.integrity <= 0) {
            this.triggerDefeat('SHADOW CAUGHT YOU');
          }
        }
      }
    }

    getNearestInteractableValve(maxRadius = C.INTERACT_RADIUS) {
      let best = null;
      let bestD = maxRadius;
      for (const v of this.valves) {
        const d = U.dist(this.player.x, this.player.y, v.x, v.y);
        if (d <= bestD) {
          bestD = d;
          best = v;
        }
      }
      return best;
    }

    triggerDefeat(reason) {
      if (this.mode !== 'playing') return;
      this.loseReason = reason;
      this.addShake(12);
      this.audio.playDefeat();
      this.setMode('gameover');
    }

    triggerVictory() {
      if (this.mode !== 'playing') return;
      this.audio.playVictory();
      if (this.levelIndex + 1 < HA.LEVELS.length) {
        this.setMode('level_clear');
      } else {
        this.setMode('victory');
      }
    }

    step(dt, input) {
      this.backdrop.update(dt, this.level.windStrength || 1.0);
      this.particles.update(dt);
      this._updateFloatingTexts(dt);
      this._updateCameraShake(dt);

      if (this.mode === 'title') {
        // Gentle idle animations behind title overlay
        for (const a of this.autoclaves) {
          a.pulsePhase += dt * 1.8;
          if (Math.random() < dt * 1.8) {
            this.particles.spawnSteamPuff(a.x, a.y - a.radius * 0.65, 0, -28, 1, true);
          }
        }
        for (const v of this.valves) {
          v.wheelAngle += dt * 0.35;
        }
        return;
      }

      if (this.mode !== 'playing') return;

      if (this.hitstopTimer > 0) {
        this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
        return;
      }

      this.elapsedTime += dt;
      this.timeRemaining = Math.max(0, this.timeRemaining - dt);
      if (this.timeRemaining <= 0) {
        this.triggerDefeat('DOCK SHIFT EXPIRED');
        return;
      }

      this._updatePlayerMovement(dt, input);
      this._updateWinchAndTrays(dt, input);
      this._updateValvesAndAutoclaves(dt, input);
      this._updateShadowHazard(dt);

      // Update anchor bolt highlight glow
      for (const anc of this.anchors) {
        anc.update(dt, this.winch.isLatchedTo('anchor', anc.id));
      }
    }
  }

  HA.GameEngine = GameEngine;
})(typeof window !== 'undefined' ? window : globalThis);
