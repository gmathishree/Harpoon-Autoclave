(function (global) {
  'use strict';

  const HA = (global.HarpoonAutoclave = global.HarpoonAutoclave || {});
  const { randRange } = HA.Utils;

  class ParticleSystem {
    constructor() {
      this.particles = [];
      this.rings = [];
      this.maxParticles = 340;
    }

    clear() {
      this.particles.length = 0;
      this.rings.length = 0;
    }

    _push(p) {
      if (this.particles.length >= this.maxParticles) {
        this.particles.shift();
      }
      this.particles.push(p);
    }

    spawnRing(x, y, maxRadius, color, duration = 0.45, lineWidth = 3) {
      this.rings.push({
        x,
        y,
        r: 6,
        maxRadius,
        color,
        life: 0,
        duration,
        lineWidth,
      });
    }

    spawnSteamPuff(x, y, vx = 0, vy = -45, count = 4, warm = false) {
      for (let i = 0; i < count; i++) {
        this._push({
          kind: 'steam',
          x: x + randRange(-8, 8),
          y: y + randRange(-6, 6),
          vx: vx + randRange(-26, 26),
          vy: vy + randRange(-28, 12),
          size: randRange(7, 15),
          grow: randRange(16, 30),
          life: 0,
          duration: randRange(0.55, 1.05),
          color: warm ? '#f6e7cb' : '#eef5f9',
          alpha: randRange(0.32, 0.56),
          drag: 0.94,
        });
      }
    }

    spawnSteamJet(x, y, dirX, dirY, count = 6, color = '#d6f1ff') {
      const baseAngle = Math.atan2(dirY, dirX);
      for (let i = 0; i < count; i++) {
        const a = baseAngle + randRange(-0.34, 0.34);
        const speed = randRange(120, 290);
        this._push({
          kind: 'steam',
          x: x + randRange(-4, 4),
          y: y + randRange(-4, 4),
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          size: randRange(6, 13),
          grow: randRange(22, 42),
          life: 0,
          duration: randRange(0.32, 0.65),
          color,
          alpha: randRange(0.45, 0.72),
          drag: 0.92,
        });
      }
    }

    spawnSparks(x, y, count = 14, color = '#ffce6b', speedMin = 80, speedMax = 290) {
      for (let i = 0; i < count; i++) {
        const a = randRange(0, Math.PI * 2);
        const sp = randRange(speedMin, speedMax);
        this._push({
          kind: 'spark',
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          size: randRange(2, 4.2),
          grow: 0,
          life: 0,
          duration: randRange(0.24, 0.58),
          color: i % 3 === 0 ? '#fff6d6' : color,
          alpha: 0.95,
          drag: 0.93,
          gravity: 210,
        });
      }
    }

    spawnCableShreds(x, y, angle) {
      for (let i = 0; i < 8; i++) {
        const a = angle + randRange(-1.1, 1.1);
        const sp = randRange(90, 240);
        this._push({
          kind: 'shred',
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          size: randRange(5, 11),
          angle: randRange(0, Math.PI * 2),
          spin: randRange(-14, 14),
          life: 0,
          duration: randRange(0.45, 0.85),
          color: i % 2 === 0 ? '#d8aa64' : '#7b8b97',
          alpha: 1,
          drag: 0.95,
          gravity: 260,
        });
      }
      this.spawnSparks(x, y, 18, '#ff9c42', 110, 320);
      this.spawnRing(x, y, 52, '#ff7847', 0.34, 3);
    }

    spawnSterilizeSparkles(x, y, count = 16) {
      for (let i = 0; i < count; i++) {
        const a = randRange(0, Math.PI * 2);
        const sp = randRange(35, 145);
        this._push({
          kind: 'sparkle',
          x: x + randRange(-12, 12),
          y: y + randRange(-12, 12),
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 35,
          size: randRange(3, 6.5),
          grow: -2,
          life: 0,
          duration: randRange(0.5, 0.95),
          color: i % 2 === 0 ? '#3de0b6' : '#d5fff3',
          alpha: 0.95,
          drag: 0.96,
        });
      }
      this.spawnRing(x, y, 64, '#3de0b6', 0.55, 3.5);
    }

    spawnShadowWisp(x, y) {
      this._push({
        kind: 'wisp',
        x: x + randRange(-10, 10),
        y: y + randRange(-10, 10),
        vx: randRange(-22, 22),
        vy: randRange(-38, -8),
        size: randRange(5, 11),
        grow: -4,
        life: 0,
        duration: randRange(0.38, 0.72),
        color: Math.random() < 0.45 ? '#a26cff' : '#261036',
        alpha: randRange(0.36, 0.68),
        drag: 0.95,
      });
    }

    spawnBlowoutBurst(x, y) {
      this.spawnSteamPuff(x, y, 0, -20, 18, true);
      this.spawnSparks(x, y, 28, '#ff5252', 120, 360);
      this.spawnRing(x, y, 120, '#ff5252', 0.55, 5);
    }

    update(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life += dt;
        if (p.life >= p.duration) {
          this.particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.gravity) p.vy += p.gravity * dt;
        const dragFactor = Math.pow(p.drag || 0.95, dt * 60);
        p.vx *= dragFactor;
        p.vy *= dragFactor;
        if (p.grow) p.size = Math.max(0.5, p.size + p.grow * dt);
        if (p.spin) p.angle += p.spin * dt;
      }

      for (let i = this.rings.length - 1; i >= 0; i--) {
        const r = this.rings[i];
        r.life += dt;
        if (r.life >= r.duration) {
          this.rings.splice(i, 1);
          continue;
        }
        const t = r.life / r.duration;
        r.r = 6 + (r.maxRadius - 6) * (1 - Math.pow(1 - t, 3));
      }
    }

    render(ctx) {
      ctx.save();
      for (const r of this.rings) {
        const alpha = 1 - r.life / r.duration;
        ctx.globalAlpha = Math.max(0, alpha * 0.85);
        ctx.strokeStyle = r.color;
        ctx.lineWidth = Math.max(0.8, r.lineWidth * alpha);
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        ctx.stroke();
      }

      for (const p of this.particles) {
        const t = p.life / p.duration;
        const fade = p.kind === 'steam' ? Math.sin(Math.min(1, t * 3.5) * Math.PI * 0.5) * (1 - t) : 1 - t;
        ctx.globalAlpha = Math.max(0, p.alpha * fade);

        if (p.kind === 'spark') {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = p.size * 0.8;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
          ctx.stroke();
        } else if (p.kind === 'shred') {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size * 0.6, -1.6, p.size * 1.2, 3.2);
          ctx.restore();
        } else if (p.kind === 'sparkle') {
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y - p.size);
          ctx.lineTo(p.x + p.size * 0.35, p.y - p.size * 0.35);
          ctx.lineTo(p.x + p.size, p.y);
          ctx.lineTo(p.x + p.size * 0.35, p.y + p.size * 0.35);
          ctx.lineTo(p.x, p.y + p.size);
          ctx.lineTo(p.x - p.size * 0.35, p.y + p.size * 0.35);
          ctx.lineTo(p.x - p.size, p.y);
          ctx.lineTo(p.x - p.size * 0.35, p.y - p.size * 0.35);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  HA.ParticleSystem = ParticleSystem;
})(typeof window !== 'undefined' ? window : globalThis);
