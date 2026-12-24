(function (global) {
  'use strict';

  const HA = (global.HarpoonAutoclave = global.HarpoonAutoclave || {});
  const C = HA.CONFIG;

  function boot() {
    const canvas = document.getElementById('game-canvas');
    const uiRoot = document.getElementById('ui-layer');
    if (!canvas || !uiRoot) {
      throw new Error('Harpoon Autoclave: missing canvas or ui-layer element.');
    }

    const ctx = canvas.getContext('2d');
    const input = new HA.InputManager(canvas);
    const audio = new HA.SoundEngine();
    const particles = new HA.ParticleSystem();
    const backdrop = new HA.SkyWhaleBackdrop();
    const renderer = new HA.GameRenderer();
    const hud = new HA.GameHUD();
    const engine = new HA.GameEngine(audio, particles, backdrop);
    const ui = new HA.UIController(uiRoot, engine);

    // Ensure crisp high-DPI canvas scaling while keeping logical 1280x720 world coordinates
    function syncCanvasBackingStore() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(C.WORLD_W * dpr);
      const targetH = Math.round(C.WORLD_H * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    syncCanvasBackingStore();
    window.addEventListener('resize', syncCanvasBackingStore);

    engine.onStateChange = (newMode) => {
      ui.sync(newMode);
    };
    ui.sync(engine.mode);

    let lastTime = performance.now();
    let accumulator = 0;

    function handleGlobalHotkeys() {
      if (input.wasPressed('KeyM')) {
        audio.toggleMute();
      }
      if (input.wasPressed('KeyR')) {
        if (engine.mode === 'playing' || engine.mode === 'paused' || engine.mode === 'gameover') {
          audio.unlock();
          engine.restartLevel();
        }
      }
      if (input.wasPressed('KeyP') || input.wasPressed('Escape')) {
        if (engine.mode === 'playing' || engine.mode === 'paused') {
          engine.togglePause();
        }
      }
      if (input.wasPressed('Enter')) {
        if (engine.mode === 'title') {
          audio.unlock();
          engine.loadLevel(0, true);
        } else if (engine.mode === 'level_clear') {
          audio.unlock();
          engine.nextLevel();
        } else if (engine.mode === 'gameover') {
          audio.unlock();
          engine.restartLevel();
        } else if (engine.mode === 'victory') {
          audio.unlock();
          engine.loadLevel(0, true);
        }
      }
      if (engine.mode === 'title') {
        if (input.wasPressed('Digit1')) {
          audio.unlock();
          engine.loadLevel(0, true);
        } else if (input.wasPressed('Digit2')) {
          audio.unlock();
          engine.loadLevel(1, true);
        }
      }
    }

    function frame(now) {
      const rawDt = Math.min(C.MAX_FRAME_DT, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;
      accumulator += rawDt;

      handleGlobalHotkeys();

      while (accumulator >= C.FIXED_DT) {
        engine.step(C.FIXED_DT, input);
        input.endFrame();
        accumulator -= C.FIXED_DT;
      }

      renderer.render(ctx, engine, input, hud);
      requestAnimationFrame(frame);
    }

    // Expose safe debug/inspection handle on window for automated checks
    global.__HA_GAME__ = {
      engine,
      input,
      audio,
      ui,
      levels: HA.LEVELS,
    };

    requestAnimationFrame(frame);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(typeof window !== 'undefined' ? window : globalThis);
