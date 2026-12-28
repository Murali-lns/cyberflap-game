// All sound is made here with Web Audio: effects plus a quiet loop for each world.
window.CF = window.CF || {};

(() => {
  const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
  const SCALE = [0, 2, 4, 7, 9];

  // Each bar is a bass note and the notes the melody picks from.
  const songs = {
    cyberpunk: { bpm: 100, lead: 'triangle', bars: [[45, [69, 72, 76, 79]], [41, [69, 72, 77, 81]], [48, [67, 72, 76, 79]], [43, [67, 71, 74, 79]]], beat: true },
    forest: { bpm: 72, lead: 'sine', bars: [[50, [69, 74, 76, 81]], [47, [69, 74, 78, 81]], [43, [67, 71, 74, 79]], [45, [69, 73, 76, 81]]], beat: false },
    retro: { bpm: 126, lead: 'square', bars: [[48, [72, 76, 79, 84]], [45, [69, 72, 76, 81]], [41, [69, 72, 77, 81]], [43, [71, 74, 79, 83]]], beat: true },
  };
  const PATTERN = [0, -1, 2, 1, -1, 3, 2, -1, 1, -1, 2, 3, -1, 1, 0, -1];

  class Sound {
    constructor() { this.ctx = null; this.sfxOn = true; this.musicOn = true; this.song = 'cyberpunk'; this.playing = false; this.step = 0; }

    // Browsers only allow audio after a tap or key press, so this is called from input handlers.
    wake() {
      if (!this.ctx) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        this.ctx = new Ctx();
        const squash = this.ctx.createDynamicsCompressor();
        squash.connect(this.ctx.destination);
        this.sfx = this.ctx.createGain(); this.sfx.gain.value = 0.55; this.sfx.connect(squash);
        this.music = this.ctx.createGain(); this.music.gain.value = 0; this.music.connect(squash);
        this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate / 2, this.ctx.sampleRate);
        const d = this.noise.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        setInterval(() => this.schedule(), 60);
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    }

    tone(out, { type = 'sine', from, to = from, at = 0, len = 0.15, vol = 0.2, start = null }) {
      const t = start ?? this.ctx.currentTime + at;
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(from, t);
      if (to !== from) o.frequency.exponentialRampToValueAtTime(to, t + len);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(g).connect(out);
      o.start(t); o.stop(t + len + 0.02);
    }

    hiss(out, { freq, to = freq, len, vol, start = null, q = 1 }) {
      const t = start ?? this.ctx.currentTime;
      const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
      s.buffer = this.noise;
      f.type = 'bandpass'; f.Q.value = q;
      f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(to, t + len);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      s.connect(f).connect(g).connect(out);
      s.start(t, Math.random() * 0.2, len + 0.02);
    }

    get ready() { return this.ctx && this.sfxOn; }

    flap() {
      if (!this.ready) return;
      this.hiss(this.sfx, { freq: 700, to: 1900, len: 0.11, vol: 0.32, q: 0.8 });
      this.tone(this.sfx, { type: 'triangle', from: 210, to: 390, len: 0.09, vol: 0.16 });
    }
    // Climbs the scale through a run, so a long run sounds like one.
    score(n) {
      if (!this.ready) return;
      const i = (n - 1) % 15, note = 67 + SCALE[i % 5] + 12 * Math.floor(i / 5);
      this.tone(this.sfx, { type: 'triangle', from: hz(note), len: 0.22, vol: 0.24 });
      this.tone(this.sfx, { from: hz(note + 7), at: 0.07, len: 0.26, vol: 0.14 });
    }
    cell(n) {
      if (!this.ready) return;
      this.tone(this.sfx, { type: 'square', from: hz(79 + n), len: 0.07, vol: 0.06 });
      this.tone(this.sfx, { type: 'square', from: hz(86 + n), at: 0.06, len: 0.13, vol: 0.06 });
    }
    chord(notes, gap = 0.06) { if (this.ready) notes.forEach((n, i) => this.tone(this.sfx, { type: 'triangle', from: hz(n), at: i * gap, len: 0.4, vol: 0.17 })); }
    shield() { this.chord([72, 76, 79, 84], 0.05); }
    badge() { this.chord([67, 72, 76, 79, 84], 0.07); }
    save() {
      if (!this.ready) return;
      this.hiss(this.sfx, { freq: 3200, to: 500, len: 0.3, vol: 0.5 });
      this.tone(this.sfx, { type: 'triangle', from: 880, to: 260, len: 0.3, vol: 0.22 });
    }
    crash() {
      if (!this.ready) return;
      this.hiss(this.sfx, { freq: 1400, to: 90, len: 0.4, vol: 0.95, q: 0.5 });
      this.tone(this.sfx, { type: 'triangle', from: 190, to: 42, len: 0.42, vol: 0.55 });
    }
    click() { if (this.ready) this.tone(this.sfx, { type: 'triangle', from: 520, to: 660, len: 0.05, vol: 0.12 }); }
    count(last) { if (this.ready) this.tone(this.sfx, { type: 'triangle', from: last ? 880 : 587, len: 0.14, vol: 0.2 }); }

    setMusic(on) {
      this.playing = on;
      if (!this.ctx) return;
      if (on && this.music.gain.value < 0.01) { this.step = 0; this.next = this.ctx.currentTime + 0.1; }
      this.music.gain.setTargetAtTime(on && this.musicOn ? 0.3 : 0, this.ctx.currentTime, on ? 0.25 : 0.12);
    }

    schedule() {
      if (!this.playing || !this.musicOn || this.ctx.state !== 'running') return;
      const song = songs[this.song], len = 60 / song.bpm / 4;
      if (!this.next || this.next < this.ctx.currentTime - 0.3) this.next = this.ctx.currentTime + 0.05;
      while (this.next < this.ctx.currentTime + 0.2) {
        const s = this.step % 16, [bass, notes] = song.bars[Math.floor(this.step / 16) % 4], t = this.next;
        if (s === 0 || s === 6 || s === 10) this.tone(this.music, { type: 'triangle', from: hz(bass - (s === 6 ? 0 : 12)), start: t, len: len * 4, vol: 0.5 });
        const pick = PATTERN[(s + Math.floor(this.step / 64) * 3) % 16];
        if (pick >= 0) this.tone(this.music, { type: song.lead, from: hz(notes[pick]), start: t, len: len * 3, vol: song.lead === 'square' ? 0.07 : 0.17 });
        if (song.beat) {
          if (s % 8 === 0) this.tone(this.music, { from: 130, to: 45, start: t, len: 0.13, vol: 0.7 });
          if (s % 4 === 2) this.hiss(this.music, { freq: 7500, len: 0.04, vol: 0.22, start: t });
        }
        this.step++; this.next += len;
      }
    }
  }

  CF.sound = new Sound();
})();
