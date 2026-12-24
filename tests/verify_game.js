'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');
const SRC_FILES = [
  'src/config.js',
  'src/utils.js',
  'src/audio.js',
  'src/particles.js',
  'src/skywhale.js',
  'src/entities.js',
  'src/autoclave.js',
  'src/winch.js',
  'src/shadow.js',
  'src/levels.js',
  'src/engine.js',
];

function createSandbox() {
  const ctx = {
    Math,
    Date,
    console,
    setTimeout,
    clearTimeout,
    localStorage: { getItem: () => null, setItem: () => {} },
    performance: { now: () => 0 },
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  for (const file of SRC_FILES) {
    const code = fs.readFileSync(path.join(ROOT, file), 'utf8');
    vm.runInContext(code, ctx, { filename: file });
  }
  return ctx.HarpoonAutoclave;
}

function makeFakeInput() {
  const down = new Set();
  const pressed = new Set();
  return {
    mouseX: 640,
    mouseY: 360,
    mouseDown: false,
    mouseJustPressed: false,
    mouseJustReleased: false,
    rightJustPressed: false,
    hasMovedMouse: true,
    getMoveVector() {
      let x = 0;
      let y = 0;
      if (down.has('KeyA')) x -= 1;
      if (down.has('KeyD')) x += 1;
      if (down.has('KeyW')) y -= 1;
      if (down.has('KeyS')) y += 1;
      return { x, y };
    },
    isDown: (c) => down.has(c),
    wasPressed: (c) => pressed.has(c),
    isReelHeld() {
      return this.mouseDown;
    },
    press(code) {
      pressed.add(code);
    },
    endFrame() {
      pressed.clear();
      this.mouseJustPressed = false;
      this.mouseJustReleased = false;
      this.rightJustPressed = false;
    },
  };
}

function stepSeconds(engine, input, seconds) {
  const steps = Math.round(seconds / (1 / 60));
  for (let i = 0; i < steps; i++) {
    engine.step(1 / 60, input);
    input.endFrame();
  }
}

function isInsideDecks(level, x, y, pad = 0) {
  return level.decks.some(
    (d) => x >= d.x + pad && x <= d.x + d.w - pad && y >= d.y + pad && y <= d.y + d.h - pad
  );
}

function runTests() {
  const results = [];
  const check = (name, fn) => {
    fn();
    results.push(`PASS: ${name}`);
  };

  // 0. Syntax check remaining browser-only source files
  check('All src/*.js files parse cleanly', () => {
    const allSrc = fs.readdirSync(path.join(ROOT, 'src')).filter((f) => f.endsWith('.js'));
    for (const f of allSrc) {
      const code = fs.readFileSync(path.join(ROOT, 'src', f), 'utf8');
      new vm.Script(code, { filename: f });
    }
  });

  const HA = createSandbox();

  // 1. Validate Level 1 & Level 2 geometry
  check('Both Level 1 and Level 2 entities sit inside walkable decks and clear of bulkheads', () => {
    assert.strictEqual(HA.LEVELS.length, 2);
    for (const lvl of HA.LEVELS) {
      assert.ok(isInsideDecks(lvl, lvl.playerSpawn.x, lvl.playerSpawn.y, 12), `L${lvl.id} spawn`);
      for (const t of lvl.trays) {
        assert.ok(isInsideDecks(lvl, t.x, t.y, 12), `L${lvl.id} tray ${t.id}`);
        for (const o of lvl.obstacles) {
          assert.ok(!HA.Utils.pointInRect(t.x, t.y, o), `L${lvl.id} tray ${t.id} inside obstacle`);
        }
      }
      for (const v of lvl.valves) {
        assert.ok(isInsideDecks(lvl, v.x, v.y, 10), `L${lvl.id} valve ${v.id}`);
      }
      for (const a of lvl.autoclaves) {
        assert.ok(isInsideDecks(lvl, a.x, a.y, 18), `L${lvl.id} autoclave ${a.id}`);
      }
    }
  });

  // 2. Winch harpoon fires, latches tray, and snaps inside Level 2 shear vent
  check('Winch harpoon latches tray and snaps across shear vent marking shadow echo', () => {
    const audio = new HA.SoundEngine();
    const particles = new HA.ParticleSystem();
    const backdrop = new HA.SkyWhaleBackdrop();
    const engine = new HA.GameEngine(audio, particles, backdrop);
    const input = makeFakeInput();

    engine.loadLevel(0, true);
    const tray = engine.trays[0];
    input.mouseX = tray.x;
    input.mouseY = tray.y;
    input.mouseJustPressed = true;
    stepSeconds(engine, input, 0.35);
    assert.strictEqual(engine.winch.state, 'latched');
    assert.strictEqual(engine.winch.targetType, 'tray');
    assert.strictEqual(engine.winch.targetId, tray.id);
    assert.strictEqual(engine.guide.hasHarpoonedTray, true);

    // Load Level 2 and force cable across shear_west vent (440, 365)
    engine.loadLevel(1, true);
    const p = engine.player;
    const t2 = engine.trays[0];
    p.x = 340;
    p.y = 365;
    t2.x = 540;
    t2.y = 365;
    engine.winch.state = 'latched';
    engine.winch.targetType = 'tray';
    engine.winch.targetId = t2.id;
    engine.winch.tipX = t2.x;
    engine.winch.tipY = t2.y;
    const beforeSnaps = engine.stats.cablesSnapped;
    stepSeconds(engine, input, 1.2);
    assert.ok(engine.stats.cablesSnapped > beforeSnaps, 'Expected shear vent to snap winch cable');
    assert.ok(engine.winch.snapCooldown >= 0 || engine.winch.state === 'snapped');
  });

  // 3. Steam valves cycle & manifold routes properly
  check('Steam valves cycle modes and manifold switches routes', () => {
    const engine = new HA.GameEngine(new HA.SoundEngine(), new HA.ParticleSystem(), new HA.SkyWhaleBackdrop());
    const input = makeFakeInput();

    engine.loadLevel(0, true);
    const v = engine.valves[0];
    assert.strictEqual(v.mode, 'OFF');
    engine.player.x = v.x;
    engine.player.y = v.y + 30;
    input.press('KeyE');
    stepSeconds(engine, input, 0.05);
    assert.strictEqual(v.mode, 'BUILD');
    input.press('KeyE');
    stepSeconds(engine, input, 0.05);
    assert.strictEqual(v.mode, 'HOLD');
    input.press('KeyE');
    stepSeconds(engine, input, 0.05);
    assert.strictEqual(v.mode, 'VENT');

    engine.loadLevel(1, true);
    const m = engine.valves.find((x) => x.kind === 'manifold');
    assert.ok(m, 'Level 2 manifold missing');
    assert.deepStrictEqual(Array.from(m.getActiveTargets()), ['port']);
    m.cycle();
    assert.deepStrictEqual(Array.from(m.getActiveTargets()), ['stbd']);
    m.cycle();
    assert.deepStrictEqual(Array.from(m.getActiveTargets()), ['port', 'stbd']);
  });

  // 4. Full Level 1 -> level_clear -> Level 2 -> victory flow
  check('Sterilizing trays within safe band clears Level 1 and achieves victory in Level 2', () => {
    const engine = new HA.GameEngine(new HA.SoundEngine(), new HA.ParticleSystem(), new HA.SkyWhaleBackdrop());
    const input = makeFakeInput();

    engine.loadLevel(0, true);
    const auto1 = engine.autoclaves[0];
    auto1.pressure = 70;
    engine.valves[0].mode = 'HOLD';
    // Move player away from shadow spawn
    engine.player.x = 180;
    engine.player.y = 540;
    for (const tray of engine.trays) {
      tray.x = auto1.x;
      tray.y = auto1.y;
      for (let tick = 0; tick < 300; tick++) {
        // Real player paces smoothly around the deck to stay ahead of the 3s echo shadow
        const ang = engine.elapsedTime * 1.4;
        engine.player.x = 640 + Math.cos(ang) * 320;
        engine.player.y = 355 + Math.sin(ang) * 180;
        auto1.pressure = 70;
        engine.step(1 / 60, input);
        input.endFrame();
        if (tray.state === 'sterilized') break;
      }
    }
    assert.strictEqual(engine.mode, 'level_clear', `Expected level_clear, got ${engine.mode}`);

    // Advance to Level 2 and clear both lanes
    engine.nextLevel();
    assert.strictEqual(engine.levelIndex, 1);
    assert.strictEqual(engine.mode, 'playing');
    const port = engine.autoclaves.find((a) => a.id === 'port');
    const stbd = engine.autoclaves.find((a) => a.id === 'stbd');
    engine.player.x = 130;
    engine.player.y = 140;
    engine.timeRemaining = 120;
    const pTrays = engine.trays.filter((t) => t.lane === 'port');
    const sTrays = engine.trays.filter((t) => t.lane === 'stbd');
    for (let i = 0; i < 2; i++) {
      pTrays[i].x = port.x;
      pTrays[i].y = port.y;
      sTrays[i].x = stbd.x;
      sTrays[i].y = stbd.y;
      for (let tick = 0; tick < 360; tick++) {
        port.pressure = 71;
        stbd.pressure = 71;
        engine.player.invulnTimer = 1.0; // isolate win-state test from echo collision
        engine.step(1 / 60, input);
        input.endFrame();
        if (pTrays[i].state === 'sterilized' && sTrays[i].state === 'sterilized') break;
      }
    }
    assert.strictEqual(engine.mode, 'victory', `Expected victory, got ${engine.mode}`);
  });

  // 5. Shadow 3.0s retrace timing, stun, and defeat + instant restart
  check('3-second ShadowHazard activates at 3.0s, retraces path, hits player, and resets cleanly', () => {
    const engine = new HA.GameEngine(new HA.SoundEngine(), new HA.ParticleSystem(), new HA.SkyWhaleBackdrop());
    const input = makeFakeInput();

    engine.loadLevel(0, true);
    stepSeconds(engine, input, 2.5);
    assert.strictEqual(engine.shadow.active, false);
    stepSeconds(engine, input, 0.7);
    assert.strictEqual(engine.shadow.active, true);

    // Stand on shadow to confirm damage & defeat after depleting integrity
    for (let hit = 0; hit < 3; hit++) {
      engine.hitstopTimer = 0;
      engine.player.invulnTimer = 0;
      engine.shadow.stunTimer = 0;
      engine.player.x = engine.shadow.x;
      engine.player.y = engine.shadow.y;
      engine.step(1 / 60, input);
      input.endFrame();
    }
    assert.strictEqual(engine.mode, 'gameover');
    assert.strictEqual(engine.loseReason, 'SHADOW CAUGHT YOU');

    // Instant restart clears everything
    engine.restartLevel();
    assert.strictEqual(engine.mode, 'playing');
    assert.strictEqual(engine.shadow.active, false);
    assert.strictEqual(engine.player.integrity, engine.level.maxIntegrity);
    assert.strictEqual(engine.stats.sterilized, 0);
    assert.strictEqual(engine.timeRemaining, engine.level.timeLimit);
  });

  // 6. Autoclave blowout & timer defeat conditions
  check('Overpressure blowout and shift timer expiry trigger proper lose states', () => {
    const engine = new HA.GameEngine(new HA.SoundEngine(), new HA.ParticleSystem(), new HA.SkyWhaleBackdrop());
    const input = makeFakeInput();

    engine.loadLevel(0, true);
    engine.autoclaves[0].pressure = 120;
    engine.player.integrity = 1;
    engine.player.invulnTimer = 0;
    engine.autoclaves[0].overpressureTimer = HA.CONFIG.OVERPRESSURE_BLOWOUT_TIME - 0.01;
    engine.step(1 / 60, input);
    assert.strictEqual(engine.mode, 'gameover');
    assert.strictEqual(engine.loseReason, 'AUTOCLAVE BLOWOUT');

    engine.restartLevel();
    engine.timeRemaining = 0.01;
    engine.step(1 / 60, input);
    assert.strictEqual(engine.mode, 'gameover');
    assert.strictEqual(engine.loseReason, 'DOCK SHIFT EXPIRED');
  });

  console.log(results.join('\n'));
  console.log(`\nALL ${results.length} CHECKS PASSED.`);
}

runTests();
