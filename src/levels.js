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

  const LEVEL_2 = {
    id: 2,
    code: 'RIB B-2',
    name: 'Split Dorsal Twin Docks',
    subtitle: 'Dual-target challenge — split lanes, crossover manifold, steam-shear cables & tighter timing',
    theme: 'storm',
    windStrength: 1.85,
    windPushX: 11.5,
    timeLimit: 120,
    maxIntegrity: 2,
    winchMaxLength: 315,
    snapSensitivity: 1.28,
    playerSpawn: { x: 145, y: 215 },

    // Split upper (Port) and lower (Starboard) lanes joined by 3 steel catwalk bridges
    decks: [
      { x: 80, y: 105, w: 1120, h: 210, label: 'PORT LANE' },
      { x: 80, y: 415, w: 1120, h: 210, label: 'STARBOARD LANE' },
      { x: 175, y: 300, w: 130, h: 130, label: 'W-BRIDGE' },
      { x: 575, y: 300, w: 130, h: 130, label: 'MANIFOLD' },
      { x: 975, y: 300, w: 130, h: 130, label: 'E-BRIDGE' },
    ],

    // Bulkheads adding tactical routing pressure around lanes
    obstacles: [
      { x: 745, y: 105, w: 28, h: 102 },
      { x: 507, y: 523, w: 28, h: 102 },
    ],

    lanterns: [
      { x: 115, y: 138 },
      { x: 1165, y: 138 },
      { x: 115, y: 592 },
      { x: 1165, y: 592 },
      { x: 640, y: 318 },
      { x: 640, y: 412 },
    ],

    // Steam-shear vents in the open chasm: winch cables crossing these rapidly snap!
    shears: [
      { id: 'shear_west', x: 440, y: 365, radius: 34, label: 'SHEAR VENT' },
      { id: 'shear_east', x: 840, y: 365, radius: 34, label: 'SHEAR VENT' },
    ],

    // Dual independent autoclave assemblies with tighter safe band & dynamic pressure pulses
    autoclaves: [
      {
        id: 'port',
        label: 'PORT CHAMBER',
        x: 520,
        y: 205,
        radius: 44,
        lane: 'port',
        safeMin: 60,
        safeMax: 82,
        initialPressure: 44,
        ambientDrift: -2.2,
        sterilizeRate: 0.21,
        coolDecayRate: 0.03,
        spikeInterval: 18,
        spikeAmount: 13,
      },
      {
        id: 'stbd',
        label: 'STBD CHAMBER',
        x: 760,
        y: 522,
        radius: 44,
        lane: 'stbd',
        safeMin: 60,
        safeMax: 82,
        initialPressure: 52,
        ambientDrift: -2.4,
        sterilizeRate: 0.21,
        coolDecayRate: 0.03,
        spikeInterval: 15,
        spikeAmount: 14,
      },
    ],

    // Lane steam valves + central crossover manifold valve
    valves: [
      {
        id: 'valve_port',
        label: 'PORT VALVE',
        x: 280,
        y: 162,
        radius: 24,
        kind: 'standard',
        targets: ['port'],
        allowedModes: ['OFF', 'BUILD', 'HOLD', 'VENT'],
        initialMode: 'BUILD',
        buildRate: 11.5,
        ventRate: 24,
        ventDir: { x: -1, y: 0 },
      },
      {
        id: 'valve_stbd',
        label: 'STBD VALVE',
        x: 1005,
        y: 568,
        radius: 24,
        kind: 'standard',
        targets: ['stbd'],
        allowedModes: ['OFF', 'BUILD', 'HOLD', 'VENT'],
        initialMode: 'OFF',
        buildRate: 12.5,
        ventRate: 24,
        ventDir: { x: 1, y: 0 },
      },
      {
        id: 'valve_manifold',
        label: 'MANIFOLD',
        x: 640,
        y: 365,
        radius: 27,
        kind: 'manifold',
        manifoldRoutes: [['port'], ['stbd'], ['port', 'stbd']],
        initialRouteIndex: 0,
        allowedModes: ['BUILD'],
        initialMode: 'BUILD',
        buildRate: 9.0,
        ventRate: 18,
        ventDir: { x: 0, y: -1 },
      },
    ],

    // Anchor bolts placed strategically for rapid lane swaps
    anchors: [
      { id: 'anc_port_e', x: 890, y: 180, radius: 14, label: 'PORT-E' },
      { id: 'anc_stbd_w', x: 375, y: 550, radius: 14, label: 'STBD-W' },
      { id: 'anc_bridge_w', x: 240, y: 365, radius: 13, label: 'W-PIN' },
      { id: 'anc_bridge_e', x: 1040, y: 365, radius: 13, label: 'E-PIN' },
    ],

    // 4 sealed trays split across Port and Starboard lanes
    trays: [
      { id: 'tray_p1', label: 'P-01', x: 355, y: 262, lane: 'port' },
      { id: 'tray_p2', label: 'P-02', x: 1065, y: 205, lane: 'port' },
      { id: 'tray_s1', label: 'S-01', x: 930, y: 468, lane: 'stbd' },
      { id: 'tray_s2', label: 'S-02', x: 215, y: 522, lane: 'stbd' },
    ],

    // Brass steam pipe runs across the twin docks
    pipes: [
      { fromValve: 'valve_port', toAutoclave: 'port', points: [[280, 162], [520, 162], [520, 205]] },
      { fromValve: 'valve_stbd', toAutoclave: 'stbd', points: [[1005, 568], [760, 568], [760, 522]] },
      { fromValve: 'valve_manifold', toAutoclave: 'port', points: [[640, 365], [640, 205], [520, 205]] },
      { fromValve: 'valve_manifold', toAutoclave: 'stbd', points: [[640, 365], [640, 522], [760, 522]] },
    ],

    hints: {
      grabTray: 'LMB / SPACE: HARPOON TRAYS ACROSS SPLIT LANES',
      reelTray: 'AVOID CHASM SHEAR VENTS WHEN WINCHING',
      cycleValve: 'CENTER MANIFOLD ROUTES STEAM: PORT / STBD / BOTH',
      safeBand: 'TIGHT SAFE BAND: 60–82 PSI • WATCH SURGES',
      shadowWarn: '3s SHADOW RETRACES EVEN OVER SNAPPED CABLES!',
    },
  };

  HA.LEVELS = [LEVEL_1, LEVEL_2];
})(typeof window !== 'undefined' ? window : globalThis);
