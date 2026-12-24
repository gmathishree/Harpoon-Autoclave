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

    _drawAutoclaves(ctx, engine) {
      for (const a of engine.autoclaves) {
        const inSafe = a.isInSafeBand();
        const over = a.isOverpressure();
        const pulse = 0.5 + 0.5 * Math.sin(a.pulsePhase);

        ctx.save();
        ctx.translate(a.x, a.y);

        // Ground shadow
        ctx.fillStyle = 'rgba(6, 12, 18, 0.52)';
        ctx.beginPath();
        ctx.arc(4, 9, a.radius + 6, 0, Math.PI * 2);
        ctx.fill();

        // Ambient status glow
        const glowColor = over
          ? `rgba(255, 82, 82, ${0.32 + pulse * 0.25})`
          : inSafe
          ? `rgba(61, 224, 182, ${0.24 + pulse * 0.16})`
          : 'rgba(231, 184, 99, 0.12)';
        ctx.fillStyle = glowColor;
        ctx.beginPath();
        ctx.arc(0, 0, a.radius + 18 + pulse * 5, 0, Math.PI * 2);
        ctx.fill();

        // Outer riveted brass chamber hull
        const hull = ctx.createRadialGradient(-12, -14, 8, 0, 0, a.radius);
        hull.addColorStop(0, '#5a6d7b');
        hull.addColorStop(0.7, '#2a3c4a');
        hull.addColorStop(1, '#18242e');
        ctx.fillStyle = hull;
        ctx.beginPath();
        ctx.arc(0, 0, a.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = over ? '#ff5252' : inSafe ? '#3de0b6' : '#c69342';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, a.radius - 2, 0, Math.PI * 2);
        ctx.stroke();

        // Inner chamber recess (dark glass bay)
        ctx.fillStyle = '#0e1821';
        ctx.beginPath();
        ctx.arc(0, 0, a.radius - 13, 0, Math.PI * 2);
        ctx.fill();

        // Radial Pressure Gauge Arc (from 135° to 405°)
        const startA = Math.PI * 0.75;
        const sweepA = Math.PI * 1.5;
        const rArc = a.radius + 10;

        // Track background
        ctx.strokeStyle = 'rgba(12, 20, 28, 0.85)';
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, rArc, startA, startA + sweepA);
        ctx.stroke();

        // Safe green pressure band highlight
        const minFrac = a.safeMin / C.PRESSURE_MAX;
        const maxFrac = a.safeMax / C.PRESSURE_MAX;
        ctx.strokeStyle = 'rgba(61, 224, 182, 0.88)';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(0, 0, rArc, startA + sweepA * minFrac, startA + sweepA * maxFrac);
        ctx.stroke();

        // Overpressure red band
        ctx.strokeStyle = 'rgba(255, 82, 82, 0.82)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(0, 0, rArc, startA + sweepA * maxFrac, startA + sweepA);
        ctx.stroke();

        // Live pressure needle pip
        const pFrac = U.clamp(a.displayPressure / C.PRESSURE_MAX, 0, 1);
        const needleA = startA + sweepA * pFrac;
        const nx = Math.cos(needleA) * rArc;
        const ny = Math.sin(needleA) * rArc;
        ctx.fillStyle = over ? '#ff6464' : inSafe ? '#e6fff6' : '#ffe29c';
        ctx.strokeStyle = '#0c151d';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(nx, ny, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Blowout progress ring when overpressurized
        if (a.overpressureTimer > 0.05) {
          const bFrac = U.clamp(a.overpressureTimer / C.OVERPRESSURE_BLOWOUT_TIME, 0, 1);
          ctx.strokeStyle = '#ff3838';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(0, 0, a.radius + 18, -Math.PI * 0.5, -Math.PI * 0.5 + bFrac * Math.PI * 2);
          ctx.stroke();
        }

        // Empty bay hint
        if (!a.dockedTrayId) {
          ctx.strokeStyle = 'rgba(231, 184, 99, 0.35)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.arc(0, 0, 19, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Blowout flash overlay
        if (a.blowoutFlash > 0) {
          ctx.fillStyle = `rgba(255, 110, 90, ${a.blowoutFlash * 0.65})`;
          ctx.beginPath();
          ctx.arc(0, 0, a.radius + 8, 0, Math.PI * 2);
          ctx.fill();
        }

        // Label & PSI readout beneath chamber
        ctx.font = 'bold 11px "Cascadia Code", Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = over ? '#ff7c7c' : inSafe ? '#3de0b6' : '#e7b863';
        ctx.fillText(`${Math.round(a.pressure)} PSI`, 0, a.radius + 25);
        ctx.fillStyle = 'rgba(244, 239, 227, 0.8)';
        ctx.font = 'bold 10px "Segoe UI", system-ui, sans-serif';
        ctx.fillText(a.label, 0, a.radius + 39);

        ctx.restore();
      }
    }

    _drawValves(ctx, engine, _input) {
      for (const v of engine.valves) {
        const displayMode = v.getDisplayMode();
        const col =
          v.kind === 'manifold'
            ? '#e7b863'
            : C.VALVE_COLORS[v.mode] || '#9aaab6';

        ctx.save();
        ctx.translate(v.x, v.y);

        // Hover / near interaction ring
        if (v.hoverGlow > 0.04) {
          ctx.strokeStyle = `rgba(255, 232, 168, ${v.hoverGlow * 0.85})`;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, v.radius + 8, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Cycle flash ring
        if (v.cycleFlash > 0) {
          ctx.fillStyle = `rgba(255, 240, 195, ${v.cycleFlash * 0.35})`;
          ctx.beginPath();
          ctx.arc(0, 0, v.radius + 10, 0, Math.PI * 2);
          ctx.fill();
        }

        // Shadow
        ctx.fillStyle = 'rgba(6, 12, 18, 0.45)';
        ctx.beginPath();
        ctx.arc(3, 5, v.radius, 0, Math.PI * 2);
        ctx.fill();

        // Base flange
        ctx.fillStyle = '#1f2e3b';
        ctx.beginPath();
        ctx.arc(0, 0, v.radius + 2, 0, Math.PI * 2);
        ctx.fill();

        // Spinning valve wheel spokes
        ctx.save();
        ctx.rotate(v.wheelAngle);
        ctx.strokeStyle = col;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(0, 0, v.radius - 4, 0, Math.PI * 2);
        ctx.stroke();

        ctx.lineWidth = 3.5;
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * (v.radius - 4), Math.sin(a) * (v.radius - 4));
          ctx.stroke();
        }
        ctx.restore();

        // Center nut
        ctx.fillStyle = '#e7b863';
        ctx.strokeStyle = '#15222c';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Status pill badge underneath
        ctx.font = 'bold 10px "Cascadia Code", Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const pillText = v.kind === 'manifold' ? `ROUTE: ${displayMode}` : displayMode;
        const pw = Math.max(46, ctx.measureText(pillText).width + 14);
        ctx.fillStyle = 'rgba(12, 22, 31, 0.9)';
        U.roundRectPath(ctx, -pw * 0.5, v.radius + 8, pw, 17, 6);
        ctx.fill();
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.fillStyle = col;
        ctx.fillText(pillText, 0, v.radius + 16.5);

        ctx.fillStyle = 'rgba(244, 239, 227, 0.8)';
        ctx.font = 'bold 9.5px "Segoe UI", system-ui, sans-serif';
        ctx.fillText(v.label, 0, -v.radius - 9);

        // Diegetic [E] interaction prompt when player is standing within valve reach
        const nearPlayer = U.dist(engine.player.x, engine.player.y, v.x, v.y) <= C.INTERACT_RADIUS;
        if (nearPlayer && engine.mode === 'playing') {
          const bob = Math.sin(this.time * 6.5) * 2;
          ctx.fillStyle = 'rgba(11, 21, 30, 0.94)';
          U.roundRectPath(ctx, -13, -v.radius - 38 + bob, 26, 20, 5);
          ctx.fill();
          ctx.strokeStyle = '#ffe29c';
          ctx.lineWidth = 1.6;
          ctx.stroke();
          ctx.fillStyle = '#ffe29c';
          ctx.font = 'bold 11px "Cascadia Code", Consolas, monospace';
          ctx.fillText('E', 0, -v.radius - 27.5 + bob);
        }

        ctx.restore();
      }
    }

    _drawTrays(ctx, engine) {
      for (const t of engine.trays) {
        const latched = engine.winch.isLatchedTo('tray', t.id);
        const pulse = 0.5 + 0.5 * Math.sin(t.pulse);
        ctx.save();
        ctx.translate(t.x, t.y);

        if (t.state === 'sterilized') {
          ctx.globalAlpha = 0.65;
        }

        // Glow ring
        if (t.state === 'loose') {
          ctx.fillStyle = latched
            ? 'rgba(255, 226, 156, 0.28)'
            : `rgba(231, 184, 99, ${0.14 + pulse * 0.1})`;
          ctx.beginPath();
          ctx.arc(0, 0, t.radius + 8, 0, Math.PI * 2);
          ctx.fill();
        } else if (t.state === 'docked') {
          ctx.fillStyle = 'rgba(61, 224, 182, 0.22)';
          ctx.beginPath();
          ctx.arc(0, 0, t.radius + 9, 0, Math.PI * 2);
          ctx.fill();
        }

        // Sealed metallic canister tray body
        ctx.fillStyle = 'rgba(6, 12, 18, 0.45)';
        ctx.beginPath();
        ctx.arc(2, 4, t.radius, 0, Math.PI * 2);
        ctx.fill();

        const bodyColor =
          t.state === 'sterilized' ? '#205c4d' : t.state === 'docked' ? '#2b5061' : '#586975';
        const rimColor =
          t.state === 'sterilized' ? '#3de0b6' : latched ? '#fff0bd' : '#e7b863';

        ctx.fillStyle = bodyColor;
        U.roundRectPath(ctx, -16, -15, 32, 30, 8);
        ctx.fill();
        ctx.strokeStyle = rimColor;
        ctx.lineWidth = 2.8;
        ctx.stroke();

        // Glass viewport slit across tray lid
        ctx.fillStyle =
          t.state === 'sterilized' ? '#3de0b6' : t.state === 'docked' ? '#95ffdf' : '#ffcf70';
        U.roundRectPath(ctx, -9, -5, 18, 10, 4);
        ctx.fill();

        // Sterilization circular progress meter when docked
        if (t.state === 'docked' && t.sterilizeProgress > 0) {
          ctx.strokeStyle = '#3de0b6';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(
            0,
            0,
            t.radius + 7,
            -Math.PI * 0.5,
            -Math.PI * 0.5 + t.sterilizeProgress * Math.PI * 2
          );
          ctx.stroke();
        }

        // Tray label
        ctx.fillStyle = '#f4efe3';
        ctx.font = 'bold 9.5px "Cascadia Code", Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(t.state === 'sterilized' ? 'CLEAN' : t.label, 0, -t.radius - 7);

        ctx.restore();
      }
    }

    _drawWinchCable(ctx, engine, _input) {
      const winch = engine.winch;

      // Render lingering snapped cable fragments
      for (const m of winch.lastSnapPoints) {
        const fade = Math.max(0, 1 - m.life / m.duration);
        ctx.save();
        ctx.globalAlpha = fade * 0.55;
        ctx.strokeStyle = '#ff7b54';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 7]);
        ctx.beginPath();
        ctx.moveTo(m.x1, m.y1);
        ctx.lineTo(m.midX - Math.cos(m.angle) * 14, m.midY - Math.sin(m.angle) * 14);
        ctx.moveTo(m.midX + Math.cos(m.angle) * 14, m.midY + Math.sin(m.angle) * 14);
        ctx.lineTo(m.x2, m.y2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Small red X snap marker
        ctx.translate(m.midX, m.midY);
        ctx.strokeStyle = '#ff5252';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-6, -6);
        ctx.lineTo(6, 6);
        ctx.moveTo(6, -6);
        ctx.lineTo(-6, 6);
        ctx.stroke();
        ctx.restore();
      }

      if (!winch.isActive()) return;

      const px = engine.player.x;
      const py = engine.player.y;
      const tx = winch.tipX;
      const ty = winch.tipY;
      const tension = winch.tension;

      ctx.save();
      const dx = tx - px;
      const dy = ty - py;
      const d = Math.hypot(dx, dy) || 1;
      const perpX = -dy / d;
      const perpY = dx / d;

      // Vibrate cable rapidly as tension rises toward snap point
      const segs = 12;
      const amp = tension > 0.25 ? (tension - 0.25) * 10 : 0;

      ctx.strokeStyle =
        tension > 0.72 ? '#ff5252' : tension > 0.45 ? '#ffbe4d' : '#d8b473';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(px, py);
      for (let i = 1; i < segs; i++) {
        const frac = i / segs;
        const env = Math.sin(frac * Math.PI);
        const offset = Math.sin(winch.vibePhase + i * 1.4) * amp * env;
        ctx.lineTo(px + dx * frac + perpX * offset, py + dy * frac + perpY * offset);
      }
      ctx.lineTo(tx, ty);
      ctx.stroke();

      // Harpoon barbed head
      const angle = Math.atan2(dy, dx);
      ctx.translate(tx, ty);
      ctx.rotate(angle);
      ctx.fillStyle = tension > 0.72 ? '#ff8b73' : '#f4efe3';
      ctx.beginPath();
      ctx.moveTo(9, 0);
      ctx.lineTo(-7, -6);
      ctx.lineTo(-4, 0);
      ctx.lineTo(-7, 6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    _drawPlayer(ctx, engine, _input) {
      const p = engine.player;
      const blink = p.invulnTimer > 0 && Math.floor(p.invulnTimer * 14) % 2 === 0;
      const bob = Math.sin(p.walkCycle) * 2.2;

      ctx.save();
      ctx.translate(p.x, p.y);
      if (blink) ctx.globalAlpha = 0.52;

      // Ground shadow
      ctx.fillStyle = 'rgba(5, 10, 16, 0.46)';
      ctx.beginPath();
      ctx.ellipse(0, 13, 16, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Action pulse halo (valve cycle / fire)
      if (p.actionPulse > 0) {
        ctx.strokeStyle = `rgba(255, 224, 150, ${p.actionPulse * 2.4})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius + (1 - p.actionPulse * 4) * 10, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Backpack steam tank
      ctx.save();
      ctx.rotate(p.aimAngle);
      ctx.fillStyle = '#c57242';
      U.roundRectPath(ctx, -19, -9, 10, 18, 4);
      ctx.fill();
      ctx.strokeStyle = '#e7b863';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Coat / shoulder rig
      ctx.fillStyle = p.hurtFlash > 0 ? '#ff6464' : '#2a6f82';
      ctx.beginPath();
      ctx.ellipse(0, 0, 15, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#142935';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Brass harpoon launcher nozzle pointing at aim angle
      ctx.fillStyle = '#6f8594';
      U.roundRectPath(ctx, 8, -4.5, 18, 9, 3);
      ctx.fill();
      ctx.strokeStyle = '#e7b863';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();

      // Brass dock-diver helmet with teal visor
      ctx.translate(0, bob * 0.45);
      ctx.fillStyle = '#d8a552';
      ctx.beginPath();
      ctx.arc(0, -1, 11.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#5c3f18';
      ctx.lineWidth = 2;
      ctx.stroke();

      const vx = Math.cos(p.aimAngle) * 3.5;
      const vy = Math.sin(p.aimAngle) * 3.5 - 1;
      ctx.fillStyle = '#8ef5e2';
      ctx.beginPath();
      ctx.arc(vx, vy, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath();
      ctx.arc(vx - 1.5, vy - 1.6, 1.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    _drawShadowTrail(ctx, engine) {
      const shadow = engine.shadow;
      if (engine.mode === 'title') return;
      const pts = shadow.getUpcomingPathPoints(3);
      if (pts.length < 2) return;

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Soft outer violet wake ribbon showing exact 3s retrace path
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x, pts[i].y);
      }
      ctx.strokeStyle = 'rgba(162, 108, 255, 0.16)';
      ctx.lineWidth = 10;
      ctx.stroke();

      // Animated dashed directional line
      ctx.strokeStyle = shadow.active ? 'rgba(182, 128, 255, 0.56)' : 'rgba(182, 128, 255, 0.28)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([7, 9]);
      ctx.lineDashOffset = this.time * 42;
      ctx.stroke();
      ctx.setLineDash([]);

      // Mark points along the path where a winch cable snapped
      for (const p of pts) {
        if (!p.snapped) continue;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(Math.PI * 0.25);
        ctx.fillStyle = 'rgba(255, 82, 82, 0.72)';
        ctx.fillRect(-4.5, -4.5, 9, 9);
        ctx.strokeStyle = '#ffd2c8';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(-4.5, -4.5, 9, 9);
        ctx.restore();
      }

      ctx.restore();
    }

    _drawShadowHazard(ctx, engine) {
      const s = engine.shadow;
      if (engine.mode === 'title') return;

      ctx.save();
      ctx.translate(s.x, s.y);

      const pulse = 0.5 + 0.5 * Math.sin(s.pulse);

      // Awakening countdown ring before 3.0s grace expires
      if (!s.active) {
        const rem = s.getRemainingDelay();
        const frac = 1 - rem / C.SHADOW_DELAY_SEC;
        ctx.strokeStyle = 'rgba(162, 108, 255, 0.5)';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([4, 5]);
        ctx.beginPath();
        ctx.arc(0, 0, s.radius + 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.strokeStyle = '#c59bff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, s.radius + 11, -Math.PI * 0.5, -Math.PI * 0.5 + frac * Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#e1cbff';
        ctx.font = 'bold 11px "Cascadia Code", Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(rem.toFixed(1), 0, 0);
        ctx.restore();
        return;
      }

      const stunned = s.stunTimer > 0.05;

      // Ominous pulsing aura
      const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, s.radius + 22 + pulse * 6);
      grad.addColorStop(
        0,
        stunned
          ? 'rgba(110, 200, 255, 0.42)'
          : s.crossingSnap
          ? 'rgba(255, 82, 102, 0.52)'
          : 'rgba(162, 108, 255, 0.42)'
      );
      grad.addColorStop(1, 'rgba(18, 8, 28, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, s.radius + 22 + pulse * 6, 0, Math.PI * 2);
      ctx.fill();

      // Trailing smoky cloak silhouette
      ctx.save();
      ctx.globalAlpha = stunned ? 0.55 : 0.92;
      ctx.fillStyle = stunned ? '#1e324a' : '#12081c';
      ctx.beginPath();
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const wobble = Math.sin(this.time * 9 + i * 2.1) * 3.5;
        const r = s.radius + wobble;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = stunned ? '#8cd6ff' : s.crossingSnap ? '#ff6275' : '#a26cff';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Glowing crimson echo eyes facing travel direction
      const eyeBaseX = Math.cos(s.angle) * 5;
      const eyeBaseY = Math.sin(s.angle) * 5;
      const sideX = -Math.sin(s.angle) * 5.2;
      const sideY = Math.cos(s.angle) * 5.2;
      ctx.fillStyle = stunned ? '#9ae3ff' : '#ff3864';
      ctx.beginPath();
      ctx.arc(eyeBaseX + sideX, eyeBaseY + sideY, 3.0, 0, Math.PI * 2);
      ctx.arc(eyeBaseX - sideX, eyeBaseY - sideY, 3.0, 0, Math.PI * 2);
      ctx.fill();

      // Snap-echo indicator badge when shadow crosses a snapped tether point
      if (s.crossingSnap) {
        ctx.font = 'bold 9px "Cascadia Code", Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ff9aa8';
        ctx.fillText('SNAP ECHO', 0, -s.radius - 12);
      } else if (stunned) {
        ctx.font = 'bold 9px "Cascadia Code", Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#9ae3ff';
        ctx.fillText('STUNNED', 0, -s.radius - 12);
      }

      ctx.restore();
      ctx.restore();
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

      // Detect if aim reticle is hovering a valid harpoon target (tray / valve / anchor)
      let hoverLabel = '';
      if (canFire && !engine.winch.isActive()) {
        for (const t of engine.trays) {
          if (t.state === 'loose' && U.dist(rx, ry, t.x, t.y) <= t.radius + 18) {
            hoverLabel = `HARPOON ${t.label}`;
            break;
          }
        }
        if (!hoverLabel) {
          for (const v of engine.valves) {
            if (U.dist(rx, ry, v.x, v.y) <= v.radius + 14) {
              hoverLabel = `CYCLE ${v.label}`;
              break;
            }
          }
        }
        if (!hoverLabel) {
          for (const a of engine.anchors) {
            if (U.dist(rx, ry, a.x, a.y) <= a.radius + 14) {
              hoverLabel = 'WINCH ZIP';
              break;
            }
          }
        }
      }

      // Draw gentle dashed guide line from tethered tray toward nearest open autoclave bay
      if (engine.winch.state === 'latched' && engine.winch.targetType === 'tray') {
        const tray = engine.trays.find((t) => t.id === engine.winch.targetId);
        if (tray && tray.state === 'loose') {
          let openAuto = null;
          let bestD = Infinity;
          for (const a of engine.autoclaves) {
            if (a.dockedTrayId) continue;
            const d = U.dist(tray.x, tray.y, a.x, a.y);
            if (d < bestD) {
              bestD = d;
              openAuto = a;
            }
          }
          if (openAuto && bestD > openAuto.radius + 26) {
            ctx.save();
            ctx.strokeStyle = 'rgba(61, 224, 182, 0.52)';
            ctx.lineWidth = 2.2;
            ctx.setLineDash([8, 9]);
            ctx.lineDashOffset = -this.time * 48;
            ctx.beginPath();
            ctx.moveTo(tray.x, tray.y);
            ctx.lineTo(openAuto.x, openAuto.y);
            ctx.stroke();
            ctx.setLineDash([]);

            // Pulsing open-bay ring
            ctx.strokeStyle = `rgba(61, 224, 182, ${0.42 + 0.3 * Math.sin(this.time * 6)})`;
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(openAuto.x, openAuto.y, openAuto.radius + 22, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
        }
      }

      const locked = Boolean(hoverLabel);
      const col = !canFire
        ? 'rgba(255, 92, 92, 0.72)'
        : locked
        ? 'rgba(61, 224, 182, 0.95)'
        : 'rgba(255, 224, 150, 0.85)';

      ctx.save();
      ctx.translate(rx, ry);
      ctx.strokeStyle = col;
      ctx.lineWidth = locked ? 2.4 : 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, locked ? 14 : 11, 0, Math.PI * 2);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-18, 0);
      ctx.lineTo(-7, 0);
      ctx.moveTo(7, 0);
      ctx.lineTo(18, 0);
      ctx.moveTo(0, -18);
      ctx.lineTo(0, -7);
      ctx.moveTo(0, 7);
      ctx.lineTo(0, 18);
      ctx.stroke();

      if (hoverLabel) {
        ctx.font = 'bold 10px "Cascadia Code", Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.strokeStyle = 'rgba(8, 16, 24, 0.9)';
        ctx.lineWidth = 3;
        ctx.strokeText(hoverLabel, 0, -20);
        ctx.fillStyle = '#8ef5e2';
        ctx.fillText(hoverLabel, 0, -20);
      }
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
