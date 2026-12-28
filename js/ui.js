// Screens, input, settings and saved progress.
(() => {
  const { game, sound, birds, worlds } = CF;
  const $ = (id) => document.getElementById(id);
  const SAVE = 'cyberflap_save_telemetry'; // same key as the first version, so old scores carry over
  const PREFS = 'cyberflap_settings';
  const LEVEL_NAMES = { easy: 'Easy', normal: 'Medium', hard: 'Hard', custom: 'Custom' };

  const BADGES = [
    ['firstFlight', 'First flight', 'Finish your first run'],
    ['pipeMaster', 'Gate runner', 'Pass 10 gates in one run'],
    ['neonGod', 'Sky legend', 'Score 30 in one run'],
    ['charged', 'Fully charged', 'Collect 6 cells to earn a shield'],
    ['traveller', 'World traveller', 'Score 10 in all three worlds'],
    ['hacker', 'Rule bender', 'Finish a run with custom settings'],
  ];

  function read(key) {
    try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; }
  }
  function write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode: play on without saving */ }
  }

  const blank = () => ({ highScore: 0, totalGames: 0, totalPipes: 0, totalJumps: 0, totalCells: 0, worldBest: {}, achievements: {} });
  let stats = { ...blank(), ...read(SAVE) };
  const prefs = { world: 'cyberpunk', skin: 'neon', level: 'normal', custom: null, sfx: true, music: true, ...read(PREFS) };
  if (!worlds[prefs.world]) prefs.world = 'cyberpunk';
  if (!birds[prefs.skin]) prefs.skin = 'neon';
  if (!LEVEL_NAMES[prefs.level]) prefs.level = 'normal';
  const savePrefs = () => write(PREFS, prefs);

  // ---- Choices on the home screen ------------------------------------------

  function buildPicker(host, items, current, paint, choose) {
    const buttons = Object.entries(items).map(([id, item]) => {
      const b = document.createElement('button');
      b.setAttribute('role', 'radio');
      const art = document.createElement('canvas');
      paint(art, id, item);
      const label = document.createElement('span');
      label.textContent = item.name;
      b.append(art, label);
      b.addEventListener('click', () => { sound.wake(); select(id); choose(id); sound.click(); });
      host.append(b);
      return [id, b];
    });
    const select = (id) => buttons.forEach(([key, b]) => { b.setAttribute('aria-checked', key === id); b.tabIndex = key === id ? 0 : -1; });
    host.addEventListener('keydown', (e) => {
      const dir = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!dir) return;
      e.preventDefault();
      const i = buttons.findIndex(([, b]) => b === document.activeElement);
      const next = buttons[(i + dir + buttons.length) % buttons.length][1];
      next.focus(); next.click();
    });
    select(current);
  }

  buildPicker($('birds'), birds, prefs.skin, (art, id, item) => {
    art.width = art.height = 144;
    const c = art.getContext('2d');
    c.translate(76, 76); c.scale(2.3, 2.3);
    item.draw(c, 0.35, 1);
  }, (id) => { prefs.skin = game.skin = id; savePrefs(); });

  buildPicker($('worlds'), worlds, prefs.world, (art, id, world) => {
    art.width = 240; art.height = 144;
    const c = art.getContext('2d'), p = world.phases[0], k = 144 / 520;
    c.scale(k, k);
    const w = 240 / k;
    CF.drawBackdrop(c, world, w, 470, { x: w * 0.36, y: 190, r: 120 }, 240, 2, p);
    world.gate(c, w * 0.68, 68, 150, 330, 470, { seed: 4 }, p);
    world.ground(c, w, 470, 520, 0, p);
  }, (id) => { prefs.world = id; savePrefs(); applyWorld(); });

  function applyWorld() {
    game.setWorld(prefs.world);
    sound.song = prefs.world;
    document.body.dataset.world = prefs.world;
    document.querySelector('meta[name=theme-color]').content = worlds[prefs.world].phases[0].skyTop;
  }

  // ---- Settings -------------------------------------------------------------

  const sliders = [...document.querySelectorAll('[data-key]')];
  const shown = { gravity: (v) => v.toFixed(2), jump: (v) => v.toFixed(1), speed: (v) => v.toFixed(1), gap: (v) => String(Math.round(v)) };

  function applyLevel() {
    if (prefs.level === 'custom' && !prefs.custom) prefs.custom = { ...game.LEVELS.normal };
    game.level = prefs.level;
    game.physics = { ...(prefs.level === 'custom' ? prefs.custom : game.LEVELS[prefs.level]) };
    document.querySelectorAll('#levels button').forEach((b) => b.setAttribute('aria-checked', b.dataset.level === prefs.level));
    sliders.forEach((s) => { s.value = game.physics[s.dataset.key]; s.previousElementSibling.textContent = shown[s.dataset.key](game.physics[s.dataset.key]); });
    $('level-note').textContent = prefs.level === 'custom'
      ? 'Your own rules, steady all the way. These runs do not count as a best score.'
      : 'Gets faster and tighter as you score. Move a slider to make your own rules.';
    updateHome();
  }

  function updateHome() {
    $('home-line').textContent = LEVEL_NAMES[prefs.level] + (stats.highScore ? ` · Best ${stats.highScore}` : '');
  }

  document.querySelectorAll('#levels button').forEach((b) => b.addEventListener('click', () => { prefs.level = b.dataset.level; savePrefs(); applyLevel(); sound.click(); }));
  sliders.forEach((s) => s.addEventListener('input', () => {
    prefs.custom = { ...game.physics, [s.dataset.key]: Number(s.value) };
    prefs.level = 'custom';
    savePrefs(); applyLevel();
  }));

  function applySound() {
    sound.sfxOn = prefs.sfx; sound.musicOn = prefs.music;
    $('toggle-sfx').checked = prefs.sfx; $('toggle-music').checked = prefs.music;
    $('btn-sound').setAttribute('aria-pressed', prefs.sfx || prefs.music);
    sound.setMusic(sound.playing);
  }
  $('toggle-sfx').addEventListener('change', (e) => { prefs.sfx = e.target.checked; savePrefs(); applySound(); });
  $('toggle-music').addEventListener('change', (e) => { prefs.music = e.target.checked; savePrefs(); applySound(); });
  $('btn-sound').addEventListener('click', () => { const on = !(prefs.sfx || prefs.music); prefs.sfx = prefs.music = on; savePrefs(); applySound(); sound.click(); });

  // ---- Logbook ---------------------------------------------------------------

  function drawLogbook() {
    const average = stats.totalGames ? (stats.totalPipes / stats.totalGames).toFixed(1) : '0';
    const rows = [['Best score', stats.highScore], ['Runs', stats.totalGames], ['Gates per run', average], ['Gates passed', stats.totalPipes], ['Flaps', stats.totalJumps], ['Cells', stats.totalCells]];
    $('stats').replaceChildren(...rows.map(([k, v]) => {
      const d = document.createElement('div'), t = document.createElement('dt'), n = document.createElement('dd');
      t.textContent = k; n.textContent = v; d.append(t, n);
      return d;
    }));
    $('badges').replaceChildren(...BADGES.map(([id, name, how]) => badge(name, how, stats.achievements[id])));
  }

  function badge(name, how, earned) {
    const li = document.createElement('li'), b = document.createElement('b'), s = document.createElement('span');
    li.className = earned ? 'earned' : '';
    b.textContent = name; s.textContent = earned ? `${how}. Done` : how;
    li.append(b, s);
    return li;
  }

  $('btn-erase').addEventListener('click', () => {
    if (!confirm('Erase all scores and badges on this device? This cannot be undone.')) return;
    stats = blank(); write(SAVE, stats); drawLogbook(); updateHome();
  });

  const open = (id) => () => { sound.wake(); sound.click(); $(id).showModal(); };
  $('btn-settings').addEventListener('click', open('settings'));
  $('btn-log').addEventListener('click', () => { drawLogbook(); open('logbook')(); });
  document.querySelectorAll('dialog').forEach((d) => {
    d.querySelector('.close').addEventListener('click', () => d.close());
    d.addEventListener('click', (e) => { if (e.target === d) d.close(); }); // tap outside
  });

  // ---- What the game reports --------------------------------------------------

  const pips = [...$('charge').children];
  let noticeTimer;
  const restart = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };

  game.events = {
    state(state) {
      document.body.dataset.state = state;
      $('home').inert = state !== 'home';
      $('paused').hidden = state !== 'paused';
      $('results').hidden = state !== 'over';
      $('countdown').textContent = '';
      sound.setMusic(['launch', 'playing', 'countdown'].includes(state));
      if (state === 'dying' && !game.calm.matches) { restart($('stage'), 'shake'); restart($('flash'), 'go'); }
      if (state === 'paused') $('btn-resume').focus({ preventScroll: true });
      if (state === 'home') { updateHome(); $('btn-play').focus({ preventScroll: true }); }
    },
    score(n) { $('score').textContent = n; if (n) restart($('score'), 'pop'); },
    charge(n, shield) {
      pips.forEach((p, i) => p.classList.toggle('full', i < n));
      $('charge').classList.toggle('ready', shield);
      $('charge').setAttribute('aria-label', shield ? 'Shield ready' : `Shield charge ${n} of 6`);
    },
    notice(text) {
      $('notice').textContent = text; $('notice').classList.add('show');
      clearTimeout(noticeTimer); noticeTimer = setTimeout(() => $('notice').classList.remove('show'), 1300);
    },
    count(n) { $('countdown').textContent = n || ''; if (n) restart($('countdown'), 'pop'); },
    over() {
      const { score } = game, custom = game.level === 'custom', before = stats.highScore;
      const best = !custom && score > before;
      if (best) stats.highScore = score;
      stats.totalGames++; stats.totalPipes += score; stats.totalJumps += game.flaps; stats.totalCells += game.cells;
      stats.worldBest[prefs.world] = Math.max(stats.worldBest[prefs.world] || 0, score);
      const met = {
        firstFlight: true, pipeMaster: score >= 10, neonGod: score >= 30, charged: game.charged, hacker: custom,
        traveller: Object.keys(worlds).every((w) => stats.worldBest[w] >= 10),
      };
      const fresh = BADGES.filter(([id]) => met[id] && !stats.achievements[id]);
      fresh.forEach(([id]) => { stats.achievements[id] = true; });
      write(SAVE, stats);

      $('results').classList.toggle('best', best);
      $('results-title').textContent = best ? 'New best' : 'Crashed';
      $('final').textContent = score;
      $('verdict').textContent = custom ? 'Custom settings, so this one does not count as a best score.'
        : best ? (before ? `You beat your old best of ${before}.` : 'Your first score on the board.')
          : score === before ? `You matched your best of ${before}.` : `${before - score + 1} more to beat your best of ${before}.`;
      $('earned').replaceChildren(...fresh.slice(0, 3).map(([, name, how]) => badge(name, how, true)));
      if (fresh.length || best) sound.badge();
      overAt = performance.now();
      $('btn-again').focus({ preventScroll: true });
    },
  };

  // ---- Input -------------------------------------------------------------------

  let overAt = 0;
  // A tap still in flight from the crash must not skip the result.
  const again = () => { if (performance.now() - overAt > 350) { sound.wake(); game.launch(); } };
  const play = () => { sound.wake(); game.launch(); };

  $('btn-play').addEventListener('click', play);
  $('btn-again').addEventListener('click', again);
  $('btn-home').addEventListener('click', () => { if (performance.now() - overAt > 350) game.goHome(); });
  $('btn-pause').addEventListener('click', game.pause);
  $('btn-resume').addEventListener('click', () => { sound.wake(); game.resume(); });
  $('btn-quit').addEventListener('click', game.goHome);

  $('stage').addEventListener('pointerdown', (e) => {
    if (e.button) return;
    e.preventDefault();
    sound.wake();
    if (game.state === 'home') game.launch(); else game.flap();
  });

  addEventListener('keydown', (e) => {
    if (document.querySelector('dialog[open]') || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      const onControl = document.activeElement?.matches('button:focus-visible') && document.activeElement !== $('btn-play');
      if (e.repeat) { e.preventDefault(); return; }
      if (['launch', 'playing'].includes(game.state)) { e.preventDefault(); game.flap(); return; }
      if (onControl) return; // let the focused button do its own job
      if (game.state === 'home') { e.preventDefault(); play(); } else if (game.state === 'over') { e.preventDefault(); again(); }
    } else if (e.code === 'KeyP' || e.code === 'Escape') {
      if (game.state === 'paused') { sound.wake(); game.resume(); } else game.pause();
    }
  });
  // Mouse clicks should not leave focus on a button that Space would then press again.
  addEventListener('pointerup', () => { const b = document.activeElement; if (b?.matches('button') && !b.closest('dialog')) setTimeout(() => b.blur()); });
  addEventListener('contextmenu', (e) => { if (e.target === $('stage')) e.preventDefault(); });
  addEventListener('blur', game.pause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) game.pause(); });

  game.skin = prefs.skin;
  applyWorld(); applyLevel(); applySound();
  game.start();
})();
