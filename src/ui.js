(function (global) {
  'use strict';

  const HA = (global.HarpoonAutoclave = global.HarpoonAutoclave || {});
  const C = HA.CONFIG;
  const U = HA.Utils;

  class UIController {
    constructor(rootEl, engine) {
      this.rootEl = rootEl;
      this.engine = engine;
      this.bestTimes = this._loadBestTimes();
      this.lastMode = null;
    }

    _loadBestTimes() {
      try {
        const raw = localStorage.getItem(C.STORAGE_KEY);
        if (!raw) return {};
        const parsed = JSON.parse(raw);
        return typeof parsed === 'object' && parsed ? parsed : {};
      } catch (_err) {
        return {};
      }
    }

    _saveBestTime(levelId, elapsedSec) {
      const key = `lvl_${levelId}`;
      const prev = this.bestTimes[key];
      if (prev === undefined || elapsedSec < prev) {
        this.bestTimes[key] = Number(elapsedSec.toFixed(1));
        try {
          localStorage.setItem(C.STORAGE_KEY, JSON.stringify(this.bestTimes));
        } catch (_err) {
          // Ignore storage quota / privacy mode errors
        }
        return true;
      }
      return false;
    }

    getBestText(levelId) {
      const val = this.bestTimes[`lvl_${levelId}`];
      if (val === undefined) return '';
      return `BEST ${U.formatTime(val)}`;
    }

    clear() {
      this.rootEl.innerHTML = '';
      this.rootEl.classList.remove('interactive');
    }

    sync(mode) {
      if (mode === this.lastMode) return;
      this.lastMode = mode;

      if (mode === 'playing') {
        this.clear();
        return;
      }

      this.rootEl.classList.add('interactive');
      if (mode === 'title') {
        this._renderTitle();
      } else if (mode === 'paused') {
        this._renderPaused();
      } else if (mode === 'level_clear') {
        const isNew = this._saveBestTime(this.engine.level.id, this.engine.elapsedTime);
        this._renderLevelClear(isNew);
      } else if (mode === 'victory') {
        const isNew = this._saveBestTime(this.engine.level.id, this.engine.elapsedTime);
        this._renderVictory(isNew);
      } else if (mode === 'gameover') {
        this._renderGameOver();
      }
    }

    _renderTitle() {
      const l1Best = this.getBestText(1);
      const l2Best = this.getBestText(2);
      this.rootEl.innerHTML = `
        <div class="overlay-backdrop">
          <div class="overlay-card">
            <span class="badge-tag">G1549 • SKY-WHALE CLOUD DOCKS</span>
            <h1 class="overlay-title">Harpoon Autoclave</h1>
            <p class="overlay-subtitle">
              Cycle steam valves, winch sealed trays into safe pressure bands, and outpace the
              <strong>3-second shadow echo</strong> that retraces your path even across snapped cables.
            </p>
            <div class="level-grid">
              <button class="level-btn" data-action="start-level" data-index="0">
                <span class="lvl-code">LEVEL 1 • PIER A-1</span>
                <span class="lvl-name">Calm Mooring</span>
                <span class="lvl-desc">Guided starter bay • 2 trays • 50–88 PSI band ${l1Best ? '• ' + l1Best : ''}</span>
              </button>
              <button class="level-btn" data-action="start-level" data-index="1">
                <span class="lvl-code">LEVEL 2 • RIB B-2</span>
                <span class="lvl-name">Split Dorsal Twin Docks</span>
                <span class="lvl-desc">Dual lanes • 4 trays • Shear vents &amp; surges ${l2Best ? '• ' + l2Best : ''}</span>
              </button>
            </div>
            <div class="controls-strip">
              <span class="key-chip"><strong>WASD</strong> Move</span>
              <span class="key-chip"><strong>LMB / SPACE</strong> Harpoon</span>
              <span class="key-chip"><strong>HOLD LMB</strong> Reel</span>
              <span class="key-chip"><strong>RMB</strong> Drop</span>
              <span class="key-chip"><strong>E</strong> Cycle Valve</span>
              <span class="key-chip"><strong>R</strong> Restart</span>
            </div>
            <div class="btn-row">
              <button class="btn" data-action="start-level" data-index="0">Launch Pier A-1</button>
              <button class="btn secondary" data-action="start-level" data-index="1">Jump to Level 2</button>
            </div>
          </div>
        </div>
      `;
      this._bindButtons();
    }

    _renderPaused() {
      this.rootEl.innerHTML = `
        <div class="overlay-backdrop">
          <div class="overlay-card">
            <span class="badge-tag">SHIFT PAUSED • LVL ${this.engine.level.id}</span>
            <h2 class="overlay-title">${this.engine.level.name}</h2>
            <p class="overlay-subtitle">Steam valves are locked in place. Resume whenever ready.</p>
            <div class="btn-row">
              <button class="btn teal" data-action="resume">Resume</button>
              <button class="btn secondary" data-action="restart">Restart</button>
              <button class="btn secondary" data-action="title">Title</button>
            </div>
          </div>
        </div>
      `;
      this._bindButtons();
    }

    _statsMarkup() {
      const s = this.engine.stats;
      return `
        <div class="stats-grid">
          <div class="stat-box">
            <span class="stat-label">CLEAR TIME</span>
            <span class="stat-val">${U.formatTime(this.engine.elapsedTime)}</span>
          </div>
          <div class="stat-box">
            <span class="stat-label">STERILIZED</span>
            <span class="stat-val">${s.sterilized}/${s.totalTrays}</span>
          </div>
          <div class="stat-box">
            <span class="stat-label">SNAPS / VALVES</span>
            <span class="stat-val">${s.cablesSnapped} / ${s.valvesCycled}</span>
          </div>
        </div>
      `;
    }

    _renderLevelClear(isNewBest) {
      this.rootEl.innerHTML = `
        <div class="overlay-backdrop">
          <div class="overlay-card victory">
            <span class="badge-tag">PIER A-1 STERILIZED</span>
            <h2 class="overlay-title">Dock Secured!</h2>
            <p class="overlay-subtitle">
              All trays sterilized within the safe band. Prepare for split lanes, steam-shear cutters, and dual chambers on Rib B-2.
            </p>
            ${this._statsMarkup()}
            <div class="btn-row">
              <button class="btn teal" data-action="next">Play Level 2</button>
              <button class="btn secondary" data-action="restart">Replay Level 1</button>
              <button class="btn secondary" data-action="title">Menu</button>
            </div>
            ${isNewBest ? '<div class="best-record">★ NEW BEST TIME SAVED</div>' : ''}
          </div>
        </div>
      `;
      this._bindButtons();
    }

    _renderVictory(isNewBest) {
      this.rootEl.innerHTML = `
        <div class="overlay-backdrop">
          <div class="overlay-card victory">
            <span class="badge-tag">ALL DOCKS CLEARED</span>
            <h2 class="overlay-title">Cloud Dock Master!</h2>
            <p class="overlay-subtitle">
              You conquered both sky-whale autoclave stages, outsmarting dual pressure surges and the 3-second echo shadow.
            </p>
            ${this._statsMarkup()}
            <div class="btn-row">
              <button class="btn teal" data-action="start-level" data-index="0">Play Again (Lvl 1)</button>
              <button class="btn secondary" data-action="restart">Replay Level 2</button>
              <button class="btn secondary" data-action="title">Menu</button>
            </div>
            ${isNewBest ? '<div class="best-record">★ NEW LEVEL 2 BEST TIME</div>' : ''}
          </div>
        </div>
      `;
      this._bindButtons();
    }

    _renderGameOver() {
      const reason = this.engine.loseReason || 'DOCK FAILURE';
      this.rootEl.innerHTML = `
        <div class="overlay-backdrop">
          <div class="overlay-card danger">
            <span class="badge-tag">SHIFT FAILED • LVL ${this.engine.level.id}</span>
            <h2 class="overlay-title">${reason}</h2>
            <p class="overlay-subtitle">
              Keep autoclaves inside the green PSI band, avoid chasm shear vents while winching, and vent steam to disrupt the shadow.
            </p>
            ${this._statsMarkup()}
            <div class="btn-row">
              <button class="btn" data-action="restart">Instant Restart [R]</button>
              <button class="btn secondary" data-action="title">Level Select</button>
            </div>
          </div>
        </div>
      `;
      this._bindButtons();
    }

    _bindButtons() {
      const buttons = this.rootEl.querySelectorAll('[data-action]');
      buttons.forEach((btn) => {
        btn.addEventListener('click', () => {
          this.engine.audio.unlock();
          const action = btn.getAttribute('data-action');
          if (action === 'start-level') {
            const idx = Number(btn.getAttribute('data-index') || 0);
            this.engine.loadLevel(idx, true);
          } else if (action === 'resume') {
            this.engine.togglePause();
          } else if (action === 'restart') {
            this.engine.restartLevel();
          } else if (action === 'next') {
            this.engine.nextLevel();
          } else if (action === 'title') {
            this.engine.loadLevel(this.engine.levelIndex, false);
          }
        });
      });
    }
  }

  HA.UIController = UIController;
})(typeof window !== 'undefined' ? window : globalThis);
