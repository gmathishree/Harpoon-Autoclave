(function (global) {
  'use strict';

  const HA = (global.HarpoonAutoclave = global.HarpoonAutoclave || {});
  const { WORLD_W, WORLD_H } = HA.CONFIG;

  class SkyWhaleBackdrop {
    constructor() {
      this.time = 0;
      this.clouds = [];
      this.windStreaks = [];
      this.whales = [];
      this._initLayers();
    }

    _initLayers() {
      this.clouds = [];
      for (let i = 0; i < 16; i++) {
        this.clouds.push({
          x: Math.random() * (WORLD_W + 320) - 160,
          y: 45 + Math.random() * (WORLD_H - 60),
          scale: 0.65 + Math.random() * 1.15,
          speed: 8 + Math.random() * 16,
          layer: i < 8 ? 0 : 1,
          puffs: 3 + Math.floor(Math.random() * 3),
          seed: Math.random() * Math.PI * 2,
        });
      }

      this.windStreaks = [];
      for (let i = 0; i < 18; i++) {
        this.windStreaks.push({
          x: Math.random() * WORLD_W,
          y: Math.random() * WORLD_H,
          len: 36 + Math.random() * 88,
          speed: 90 + Math.random() * 160,
          alpha: 0.06 + Math.random() * 0.14,
        });
      }

      this.whales = [
        { x: 260, y: 540, scale: 1.05, speed: 9.5, phase: 0.4, depth: 0 },
        { x: 980, y: 210, scale: 0.62, speed: 5.5, phase: 2.1, depth: 1 },
      ];
    }

    update(dt, windStrength = 1.0) {
      this.time += dt;
      for (const c of this.clouds) {
        c.x -= c.speed * windStrength * dt;
        if (c.x < -240) {
          c.x = WORLD_W + 220;
          c.y = 40 + Math.random() * (WORLD_H - 70);
        }
      }
      for (const w of this.windStreaks) {
        w.x -= w.speed * windStrength * dt;
        if (w.x < -w.len - 20) {
          w.x = WORLD_W + 40;
          w.y = Math.random() * WORLD_H;
        }
      }
      for (const whale of this.whales) {
        whale.x += whale.speed * dt;
        if (whale.x > WORLD_W + 360) {
          whale.x = -340;
        }
      }
    }

    _drawCloud(ctx, c, palette) {
      const baseColor = c.layer === 0 ? palette.cloudFar : palette.cloudNear;
      ctx.save();
      ctx.translate(c.x, c.y + Math.sin(this.time * 0.35 + c.seed) * 5);
      ctx.scale(c.scale, c.scale);
      ctx.fillStyle = baseColor;
      ctx.beginPath();
      for (let i = 0; i < c.puffs; i++) {
        const ox = (i - (c.puffs - 1) * 0.5) * 44;
        const oy = Math.sin(i * 1.6 + c.seed) * 10;
        const rx = 46 + ((i * 17) % 24);
        const ry = 22 + ((i * 11) % 12);
        ctx.moveTo(ox + rx, oy);
        ctx.ellipse(ox, oy, rx, ry, 0, 0, Math.PI * 2);
      }
      ctx.fill();
      // Sunlit rim highlight
      ctx.fillStyle = palette.cloudHighlight;
      ctx.beginPath();
      for (let i = 0; i < c.puffs; i++) {
        const ox = (i - (c.puffs - 1) * 0.5) * 44;
        const oy = Math.sin(i * 1.6 + c.seed) * 10 - 8;
        ctx.moveTo(ox + 34, oy);
        ctx.ellipse(ox, oy, 34, 11, 0, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.restore();
    }

    _drawSkyWhale(ctx, whale, palette) {
      const bob = Math.sin(this.time * 0.45 + whale.phase) * 14;
      const tailWag = Math.sin(this.time * 0.9 + whale.phase) * 11;
      ctx.save();
      ctx.translate(whale.x, whale.y + bob);
      ctx.scale(whale.scale, whale.scale);
      ctx.globalAlpha = whale.depth === 0 ? 0.44 : 0.28;

      // Body silhouette
      ctx.fillStyle = palette.whaleBody;
      ctx.beginPath();
      ctx.moveTo(-175, -8);
      ctx.bezierCurveTo(-120, -68, 45, -72, 130, -24);
      ctx.bezierCurveTo(175, 2, 182, 22, 145, 36);
      ctx.bezierCurveTo(70, 62, -65, 58, -145, 24);
      ctx.bezierCurveTo(-190, 6, -210, -18 + tailWag, -252, -30 + tailWag);
      ctx.lineTo(-228, 4 + tailWag * 0.6);
      ctx.lineTo(-258, 32 + tailWag);
      ctx.bezierCurveTo(-210, 22 + tailWag * 0.4, -195, 4, -175, -8);
      ctx.closePath();
      ctx.fill();

      // Pectoral fin
      ctx.beginPath();
      ctx.moveTo(20, 32);
      ctx.quadraticCurveTo(45, 78, -28, 86);
      ctx.quadraticCurveTo(-24, 52, 20, 32);
      ctx.closePath();
      ctx.fill();

      // Mooring ridge straps / ribs
      ctx.strokeStyle = palette.whaleRim;
      ctx.lineWidth = 2.5;
      for (let i = -80; i <= 75; i += 38) {
        ctx.beginPath();
        ctx.moveTo(i, -42);
        ctx.quadraticCurveTo(i - 8, 2, i + 6, 42);
        ctx.stroke();
      }

      // Bioluminescent dorsal vents
      ctx.fillStyle = palette.whaleGlow;
      for (let i = -50; i <= 85; i += 44) {
        const pulse = 0.55 + 0.45 * Math.sin(this.time * 1.4 + i * 0.1 + whale.phase);
        ctx.globalAlpha = (whale.depth === 0 ? 0.38 : 0.22) * pulse;
        ctx.beginPath();
        ctx.ellipse(i, -12, 8, 4, -0.15, 0, Math.PI * 2);
        ctx.fill();
      }

      // Calm amber eye
      ctx.globalAlpha = 0.65;
      ctx.fillStyle = '#ffd584';
      ctx.beginPath();
      ctx.arc(124, 4, 3.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    render(ctx, theme = 'dawn') {
      const palette =
        theme === 'storm'
          ? {
              skyTop: '#162338',
              skyMid: '#2a344c',
              skyBot: '#5c413f',
              sunGlow: 'rgba(255, 164, 92, 0.22)',
              sunX: WORLD_W * 0.78,
              sunY: WORLD_H * 0.22,
              cloudFar: 'rgba(46, 56, 78, 0.52)',
              cloudNear: 'rgba(72, 74, 94, 0.42)',
              cloudHighlight: 'rgba(255, 190, 130, 0.11)',
              whaleBody: '#152031',
              whaleRim: 'rgba(130, 160, 196, 0.25)',
              whaleGlow: '#6be3ff',
              wind: 'rgba(255, 224, 185, 0.6)',
            }
          : {
              skyTop: '#1e3e5c',
              skyMid: '#376180',
              skyBot: '#8b7e6b',
              sunGlow: 'rgba(255, 218, 138, 0.30)',
              sunX: WORLD_W * 0.22,
              sunY: WORLD_H * 0.18,
              cloudFar: 'rgba(222, 229, 236, 0.22)',
              cloudNear: 'rgba(244, 235, 214, 0.24)',
              cloudHighlight: 'rgba(255, 244, 214, 0.20)',
              whaleBody: '#1b3042',
              whaleRim: 'rgba(170, 206, 228, 0.26)',
              whaleGlow: '#3de0b6',
              wind: 'rgba(255, 246, 220, 0.55)',
            };

      const skyGrad = ctx.createLinearGradient(0, 0, 0, WORLD_H);
      skyGrad.addColorStop(0, palette.skyTop);
      skyGrad.addColorStop(0.55, palette.skyMid);
      skyGrad.addColorStop(1, palette.skyBot);
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);

      // Sun / horizon haze
      const sunGrad = ctx.createRadialGradient(
        palette.sunX,
        palette.sunY,
        24,
        palette.sunX,
        palette.sunY,
        360
      );
      sunGrad.addColorStop(0, palette.sunGlow);
      sunGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sunGrad;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);

      // Far clouds
      for (const c of this.clouds) {
        if (c.layer === 0) this._drawCloud(ctx, c, palette);
      }

      // Distant whales
      for (const whale of this.whales) {
        this._drawSkyWhale(ctx, whale, palette);
      }

      // Near cloud bank
      for (const c of this.clouds) {
        if (c.layer === 1) this._drawCloud(ctx, c, palette);
      }

      // Wind streaks
      ctx.save();
      ctx.strokeStyle = palette.wind;
      ctx.lineWidth = 1.4;
      for (const w of this.windStreaks) {
        ctx.globalAlpha = w.alpha;
        ctx.beginPath();
        ctx.moveTo(w.x, w.y);
        ctx.lineTo(w.x + w.len, w.y + 4);
        ctx.stroke();
      }
      ctx.restore();

      // Subtle atmospheric depth vignette near bottom cloud deck
      const mist = ctx.createLinearGradient(0, WORLD_H - 120, 0, WORLD_H);
      mist.addColorStop(0, 'rgba(0,0,0,0)');
      mist.addColorStop(1, theme === 'storm' ? 'rgba(18, 22, 34, 0.45)' : 'rgba(22, 38, 52, 0.35)');
      ctx.fillStyle = mist;
      ctx.fillRect(0, WORLD_H - 120, WORLD_W, 120);
    }
  }

  HA.SkyWhaleBackdrop = SkyWhaleBackdrop;
})(typeof window !== 'undefined' ? window : globalThis);
