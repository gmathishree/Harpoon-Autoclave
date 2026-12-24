(function (global) {
  'use strict';

  const HA = (global.HarpoonAutoclave = global.HarpoonAutoclave || {});

  function clamp(value, min, max) {
    return value < min ? min : value > max ? max : value;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function invLerp(a, b, v) {
    if (a === b) return 0;
    return clamp((v - a) / (b - a), 0, 1);
  }

  function distSq(x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    return dx * dx + dy * dy;
  }

  function dist(x1, y1, x2, y2) {
    return Math.hypot(x2 - x1, y2 - y1);
  }

  function angleBetween(x1, y1, x2, y2) {
    return Math.atan2(y2 - y1, x2 - x1);
  }

  function normalize(x, y) {
    const len = Math.hypot(x, y);
    if (len < 1e-6) return { x: 0, y: 0, len: 0 };
    return { x: x / len, y: y / len, len };
  }

  function easeOutCubic(t) {
    const c = clamp(t, 0, 1);
    return 1 - Math.pow(1 - c, 3);
  }

  function easeInOutQuad(t) {
    const c = clamp(t, 0, 1);
    return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
  }

  function randRange(min, max) {
    return min + Math.random() * (max - min);
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${m}:${String(rem).padStart(2, '0')}`;
  }

  function circleRectResolve(cx, cy, r, rect) {
    const closestX = clamp(cx, rect.x, rect.x + rect.w);
    const closestY = clamp(cy, rect.y, rect.y + rect.h);
    const dx = cx - closestX;
    const dy = cy - closestY;
    const d2 = dx * dx + dy * dy;
    if (d2 >= r * r) return null;

    if (d2 > 1e-6) {
      const d = Math.sqrt(d2);
      const overlap = r - d;
      return {
        nx: dx / d,
        ny: dy / d,
        overlap,
        x: cx + (dx / d) * overlap,
        y: cy + (dy / d) * overlap,
      };
    }

    // Center inside rectangle: push to nearest edge
    const left = cx - rect.x;
    const right = rect.x + rect.w - cx;
    const top = cy - rect.y;
    const bottom = rect.y + rect.h - cy;
    const m = Math.min(left, right, top, bottom);
    if (m === left) return { nx: -1, ny: 0, overlap: left + r, x: rect.x - r, y: cy };
    if (m === right) return { nx: 1, ny: 0, overlap: right + r, x: rect.x + rect.w + r, y: cy };
    if (m === top) return { nx: 0, ny: -1, overlap: top + r, x: cx, y: rect.y - r };
    return { nx: 0, ny: 1, overlap: bottom + r, x: cx, y: rect.y + rect.h + r };
  }

  function pointInRect(px, py, rect) {
    return px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h;
  }

  function pointToSegmentDist(px, py, x1, y1, x2, y2) {
    const vx = x2 - x1;
    const vy = y2 - y1;
    const wx = px - x1;
    const wy = py - y1;
    const lenSq = vx * vx + vy * vy;
    if (lenSq < 1e-6) return Math.hypot(px - x1, py - y1);
    const t = clamp((wx * vx + wy * vy) / lenSq, 0, 1);
    const projX = x1 + t * vx;
    const projY = y1 + t * vy;
    return Math.hypot(px - projX, py - projY);
  }

  function segmentIntersectsRect(x1, y1, x2, y2, rect) {
    const steps = 10;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const sx = x1 + (x2 - x1) * t;
      const sy = y1 + (y2 - y1) * t;
      if (pointInRect(sx, sy, rect)) return { x: sx, y: sy, t };
    }
    return null;
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }

  HA.Utils = {
    clamp,
    lerp,
    invLerp,
    distSq,
    dist,
    angleBetween,
    normalize,
    easeOutCubic,
    easeInOutQuad,
    randRange,
    formatTime,
    circleRectResolve,
    pointInRect,
    pointToSegmentDist,
    segmentIntersectsRect,
    roundRectPath,
  };
})(typeof window !== 'undefined' ? window : globalThis);
