(function (global) {
  'use strict';

  const HA = (global.HarpoonAutoclave = global.HarpoonAutoclave || {});

  const LEVEL_1 = {
    id: 1,
    code: 'PIER A-1',
    name: 'Calm Mooring',
    subtitle: 'Guided starter dock — practice winch-tether sterilizing in the safe pressure band',
    theme: 'dawn',
    windStrength: 0.9,
    windPushX: 0,
    timeLimit: 150,
    maxIntegrity: 3,
    winchMaxLength: 360,
    snapSensitivity: 0.72,
    playerSpawn: { x: 255, y: 405 },

    // Walkable dock decks (unioned visual & containment bounds)
    decks: [
      { x: 110, y: 120, w: 1060, h: 500, label: 'MAIN MOORING DECK' },
    ],

    // Solid bulkheads / railings player & trays bounce off
    obstacles: [
      { x: 430, y: 120, w: 34, h: 126 },
      { x: 816, y: 494, w: 34, h: 126 },
    ],

    // Decorative dock lanterns
    lanterns: [
      { x: 150, y: 155 },
      { x: 1130, y: 155 },
      { x: 150, y: 585 },
      { x: 1130, y: 585 },
      { x: 640, y: 155 },
    ],

    // Steam-shear hazards (none on gentle starter dock)
    shears: [],

    // Autoclave assembly
    autoclaves: [
      {
        id: 'auto_main',
        label: 'CHAMBER A',
        x: 640,
        y: 355,
        radius: 48,
        lane: 'main',
        safeMin: 50,
        safeMax: 88,
        initialPressure: 36,
        ambientDrift: -1.35,
        sterilizeRate: 0.25, // 4 seconds inside green band
        coolDecayRate: 0.0,
        spikeInterval: 0,
        spikeAmount: 0,
      },
    ],

    // Steam valves wired by brass pipes
    valves: [
      {
        id: 'valve_intake',
        label: 'INTAKE',
        x: 410,
        y: 355,
        radius: 26,
        kind: 'standard',
        targets: ['auto_main'],
        allowedModes: ['OFF', 'BUILD', 'HOLD', 'VENT'],
        initialMode: 'OFF',
        buildRate: 13.5,
        ventRate: 18,
        ventDir: { x: -1, y: 0 },
      },
      {
        id: 'valve_bleed',
        label: 'BLEED',
        x: 870,
        y: 355,
        radius: 26,
        kind: 'standard',
        targets: ['auto_main'],
        allowedModes: ['OFF', 'BUILD', 'HOLD', 'VENT'],
        initialMode: 'OFF',
        buildRate: 9.5,
        ventRate: 24,
        ventDir: { x: 1, y: 0 },
      },
    ],

    // Winch anchor bolts for zipping across the bay
    anchors: [
      { id: 'anc_north', x: 640, y: 205, radius: 14, label: 'NORTH' },
      { id: 'anc_south', x: 640, y: 530, radius: 14, label: 'SOUTH' },
    ],

    // Sealed trays to drag into Chamber A & sterilize
    trays: [
      { id: 'tray_1', label: 'T-01', x: 315, y: 235, lane: 'main' },
      { id: 'tray_2', label: 'T-02', x: 965, y: 475, lane: 'main' },
    ],

    // Visible pipe segments connecting valves -> autoclave
    pipes: [
      { fromValve: 'valve_intake', toAutoclave: 'auto_main', points: [[410, 355], [640, 355]] },
      { fromValve: 'valve_bleed', toAutoclave: 'auto_main', points: [[870, 355], [640, 355]] },
    ],

    // Optional guided on-canvas prompts shown dynamically in engine/hud
    hints: {
      grabTray: 'LMB / SPACE: HARPOON TRAY',
      reelTray: 'HOLD LMB: REEL TO CHAMBER',
      cycleValve: 'E / CLICK: CYCLE VALVE',
      safeBand: 'HOLD PRESSURE IN GREEN BAND (50–88 PSI)',
      shadowWarn: '3s ECHO SHADOW RETRACES YOUR PATH!',
    },
  };

  HA.LEVELS = [LEVEL_1];
})(typeof window !== 'undefined' ? window : globalThis);
