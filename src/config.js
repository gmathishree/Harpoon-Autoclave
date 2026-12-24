(function (global) {
  'use strict';

  const HA = (global.HarpoonAutoclave = global.HarpoonAutoclave || {});

  HA.CONFIG = {
    WORLD_W: 1280,
    WORLD_H: 720,
    FIXED_DT: 1 / 60,
    MAX_FRAME_DT: 0.05,

    // Player tuning
    PLAYER_RADIUS: 18,
    PLAYER_ACCEL: 1900,
    PLAYER_MAX_SPEED: 255,
    PLAYER_DRAG: 0.84,
    PLAYER_INVULN_TIME: 1.5,
    INTERACT_RADIUS: 68,

    // Winch-tether harpoon tuning
    WINCH_MAX_SPEED: 920,
    WINCH_RETRACT_SPEED: 740,
    WINCH_TENSION_RISE: 0.56,
    WINCH_TENSION_DECAY: 0.42,
    WINCH_SNAP_COOLDOWN: 1.35,
    WINCH_PULL_FORCE: 6.4,
    WINCH_REEL_SHORTEN_RATE: 155,
    WINCH_GRAB_RADIUS: 34,

    // Sealed tray tuning
    TRAY_RADIUS: 19,
    TRAY_DRAG: 0.90,
    TRAY_DOCK_SNAP_RADIUS: 34,

    // Autoclave pressure bounds
    PRESSURE_MIN: 0,
    PRESSURE_MAX: 120,
    OVERPRESSURE_BLOWOUT_TIME: 3.4,

    // Valve modes in cycle order
    VALVE_MODES: ['OFF', 'BUILD', 'HOLD', 'VENT'],
    VALVE_LABELS: {
      OFF: 'OFF',
      BUILD: 'BUILD +',
      HOLD: 'HOLD =',
      VENT: 'VENT -',
    },
    VALVE_COLORS: {
      OFF: '#7f93a3',
      BUILD: '#ffbe4d',
      HOLD: '#3de0b6',
      VENT: '#6ec8ff',
    },

    // Trailing shadow hazard
    SHADOW_DELAY_SEC: 3.0,
    SHADOW_SAMPLE_DT: 1 / 60,
    SHADOW_RADIUS: 17,
    SHADOW_STUN_TIME: 1.15,

    // Palette
    COLORS: {
      brassBright: '#e7b863',
      brassMid: '#b88435',
      brassDark: '#5c3f18',
      copper: '#c57242',
      steel: '#324859',
      steelLight: '#567286',
      deckDark: '#1d2d3a',
      deckMid: '#2a3e4f',
      deckEdge: '#111d27',
      tealSafe: '#3de0b6',
      tealGlow: 'rgba(61, 224, 182, 0.35)',
      amberWarn: '#ffbe4d',
      crimson: '#ff5252',
      shadowCore: '#12081c',
      shadowGlow: '#a26cff',
      shadowEye: '#ff3864',
      steamLight: '#f3f7fa',
      steamWarm: '#f6e7cb',
      cream: '#f4efe3',
    },

    STORAGE_KEY: 'harpoon_autoclave_stats_v1',
  };
})(typeof window !== 'undefined' ? window : globalThis);
