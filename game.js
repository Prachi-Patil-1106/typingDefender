(function () {
  'use strict';

  // ===========================
  // CONSTANTS
  // ===========================
  const CONFIG = {
    WIDTH:         800,
    HEIGHT:        600,
    ENEMY_HIT_Y:   535,   // y at which enemy reaches the base
    SPAWN_PAD:     60,    // horizontal padding from edges for spawn x
    MAX_ENEMIES:   8,     // max simultaneous enemies
    DELTA_CAP_MS:  50,    // cap delta to handle tab-switch pauses
  };

  // ===========================
  // WAVE CONFIG
  // ===========================
  const WAVE_TABLE = [
    { count: 8,  interval: 3000, spdMin: 25,  spdMax: 40,  tiers: [0] },
    { count: 10, interval: 2500, spdMin: 35,  spdMax: 55,  tiers: [0, 1] },
    { count: 12, interval: 2200, spdMin: 45,  spdMax: 70,  tiers: [1] },
    { count: 14, interval: 1800, spdMin: 55,  spdMax: 85,  tiers: [1, 2] },
    { count: 16, interval: 1500, spdMin: 70,  spdMax: 100, tiers: [2] },
  ];

  function getWaveCfg(wave) {
    if (wave <= WAVE_TABLE.length) return WAVE_TABLE[wave - 1];
    const ex = wave - WAVE_TABLE.length;
    return {
      count:    16 + ex * 3,
      interval: Math.max(800, 1500 - ex * 120),
      spdMin:   70  + ex * 10,
      spdMax:   100 + ex * 15,
      tiers:    [2, 3],
    };
  }

  // ===========================
  // GAME STATE
  // ===========================
  const GS = {
    phase:          'START',
    score:          0,
    lives:          3,
    wave:           1,
    typedBuffer:    '',
    targetedEnemy:  null,
    enemies:        [],
    spawnTimer:     0,
    waveLeft:       0,
    lastTs:         0,
    rafId:          null,
    correctKeys:    0,
    totalKeys:      0,
    sessionStart:   null,
  };

  // ===========================
  // DOM REFERENCES
  // ===========================
  const dom = {
    starfield:     document.getElementById('starfield'),
    gameWorld:     document.getElementById('game-world'),
    effects:       document.getElementById('effects-layer'),
    hud:           document.getElementById('hud'),
    scoreVal:      document.getElementById('score-value'),
    waveVal:       document.getElementById('wave-value'),
    livesDisp:     document.getElementById('lives-display'),
    base:          document.getElementById('base'),
    typedDisplay:  document.getElementById('typed-display'),
    typedText:     document.getElementById('typed-text'),
    overlay:       document.getElementById('screen-overlay'),
    startScreen:   document.getElementById('start-screen'),
    waveScreen:    document.getElementById('wave-screen'),
    gameoverScreen:document.getElementById('gameover-screen'),
    highScoreDisp: document.getElementById('high-score-display'),
    waveCompleteT: document.getElementById('wave-complete-text'),
    waveIncomingT: document.getElementById('wave-incoming-text'),
    waveCountdown: document.getElementById('wave-countdown'),
    finalScore:    document.getElementById('final-score'),
    finalWave:     document.getElementById('final-wave'),
    finalStats:    document.getElementById('final-stats'),
    newHighScore:  document.getElementById('new-high-score'),
    wpmVal:        document.getElementById('wpm-value'),
    accuracyVal:   document.getElementById('accuracy-value'),
  };

  // ===========================
  // STARFIELD
  // ===========================
  const sfCtx = dom.starfield.getContext('2d');
  dom.starfield.width  = CONFIG.WIDTH;
  dom.starfield.height = CONFIG.HEIGHT;

  const STAR_LAYERS = [
    { count: 110, size: 0.6, speed: 0.18, opacity: 0.5 },
    { count: 65,  size: 1.1, speed: 0.45, opacity: 0.75 },
    { count: 32,  size: 1.7, speed: 0.95, opacity: 1 },
  ];

  const stars = [];
  STAR_LAYERS.forEach(layer => {
    for (let i = 0; i < layer.count; i++) {
      stars.push({
        x:       Math.random() * CONFIG.WIDTH,
        y:       Math.random() * CONFIG.HEIGHT,
        size:    layer.size,
        speed:   layer.speed,
        opacity: layer.opacity * (0.7 + Math.random() * 0.3),
      });
    }
  });

  function tickStarfield(deltaMs) {
    sfCtx.clearRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
    for (const s of stars) {
      s.y += s.speed * (deltaMs / 16.67);
      if (s.y > CONFIG.HEIGHT) {
        s.y = 0;
        s.x = Math.random() * CONFIG.WIDTH;
      }
      sfCtx.globalAlpha = s.opacity;
      sfCtx.fillStyle = '#ffffff';
      sfCtx.beginPath();
      sfCtx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
      sfCtx.fill();
    }
    sfCtx.globalAlpha = 1;
  }

  // ===========================
  // ENEMY CLASS
  // ===========================
  let _enemyIdCounter = 0;

  class Enemy {
    constructor(word, x, speed) {
      this.id       = _enemyIdCounter++;
      this.word     = word;
      this.typed    = '';
      this.x        = x;
      this.y        = -70;
      this.speed    = speed;
      this.alive    = true;
      this.el       = null;
      this.typedEl  = null;
      this.remainEl = null;
    }

    createDOM() {
      const div = document.createElement('div');
      div.className = 'enemy';
      div.dataset.id = this.id;

      const ship = document.createElement('div');
      ship.className = 'enemy-ship';

      const label = document.createElement('div');
      label.className = 'enemy-label';

      const tEl = document.createElement('span');
      tEl.className = 'typed-portion';
      tEl.textContent = '';

      const rEl = document.createElement('span');
      rEl.className = 'remaining-portion';
      rEl.textContent = this.word;

      label.appendChild(tEl);
      label.appendChild(rEl);
      div.appendChild(ship);
      div.appendChild(label);

      this.el       = div;
      this.typedEl  = tEl;
      this.remainEl = rEl;

      dom.gameWorld.appendChild(div);
      this._updatePos();
    }

    _updatePos() {
      this.el.style.left = (this.x - 65) + 'px';
      this.el.style.top  = this.y + 'px';
    }

    tick(deltaMs) {
      this.y += (this.speed * deltaMs) / 1000;
      this._updatePos();
    }

    advanceTyped(char) {
      const expected = this.word[this.typed.length];
      if (char === expected) {
        this.typed += char;
        this._renderLabel();
        this._flashHit();
        return true;
      }
      return false;
    }

    _renderLabel() {
      this.typedEl.textContent  = this.typed;
      this.remainEl.textContent = this.word.slice(this.typed.length);
    }

    _flashHit() {
      this.el.classList.add('hit');
      setTimeout(() => this.el && this.el.classList.remove('hit'), 80);
    }

    isComplete() {
      return this.typed.length >= this.word.length;
    }

    setTargeted(on) {
      if (!this.el) return;
      if (on) this.el.classList.add('targeted');
      else    this.el.classList.remove('targeted');
    }

    destroy() {
      this.alive = false;
      if (this.el) {
        spawnExplosion(this.x, this.y + 20);
        this.el.remove();
        this.el = null;
      }
    }
  }

  // ===========================
  // EFFECTS
  // ===========================
  function spawnExplosion(x, y) {
    const el = document.createElement('div');
    el.className = 'explosion';
    el.style.left = x + 'px';
    el.style.top  = y + 'px';
    dom.effects.appendChild(el);
    el.addEventListener('animationend', () => el.remove());

    // Debris shards
    for (let i = 0; i < 7; i++) {
      const d = document.createElement('div');
      d.className = 'debris';
      d.style.left = x + 'px';
      d.style.top  = y + 'px';
      const angle = (Math.PI * 2 / 7) * i + Math.random() * 0.5;
      const dist  = 35 + Math.random() * 45;
      d.style.setProperty('--dx', Math.cos(angle) * dist);
      d.style.setProperty('--dy', Math.sin(angle) * dist);
      dom.effects.appendChild(d);
      d.addEventListener('animationend', () => d.remove());
    }
  }

  function spawnScorePopup(x, y, pts) {
    const el = document.createElement('div');
    el.className = 'score-popup';
    el.textContent = '+' + pts;
    el.style.left = x + 'px';
    el.style.top  = y + 'px';
    dom.effects.appendChild(el);
    el.addEventListener('animationend', () => el.remove());
  }

  function spawnScanLine() {
    const el = document.createElement('div');
    el.className = 'scan-line';
    document.getElementById('game-container').appendChild(el);
    el.addEventListener('animationend', () => el.remove());
  }

  // ===========================
  // HUD UPDATES
  // ===========================
  function calcWPM() {
    if (!GS.sessionStart || GS.correctKeys === 0) return 0;
    const minutes = (Date.now() - GS.sessionStart) / 60000;
    return Math.round((GS.correctKeys / 5) / minutes);
  }

  function calcAccuracy() {
    if (GS.totalKeys === 0) return 100;
    return Math.round((GS.correctKeys / GS.totalKeys) * 100);
  }

  function updateHUD() {
    dom.scoreVal.textContent   = GS.score;
    dom.waveVal.textContent    = GS.wave;
    dom.wpmVal.textContent     = calcWPM();
    dom.accuracyVal.textContent = calcAccuracy() + '%';
    updateLives();
  }

  function updateLives() {
    const icons = dom.livesDisp.querySelectorAll('.life-icon');
    icons.forEach((icon, i) => {
      if (i < GS.lives) icon.classList.remove('lost');
      else               icon.classList.add('lost');
    });
  }

  function bumpScore() {
    dom.scoreVal.classList.remove('bump');
    void dom.scoreVal.offsetWidth; // reflow to restart animation
    dom.scoreVal.classList.add('bump');
    setTimeout(() => dom.scoreVal.classList.remove('bump'), 120);
  }

  function updateTypedDisplay() {
    dom.typedText.textContent = GS.typedBuffer;
  }

  function flashInputError() {
    dom.typedDisplay.classList.remove('error');
    void dom.typedDisplay.offsetWidth;
    dom.typedDisplay.classList.add('error');
    setTimeout(() => dom.typedDisplay.classList.remove('error'), 250);
  }

  // ===========================
  // TARGETING
  // ===========================
  function findTarget(buffer) {
    const candidates = GS.enemies.filter(e => e.alive && e.word.startsWith(buffer));
    if (candidates.length === 0) return null;
    if (candidates.length === 1) return candidates[0];
    // Tiebreak: closest to base (highest y), then shorter word
    candidates.sort((a, b) => b.y - a.y || a.word.length - b.word.length);
    return candidates[0];
  }

  function lockTarget(enemy) {
    if (GS.targetedEnemy) GS.targetedEnemy.setTargeted(false);
    GS.targetedEnemy = enemy;
    if (enemy) enemy.setTargeted(true);
  }

  function clearTarget() {
    if (GS.targetedEnemy) GS.targetedEnemy.setTargeted(false);
    GS.targetedEnemy = null;
    GS.typedBuffer   = '';
    updateTypedDisplay();
  }

  // ===========================
  // INPUT HANDLER
  // ===========================
  document.addEventListener('keydown', (e) => {
    if (GS.phase === 'START' || GS.phase === 'GAME_OVER') {
      if (e.key === 'Enter') transitionTo(GS.phase === 'START' ? 'PLAYING' : 'START');
      return;
    }
    if (GS.phase !== 'PLAYING') return;
    if (e.key === 'Escape')    { clearTarget(); return; }
    if (e.key === 'Backspace') { handleBackspace(); return; }
    if (e.key.length !== 1)   return;

    handleChar(e.key.toLowerCase());
  });

  function handleBackspace() {
    if (GS.targetedEnemy) {
      if (GS.targetedEnemy.typed.length > 0) {
        GS.targetedEnemy.typed = GS.targetedEnemy.typed.slice(0, -1);
        GS.targetedEnemy._renderLabel();
        GS.typedBuffer = GS.targetedEnemy.typed;
        updateTypedDisplay();
      }
    } else {
      GS.typedBuffer = GS.typedBuffer.slice(0, -1);
      updateTypedDisplay();
    }
  }

  function handleChar(char) {
    // Start session timer on first real keystroke
    if (!GS.sessionStart) GS.sessionStart = Date.now();
    GS.totalKeys++;

    if (GS.targetedEnemy) {
      const ok = GS.targetedEnemy.advanceTyped(char);
      if (ok) {
        GS.correctKeys++;
        GS.typedBuffer = GS.targetedEnemy.typed;
        updateTypedDisplay();
        if (GS.targetedEnemy.isComplete()) killEnemy(GS.targetedEnemy);
      } else {
        flashInputError();
      }
    } else {
      GS.typedBuffer += char;
      updateTypedDisplay();
      const match = findTarget(GS.typedBuffer);
      if (match) {
        lockTarget(match);
        // Replay buffer against new target — each char in buffer counts as correct
        const buf = GS.typedBuffer;
        // Subtract the 1 totalKey we just counted; replay will recount correctly
        GS.totalKeys--;
        GS.typedBuffer = '';
        match.typed = '';
        match._renderLabel();
        for (const c of buf) {
          GS.totalKeys++;
          if (match.advanceTyped(c)) GS.correctKeys++;
        }
        GS.typedBuffer = match.typed;
        updateTypedDisplay();
        if (match.isComplete()) killEnemy(match);
      } else if (GS.enemies.length > 0) {
        // No match — clear buffer and flash
        GS.typedBuffer = '';
        updateTypedDisplay();
        flashInputError();
      } else {
        // No enemies yet — don't penalise, undo the keystroke count
        GS.totalKeys--;
        GS.typedBuffer = '';
        updateTypedDisplay();
      }
    }

    updateHUD();
  }

  // ===========================
  // KILL & LOSE LIFE
  // ===========================
  function killEnemy(enemy) {
    const cfg   = getWaveCfg(GS.wave);
    const spd   = enemy.speed;
    const bonus = Math.round(((spd - cfg.spdMin) / Math.max(1, cfg.spdMax - cfg.spdMin)) * 20);
    const pts   = 10 + enemy.word.length * 5 + bonus;

    GS.score += pts;
    bumpScore();
    spawnScorePopup(enemy.x, enemy.y, pts);
    enemy.destroy();

    const idx = GS.enemies.indexOf(enemy);
    if (idx !== -1) GS.enemies.splice(idx, 1);

    if (GS.targetedEnemy === enemy) {
      GS.targetedEnemy = null;
      GS.typedBuffer   = '';
      updateTypedDisplay();
    }

    updateHUD();
  }

  function loseLife(enemy) {
    enemy.destroy();
    const idx = GS.enemies.indexOf(enemy);
    if (idx !== -1) GS.enemies.splice(idx, 1);

    if (GS.targetedEnemy === enemy) {
      GS.targetedEnemy = null;
      GS.typedBuffer   = '';
      updateTypedDisplay();
    }

    GS.lives--;
    updateLives();

    // Flash base
    dom.base.classList.remove('hit');
    void dom.base.offsetWidth;
    dom.base.classList.add('hit');
    setTimeout(() => dom.base.classList.remove('hit'), 320);

    if (GS.lives <= 0) {
      setTimeout(() => transitionTo('GAME_OVER'), 200);
    }
  }

  // ===========================
  // SPAWNER
  // ===========================
  function spawnEnemy() {
    const cfg  = getWaveCfg(GS.wave);
    const tier = cfg.tiers[Math.floor(Math.random() * cfg.tiers.length)];
    const word = pickWord(tier);
    const x    = CONFIG.SPAWN_PAD + Math.random() * (CONFIG.WIDTH - CONFIG.SPAWN_PAD * 2);
    const spd  = cfg.spdMin + Math.random() * (cfg.spdMax - cfg.spdMin);
    const e    = new Enemy(word, x, spd);
    e.createDOM();
    GS.enemies.push(e);
  }

  function tickSpawner(deltaMs) {
    if (GS.waveLeft <= 0) return;
    if (GS.enemies.length >= CONFIG.MAX_ENEMIES) return;
    GS.spawnTimer -= deltaMs;
    if (GS.spawnTimer <= 0) {
      spawnEnemy();
      GS.waveLeft--;
      GS.spawnTimer = getWaveCfg(GS.wave).interval;
    }
  }

  function startWave(wave) {
    GS.wave      = wave;
    GS.waveLeft  = getWaveCfg(wave).count;
    GS.spawnTimer = 600; // short initial delay before first spawn
    resetWordPool();
    updateHUD();
  }

  // ===========================
  // GAME LOOP
  // ===========================
  function tickEnemies(deltaMs) {
    for (const e of GS.enemies) {
      if (e.alive) e.tick(deltaMs);
    }
  }

  function checkCollisions() {
    for (let i = GS.enemies.length - 1; i >= 0; i--) {
      const e = GS.enemies[i];
      if (e.alive && e.y >= CONFIG.ENEMY_HIT_Y) {
        loseLife(e);
        if (GS.phase === 'GAME_OVER') return;
      }
    }
  }

  function checkWaveComplete() {
    if (GS.waveLeft <= 0 && GS.enemies.length === 0) {
      transitionTo('WAVE_TRANSITION');
    }
  }

  function gameLoop(ts) {
    const delta = Math.min(ts - GS.lastTs, CONFIG.DELTA_CAP_MS);
    GS.lastTs = ts;

    tickStarfield(delta);

    if (GS.phase === 'PLAYING') {
      tickSpawner(delta);
      tickEnemies(delta);
      checkCollisions();
      if (GS.phase === 'PLAYING') checkWaveComplete();
    }

    GS.rafId = requestAnimationFrame(gameLoop);
  }

  // ===========================
  // SCREEN MANAGER
  // ===========================
  const ScreenMgr = {
    showStart() {
      dom.overlay.classList.remove('hidden');
      dom.startScreen.classList.remove('hidden');
      dom.waveScreen.classList.add('hidden');
      dom.gameoverScreen.classList.add('hidden');
      const hs = loadHighScore();
      dom.highScoreDisp.textContent = hs > 0 ? 'BEST: ' + hs : '';
    },
    showWave(wave, onDone) {
      dom.overlay.classList.remove('hidden');
      dom.startScreen.classList.add('hidden');
      dom.gameoverScreen.classList.add('hidden');
      dom.waveScreen.classList.remove('hidden');

      dom.waveCompleteT.textContent = 'WAVE ' + (wave - 1) + ' CLEARED';
      dom.waveIncomingT.textContent  = 'WAVE ' + wave + ' INCOMING';

      let t = 3;
      dom.waveCountdown.textContent = t;

      const tick = setInterval(() => {
        t--;
        dom.waveCountdown.textContent = t;
        if (t <= 0) {
          clearInterval(tick);
          dom.overlay.classList.add('hidden');
          dom.waveScreen.classList.add('hidden');
          onDone();
        }
      }, 1000);
    },
    showGameOver(score, wave) {
      dom.overlay.classList.remove('hidden');
      dom.startScreen.classList.add('hidden');
      dom.waveScreen.classList.add('hidden');
      dom.gameoverScreen.classList.remove('hidden');
      dom.finalScore.textContent = 'SCORE: ' + score;
      dom.finalWave.textContent  = 'REACHED WAVE ' + wave;
      dom.finalStats.innerHTML =
        `<span><span class="stat-label">WPM</span><span class="stat-val">${calcWPM()}</span></span>` +
        `<span><span class="stat-label">ACCURACY</span><span class="stat-val">${calcAccuracy()}%</span></span>`;
      const hs = loadHighScore();
      if (score > hs) {
        saveHighScore(score);
        dom.newHighScore.classList.remove('hidden');
      } else {
        dom.newHighScore.classList.add('hidden');
      }
    },
    hide() {
      dom.overlay.classList.add('hidden');
    },
  };

  // ===========================
  // STATE TRANSITIONS
  // ===========================
  function clearEnemies() {
    for (const e of GS.enemies) e.destroy();
    GS.enemies = [];
    GS.targetedEnemy = null;
    GS.typedBuffer   = '';
    updateTypedDisplay();
  }

  function resetGame() {
    clearEnemies();
    GS.score       = 0;
    GS.lives       = 3;
    GS.wave        = 1;
    GS.correctKeys = 0;
    GS.totalKeys   = 0;
    GS.sessionStart = null;
    updateHUD();
  }

  function transitionTo(phase) {
    GS.phase = phase;

    switch (phase) {
      case 'START':
        resetGame();
        ScreenMgr.showStart();
        break;

      case 'PLAYING':
        ScreenMgr.hide();
        spawnScanLine();
        startWave(GS.wave);
        break;

      case 'WAVE_TRANSITION':
        GS.wave++;
        ScreenMgr.showWave(GS.wave, () => {
          GS.phase = 'PLAYING';
          spawnScanLine();
          startWave(GS.wave);
        });
        break;

      case 'GAME_OVER':
        clearEnemies();
        ScreenMgr.showGameOver(GS.score, GS.wave);
        break;
    }
  }

  // ===========================
  // LOCAL STORAGE
  // ===========================
  function loadHighScore() {
    return parseInt(localStorage.getItem('typingDefenderHS') || '0', 10);
  }
  function saveHighScore(score) {
    localStorage.setItem('typingDefenderHS', score);
  }

  // ===========================
  // INIT
  // ===========================
  function init() {
    dom.starfield.width  = CONFIG.WIDTH;
    dom.starfield.height = CONFIG.HEIGHT;
    updateHUD();
    transitionTo('START');

    // Bootstrap the loop with a dummy first frame
    GS.lastTs = performance.now();
    GS.rafId  = requestAnimationFrame(gameLoop);
  }

  init();
})();
