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

    _updateWinchAndTrays(_dt, _input) {
      // Extended in Phase 14
    }

    _updateValvesAndAutoclaves(_dt, _input) {
      // Extended in Phase 15
    }

    _updateShadowHazard(_dt) {
      // Extended in Phase 16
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
