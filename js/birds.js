// The four flyers. Each is drawn around (0, 0) facing right, about 16 units in radius.
// `wing` runs from -1 (wing down) to 1 (wing up). `time` is in seconds.
window.CF = window.CF || {};

(() => {
  const INK = '#1a1420';

  function shape(ctx, fill, draw, line = 2.4) {
    ctx.beginPath();
    draw();
    ctx.fillStyle = fill;
    ctx.fill();
    if (line) { ctx.strokeStyle = INK; ctx.lineWidth = line; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(); }
  }

  function volt(ctx, wing, time) {
    shape(ctx, '#2f5be0', () => { ctx.moveTo(-11, -3); ctx.lineTo(-27, -9); ctx.lineTo(-22, -1); ctx.lineTo(-27, 5); ctx.lineTo(-11, 6); ctx.closePath(); });
    shape(ctx, INK, () => { ctx.moveTo(-1, -14); ctx.lineTo(-6, -22); ctx.lineTo(-3, -22); ctx.lineTo(3, -14); ctx.closePath(); }, 1);
    shape(ctx, '#ffc43d', () => ctx.arc(-5, -22.5, 2.8, 0, 7), 1.6);
    shape(ctx, '#fffaf0', () => ctx.ellipse(0, 0, 17, 15, 0, 0, 7));
    ctx.fillStyle = '#e3dbd0'; // shaded belly
    ctx.beginPath(); ctx.ellipse(0, 0, 15.8, 13.8, 0, 0.35, 2.75); ctx.quadraticCurveTo(0, 9, 14.8, 4.7); ctx.fill();
    shape(ctx, '#ffc43d', () => { ctx.moveTo(14, 0); ctx.lineTo(26, 4); ctx.lineTo(14, 8.5); ctx.closePath(); });
    shape(ctx, INK, () => ctx.roundRect(1, -9, 17, 10.5, 5), 1); // visor
    const blink = time % 3.4 > 3.25 ? 0.15 : 1;
    ctx.fillStyle = '#ffc43d';
    ctx.beginPath(); ctx.ellipse(11.5, -3.8, 2.7, 3.4 * blink, 0, 0, 7); ctx.fill();
    ctx.save();
    ctx.translate(-4, 2);
    ctx.rotate(wing * 0.95 + 0.1);
    shape(ctx, '#2f5be0', () => { ctx.moveTo(4, -4); ctx.quadraticCurveTo(-9, -9, -20, -3); ctx.lineTo(-15, 0); ctx.lineTo(-18, 4); ctx.lineTo(-11, 4.5); ctx.quadraticCurveTo(2, 7, 4, -4); });
    ctx.fillStyle = '#7f9dff';
    ctx.beginPath(); ctx.ellipse(-5, -2.6, 6.5, 1.5, 0.12, 0, 7); ctx.fill();
    ctx.restore();
  }

  // 0 clear, 1 ink, 2 yellow, 3 white, 4 orange, 5 wing
  const pixelFrames = [
    ['000011111100', '000122222210', '001222223311', '012552231311', '122555222310', '122255224441', '122222244441', '012222224410', '001122222100', '000011111000'],
    ['000011111100', '000122222210', '001255223311', '012555231311', '122255222310', '122222224441', '122222244441', '012222224410', '001122222100', '000011111000'],
    ['000011111100', '000122222210', '001222223311', '012222231311', '122222222310', '122555224441', '122552244441', '012222224410', '001122222100', '000011111000'],
  ];
  const pixelInk = [null, INK, '#ffc43d', '#ffffff', '#f0702f', '#fff3d0'];

  function pixel(ctx, wing) {
    const frame = pixelFrames[wing > 0.35 ? 1 : wing < -0.35 ? 2 : 0];
    frame.forEach((row, y) => [...row].forEach((v, x) => {
      if (v === '0') return;
      ctx.fillStyle = pixelInk[v];
      ctx.fillRect(-18 + x * 3, -15 + y * 3, 3.15, 3.15); // a hair of overlap hides seams when rotated
    }));
  }

  function rocket(ctx, wing, time) {
    const flame = 13 + Math.max(0, wing) * 15 + Math.sin(time * 46) * 2.5;
    shape(ctx, '#f0702f', () => { ctx.moveTo(-17, -6); ctx.quadraticCurveTo(-20 - flame * 0.6, -5, -18 - flame, 0); ctx.quadraticCurveTo(-20 - flame * 0.6, 5, -17, 6); ctx.closePath(); }, 0);
    shape(ctx, '#ffd45e', () => { ctx.moveTo(-17, -3); ctx.lineTo(-18 - flame * 0.55, 0); ctx.lineTo(-17, 3); ctx.closePath(); }, 0);
    shape(ctx, '#d4412f', () => { ctx.moveTo(-6, -9); ctx.lineTo(-19, -18); ctx.lineTo(-17, -5); ctx.closePath(); });
    shape(ctx, '#d4412f', () => { ctx.moveTo(-6, 9); ctx.lineTo(-19, 18); ctx.lineTo(-17, 5); ctx.closePath(); });
    shape(ctx, '#4a4457', () => ctx.roundRect(-20, -6.5, 6, 13, 2));
    const hull = () => { ctx.moveTo(24, 0); ctx.bezierCurveTo(14, -13, -4, -13, -16, -9); ctx.lineTo(-16, 9); ctx.bezierCurveTo(-4, 13, 14, 13, 24, 0); ctx.closePath(); };
    shape(ctx, '#fffaf0', hull);
    ctx.save();
    ctx.beginPath(); hull(); ctx.clip();
    ctx.fillStyle = '#d4412f'; ctx.fillRect(12, -14, 14, 28);
    ctx.fillStyle = 'rgba(26,20,32,.13)'; ctx.fillRect(-18, 4, 44, 10);
    ctx.restore();
    ctx.beginPath(); hull(); ctx.stroke();
    shape(ctx, '#2f5be0', () => ctx.arc(3, -1, 5.2, 0, 7));
    ctx.fillStyle = '#cfe0ff'; ctx.beginPath(); ctx.arc(4.6, -2.8, 1.6, 0, 7); ctx.fill();
  }

  function vamp(ctx, wing, time) {
    const membrane = (far) => {
      ctx.save();
      ctx.translate(far ? 3 : -4, -2);
      ctx.rotate(wing * 0.75 + (far ? 0.25 : 0));
      shape(ctx, far ? '#4b3a78' : '#6f56ad', () => {
        ctx.moveTo(5, 0); ctx.quadraticCurveTo(-8, -17, -29, -11);
        ctx.quadraticCurveTo(-22, -5, -24, 3); ctx.quadraticCurveTo(-17, -1, -14, 6);
        ctx.quadraticCurveTo(-8, 1, -3, 7); ctx.closePath();
      });
      ctx.restore();
    };
    membrane(true);
    shape(ctx, '#4b3a78', () => { ctx.moveTo(-6, -10); ctx.lineTo(-7, -24); ctx.lineTo(3, -14); ctx.closePath(); });
    shape(ctx, '#4b3a78', () => { ctx.moveTo(5, -12); ctx.lineTo(12, -24); ctx.lineTo(14, -9); ctx.closePath(); });
    shape(ctx, '#5c4691', () => ctx.ellipse(2, 0, 15, 14, 0, 0, 7));
    ctx.fillStyle = '#cbb8f2'; ctx.beginPath(); ctx.ellipse(8, 4, 8, 7, 0, 0, 7); ctx.fill();
    const blink = time % 2.9 > 2.77 ? 0.15 : 1;
    for (const x of [5, 13]) {
      ctx.fillStyle = '#fffaf0'; ctx.beginPath(); ctx.ellipse(x, -3, 3.6, 4.4 * blink, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#c4332d'; ctx.beginPath(); ctx.ellipse(x + 1, -2.6, 1.8, 2.4 * blink, 0, 0, 7); ctx.fill();
    }
    ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(9, 3.4, 4, 0.3, 2.8); ctx.stroke();
    ctx.fillStyle = '#fffaf0';
    for (const x of [6, 11]) { ctx.beginPath(); ctx.moveTo(x, 6.2); ctx.lineTo(x + 2.6, 6.2); ctx.lineTo(x + 1.3, 10.2); ctx.fill(); }
    membrane(false);
  }

  CF.birds = {
    neon: { name: 'Volt', draw: volt, bits: ['#fffaf0', '#2f5be0', '#ffc43d'] },
    retro: { name: 'Pixel', draw: pixel, bits: ['#ffc43d', '#f0702f', '#ffffff'], square: true },
    rocket: { name: 'Rocket', draw: rocket, bits: ['#f0702f', '#ffd45e', '#fffaf0'] },
    bat: { name: 'Vamp', draw: vamp, bits: ['#6f56ad', '#cbb8f2', '#4b3a78'] },
  };
})();
