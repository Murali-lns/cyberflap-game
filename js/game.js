// The game itself: rules, movement and drawing. The screens around it live in ui.js.
window.CF = window.CF || {};

(() => {
  const STEP = 1 / 120;      // rules always run 120 times a second, whatever the screen does
  const GATE_W = 68;
  const HIT_R = 13;          // a little smaller than the bird looks, so near misses feel fair
  const GROUND_H = 64;
  const CELLS_FOR_SHIELD = 6;
  const GATES_PER_PHASE = 12;

  // gravity, jump and speed keep the units the sliders have always used (per 1/60 s).
  const LEVELS = {
    easy: { gravity: 0.3, jump: 6, speed: 2.2, gap: 200, tightest: 165 },
    normal: { gravity: 0.38, jump: 7, speed: 2.7, gap: 172, tightest: 138 },
    hard: { gravity: 0.46, jump: 7.6, speed: 3.5, gap: 150, tightest: 122 },
  };

  const canvas = document.getElementById('stage');
  const screen = canvas.getContext('2d', { alpha: false });
  const buffer = document.createElement('canvas'); // small canvas the retro world is drawn on
  const bufferCtx = buffer.getContext('2d', { alpha: false });
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const ease = (t) => 1 - (1 - t) ** 3;

  const game = {
    state: 'home', // home, launch, playing, paused, countdown, dying, over
    world: CF.worlds.cyberpunk, skin: 'neon', level: 'normal', physics: { ...LEVELS.normal },
    score: 0, flaps: 0, cells: 0, charge: 0, shield: false, events: {}, gates: [], pickups: [],
  };
  const emit = (name, ...args) => game.events[name]?.(...args);

  let W = 1000, H = 640, groundY = H - GROUND_H, scale = 1, quality = Math.min(devicePixelRatio || 1, 2);
  let disc = { x: 0, y: 0, r: 0 }, birdX = 100;
  let dist = 0, prevDist = 0, time = 0, runTime = 0, timer = 0, freeze = 0, invulnerable = 0;
  let sinceFlap = 9, squash = 0, phase = 0, phaseBlend = 1, launchFrom = null, wantFlap = false;
  let palette = game.world.phases[0], lastCentre = 0, nextGateAt = 0, lastMoved = false;
  const bird = { y: 280, prevY: 280, v: 0, angle: 0, spin: 0 };
  let bits = [];

  function resize() {
    const vw = innerWidth, vh = innerHeight, portrait = vw / vh < 0.8;
    H = portrait ? 720 : 640;
    W = (H * vw) / vh;
    groundY = H - GROUND_H;
    birdX = clamp(W * 0.28, 78, 300);
    disc = portrait ? { x: W * 0.5, y: H * 0.455, r: Math.min(112, W * 0.33) } : { x: W * 0.68, y: H * 0.4, r: 150 };
    canvas.width = Math.round(vw * quality);
    canvas.height = Math.round(vh * quality);
    scale = canvas.height / H;
    buffer.width = Math.ceil(W / 3);
    buffer.height = Math.ceil(H / 3);
  }

  // ---- Rules ---------------------------------------------------------------

  const ramp = () => (game.level === 'custom' ? 0 : Math.min(1, game.score / 45));
  const speed = () => game.physics.speed * 60 * (1 + ramp() * 0.28);
  const gapNow = () => (game.level === 'custom' ? game.physics.gap : game.physics.gap + (LEVELS[game.level].tightest - game.physics.gap) * ramp());

  const centreOf = (g) => g.y + (g.amp ? g.amp * Math.sin(runTime * 1.5 + g.seed) : 0);

  function addGate() {
    const gap = gapNow(), far = game.score + game.gates.filter((g) => !g.passed).length;
    const moves = game.level !== 'custom' && far >= 12 && !lastMoved && Math.random() < 0.38;
    const amp = moves ? 22 + Math.random() * 20 : 0;
    const margin = 58 + gap / 2 + amp;
    // the next gap is never further away than the bird can comfortably travel
    const reach = Math.min(80 + far * 6, 205);
    let y = lastCentre + (Math.random() * 2 - 1) * reach;
    if (Math.abs(y - lastCentre) < 24) y += y < H / 2 ? 34 : -34;
    y = clamp(y, margin, groundY - margin);
    if (game.gates.length && Math.random() < 0.62) {
      const between = (nextGateAt + game.gates[game.gates.length - 1].x + GATE_W) / 2;
      game.pickups.push({ x: between, y: clamp((lastCentre + y) / 2 + (Math.random() < 0.5 ? -46 : 46), 50, groundY - 50) });
    }
    game.gates.push({ x: nextGateAt, y, gap, amp, seed: Math.floor(Math.random() * 1e9), passed: false, grow: nextGateAt - dist < W + 20 ? 0 : 1 });
    lastCentre = y; lastMoved = moves;
    nextGateAt += 262 * (speed() / 160) ** 0.6;
  }

  function resetRun() {
    Object.assign(game, { score: 0, flaps: 0, cells: 0, charge: 0, shield: false, gates: [], pickups: [], charged: false });
    bits = []; invulnerable = 0; freeze = 0; runTime = 0; phase = 0; phaseBlend = 1; lastMoved = false;
    Object.assign(bird, { v: 0, angle: 0, spin: 0 });
    bird.y = bird.prevY = H * 0.42;
    lastCentre = H * 0.42;
    emit('score', 0); emit('charge', 0, false);
  }

  function setState(next) { game.state = next; emit('state', next); }

  function launch() {
    if (!['home', 'over'].includes(game.state)) return;
    launchFrom = game.state === 'home' ? homePose() : { x: -50, y: H * 0.42, size: 1 };
    resetRun();
    timer = 0; wantFlap = false;
    nextGateAt = dist + birdX + speed() * 0.55 + Math.min(430, Math.max(W * 0.42, 330));
    while (nextGateAt < dist + W + 300) addGate();
    setState('launch');
  }

  function flap() {
    if (game.state === 'launch') { wantFlap = true; return; }
    if (game.state !== 'playing') return;
    bird.v = -game.physics.jump * 60;
    sinceFlap = 0; squash = 1; game.flaps++;
    CF.sound.flap();
    puff(birdX - 12, bird.y + 6, 3, 70, 0.35);
  }

  function pause() { if (['playing', 'launch', 'countdown'].includes(game.state)) { game.resumeTo = game.state === 'launch' ? 'launch' : 'playing'; setState('paused'); } }
  function resume() { if (game.state === 'paused') { game.countLeft = 1.8; game.countShown = 0; setState('countdown'); } }
  function goHome() { resetRun(); bits = []; setState('home'); }

  function takeHit(ground) {
    if (game.shield) {
      game.shield = false; game.charge = 0; invulnerable = 1.5;
      bird.v = -game.physics.jump * 60 * (ground ? 1.15 : 0.8);
      sinceFlap = 0;
      CF.sound.save(); emit('charge', 0, false); emit('notice', 'Shield used');
      puff(birdX, bird.y, 14, 240, 0.5);
      return;
    }
    freeze = 0.09; timer = 0;
    bird.v = ground ? -190 : Math.min(bird.v, -170);
    bird.spin = 7;
    CF.sound.crash();
    puff(birdX, bird.y, 24, 330, 0.8);
    setState('dying');
  }

  function puff(x, y, count, force, life) {
    const { bits: colours, square } = CF.birds[game.skin];
    for (let i = 0; i < count && bits.length < 90; i++) {
      const a = Math.random() * 7, f = force * (0.3 + Math.random() * 0.7);
      bits.push({ x: x + dist, y, vx: Math.cos(a) * f, vy: Math.sin(a) * f - force * 0.2, r: 2 + Math.random() * 3.6, a, life, full: life, colour: colours[i % colours.length], square });
    }
  }

  function step() {
    prevDist = dist; bird.prevY = bird.y;
    time += STEP; sinceFlap += STEP; squash *= 0.965;
    phaseBlend = Math.min(1, phaseBlend + STEP / 3.5);
    for (const b of bits) { b.x += b.vx * STEP; b.y += b.vy * STEP; b.vy += 620 * STEP; b.vx *= 0.99; b.life -= STEP; }
    bits = bits.filter((b) => b.life > 0);
    for (const g of game.gates) if (g.grow < 1) g.grow = Math.min(1, g.grow + STEP / 0.7);

    if (game.state === 'home') { dist += 46 * STEP; return; }
    if (game.state === 'launch') {
      timer += STEP; dist += speed() * STEP;
      if (timer >= 0.55) { setState('playing'); wantFlap = false; flap(); }
      return;
    }
    if (game.state === 'dying') {
      timer += STEP;
      bird.v = Math.min(bird.v + 1500 * STEP, 760);
      bird.y += bird.v * STEP; bird.angle += bird.spin * STEP;
      if (bird.y > groundY - HIT_R) { bird.y = groundY - HIT_R; bird.v *= -0.36; bird.spin *= 0.5; if (Math.abs(bird.v) < 40) { bird.v = 0; bird.spin = 0; } }
      if (timer > 0.95) { setState('over'); emit('over'); }
      return;
    }
    if (game.state !== 'playing') return;

    runTime += STEP; dist += speed() * STEP;
    invulnerable = Math.max(0, invulnerable - STEP);
    bird.v = Math.min(bird.v + game.physics.gravity * 3600 * STEP, 640);
    bird.y += bird.v * STEP;
    if (bird.y < 18) { bird.y = 18; bird.v = Math.max(bird.v, 0); }
    const lean = clamp(bird.v / 620, -0.42, 0.95);
    bird.angle += (lean - bird.angle) * (lean < bird.angle ? 0.16 : 0.05);

    if (bird.y > groundY - HIT_R) { bird.y = groundY - HIT_R; takeHit(true); if (game.state === 'dying') return; }

    const at = dist + birdX;
    for (const g of game.gates) {
      if (!g.passed && at > g.x + GATE_W / 2) {
        g.passed = true; game.score++;
        CF.sound.score(game.score); emit('score', game.score);
        if (game.score % GATES_PER_PHASE === 0) { phase = (phase + 1) % 3; phaseBlend = 0; }
      }
      if (!invulnerable && hitsGate(at, bird.y, g)) { takeHit(false); if (game.state === 'dying') return; }
    }
    game.pickups = game.pickups.filter((c) => {
      if (Math.hypot(c.x - at, c.y - bird.y) > 30) return c.x > dist - 30;
      game.cells++;
      if (!game.shield) {
        game.charge++;
        if (game.charge === CELLS_FOR_SHIELD) { game.shield = true; game.charged = true; CF.sound.shield(); emit('notice', 'Shield ready'); } else CF.sound.cell(game.charge);
        emit('charge', game.charge, game.shield);
      } else CF.sound.cell(CELLS_FOR_SHIELD);
      return false;
    });
    if (game.gates[0].x < dist - GATE_W - 20) game.gates.shift();
    while (nextGateAt < dist + W + 60) addGate();
  }

  // Circle against the two halves of a gate.
  function hitsGate(x, y, g) {
    const nx = clamp(x, g.x, g.x + GATE_W), c = centreOf(g), dx = x - nx;
    if (Math.abs(dx) >= HIT_R) return false;
    const room = Math.sqrt(HIT_R * HIT_R - dx * dx);
    return y - room < c - g.gap / 2 || y + room > c + g.gap / 2;
  }

  // ---- Drawing --------------------------------------------------------------

  const homePose = () => ({ x: disc.x, y: disc.y + Math.sin(time * 2.1) * 9, size: disc.r / 40 });

  function drawBird(ctx, y) {
    let x = birdX, size = 1, angle = bird.angle, wing;
    if (sinceFlap < 0.09) wing = 1 - (sinceFlap / 0.09) * 2;
    else if (sinceFlap < 0.3) wing = -1 + ((sinceFlap - 0.09) / 0.21) * 1.3;
    else wing = 0.3 + Math.sin(time * 7) * 0.12;
    if (game.state === 'home') { ({ x, y, size } = homePose()); angle = Math.sin(time * 1.6) * 0.06; wing = Math.sin(time * 8.5) * 0.9; }
    if (game.state === 'launch' || (game.state === 'paused' && game.resumeTo === 'launch')) {
      const t = ease(clamp(timer / 0.55, 0, 1));
      x = launchFrom.x + (birdX - launchFrom.x) * t;
      y = launchFrom.y + (y - launchFrom.y) * t - Math.sin(t * Math.PI) * 30;
      size = launchFrom.size + (1 - launchFrom.size) * t;
      wing = Math.sin(time * 22); angle = -0.15 * (1 - t);
    }
    if (invulnerable && Math.floor(invulnerable * 12) % 2) return;
    ctx.save();
    ctx.translate(x, y);
    if (game.shield) {
      ctx.strokeStyle = palette.trim === '#231c22' ? '#1a1420' : '#fffaf0';
      ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 29 + Math.sin(time * 5) * 1.2, 0, 7); ctx.stroke();
    }
    ctx.rotate(angle);
    ctx.scale(size * (1 + squash * 0.1), size * (1 - squash * 0.13));
    CF.birds[game.skin].draw(ctx, wing, time);
    ctx.restore();
  }

  function drawCell(ctx, x, y) {
    y += Math.sin(time * 4 + x * 0.01) * 3;
    ctx.fillStyle = '#1a1420'; ctx.beginPath(); ctx.arc(x, y, 14, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffc43d'; ctx.beginPath(); ctx.arc(x, y, 11.4, 0, 7); ctx.fill();
    ctx.fillStyle = '#1a1420'; ctx.beginPath();
    ctx.moveTo(x + 2.5, y - 8); ctx.lineTo(x - 5, y + 1.5); ctx.lineTo(x - 0.5, y + 1.5); ctx.lineTo(x - 2.5, y + 8); ctx.lineTo(x + 5, y - 1.5); ctx.lineTo(x + 0.5, y - 1.5); ctx.closePath(); ctx.fill();
  }

  function draw(alpha) {
    const { world } = game, pixel = world.pixel, ctx = pixel ? bufferCtx : screen;
    const d = prevDist + (dist - prevDist) * alpha, y = bird.prevY + (bird.y - bird.prevY) * alpha;
    const from = world.phases[(phase + 2) % 3], to = world.phases[phase];
    palette = phaseBlend < 1 ? CF.mixPalettes(from, to, phaseBlend) : to;
    const s = pixel ? 1 / 3 : scale;
    ctx.setTransform(s, 0, 0, s, 0, 0);
    CF.drawBackdrop(ctx, world, W, groundY, disc, d, time, palette);
    for (const g of game.gates) {
      const x = g.x - d;
      if (x > W + 10 || x < -GATE_W - 10) continue;
      const c = centreOf(g), k = ease(g.grow);
      const top = (c - g.gap / 2) * k, bottom = groundY - (groundY - c - g.gap / 2) * k;
      world.gate(ctx, x, GATE_W, top, bottom, groundY, g, palette);
      if (g.amp) { CF.movingMark(ctx, x + GATE_W / 2, top - 13, world.id === 'retro' ? palette.trim : palette.win); CF.movingMark(ctx, x + GATE_W / 2, bottom + 13, world.id === 'retro' ? palette.trim : palette.win); }
    }
    world.ground(ctx, W, groundY, H, d, palette);
    for (const c of game.pickups) if (c.x - d < W + 20) drawCell(ctx, c.x - d, c.y);
    for (const b of bits) {
      const r = b.r * Math.min(1, (b.life / b.full) * 1.6);
      ctx.fillStyle = b.colour;
      if (b.square) ctx.fillRect(b.x - d - r, b.y - r, r * 2, r * 2);
      else { ctx.beginPath(); ctx.ellipse(b.x - d, b.y, r * 1.5, r * 0.8, b.a + b.life * 6, 0, 7); ctx.fill(); }
    }
    drawBird(ctx, y);
    world.leaves?.(ctx, W, groundY, d, time, palette);
    if (pixel) {
      screen.setTransform(1, 0, 0, 1, 0, 0);
      screen.imageSmoothingEnabled = false;
      screen.drawImage(buffer, 0, 0, buffer.width * 3 * scale, buffer.height * 3 * scale);
    }
  }

  // ---- Loop -----------------------------------------------------------------

  let last = 0, spare = 0, slow = 0, frames = 0;

  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000 || 0);
    last = now;
    // If this device cannot keep up, draw fewer pixels instead of dropping frames.
    frames++; if (dt > 0.021) slow++;
    if (frames === 90) { if (slow > 40 && quality > 1) { quality = Math.max(1, quality - 0.5); resize(); } frames = slow = 0; }

    if (game.state === 'countdown') {
      game.countLeft -= dt;
      const n = Math.ceil(game.countLeft / 0.6);
      if (n !== game.countShown) { game.countShown = n; emit('count', Math.max(0, n)); CF.sound.count(n <= 0); }
      if (game.countLeft <= 0) setState(game.resumeTo);
    } else if (game.state !== 'paused') {
      if (freeze > 0) freeze -= dt;
      else for (spare += dt; spare >= STEP; spare -= STEP) step();
    }
    draw(['paused', 'countdown'].includes(game.state) ? 1 : spare / STEP);
    requestAnimationFrame(frame);
  }

  Object.assign(game, {
    LEVELS, launch, flap, pause, resume, goHome, calm,
    start() { resize(); addEventListener('resize', resize); requestAnimationFrame(frame); },
    setWorld(id) { game.world = CF.worlds[id]; },
    // Used by the checks in the browser: what the bird needs to know to fly itself.
    look: () => ({ y: bird.y, v: bird.v, at: dist + birdX, groundY, W, H, gates: game.gates.map((g) => ({ x: g.x, c: centreOf(g), gap: g.gap, amp: g.amp })) }),
  });
  CF.game = game;
})();
