# Harpoon Autoclave (G1549)

> **Navigate sky-whale cloud docks, cycle steam valves, winch sealed trays into safe pressure bands, and outpace a trailing shadow hazard that retraces your path after three seconds—even across snapped winch cables.**

A single-screen 2D HTML5 Canvas / JavaScript adventure built in **25 incremental phases**, with zero external build steps or runtime dependencies.

---

## Features

- **Core Winch-Tether Autoclave Loop**
  - Harpoon and reel sealed canister trays into brass autoclave chambers.
  - Harpoon mooring anchor bolts to zip swiftly across open deck bays.
  - Shoot or walk up (`E`) to steam valves to cycle modes: `OFF` → `BUILD +` → `HOLD =` → `VENT -`.
  - Keep chamber pressure inside the glowing **safe green PSI band** to sterilize docked trays—exceeding the band builds toward an explosive **blowout**!
  - Winch tension rises with over-extension or chasm **steam-shear vents**; cables vibrate, spark, and **snap**, leaving recoil and temporary rewinding cooldown.
- **3.0-Second Trailing Shadow Hazard**
  - Records your exact movement timeline at 60 Hz and retraces your path **3.0 seconds later**.
  - Displays an animated violet echo ribbon and flags snapped-cable points (`SNAP ECHO`) along the trail.
  - Tactical counterplay: cycling a valve into `VENT -` fires a steam jet that briefly **stuns/disrupts** the shadow.
- **Two Distinct Playable Levels**
  - **Level 1 — Pier A-1: Calm Mooring** (Guided starter stage): single calm bay, 1 autoclave chamber (`50–88 PSI`), 2 sealed trays, 2 steam valves, 2 anchor bolts, and gentle contextual prompts.
  - **Level 2 — Rib B-2: Split Dorsal Twin Docks** (Dual-target challenge): split Port & Starboard lanes joined by 3 steel bridges, 2 independent autoclave chambers (`60–82 PSI`) with periodic **pressure surges**, 4 sealed trays, a central **crossover manifold valve** (`PORT` / `STBD` / `BOTH`), crosswind gusts, tighter shift timer (`2:00`), and chasm **shear vents** that slice cables.
- **Polish & Presentation**
  - High-DPI crisp HTML5 Canvas rendering (`1280×720` logical world).
  - Parallax sky-whale cloud deck backdrop with Dawn (Level 1) and Storm (Level 2) palettes.
  - Procedural **Web Audio API** sound synthesizer (harpoon fire/latch, cable creak & snap, steam vents, sterilization chimes, blowouts, shadow strikes, victory/defeat cues).
  - Diegetic `[E]` interaction badges, lock-on reticle labels, dock guidance line when hauling a tray, and screen-edge pressure/shadow vignettes.
  - Clear Title / Level Select, Pause, Level Clear, Victory, and Game Over overlays with `localStorage` best-time tracking and instant restart (`R`).

---

## Controls

| Action | Input |
| :--- | :--- |
| Move Dock Engineer | `WASD` or `Arrow Keys` |
| Aim Harpoon | Mouse Cursor |
| Fire / Detach Harpoon | `Left Click` or `Space` |
| Reel In (Pull Tray / Zip to Anchor) | Hold `Left Click` or `Shift` |
| Quick Release Tether | `Right Click` |
| Cycle Nearest Steam Valve | `E` (or hit valve with harpoon) |
| Instant Restart | `R` |
| Pause / Resume | `P` or `Esc` |
| Toggle Audio Mute | `M` |
| Quick Start on Title Screen | `1` (Level 1), `2` (Level 2), or `Enter` |

---

## How to Run Locally

Open `index.html` directly in any modern browser, **or** serve the directory with any static server:

```bash
# Python 3
python -m http.server 8000
# then open http://localhost:8000
```

```bash
# Node.js
npx serve .
```

---

## Verification

A zero-dependency headless simulation test suite verifies syntax, level geometry, winch latching/shearing, valve cycling, manifold routing, Level 1 → Level 2 progression, victory & defeat states, 3.0s shadow retracing, and instant restart resets:

```bash
node tests/verify_game.js
```

Latest result:

```text
PASS: All src/*.js files parse cleanly
PASS: Both Level 1 and Level 2 entities sit inside walkable decks and clear of bulkheads
PASS: Winch harpoon latches tray and snaps across shear vent marking shadow echo
PASS: Steam valves cycle modes and manifold switches routes
PASS: Sterilizing trays within safe band clears Level 1 and achieves victory in Level 2
PASS: 3-second ShadowHazard activates at 3.0s, retraces path, hits player, and resets cleanly
PASS: Overpressure blowout and shift timer expiry trigger proper lose states

ALL 7 CHECKS PASSED.
```

---

## Project Architecture

```text
index.html          # Canvas shell and ordered script loader
styles.css          # Viewport framing and brass/slate overlay theme
src/
  config.js         # Physics, pressure, winch, shadow, and palette constants
  utils.js          # Math, vector, segment, and circle-rect collision helpers
  input.js          # Keyboard/mouse handler with world-coordinate aim mapping
  audio.js          # Procedural Web Audio synthesizer for steam & winch SFX
  particles.js      # Steam puffs/jets, sparks, cable shreds, wisps, rings
  skywhale.js       # Parallax sky-whale silhouettes, clouds, and wind streaks
  entities.js       # Player, SealedTray, and AnchorBolt models
  autoclave.js      # Autoclave pressure physics and SteamValve/manifold cycling
  winch.js          # WinchCable firing, latching, reeling, tension & snap logic
  shadow.js         # 3.0-second delayed ShadowHazard timeline retracer
  levels.js         # Level 1 (Calm Mooring) & Level 2 (Split Dorsal Twin Docks)
  engine.js         # Fixed-timestep simulation loop, rules & collisions
  renderer.js       # Multi-layer 2D Canvas renderer & diegetic cues
  hud.js            # Top bar, live pressure strips, winch tension & hints
  ui.js             # Title, Pause, Level Clear, Victory & Game Over screens
  main.js           # High-DPI bootstrap loop and global hotkeys
tests/
  verify_game.js    # Headless Node.js verification test suite
```

---

## Repository

`https://github.com/gmathishree/Harpoon-Autoclave` (branch: `main`, developed across 25 sequential commits).
