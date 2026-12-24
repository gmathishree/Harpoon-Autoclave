(function (global) {
  'use strict';

  const HA = (global.HarpoonAutoclave = global.HarpoonAutoclave || {});
  const C = HA.CONFIG;
  const U = HA.Utils;

  class GameRenderer {
    constructor() {
      this.time = 0;
    }

    render(ctx, engine, input, hud) {
      this.time += 1 / 60;
      const level = engine.level;

      ctx.save();
      ctx.translate(engine.shakeX, engine.shakeY);

      // 1. Parallax sky-whale cloud deck
      engine.backdrop.render(ctx, level.theme || 'dawn');

      // 2. Mooring underside struts & dock plates
      this._drawDecks(ctx, level);

      // 3. Brass steam pipes & animated flow indicators
      this._drawPipes(ctx, engine);

      // 4. Steam-shear chasm vents (Level 2)
      this._drawShearVents(ctx, level.shears || []);

      // 5. Bulkhead obstacles
      this._drawObstacles(ctx, level.obstacles || []);

      // 6. Anchor bolts
      this._drawAnchors(ctx, engine.anchors, engine.winch);

      // 7. Dock lanterns ambient glow
      this._drawLanterns(ctx, level.lanterns || []);

      // 8. Trailing shadow 3s echo path & snap ghosts (Phase 19)
      this._drawShadowTrail(ctx, engine);

      // 9. Autoclaves & steam valves (Phase 18)
      this._drawAutoclaves(ctx, engine);
      this._drawValves(ctx, engine, input);

      // 10. Sealed trays (Phase 18)
      this._drawTrays(ctx, engine);

      // 11. Harpoon winch cable & broken snap fragments (Phase 18)
      this._drawWinchCable(ctx, engine, input);

      // 12. Player Dock Engineer (Phase 18)
      this._drawPlayer(ctx, engine, input);

      // 13. Trailing Shadow Hazard body (Phase 19)
      this._drawShadowHazard(ctx, engine);

      // 14. Particles & floating callouts
      engine.particles.render(ctx);
      this._drawFloatingTexts(ctx, engine.floatingTexts);

      // 15. Aim reticle during gameplay
      if (engine.mode === 'playing') {
        this._drawReticle(ctx, engine, input);
      }

      ctx.restore();

      // 16. Edge danger vignettes & screen-space HUD
      this._drawDangerVignette(ctx, engine);
      if (hud && typeof hud.render === 'function') {
        hud.render(ctx, engine);
      }
    }

    _drawDecks(ctx, level) {
      const decks = level.decks || [];

      // Underside hull shadow & mooring chains
      for (const d of decks) {
        ctx.save();
        ctx.fillStyle = 'rgba(7, 14, 22, 0.52)';
        U.roundRectPath(ctx, d.x + 6, d.y + 18, d.w, d.h, 14);
        ctx.fill();

        // Steel support ribs underneath deck edges
        ctx.fillStyle = '#182634';
        for (let rx = d.x + 36; rx < d.x + d.w - 30; rx += 92) {
          ctx.fillRect(rx, d.y + d.h - 4, 16, 16);
        }
        ctx.restore();
      }

      // Main deck surface plates
      for (const d of decks) {
        ctx.save();
        const grad = ctx.createLinearGradient(d.x, d.y, d.x, d.y + d.h);
        grad.addColorStop(0, '#314759');
        grad.addColorStop(0.5, '#263847');
        grad.addColorStop(1, '#1c2b37');
        ctx.fillStyle = grad;
        U.roundRectPath(ctx, d.x, d.y, d.w, d.h, 12);
        ctx.fill();

        // Clipped riveted grating texture
        ctx.save();
        U.roundRectPath(ctx, d.x + 3, d.y + 3, d.w - 6, d.h - 6, 10);
        ctx.clip();

        ctx.strokeStyle = 'rgba(255, 232, 185, 0.05)';
        ctx.lineWidth = 1;
        for (let gx = d.x; gx <= d.x + d.w; gx += 46) {
          ctx.beginPath();
          ctx.moveTo(gx, d.y);
          ctx.lineTo(gx, d.y + d.h);
          ctx.stroke();
        }
        for (let gy = d.y; gy <= d.y + d.h; gy += 46) {
          ctx.beginPath();
          ctx.moveTo(d.x, gy);
          ctx.lineTo(d.x + d.w, gy);
          ctx.stroke();
        }

        // Subtle brass deck rivets along perimeter
        ctx.fillStyle = 'rgba(231, 184, 99, 0.34)';
        for (let rx = d.x + 16; rx < d.x + d.w - 12; rx += 54) {
          ctx.beginPath();
          ctx.arc(rx, d.y + 10, 2.2, 0, Math.PI * 2);
          ctx.arc(rx, d.y + d.h - 10, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }

        // Stenciled bay label
        if (d.label) {
          ctx.fillStyle = 'rgba(244, 239, 227, 0.14)';
          ctx.font = 'bold 12px "Cascadia Code", Consolas, monospace';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillText(d.label, d.x + 18, d.y + 18);
        }
        ctx.restore();

        // Outer riveted brass rim
        ctx.strokeStyle = '#9c7336';
        ctx.lineWidth = 3.5;
        U.roundRectPath(ctx, d.x, d.y, d.w, d.h, 12);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255, 227, 160, 0.3)';
        ctx.lineWidth = 1;
        U.roundRectPath(ctx, d.x + 3, d.y + 3, d.w - 6, d.h - 6, 10);
        ctx.stroke();
        ctx.restore();
      }
    }

    _drawPipes(ctx, engine) {
      const pipes = engine.level.pipes || [];
      for (const pipe of pipes) {
        if (!pipe.points || pipe.points.length < 2) continue;
        const valve = engine.valves.find((v) => v.id === pipe.fromValve);
        const activeTargets = valve ? valve.getActiveTargets() : [];
        const isFlowingToTarget = activeTargets.includes(pipe.toAutoclave);
        const mode = valve ? valve.mode : 'OFF';

        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        const tracePath = () => {
          ctx.beginPath();
          ctx.moveTo(pipe.points[0][0], pipe.points[0][1]);
          for (let i = 1; i < pipe.points.length; i++) {
            ctx.lineTo(pipe.points[i][0], pipe.points[i][1]);
          }
        };

        // Pipe outer casing shadow
        tracePath();
        ctx.strokeStyle = '#121d26';
        ctx.lineWidth = 18;
        ctx.stroke();

        // Aged copper/brass pipe body
        tracePath();
        ctx.strokeStyle = isFlowingToTarget && mode === 'BUILD' ? '#a66b32' : '#5f4934';
        ctx.lineWidth = 12;
        ctx.stroke();

        // Animated flow sheen when pressurized
        if (isFlowingToTarget && mode !== 'OFF') {
          tracePath();
          ctx.strokeStyle =
            mode === 'BUILD'
              ? 'rgba(255, 200, 96, 0.72)'
              : mode === 'HOLD'
              ? 'rgba(61, 224, 182, 0.58)'
              : 'rgba(110, 200, 255, 0.65)';
          ctx.lineWidth = 5;
          ctx.setLineDash([12, 14]);
          ctx.lineDashOffset = mode === 'VENT' ? this.time * 48 : -this.time * 52;
          ctx.stroke();
          ctx.setLineDash([]);
        }
        ctx.restore();
      }
    }

    _drawShearVents(ctx, shears) {
      for (const s of shears) {
        const pulse = 0.5 + 0.5 * Math.sin(this.time * 6.5 + s.x * 0.05);
        ctx.save();
        ctx.translate(s.x, s.y);

        // Danger aura
        const grad = ctx.createRadialGradient(0, 0, 6, 0, 0, s.radius + 14);
        grad.addColorStop(0, `rgba(255, 92, 66, ${0.42 + pulse * 0.25})`);
        grad.addColorStop(0.65, `rgba(255, 162, 64, ${0.18 + pulse * 0.1})`);
        grad.addColorStop(1, 'rgba(255, 92, 66, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, s.radius + 14, 0, Math.PI * 2);
        ctx.fill();

        // Spinning hazard ring
        ctx.rotate(this.time * 2.8);
        ctx.strokeStyle = '#ff6b4a';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([9, 7]);
        ctx.beginPath();
        ctx.arc(0, 0, s.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Central nozzle blades
        ctx.fillStyle = '#332022';
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffbe4d';
        ctx.lineWidth = 2;
        for (let i = 0; i < 4; i++) {
          ctx.rotate(Math.PI * 0.5);
          ctx.beginPath();
          ctx.moveTo(6, 0);
          ctx.lineTo(17, 4);
          ctx.stroke();
        }
        ctx.restore();

        // Static label
        ctx.save();
        ctx.fillStyle = 'rgba(255, 190, 150, 0.85)';
        ctx.font = 'bold 10px "Cascadia Code", Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.fillText('SHEAR', s.x, s.y + s.radius + 15);
        ctx.restore();
      }
    }

    _drawObstacles(ctx, obstacles) {
      for (const w of obstacles) {
        ctx.save();
        // Drop shadow
        ctx.fillStyle = 'rgba(6, 12, 18, 0.45)';
        U.roundRectPath(ctx, w.x + 5, w.y + 7, w.w, w.h, 6);
        ctx.fill();

        // Bulkhead casing
        const g = ctx.createLinearGradient(w.x, w.y, w.x + w.w, w.y + w.h);
        g.addColorStop(0, '#4c6273');
        g.addColorStop(1, '#263642');
        ctx.fillStyle = g;
        U.roundRectPath(ctx, w.x, w.y, w.w, w.h, 6);
        ctx.fill();

        // Subtle warning stripes on bulkhead face
        ctx.save();
        U.roundRectPath(ctx, w.x, w.y, w.w, w.h, 6);
        ctx.clip();
        ctx.fillStyle = 'rgba(231, 184, 99, 0.16)';
        for (let y = w.y - w.w; y < w.y + w.h + w.w; y += 24) {
          ctx.beginPath();
          ctx.moveTo(w.x, y);
          ctx.lineTo(w.x + w.w, y - 14);
          ctx.lineTo(w.x + w.w, y - 6);
          ctx.lineTo(w.x, y + 8);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();

        ctx.strokeStyle = '#9e773c';
        ctx.lineWidth = 2.5;
        U.roundRectPath(ctx, w.x, w.y, w.w, w.h, 6);
        ctx.stroke();
        ctx.restore();
      }
    }

    _drawAnchors(ctx, anchors, winch) {
      for (const a of anchors) {
        const latched = winch.isLatchedTo('anchor', a.id);
        const pulse = 0.5 + 0.5 * Math.sin(a.pulse);
        ctx.save();
        ctx.translate(a.x, a.y);

        if (latched || a.activeGlow > 0.05) {
          ctx.fillStyle = `rgba(231, 184, 99, ${0.28 + a.activeGlow * 0.25})`;
          ctx.beginPath();
          ctx.arc(0, 0, a.radius + 10 + pulse * 4, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = '#243544';
        ctx.beginPath();
        ctx.arc(0, 0, a.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = latched ? '#ffe29c' : '#d29e4a';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, a.radius - 2, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = latched ? '#fff2c9' : '#e7b863';
        ctx.beginPath();
        ctx.arc(0, 0, 5, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }
    }

    _drawLanterns(ctx, lanterns) {
      for (const l of lanterns) {
        const flicker = 0.88 + 0.12 * Math.sin(this.time * 5.2 + l.x * 0.13);
        ctx.save();
        const grad = ctx.createRadialGradient(l.x, l.y, 2, l.x, l.y, 56 * flicker);
        grad.addColorStop(0, 'rgba(255, 224, 150, 0.32)');
        grad.addColorStop(1, 'rgba(255, 190, 90, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(l.x, l.y, 56 * flicker, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffe29c';
        ctx.beginPath();
        ctx.arc(l.x, l.y, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    _drawAutoclaves(_ctx, _engine) {
      // Implemented in Phase 18
    }

    _drawValves(_ctx, _engine, _input) {
      // Implemented in Phase 18
    }

    _drawTrays(_ctx, _engine) {
      // Implemented in Phase 18
    }

    _drawWinchCable(_ctx, _engine, _input) {
      // Implemented in Phase 18
    }

    _drawPlayer(_ctx, _engine, _input) {
      // Implemented in Phase 18
    }

    _drawShadowTrail(_ctx, _engine) {
      // Implemented in Phase 19
    }

    _drawShadowHazard(_ctx, _engine) {
      // Implemented in Phase 19
    }

    _drawFloatingTexts(ctx, list) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const ft of list) {
        const alpha = 1 - ft.life / ft.duration;
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
        ctx.strokeStyle = 'rgba(10, 18, 26, 0.85)';
        ctx.lineWidth = 3.5;
        ctx.strokeText(ft.text, ft.x, ft.y);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
      }
      ctx.restore();
    }

    _drawReticle(ctx, engine, input) {
      const rx = input.mouseX;
      const ry = input.mouseY;
      const canFire = engine.winch.snapCooldown <= 0;
      const col = canFire ? 'rgba(255, 224, 150, 0.85)' : 'rgba(255, 92, 92, 0.72)';

      ctx.save();
      ctx.translate(rx, ry);
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-16, 0);
      ctx.lineTo(-7, 0);
      ctx.moveTo(7, 0);
      ctx.lineTo(16, 0);
      ctx.moveTo(0, -16);
      ctx.lineTo(0, -7);
      ctx.moveTo(0, 7);
      ctx.lineTo(0, 16);
      ctx.stroke();
      ctx.restore();
    }

    _drawDangerVignette(ctx, engine) {
      if (engine.mode !== 'playing') return;
      let overAmt = 0;
      for (const a of engine.autoclaves) {
        if (a.isOverpressure()) {
          overAmt = Math.max(overAmt, 0.35 + (a.overpressureTimer / C.OVERPRESSURE_BLOWOUT_TIME) * 0.65);
        }
      }
      let shadowAmt = 0;
      if (engine.shadow.active) {
        const d = U.dist(engine.player.x, engine.player.y, engine.shadow.x, engine.shadow.y);
        if (d < 170) shadowAmt = (1 - d / 170) * 0.45;
      }

      if (overAmt <= 0.01 && shadowAmt <= 0.01) return;

      ctx.save();
      const grad = ctx.createRadialGradient(
        C.WORLD_W * 0.5,
        C.WORLD_H * 0.5,
        C.WORLD_H * 0.32,
        C.WORLD_W * 0.5,
        C.WORLD_H * 0.5,
        C.WORLD_W * 0.62
      );
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      const r = overAmt >= shadowAmt ? 255 : 162;
      const g = overAmt >= shadowAmt ? 68 : 108;
      const b = overAmt >= shadowAmt ? 68 : 255;
      const a = Math.max(overAmt * 0.34, shadowAmt * 0.36);
      grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, ${a})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, C.WORLD_W, C.WORLD_H);
      ctx.restore();
    }
  }

  HA.GameRenderer = GameRenderer;
})(typeof window !== 'undefined' ? window : globalThis);
