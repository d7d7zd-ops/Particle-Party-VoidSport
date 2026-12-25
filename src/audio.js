// 全部声音实时合成，零音频文件。
const PENTA = [0, 2, 4, 7, 9]; const mf = (m) => 440 * Math.pow(2, (m - 69) / 12);
// 每章：根音、和弦进行（相对根音）、速度
const SONGS = [{ r: 60, ch: [0, -3, 5, 7], bpm: 104 }, { r: 58, ch: [0, 5, -3, 7], bpm: 98 }, { r: 57, ch: [0, -5, -3, 5], bpm: 94 }, { r: 62, ch: [0, 7, -3, 5], bpm: 110 }, { r: 59, ch: [0, -3, -5, 7], bpm: 118 }];
export class Sound {
  constructor() { this.sfx = true; this.music = true; this.vib = true; this.skin = 'paw'; this.song = 0; this.intense = 0; this.last = {}; }
  unlock() {
    if (this.c) { if (this.c.state !== 'running') this.c.resume().catch(() => {}); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = (this.c = new A()); this.master = c.createGain(); this.master.gain.value = 0.85; const cp = c.createDynamicsCompressor(); cp.threshold.value = -14; cp.ratio.value = 5; this.master.connect(cp).connect(c.destination);
    this.sg = c.createGain(); this.sg.gain.value = this.sfx ? 0.9 : 0; this.sg.connect(this.master); this.mlp = c.createBiquadFilter(); this.mlp.type = 'lowpass'; this.mlp.frequency.value = 9000; this.mg = c.createGain(); this.mg.gain.value = this.music ? 0.36 : 0; this.mg.connect(this.mlp).connect(this.master);
    const L = c.sampleRate * 1.6, ir = c.createBuffer(2, L, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); for (let i = 0; i < L; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / L, 3); } const rv = c.createConvolver(); rv.buffer = ir; const rg = c.createGain(); rg.gain.value = 0.3; rv.connect(rg).connect(this.master); this.rv = rv;
    const nb = (this.nb = c.createBuffer(1, c.sampleRate, c.sampleRate)), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1; this.next = c.currentTime + 0.1; this.step = 0; this.timer = setInterval(() => this.seq(), 60); c.resume && c.resume().catch(() => {});
  }
  set(k, v) { this[k] = v; if (!this.c) return; if (k === 'sfx') this.sg.gain.value = v ? 0.9 : 0; if (k === 'music') this.mg.gain.setTargetAtTime(v ? 0.36 : 0, this.c.currentTime, 0.1); }
  pause(p) { if (this.c) this.mlp.frequency.setTargetAtTime(p ? 500 : 9000, this.c.currentTime, 0.12); }
  slow(on) { if (this.c) this.mlp.frequency.setTargetAtTime(on ? 420 : 9000, this.c.currentTime, on ? 0.04 : 0.25); }
  buzz(p) { if (this.vib && navigator.vibrate) try { navigator.vibrate(p); } catch (e) { /* 部分浏览器会拒绝 */ } }
  tone(f, { t = 0, d = 0.2, v = 0.2, type = 'sine', to, a = 0.003, dst, rev = 0 } = {}) { const c = this.c; if (!c) return; const T = c.currentTime + t, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, T); if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), T + d); g.gain.setValueAtTime(0.0001, T); g.gain.linearRampToValueAtTime(v, T + a); g.gain.exponentialRampToValueAtTime(0.0001, T + d); o.connect(g).connect(dst || this.sg); if (rev && this.sfx) { const r = c.createGain(); r.gain.value = rev; g.connect(r).connect(this.rv); } o.start(T); o.stop(T + d + 0.02); }
  noise({ t = 0, d = 0.2, v = 0.2, f = 1200, to, q = 1, type = 'bandpass', dst } = {}) { const c = this.c; if (!c) return; const T = c.currentTime + t, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.nb; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, T); if (to) b.frequency.exponentialRampToValueAtTime(to, T + d); g.gain.setValueAtTime(v, T); g.gain.exponentialRampToValueAtTime(0.0001, T + d); s.connect(b).connect(g).connect(dst || this.sg); s.start(T, Math.random() * 0.5); s.stop(T + d + 0.02); }
  /** Do Re Mi Sol La 高音 Do…：单次飞行内连击越多音越高 */
  note(n, v = 0.2) { const i = Math.min(Math.max(0, (n || 1) - 1), 17), m = SONGS[this.song].r + 12 + PENTA[i % 5] + 12 * Math.floor(i / 5); this.tone(mf(m), { d: 0.42, v, type: 'triangle', rev: 0.35 }); this.tone(mf(m) * 4, { d: 0.1, v: v * 0.28 }); this.tone(mf(m) * 2, { d: 0.26, v: v * 0.35 }); }
  bat(p) {
    const k = this.skin, v = p ? 1 : 0.7; if (k === 'pingpong') { this.tone(p ? 1500 : 1150, { d: 0.07, v: 0.3 * v, type: 'triangle', to: 850 }); this.noise({ d: 0.035, v: 0.3 * v, f: 3200, q: 2 }); }
    else if (k === 'pan') { for (const [f, g] of [[415, 0.24], [623, 0.16], [1097, 0.15], [1746, 0.09], [2489, 0.05]]) this.tone(f, { d: p ? 1.1 : 0.5, v: g * v, type: 'sine', rev: 0.4 }); this.noise({ d: 0.05, v: 0.3 * v, f: 2400 }); }
    else if (k === 'saber') { this.tone(190, { d: 0.32, v: 0.17 * v, type: 'sawtooth', to: p ? 95 : 130 }); this.tone(384, { d: 0.26, v: 0.1 * v, type: 'square', to: 220 }); this.noise({ d: 0.22, v: 0.24 * v, f: 5200, to: 900 }); }
    else { this.tone(520, { d: 0.12, v: 0.26 * v, to: 210 }); this.noise({ d: 0.05, v: 0.2 * v, f: 900, q: 0.8 }); this.tone(1240, { t: 0.02, d: 0.09, v: 0.1 * v, to: 1650 }); }
  }
  play(e) {
    if (!this.c || !this.sfx) { if (e.type === 'perfect') this.buzz(18); return; } const now = this.c.currentTime, k = e.type; if (now - (this.last[k] || 0) < 0.03) return; this.last[k] = now;
    switch (k) {
      case 'launch': this.bat(0); this.noise({ d: 0.25, v: 0.12, f: 500, to: 3000 }); break; case 'block': this.bat(0); this.buzz(8); break;
      case 'perfect': this.bat(1); for (const [f, g] of [[2093, 0.17], [3136, 0.12], [4699, 0.07], [6271, 0.04]]) this.tone(f * (1 + (e.tier - 2) * 0.12), { d: 0.7, v: g, rev: 0.6 }); this.noise({ d: 0.09, v: 0.35, f: 6500, q: 0.7 }); this.tone(150, { d: 0.18, v: 0.42, to: 55 }); this.buzz([12, 18, 26]); break;
      case 'wall': this.note(e.n, 0.1); break; case 'clang': this.note(e.n, 0.1); this.tone(1960, { d: 0.22, v: 0.09, type: 'square', to: 1900 }); this.noise({ d: 0.05, v: 0.2, f: 4200, q: 3 }); break; case 'tink': case 'boing': this.note(e.n, 0.16); if (k === 'boing') this.tone(240, { d: 0.25, v: 0.2, to: 560 }); break;
      case 'monHit': this.note(e.n, 0.2); this.noise({ d: 0.07, v: 0.22, f: 700, q: 0.8 }); this.tone(190, { d: 0.12, v: 0.24, to: 85 }); break; case 'monDie': this.note(e.n, 0.24); this.noise({ d: 0.22, v: 0.26, f: 1500, to: 300 }); this.tone(620, { d: 0.18, v: 0.16, to: 1500 }); this.tone(130, { d: 0.2, v: 0.32, to: 48 }); this.buzz(12); break;
      case 'knock': this.tone(900, { d: 0.06, v: 0.16, type: 'triangle', to: 500 }); break; case 'slam': this.tone(110, { d: 0.25, v: 0.42, to: 42 }); this.noise({ d: 0.14, v: 0.28, f: 500 }); break;
      case 'graze': this.note(e.n, 0.22); this.noise({ d: 0.4, v: 0.22, f: 700, to: 5200, q: 1.6 }); this.tone(330, { d: 0.32, v: 0.13, type: 'sawtooth', to: 1320 }); break;
      case 'arc': this.noise({ d: 0.16, v: 0.22, f: 5000, to: 1800, q: 4 }); this.tone(95, { d: 0.16, v: 0.13, type: 'square', to: 60 }); break; case 'shock': this.tone(90, { d: 0.35, v: 0.36, to: 36 }); break;
      case 'feed': case 'swallowMon': case 'gulp': this.tone(420, { d: 0.2, v: 0.32, to: 70 }); this.tone(100, { t: 0.02, d: 0.24, v: 0.3, to: 260 }); { const b = 0.26; this.tone(130, { t: b, d: 0.28, v: 0.3, type: 'sawtooth', to: 88 }); this.tone(64, { t: b, d: 0.28, v: 0.22, type: 'square', to: 50 }); } if (k === 'feed') [0, 4, 7, 12].forEach((n, i) => this.tone(mf(SONGS[this.song].r + 12 + n), { t: 0.1 + i * 0.07, d: 0.35, v: 0.15, type: 'triangle', rev: 0.4 })); this.buzz(20); break;
      case 'growHole': this.tone(130, { d: 0.6, v: 0.24, to: 330, type: 'triangle' }); break; case 'pocket': this.tone(700, { d: 0.3, v: 0.16, to: 90 }); break; case 'orbit': this.tone(180, { d: 1.1, v: 0.14, type: 'sawtooth', to: 900 }); break;
      case 'bomb': this.noise({ d: 0.7, v: 0.6, f: 900, to: 80, type: 'lowpass' }); this.tone(120, { d: 0.6, v: 0.5, to: 28 }); this.buzz(45); break; case 'portal': this.note(e.n, 0.16); this.tone(300, { d: 0.14, v: 0.18, to: 1400 }); this.tone(1400, { t: 0.12, d: 0.16, v: 0.15, to: 420 }); break;
      case 'prism': [0, 4, 7, 11, 14, 19].forEach((n, i) => this.tone(mf(SONGS[this.song].r + 24 + n), { t: i * 0.035, d: 0.6, v: 0.11, rev: 0.7 })); break; case 'switch': this.tone(900, { d: 0.55, v: 0.24, type: 'sawtooth', to: 60 }); this.noise({ d: 0.6, v: 0.34, f: 200, to: 5000 }); this.buzz(30); break; case 'unreverse': this.tone(80, { d: 0.4, v: 0.2, to: 500 }); break;
      case 'coin': this.tone(mf(84 + PENTA[(e.n - 1) % 5] + 12 * Math.floor(((e.n - 1) % 10) / 5)), { d: 0.2, v: 0.14, type: 'square' }); this.noise({ d: 0.05, v: 0.06, f: 7500 }); break;
      case 'net': this.tone(200, { d: 0.35, v: 0.28, to: 720, type: 'triangle' }); this.buzz(15); break; case 'netReady': this.tone(880, { d: 0.12, v: 0.1 }); this.tone(1318, { t: 0.08, d: 0.2, v: 0.1 }); break;
      case 'lost': this.tone(440, { d: 0.5, v: 0.22, type: 'triangle', to: 130 }); this.tone(330, { t: 0.16, d: 0.5, v: 0.18, type: 'triangle', to: 98 }); this.buzz(60); break; case 'missBullet': this.tone(180, { d: 0.16, v: 0.13, to: 80 }); break; case 'fire': this.tone(340, { d: 0.13, v: 0.13, to: 120, type: 'square' }); break; case 'burst': this.note(5, 0.14); this.noise({ d: 0.15, v: 0.16, f: 2400 }); break;
      case 'bossReturn': this.tone(260, { d: 0.1, v: 0.26, type: 'triangle', to: 160 }); this.noise({ d: 0.05, v: 0.2, f: 1500 }); this.note(e.rally, 0.12); break; case 'charge': this.tone(110, { d: 0.62, v: 0.17, type: 'sawtooth', to: 880 }); break; case 'smash': this.noise({ d: 0.25, v: 0.42, f: 3800, to: 400 }); this.tone(170, { d: 0.25, v: 0.42, to: 45 }); this.buzz(25); break; case 'hot': this.tone(220, { d: 0.5, v: 0.16, type: 'sawtooth', to: 1100 }); break;
      case 'bossHit': this.tone(560, { d: 0.25, v: 0.2, type: 'square', to: 220 }); break; case 'goal': [0, 7, 12, 16].forEach((n, i) => this.tone(mf(SONGS[this.song].r + n), { t: i * 0.06, d: 0.5, v: 0.19, type: 'sawtooth', rev: 0.4 })); this.noise({ d: 0.8, v: 0.22, f: 1500, q: 0.5 }); this.buzz(50); break; case 'bossGone': this.tone(60, { d: 1.2, v: 0.5, to: 30 }); this.tone(1200, { d: 0.8, v: 0.2, to: 60 }); break;
      case 'finisher': this.tone(70, { d: 1, v: 0.34, to: 38 }); this.noise({ d: 0.9, v: 0.1, f: 300, to: 2400 }); break;
      case 'win': [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => { this.tone(mf(SONGS[this.song].r + 12 + n), { t: 0.12 + i * 0.085, d: 0.6, v: 0.17, type: 'triangle', rev: 0.6 }); }); this.buzz([30, 40, 30, 40, 80]); break; case 'lose': [7, 4, 2, 0].forEach((n, i) => this.tone(mf(SONGS[this.song].r + n), { t: i * 0.17, d: 0.5, v: 0.17, type: 'triangle' })); break;
      case 'ui': this.tone(760, { d: 0.07, v: 0.13, to: 980 }); break; case 'star': this.tone(mf(79 + e.n * 4), { d: 0.6, v: 0.2, type: 'triangle', rev: 0.6 }); this.noise({ d: 0.12, v: 0.12, f: 7000 }); break; case 'hungry': this.tone(70, { d: 0.9, v: 0.32, type: 'sawtooth', to: 48 }); break;
    }
  }
  /** 生成式背景乐：贝斯 + 琶音 + 轻鼓，章节换调，战况激烈时加层 */
  seq() {
    const c = this.c; if (!c || c.state !== 'running') { if (c) this.next = c.currentTime + 0.1; return; } const S = SONGS[this.song], st = 60 / S.bpm / 4; if (this.next < c.currentTime - 0.5) this.next = c.currentTime;
    while (this.next < c.currentTime + 0.18) { const t = this.next - c.currentTime, s = this.step++, b = s % 16, bar = Math.floor(s / 16), root = S.r + S.ch[bar % 4], o = { t: Math.max(0, t), dst: this.mg }; if (this.music) {
      if (b === 0) for (const n of [0, 4, 7, 11]) this.tone(mf(root + n + (S.ch[bar % 4] === -3 && n === 4 ? -1 : 0)), { ...o, d: st * 15, v: 0.07, type: 'triangle', a: 0.25 });
      if ([0, 3, 6, 10, 12].includes(b)) this.tone(mf(root - 24 + (b === 10 ? 7 : 0)), { ...o, d: st * 2.4, v: 0.32, type: 'triangle' });
      const pat = [0, 2, 4, 1, 3, 4, 2, 0], h = (s * 7 + bar * 3) % 11; if (b % 2 === 0 && h < 8) this.tone(mf(S.r + 12 + PENTA[(pat[(b / 2) % 8] + bar) % 5]), { ...o, d: 0.26, v: 0.1, type: 'square' });
      if (bar % 8 > 3 && [0, 3, 6, 8, 11, 14].includes(b)) this.tone(mf(S.r + 24 + PENTA[(b + bar * 2) % 5]), { ...o, d: 0.34, v: 0.085, type: 'triangle' });
      if (b % 8 === 0) this.tone(130, { ...o, d: 0.17, v: 0.5, to: 42 }); if (b % 8 === 4) { this.noise({ ...o, d: 0.12, v: 0.17, f: 1900, q: 0.6 }); } if (b % 2 === 0 || this.intense > 0.5) this.noise({ ...o, d: 0.035, v: b % 4 === 2 ? 0.1 : 0.05, f: 8500, type: 'highpass' }); }
      this.next += st; }
  }
}
