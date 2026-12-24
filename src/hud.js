(function (global) {
  'use strict';

  const HA = (global.HarpoonAutoclave = global.HarpoonAutoclave || {});
  const C = HA.CONFIG;
  const U = HA.Utils;

  class GameHUD {
    render(ctx, engine) {
      if (engine.mode !== 'playing' && engine.mode !== 'paused') return;

      this._drawTopBar(ctx, engine);
      this._drawPressureStrip(ctx, engine);
      this._drawBottomBar(ctx, engine);
      this._drawContextualHint(ctx, engine);
    }

    _drawPanel(ctx, x, y, w, h, stroke = 'rgba(231, 184, 99, 0.48)') {
      ctx.save();
      ctx.fillStyle = 'rgba(11, 21, 30, 0.84)';
      U.roundRectPath(ctx, x, y, w, h, 9);
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
    }

    _drawTopBar(ctx, engine) {
      const lvl = engine.level;

      // Left panel: Level badge & sterilized trays counter
      this._drawPanel(ctx, 18, 14, 290, 52);
      ctx.save();
      ctx.fillStyle = '#e7b863';
      ctx.font = 'bold 11px "Cascadia Code", Consolas, monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`LVL ${lvl.id} • ${lvl.code}`, 32, 33);

      ctx.fillStyle = '#f4efe3';
      ctx.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(lvl.name, 32, 52);

      // Tray pips right side
      const total = engine.stats.totalTrays;
      const done = engine.stats.sterilized;
      ctx.textAlign = 'right';
      ctx.fillStyle = done === total ? '#3de0b6' : '#f4efe3';
      ctx.font = 'bold 12px "Cascadia Code", Consolas, monospace';
      ctx.fillText(`TRAYS ${done}/${total}`, 292, 33);

      const startX = 292 - (total - 1) * 18;
      for (let i = 0; i < total; i++) {
        ctx.fillStyle = i < done ? '#3de0b6' : 'rgba(231, 184, 99, 0.25)';
        ctx.strokeStyle = i < done ? '#caffef' : '#a88344';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(startX + i * 18, 50, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();

      // Center panel: Countdown timer & Shadow echo status
      const timerLow = engine.timeRemaining <= 25;
      this._drawPanel(
        ctx,
        C.WORLD_W * 0.5 - 110,
        14,
        220,
        52,
        timerLow ? 'rgba(255, 82, 82, 0.78)' : 'rgba(231, 184, 99, 0.48)'
      );
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = timerLow ? '#ff6464' : '#ffe29c';
      ctx.font = 'bold 21px "Cascadia Code", Consolas, monospace';
      ctx.fillText(U.formatTime(engine.timeRemaining), C.WORLD_W * 0.5, 39);

      const s = engine.shadow;
      ctx.font = 'bold 10px "Cascadia Code", Consolas, monospace';
      if (!s.active) {
        ctx.fillStyle = '#c59bff';
        ctx.fillText(`ECHO WAKE IN ${s.getRemainingDelay().toFixed(1)}s`, C.WORLD_W * 0.5, 56);
      } else if (s.stunTimer > 0.05) {
        ctx.fillStyle = '#8cd6ff';
        ctx.fillText('ECHO DISRUPTED', C.WORLD_W * 0.5, 56);
      } else if (s.crossingSnap) {
        ctx.fillStyle = '#ff6b81';
        ctx.fillText('SHADOW ON SNAP ECHO!', C.WORLD_W * 0.5, 56);
      } else {
        ctx.fillStyle = '#b480ff';
        ctx.fillText('3.0s SHADOW ACTIVE', C.WORLD_W * 0.5, 56);
      }
      ctx.restore();

      // Right panel: Suit integrity pips & mute/restart hint
      this._drawPanel(ctx, C.WORLD_W - 308, 14, 290, 52);
      ctx.save();
      ctx.fillStyle = '#b4c2cb';
      ctx.font = 'bold 10.5px "Cascadia Code", Consolas, monospace';
      ctx.textAlign = 'left';
      ctx.fillText('SUIT INTEGRITY', C.WORLD_W - 294, 32);

      const maxHp = engine.player.maxIntegrity;
      const hp = engine.player.integrity;
      for (let i = 0; i < maxHp; i++) {
        const px = C.WORLD_W - 294 + i * 28;
        ctx.fillStyle = i < hp ? '#3de0b6' : 'rgba(255, 82, 82, 0.18)';
        ctx.strokeStyle = i < hp ? '#baffeb' : 'rgba(255, 82, 82, 0.55)';
        ctx.lineWidth = 1.6;
        U.roundRectPath(ctx, px, 40, 22, 14, 4);
        ctx.fill();
        ctx.stroke();
      }

      ctx.textAlign = 'right';
      ctx.fillStyle = '#e7b863';
      ctx.font = 'bold 10px "Cascadia Code", Consolas, monospace';
      ctx.fillText('[R] RESTART  [P] PAUSE', C.WORLD_W - 30, 34);
      ctx.fillStyle = engine.audio.muted ? '#ff8a80' : '#96c9b8';
      ctx.fillText(engine.audio.muted ? '[M] AUDIO OFF' : '[M] AUDIO ON', C.WORLD_W - 30, 52);
      ctx.restore();
    }

    _drawPressureStrip(ctx, engine) {
      const count = engine.autoclaves.length;
      const cardW = 196;
      const gap = 12;
      const totalW = count * cardW + (count - 1) * gap;
      const startX = (C.WORLD_W - totalW) * 0.5;
      const y = C.WORLD_H - 64;

      for (let i = 0; i < count; i++) {
        const a = engine.autoclaves[i];
        const x = startX + i * (cardW + gap);
        const over = a.isOverpressure();
        const safe = a.isInSafeBand();

        this._drawPanel(
          ctx,
          x,
          y,
          cardW,
          48,
          over ? 'rgba(255, 82, 82, 0.85)' : safe ? 'rgba(61, 224, 182, 0.75)' : 'rgba(231, 184, 99, 0.45)'
        );

        ctx.save();
        ctx.font = 'bold 10px "Cascadia Code", Consolas, monospace';
        ctx.textAlign = 'left';
        ctx.fillStyle = '#f4efe3';
        ctx.fillText(a.label, x + 12, y + 18);

        ctx.textAlign = 'right';
        ctx.fillStyle = over ? '#ff7c7c' : safe ? '#3de0b6' : '#ffbe4d';
        ctx.fillText(`${Math.round(a.pressure)} / ${a.safeMin}-${a.safeMax}`, x + cardW - 12, y + 18);

        // Bar track
        const bx = x + 12;
        const by = y + 27;
        const bw = cardW - 24;
        const bh = 11;
        ctx.fillStyle = '#0f1c26';
        U.roundRectPath(ctx, bx, by, bw, bh, 5);
        ctx.fill();

        // Safe zone slice
        const minF = a.safeMin / C.PRESSURE_MAX;
        const maxF = a.safeMax / C.PRESSURE_MAX;
        ctx.fillStyle = 'rgba(61, 224, 182, 0.38)';
        ctx.fillRect(bx + bw * minF, by + 1, bw * (maxF - minF), bh - 2);

        // Danger slice
        ctx.fillStyle = 'rgba(255, 82, 82, 0.35)';
        ctx.fillRect(bx + bw * maxF, by + 1, bw * (1 - maxF), bh - 2);

        // Needle marker
        const pf = U.clamp(a.displayPressure / C.PRESSURE_MAX, 0, 1);
        ctx.fillStyle = over ? '#ff5252' : safe ? '#3de0b6' : '#ffe29c';
        ctx.fillRect(bx + bw * pf - 2.5, by - 2, 5, bh + 4);
        ctx.restore();
      }
    }

    _drawBottomBar(ctx, engine) {
      // Bottom-left: Winch cable tension & cooldown indicator
      const winch = engine.winch;
      this._drawPanel(ctx, 18, C.WORLD_H - 64, 210, 48);
      ctx.save();
      ctx.font = 'bold 10px "Cascadia Code", Consolas, monospace';
      ctx.textAlign = 'left';
      const snapped = winch.snapCooldown > 0;
      ctx.fillStyle = snapped ? '#ff6464' : '#e7b863';
      ctx.fillText(
        snapped ? `REWINCHING ${winch.snapCooldown.toFixed(1)}s` : 'WINCH TENSION',
        30,
        C.WORLD_H - 46
      );

      const bx = 30;
      const by = C.WORLD_H - 36;
      const bw = 186;
      const bh = 10;
      ctx.fillStyle = '#0f1c26';
      U.roundRectPath(ctx, bx, by, bw, bh, 5);
      ctx.fill();

      const fillFrac = snapped ? 1 - winch.snapCooldown / C.WINCH_SNAP_COOLDOWN : winch.tension;
      ctx.fillStyle = snapped
        ? '#ff5252'
        : fillFrac > 0.72
        ? '#ff5252'
        : fillFrac > 0.45
        ? '#ffbe4d'
        : '#3de0b6';
      U.roundRectPath(ctx, bx, by, Math.max(2, bw * U.clamp(fillFrac, 0, 1)), bh, 5);
      ctx.fill();
      ctx.restore();

      // Bottom-right: Compact control reminder
      this._drawPanel(ctx, C.WORLD_W - 228, C.WORLD_H - 64, 210, 48);
      ctx.save();
      ctx.fillStyle = '#d4dee5';
      ctx.font = 'bold 10px "Cascadia Code", Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('WASD: MOVE  •  E: VALVE', C.WORLD_W - 123, C.WORLD_H - 45);
      ctx.fillStyle = '#e7b863';
      ctx.fillText('LMB/SPACE: HARPOON  RMB: DROP', C.WORLD_W - 123, C.WORLD_H - 27);
      ctx.restore();
    }

    _drawContextualHint(ctx, engine) {
      const h = engine.level.hints;
      if (!h) return;

      let text = '';
      let color = '#ffe29c';

      if (engine.levelIndex === 0) {
        if (!engine.guide.hasHarpoonedTray) {
          text = h.grabTray;
        } else if (!engine.guide.hasDockedTray) {
          text = h.reelTray;
        } else if (!engine.guide.hasCycledValve) {
          text = h.cycleValve;
        } else if (!engine.guide.hasSterilizedOne) {
          text = h.safeBand;
          color = '#3de0b6';
        } else if (engine.shadow.active) {
          text = h.shadowWarn;
          color = '#c59bff';
        }
      } else {
        if (engine.elapsedTime < 7) {
          text = h.grabTray;
        } else if (engine.elapsedTime < 14) {
          text = h.cycleValve;
        } else if (engine.elapsedTime < 21) {
          text = h.safeBand;
          color = '#3de0b6';
        } else if (engine.shadow.crossingSnap) {
          text = h.shadowWarn;
          color = '#ff8a9b';
        }
      }

      if (!text) return;

      ctx.save();
      ctx.font = 'bold 12px "Cascadia Code", Consolas, monospace';
      const w = ctx.measureText(text).width + 32;
      const x = (C.WORLD_W - w) * 0.5;
      const y = 76;
      ctx.fillStyle = 'rgba(11, 21, 30, 0.8)';
      U.roundRectPath(ctx, x, y, w, 28, 14);
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, C.WORLD_W * 0.5, y + 14.5);
      ctx.restore();
    }
  }

  HA.GameHUD = GameHUD;
})(typeof window !== 'undefined' ? window : globalThis);
