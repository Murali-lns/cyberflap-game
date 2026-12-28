// The three worlds: colours for each time of day, scenery layers, gates and ground.
// Everything is drawn in world units. The game decides how units map to pixels.
window.CF = window.CF || {};

(() => {
  const TILE = 960; // every scenery layer repeats after this many units

  function seeded(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const toRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

  function mix(a, b, t) {
    const x = toRgb(a), y = toRgb(b);
    return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
  }

  function mixPalettes(a, b, t) {
    const out = {};
    for (const key in a) out[key] = mix(a[key], b[key], t);
    return out;
  }

  // ---- Neo City -----------------------------------------------------------

  function cityLayer(seed, o) {
    const rnd = seeded(seed);
    const body = new Path2D(), lit = new Path2D(), sign = new Path2D();
    let x = 0;
    while (x < TILE) {
      let w = o.minW + rnd() * (o.maxW - o.minW);
      if (TILE - x - w < o.minW) w = TILE - x;
      const h = o.minH + rnd() * rnd() * (o.maxH - o.minH) + rnd() * 30;
      const kind = Math.floor(rnd() * 6);
      body.rect(x, -h, w + 0.6, h + 2);
      const cx = x + w / 2;
      if (kind === 0) { // stepped crown and mast
        body.rect(x + w * 0.18, -h - 16, w * 0.64, 17);
        body.rect(x + w * 0.34, -h - 30, w * 0.32, 15);
        body.rect(cx - 1.5, -h - 74, 3, 46);
      } else if (kind === 1) { // slanted roof
        body.moveTo(x, -h + 1); body.lineTo(x, -h - w * 0.42); body.lineTo(x + w, -h + 1); body.closePath();
      } else if (kind === 2) { // dome
        body.moveTo(cx - w * 0.34, -h + 1); body.arc(cx, -h + 1, w * 0.34, Math.PI, 0); body.closePath();
        body.rect(cx - 1.2, -h - w * 0.34 - 18, 2.4, 20);
      } else if (kind === 3) { // water tank on legs
        body.rect(x + w * 0.2, -h - 12, 2.5, 13); body.rect(x + w * 0.2 + 17, -h - 12, 2.5, 13);
        body.rect(x + w * 0.2 - 3, -h - 30, 26, 19);
        body.rect(x + w * 0.76, -h - 22, 2, 23);
      } else if (kind === 4) { // twin masts with crossbars
        body.rect(x + w * 0.3, -h - 40, 2.4, 41); body.rect(x + w * 0.6, -h - 56, 2.4, 57);
        body.rect(x + w * 0.6 - 5, -h - 42, 12.4, 2); body.rect(x + w * 0.6 - 3, -h - 34, 8.4, 2);
      }
      if (o.windows) {
        for (let wy = -h + 14; wy < -18; wy += 13) {
          if (rnd() < 0.45) continue; // dark floors keep the wall from looking like a grid
          for (let wx = x + 8; wx < x + w - 10; wx += 10) if (rnd() < o.windows) lit.rect(wx, wy, 5, 6);
        }
      }
      if (o.signs && h > 105) {
        const sw = 17, sh = 48 + rnd() * 18, sx = x + 9, sy = -h + 10;
        sign.rect(sx, sy, sw, sh);
        for (let gy = sy + 7; gy < sy + sh - 11; gy += 14) { // made-up lettering, cut out of the board
          sign.rect(sx + 4, gy, 9, 2.4); sign.rect(sx + 4 + rnd() * 6, gy + 3.6, 2.6, 6);
        }
      }
      x += w;
    }
    return { body, lit, sign, ...o };
  }

  // ---- Forest Zen ---------------------------------------------------------

  function ridgeLayer(seed, o) {
    const rnd = seeded(seed);
    const waves = o.waves.map(([k, amp]) => [k, amp, rnd() * 7]);
    const top = (x) => o.base + waves.reduce((s, [k, a, p]) => s + a * Math.sin((x / TILE) * Math.PI * 2 * k + p), 0);
    const body = new Path2D();
    body.moveTo(0, 2);
    for (let x = 0; x <= TILE; x += 8) body.lineTo(x, -top(x));
    body.lineTo(TILE + 0.6, 2);
    body.closePath();
    if (o.pines) {
      for (let x = 14; x < TILE - 20; x += o.pines * (0.6 + rnd() * 0.9)) {
        const h = o.pineH * (0.6 + rnd() * 0.6), y = -top(x) + 6;
        for (let i = 0; i < 4; i++) { // four overlapping tiers
          const ty = y - h + i * h * 0.2, tw = h * (0.1 + i * 0.055);
          body.moveTo(x, ty); body.lineTo(x + tw, ty + h * 0.32); body.lineTo(x - tw, ty + h * 0.32); body.closePath();
        }
        body.rect(x - 1.6, y - h * 0.12, 3.2, h * 0.2);
      }
    }
    return { body, ...o };
  }

  // ---- Retro --------------------------------------------------------------

  const PX = 3; // one retro pixel, in world units
  const snap = (v) => Math.round(v / PX) * PX;

  function mesaLayer(seed, o) {
    const rnd = seeded(seed);
    const body = new Path2D(), lit = new Path2D();
    let x = 0;
    while (x < TILE) {
      let w = snap(o.minW + rnd() * o.maxW);
      if (TILE - x - w < o.minW) w = TILE - x;
      const h = snap(o.minH + rnd() * (o.maxH - o.minH));
      body.rect(x, -h, w, h);
      for (let s = 1; s <= 3; s++) body.rect(x + s * 6, -h - s * 9, Math.max(0, w - s * 12), 9);
      for (let i = 0; i < w / 26; i++) lit.rect(snap(x + 9 + rnd() * (w - 30)), snap(-h * (0.25 + rnd() * 0.65)), snap(9 + rnd() * 15), PX);
      x += w;
    }
    return { body, lit, ...o };
  }

  function pixelCloud(ctx, x, y, s) {
    ctx.fillRect(x, y, 24 * s, 3 * s);
    ctx.fillRect(x + 3 * s, y - 3 * s, 18 * s, 3 * s);
    ctx.fillRect(x + 6 * s, y - 6 * s, 9 * s, 3 * s);
  }

  // ---- Shared drawing -----------------------------------------------------

  function drawLayer(ctx, layer, W, groundY, scroll, fills, pixel) {
    let off = (scroll * layer.speed) % TILE;
    if (pixel) off = snap(off);
    for (let x = -off; x < W; x += TILE) {
      ctx.save();
      ctx.translate(x, groundY);
      for (const [path, colour, rule] of fills) {
        if (!path) continue;
        ctx.fillStyle = colour;
        ctx.fill(path, rule || 'nonzero');
      }
      ctx.restore();
    }
  }

  const rounded = (ctx, x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); };

  // Up and down arrows on a gate that moves, so the motion is never a surprise.
  function movingMark(ctx, cx, cy, colour) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(cx - 14, cy - 1); ctx.lineTo(cx - 7, cy - 9); ctx.lineTo(cx, cy - 1);
    ctx.moveTo(cx, cy + 1); ctx.lineTo(cx + 7, cy + 9); ctx.lineTo(cx + 14, cy + 1);
    ctx.fill();
  }

  const city = {
    id: 'cyberpunk', name: 'Neo City',
    phases: [
      { skyTop: '#c4332d', skyBot: '#f58450', disc: '#ffe6bd', cloud: '#e4573d', far: '#d6533e', mid: '#ab3b3a', near: '#702a38', gate: '#1b1323', edge: '#3a2740', ground: '#1b1323', win: '#ffd07a', trim: '#ffe6bd' },
      { skyTop: '#1f2b55', skyBot: '#46589a', disc: '#f6edd8', cloud: '#334479', far: '#3a4c84', mid: '#2d3c70', near: '#222e58', gate: '#0b0f20', edge: '#232c4c', ground: '#0b0f20', win: '#ffc861', trim: '#f6edd8' },
      { skyTop: '#6fa9c4', skyBot: '#fbdcb6', disc: '#fff6e2', cloud: '#a9c8cf', far: '#b3c6c6', mid: '#86a2ae', near: '#587589', gate: '#1e2a3e', edge: '#3d4e66', ground: '#1e2a3e', win: '#ffe2a0', trim: '#fff6e2' },
    ],
    layers: [
      cityLayer(11, { minW: 44, maxW: 96, minH: 150, maxH: 330, speed: 0.08 }),
      cityLayer(29, { minW: 52, maxW: 112, minH: 90, maxH: 270, speed: 0.18, windows: 0.3 }),
      cityLayer(47, { minW: 64, maxW: 134, minH: 40, maxH: 190, speed: 0.36, windows: 0.5, signs: true }),
    ],
    scenery(ctx, W, groundY, scroll, time, p) {
      const [far, mid, near] = this.layers;
      drawLayer(ctx, far, W, groundY, scroll, [[far.body, p.far]]);
      drawLayer(ctx, mid, W, groundY, scroll, [[mid.body, p.mid], [mid.lit, p.far]]);
      for (let i = 0; i < 7; i++) { // sky traffic between the towers
        const dir = i % 2 ? 1 : -1, span = W + 160;
        const pos = (((i * 263 + dir * time * (34 + i * 7) - scroll * 0.24) % span) + span) % span - 80;
        const y = groundY - 176 - ((i * 47) % 130);
        ctx.fillStyle = p.gate;
        rounded(ctx, pos, y, 22, 6, 3);
        ctx.fillRect(pos + 6, y - 3, 9, 4);
        ctx.fillStyle = p.win;
        ctx.fillRect(dir > 0 ? pos + 19 : pos, y + 1.5, 3, 2.5);
      }
      drawLayer(ctx, near, W, groundY, scroll, [[near.body, p.near], [near.lit, p.mid], [near.sign, p.far, 'evenodd']]);
    },
    gate(ctx, x, w, top, bottom, groundY, g, p) {
      const wall = (y0, y1) => {
        ctx.fillStyle = p.gate; ctx.fillRect(x + 3, y0, w - 6, y1 - y0);
        ctx.fillStyle = p.edge; ctx.fillRect(x + 3, y0, 6, y1 - y0);
      };
      wall(-20, top); wall(bottom, groundY);
      // windows are chosen from the gate's own seed, so they never flicker
      const rnd = seeded(g.seed);
      ctx.fillStyle = p.win;
      ctx.beginPath();
      for (let y = top - 42; y > -12; y -= 16) for (let c = 0; c < 4; c++) if (rnd() < 0.42) ctx.rect(x + 16 + c * 11.5, y, 6, 8);
      for (let y = bottom + 34; y < groundY - 10; y += 16) for (let c = 0; c < 4; c++) if (rnd() < 0.42) ctx.rect(x + 16 + c * 11.5, y, 6, 8);
      ctx.fill();
      ctx.fillStyle = p.gate;
      ctx.fillRect(x - 3, top - 22, w + 6, 22); ctx.fillRect(x - 3, bottom, w + 6, 22);
      ctx.fillStyle = p.trim;
      ctx.fillRect(x - 3, top - 5, w + 6, 5); ctx.fillRect(x - 3, bottom, w + 6, 5);
    },
    ground(ctx, W, groundY, H, scroll, p) {
      ctx.fillStyle = p.ground; ctx.fillRect(0, groundY, W, H - groundY + 1);
      ctx.fillStyle = p.edge; ctx.fillRect(0, groundY, W, 5);
      ctx.fillStyle = p.trim;
      for (let x = -(scroll % 72); x < W; x += 72) ctx.fillRect(x, groundY + 30, 36, 4);
    },
    sky(ctx, W, groundY, scroll, time, p) {
      ctx.fillStyle = p.cloud;
      for (let i = 0; i < 6; i++) {
        const span = W + 420, w = 150 + (i * 67) % 170;
        const x = (((i * 331 - scroll * 0.03 - time * 3) % span) + span) % span - 340;
        rounded(ctx, x, 70 + ((i * 83) % 230), w, 9, 4.5);
        rounded(ctx, x + w * 0.3, 70 + ((i * 83) % 230) + 13, w * 0.5, 6, 3);
      }
    },
  };

  const forest = {
    id: 'forest', name: 'Forest Zen',
    phases: [
      { skyTop: '#ecdfc6', skyBot: '#faf1de', disc: '#ec7a55', cloud: '#f8eeda', far: '#cdd1c4', mid: '#9fb0ae', near: '#5f7980', gate: '#c93a27', edge: '#e2604a', ground: '#2c3b45', win: '#fff7e6', trim: '#231c22' },
      { skyTop: '#7785ab', skyBot: '#f7c3a2', disc: '#fff1d6', cloud: '#c9a9ae', far: '#c1a2a8', mid: '#8f829c', near: '#575c80', gate: '#c23825', edge: '#df5e49', ground: '#282c45', win: '#fff1dc', trim: '#1e1a28' },
      { skyTop: '#1b2a45', skyBot: '#4c678a', disc: '#f8f0df', cloud: '#334a6a', far: '#435c7e', mid: '#334967', near: '#23344f', gate: '#cf4230', edge: '#ea6b55', ground: '#121b2c', win: '#fdf3e0', trim: '#0c1220' },
    ],
    layers: [
      ridgeLayer(5, { base: 235, waves: [[1, 34], [3, 38], [7, 11]], speed: 0.06 }),
      ridgeLayer(8, { base: 145, waves: [[2, 26], [5, 18]], speed: 0.16, pines: 62, pineH: 58 }),
      ridgeLayer(13, { base: 46, waves: [[2, 16], [3, 10]], speed: 0.36, pines: 74, pineH: 128 }),
    ],
    scenery(ctx, W, groundY, scroll, time, p) {
      const [far, mid, near] = this.layers;
      drawLayer(ctx, far, W, groundY, scroll, [[far.body, p.far]]);
      ctx.fillStyle = p.cloud;
      for (let i = 0; i < 4; i++) { // mist lying in the valley
        const span = W + 700, x = (((i * 410 - scroll * 0.1 - time * 5) % span) + span) % span - 460;
        rounded(ctx, x, groundY - 196 + (i % 3) * 21, 330 + i * 40, 13, 6.5);
      }
      drawLayer(ctx, mid, W, groundY, scroll, [[mid.body, p.mid]]);
      drawLayer(ctx, near, W, groundY, scroll, [[near.body, p.near]]);
    },
    gate(ctx, x, w, top, bottom, groundY, g, p) {
      const post = (y0, y1) => {
        ctx.fillStyle = p.gate; ctx.fillRect(x + 4, y0, w - 8, y1 - y0);
        ctx.fillStyle = p.edge; ctx.fillRect(x + 4, y0, 9, y1 - y0);
      };
      post(-20, top); post(bottom, groundY);
      ctx.fillStyle = p.trim; // black lacquer ends, as on a torii
      ctx.fillRect(x - 2, top - 24, w + 4, 24); ctx.fillRect(x - 2, bottom, w + 4, 24);
      ctx.fillRect(x, groundY - 16, w, 16);
      const rope = (y) => {
        ctx.fillStyle = p.win;
        rounded(ctx, x - 1, y, w + 2, 9, 4.5);
        ctx.beginPath(); // folded paper streamers
        for (let i = 0; i < 3; i++) {
          const sx = x + 13 + i * 18;
          ctx.moveTo(sx, y + 8); ctx.lineTo(sx + 8, y + 8); ctx.lineTo(sx + 5, y + 16); ctx.lineTo(sx + 10, y + 16);
          ctx.lineTo(sx + 4, y + 29); ctx.lineTo(sx + 5, y + 20); ctx.lineTo(sx, y + 20); ctx.closePath();
        }
        ctx.fill();
      };
      if (top > 96) rope(top - 72);
      if (groundY - bottom > 100) rope(bottom + 42);
    },
    ground(ctx, W, groundY, H, scroll, p) {
      ctx.fillStyle = p.ground; ctx.fillRect(0, groundY, W, H - groundY + 1);
      ctx.beginPath();
      for (let x = -(scroll % 34) - 34; x < W + 34; x += 34) {
        ctx.moveTo(x, groundY + 1); ctx.lineTo(x + 3, groundY - 9); ctx.lineTo(x + 7, groundY + 1);
        ctx.lineTo(x + 12, groundY - 13); ctx.lineTo(x + 15, groundY + 1);
      }
      ctx.fill();
      ctx.fillStyle = p.near;
      for (let x = -(scroll % 118); x < W; x += 118) { rounded(ctx, x, groundY + 24, 46, 6, 3); rounded(ctx, x + 66, groundY + 42, 24, 5, 2.5); }
    },
    sky() {},
    leaves(ctx, W, groundY, scroll, time, p) {
      ctx.fillStyle = p.disc;
      for (let i = 0; i < 12; i++) {
        const span = W + 60;
        const x = (((i * 151 - scroll * 0.6 - time * (16 + (i % 4) * 5)) % span) + span) % span - 30;
        const y = (i * 97 + time * (24 + (i % 5) * 6)) % groundY;
        ctx.save();
        ctx.translate(x + Math.sin(time * 1.4 + i) * 12, y);
        ctx.rotate(time * 0.9 + i);
        ctx.beginPath(); ctx.ellipse(0, 0, 5.5, 2.6, 0, 0, 7); ctx.fill();
        ctx.restore();
      }
    },
  };

  const retro = {
    id: 'retro', name: 'Retro 8-Bit', pixel: true,
    phases: [
      { skyTop: '#5aa9e6', skyBot: '#a5d8f3', disc: '#fff0a8', cloud: '#ffffff', far: '#e9b37d', mid: '#d58a55', near: '#a85a3c', gate: '#d4412f', edge: '#ff8f5c', ground: '#e8bd7a', win: '#fff0a8', trim: '#331621' },
      { skyTop: '#e4694c', skyBot: '#fbbf6b', disc: '#fff3c9', cloud: '#ffd99a', far: '#c9654f', mid: '#9c4550', near: '#6b2f49', gate: '#3f63c9', edge: '#7ea0f2', ground: '#b4654c', win: '#ffd99a', trim: '#241233' },
      { skyTop: '#171c47', skyBot: '#2f3a7c', disc: '#fdf6d8', cloud: '#454f96', far: '#38428a', mid: '#2a3270', near: '#1f2557', gate: '#e0563f', edge: '#ff9a70', ground: '#4a3a6e', win: '#fdf6d8', trim: '#0d0f2b' },
    ],
    layers: [
      mesaLayer(3, { minW: 84, maxW: 150, minH: 120, maxH: 260, speed: 0.07 }),
      mesaLayer(7, { minW: 72, maxW: 130, minH: 60, maxH: 170, speed: 0.17 }),
      mesaLayer(19, { minW: 60, maxW: 120, minH: 18, maxH: 72, speed: 0.36 }),
    ],
    scenery(ctx, W, groundY, scroll, time, p) {
      const [far, mid, near] = this.layers;
      drawLayer(ctx, far, W, groundY, scroll, [[far.body, p.far]], true);
      drawLayer(ctx, mid, W, groundY, scroll, [[mid.body, p.mid], [mid.lit, p.far]], true);
      drawLayer(ctx, near, W, groundY, scroll, [[near.body, p.near], [near.lit, p.mid]], true);
    },
    gate(ctx, x, w, top, bottom, groundY, g, p) {
      x = snap(x); top = snap(top); bottom = snap(bottom);
      const pipe = (y0, y1) => {
        ctx.fillStyle = p.trim; ctx.fillRect(x + 3, y0, 63, y1 - y0);
        ctx.fillStyle = p.gate; ctx.fillRect(x + 6, y0, 57, y1 - y0);
        ctx.fillStyle = p.edge; ctx.fillRect(x + 12, y0, 6, y1 - y0);
        ctx.fillStyle = p.trim;
        for (let y = y0 + 15; y < y1 - 6; y += 24) { ctx.fillRect(x + 42, y, 21, 3); ctx.fillRect(x + 30, y + 12, 18, 3); }
      };
      pipe(-21, top); pipe(bottom, groundY);
      for (const y of [top - 24, bottom]) {
        ctx.fillStyle = p.trim; ctx.fillRect(x - 3, y, 75, 24);
        ctx.fillStyle = p.gate; ctx.fillRect(x, y + 3, 69, 18);
        ctx.fillStyle = p.edge; ctx.fillRect(x + 6, y + 6, 6, 12); ctx.fillRect(x + 15, y + 6, 3, 12);
      }
    },
    ground(ctx, W, groundY, H, scroll, p) {
      ctx.fillStyle = p.ground; ctx.fillRect(0, groundY, W, H - groundY + 3);
      ctx.fillStyle = p.trim; ctx.fillRect(0, groundY, W, 3);
      ctx.fillStyle = p.near;
      const s = snap(scroll % 48);
      for (let x = -s - 48; x < W + 48; x += 48) {
        ctx.fillRect(x, groundY + 3, 24, 9); ctx.fillRect(x + 3, groundY + 12, 18, 3);
        ctx.fillRect(x + 30, groundY + 33, 9, 3); ctx.fillRect(x + 9, groundY + 48, 6, 3);
      }
    },
    sky(ctx, W, groundY, scroll, time, p) {
      ctx.fillStyle = p.cloud;
      for (let i = 0; i < 6; i++) {
        const span = W + 240, x = (((i * 227 - scroll * 0.05 - time * 5) % span) + span) % span - 150;
        pixelCloud(ctx, snap(x), snap(80 + ((i * 71) % 170)), i % 3 ? 3 : 5);
      }
    },
  };

  const pixelDisc = (ctx, x, y, r) => {
    for (let dy = -r; dy < r; dy += PX) {
      const half = snap(Math.sqrt(Math.max(0, r * r - dy * dy)));
      ctx.fillRect(snap(x) - half, snap(y) + dy, half * 2, PX);
    }
  };

  function drawBackdrop(ctx, world, W, groundY, disc, scroll, time, p) {
    if (world.pixel) { // flat bands, no smooth gradient on an 8-bit machine
      for (let i = 0; i < 6; i++) { ctx.fillStyle = mix(p.skyTop, p.skyBot, i / 5); ctx.fillRect(0, snap((groundY / 6) * i), W, groundY / 6 + PX * 2); }
      ctx.fillStyle = p.disc; pixelDisc(ctx, disc.x, disc.y, snap(disc.r));
    } else {
      const g = ctx.createLinearGradient(0, 0, 0, groundY);
      g.addColorStop(0, p.skyTop); g.addColorStop(1, p.skyBot);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, groundY + 2);
      ctx.fillStyle = p.disc; ctx.beginPath(); ctx.arc(disc.x, disc.y, disc.r, 0, 7); ctx.fill();
    }
    world.sky(ctx, W, groundY, scroll, time, p);
    world.scenery(ctx, W, groundY, scroll, time, p);
  }

  CF.worlds = { cyberpunk: city, retro, forest };
  CF.drawBackdrop = drawBackdrop;
  CF.movingMark = movingMark;
  CF.mixPalettes = mixPalettes;
  CF.seeded = seeded;
})();
