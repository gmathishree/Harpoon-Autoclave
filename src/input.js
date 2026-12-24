(function (global) {
  'use strict';

  const HA = (global.HarpoonAutoclave = global.HarpoonAutoclave || {});
  const { WORLD_W, WORLD_H } = HA.CONFIG;

  class InputManager {
    constructor(canvas) {
      this.canvas = canvas;
      this.keysDown = new Set();
      this.keysJustPressed = new Set();

      this.mouseX = WORLD_W * 0.5;
      this.mouseY = WORLD_H * 0.5;
      this.mouseDown = false;
      this.mouseJustPressed = false;
      this.mouseJustReleased = false;
      this.rightJustPressed = false;
      this.hasMovedMouse = false;

      this._bindEvents();
    }

    _toWorld(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return { x: this.mouseX, y: this.mouseY };
      return {
        x: ((clientX - rect.left) / rect.width) * WORLD_W,
        y: ((clientY - rect.top) / rect.height) * WORLD_H,
      };
    }

    _onKeyDown = (e) => {
      const code = e.code;
      if (
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'Space'
      ) {
        e.preventDefault();
      }
      if (!this.keysDown.has(code)) {
        this.keysJustPressed.add(code);
      }
      this.keysDown.add(code);
    };

    _onKeyUp = (e) => {
      this.keysDown.delete(e.code);
    };

    _onMouseMove = (e) => {
      const p = this._toWorld(e.clientX, e.clientY);
      this.mouseX = Math.max(0, Math.min(WORLD_W, p.x));
      this.mouseY = Math.max(0, Math.min(WORLD_H, p.y));
      this.hasMovedMouse = true;
    };

    _onMouseDown = (e) => {
      const p = this._toWorld(e.clientX, e.clientY);
      this.mouseX = Math.max(0, Math.min(WORLD_W, p.x));
      this.mouseY = Math.max(0, Math.min(WORLD_H, p.y));
      this.hasMovedMouse = true;

      if (e.button === 0) {
        if (!this.mouseDown) this.mouseJustPressed = true;
        this.mouseDown = true;
      } else if (e.button === 2) {
        this.rightJustPressed = true;
      }
    };

    _onMouseUp = (e) => {
      if (e.button === 0) {
        if (this.mouseDown) this.mouseJustReleased = true;
        this.mouseDown = false;
      }
    };

    _onContextMenu = (e) => {
      e.preventDefault();
    };

    _onBlur = () => {
      this.keysDown.clear();
      this.mouseDown = false;
    };

    _bindEvents() {
      window.addEventListener('keydown', this._onKeyDown, { passive: false });
      window.addEventListener('keyup', this._onKeyUp);
      window.addEventListener('blur', this._onBlur);
      this.canvas.addEventListener('mousemove', this._onMouseMove);
      this.canvas.addEventListener('mousedown', this._onMouseDown);
      window.addEventListener('mouseup', this._onMouseUp);
      this.canvas.addEventListener('contextmenu', this._onContextMenu);
    }

    destroy() {
      window.removeEventListener('keydown', this._onKeyDown);
      window.removeEventListener('keyup', this._onKeyUp);
      window.removeEventListener('blur', this._onBlur);
      this.canvas.removeEventListener('mousemove', this._onMouseMove);
      this.canvas.removeEventListener('mousedown', this._onMouseDown);
      window.removeEventListener('mouseup', this._onMouseUp);
      this.canvas.removeEventListener('contextmenu', this._onContextMenu);
    }

    getMoveVector() {
      let x = 0;
      let y = 0;
      if (this.keysDown.has('KeyA') || this.keysDown.has('ArrowLeft')) x -= 1;
      if (this.keysDown.has('KeyD') || this.keysDown.has('ArrowRight')) x += 1;
      if (this.keysDown.has('KeyW') || this.keysDown.has('ArrowUp')) y -= 1;
      if (this.keysDown.has('KeyS') || this.keysDown.has('ArrowDown')) y += 1;
      if (x !== 0 && y !== 0) {
        const inv = 1 / Math.SQRT2;
        x *= inv;
        y *= inv;
      }
      return { x, y };
    }

    isDown(code) {
      return this.keysDown.has(code);
    }

    wasPressed(code) {
      return this.keysJustPressed.has(code);
    }

    isReelHeld() {
      return this.mouseDown || this.keysDown.has('ShiftLeft') || this.keysDown.has('ShiftRight');
    }

    endFrame() {
      this.keysJustPressed.clear();
      this.mouseJustPressed = false;
      this.mouseJustReleased = false;
      this.rightJustPressed = false;
    }
  }

  HA.InputManager = InputManager;
})(typeof window !== 'undefined' ? window : globalThis);
