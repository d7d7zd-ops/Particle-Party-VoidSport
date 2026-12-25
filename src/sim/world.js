import * as C from './config.js';

const { W, TOP, PADDLE_Y, NET_Y, BALL_R, BASE_SPEED } = C;
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrap = (a) => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
function rot(b, a) { const c = Math.cos(a), s = Math.sin(a), x = b.vx; b.vx = x * c - b.vy * s; b.vy = x * s + b.vy * c; }
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

let UID = 1;

/** 纯逻辑世界：只产生状态与 events，不碰渲染/音频，可在 Node 里无头运行。 */
export class World {
  constructor(level, { perks = [], seed = 7 } = {}) {
    this.level = level;
    this.type = level.type;
    this.perks = new Set(perks);
    this.rand = rng(seed);
    this.t = 0; this.acc = 0;
    this.events = [];
    this.phase = 'play';
    this.endT = 0;
    this.lives = 3;
    this.hits = 0;        // 拍数（含发球）
    this.missed = 0;      // 弹幕关漏弹
    this.hurt = 0;        // Boss 关失误
    this.score = 0; this.coins = 0; this.combo = 0; this.maxCombo = 0; this.perfects = 0;
    this.net = { ready: true, charge: 1, cd: 0 };
    this.reverse = 0;
    this.balls = []; this.mons = []; this.holes = []; this.solids = []; this.coinsArr = []; this.portals = []; this.prisms = []; this.switches = []; this.bombs = [];
    this.cat = { x: 0, tx: 0, vx: 0, hw: C.PADDLE_HW, swing: 0 };
    this.ptr = { down: false, x: 0, y: 0, vx: 0, vy: 0, t: 0, downT: -9, catchReady: false };
    this.parryT = -9; this.parryUsed = true; this.whiff = 0; this.lastSoft = null;
    this.window = C.PARRY_WINDOW * (this.perks.has('nova') ? 1.4 : 1) * (level.type === 'barrage' ? 1.5 : 1);
    this.hold = null;     // { ball, a, serve }
    this.boss = null; this.fed = 0; this.need = level.need || 0;
    this.finisherCd = 0; this.serveDelay = 0; this.hunger = 0;
    this.build(level);
    if (this.type !== 'barrage') this.serve();
  }

  build(L) {
    for (const o of L.items) {
      const e = { ...o, id: UID++, x0: o.x, y0: o.y };
      switch (o.k) {
        case 'hole': Object.assign(e, { s: o.s || 1, s0: o.s || 1, sgn: 1, stage: 0, eaten: 0, burp: 0, mouth: 0, life: Infinity }); this.sizeHole(e); this.holes.push(e); break;
        case 'white': Object.assign(e, { s: o.s || 1, s0: o.s || 1, sgn: -1, stage: 0, eaten: 0, burp: 0, mouth: 0, life: Infinity }); this.sizeHole(e); this.holes.push(e); break;
        case 'bar': case 'mill': case 'rock': case 'shield': this.solids.push(e); break;
        case 'bomb': e.r = 0.5; e.alive = true; this.bombs.push(e); break;
        case 'portal': e.r = 0.72; this.portals.push(e); break;
        case 'prism': e.r = 0.62; e.cd = 0; this.prisms.push(e); break;
        case 'switch': e.r = 0.5; e.cd = 0; this.switches.push(e); break;
        case 'coins': { const h = this.holes[o.hole || 0]; for (let i = 0; i < o.n; i++) this.coinsArr.push({ id: UID++, h, R: (o.R || 0.66) * h.ring, a: (i / o.n) * TAU, w: o.w ?? 0.35, x: 0, y: 0, got: false }); break; }
        case 'mon': { const d = C.MON[o.m]; Object.assign(e, { r: d.r, hp: o.hp || d.hp, mass: d.mass, pts: d.pts, vx: 0, vy: 0, stun: 0, flash: 0, awake: false, eatenBy: null, suck: 0, face: -Math.PI / 2, ft: o.ph || 0, aim: 0 }); e.maxhp = e.hp; this.mons.push(e); break; }
        case 'boss': this.boss = { ...e, vx: 0, hp: o.hp, maxhp: o.hp, hw: o.b === 'octo' ? 1.5 : 1.25, stun: 0, flash: 0, tx: 0, think: 0, smash: null, returns: 0, fireT: 4, swing: 0, dying: 0, rally: 0 }; break;
      }
    }
    // 护盾默认挂在黑洞外侧
    for (const s of this.solids) if (s.k === 'shield') { s.h = this.holes[s.hole || 0]; s.R = s.R || s.h.r + 0.75; }
    this.place(0);
    for (const s of this.solids) { s.hit = 0; }
  }
  sizeHole(h) { h.s = h.s0 * (1 + 0.13 * h.stage); h.r = C.HOLE_R * h.s; h.ring = C.HOLE_RING * h.s; h.g = C.HOLE_G * h.s; }

  /** 所有机关的位置都是时间的纯函数 —— 预测线因此能精确“看见未来”。 */
  place(t) {
    const mv = (e) => { const p = e.path; if (p) { e.x = e.x0 + (p.ax || 0) * Math.sin(p.w * t + (p.ph || 0)); e.y = e.y0 + (p.ay || 0) * Math.cos(p.w * t + (p.ph || 0)); } };
    for (const h of this.holes) mv(h);
    for (const s of this.solids) {
      if (s.k === 'shield') { s.x = s.h.x; s.y = s.h.y; s.a = (s.ang || 0) + (s.spin || 0) * t + (s.sway ? s.sway * Math.sin((s.sw || 1) * t) : 0); }
      else { mv(s); s.a = (s.ang || 0) + (s.w || 0) * t; }
    }
    for (const p of this.prisms) mv(p); for (const p of this.switches) mv(p); for (const p of this.portals) mv(p); for (const p of this.bombs) mv(p);
  }

  emit(type, o = {}) { this.events.push({ type, ...o }); }

  // ———————————————————————— 球 ————————————————————————
  newBall(x, y, vx, vy, o = {}) {
    const b = { id: UID++, x, y, vx, vy, tier: 1, r: BALL_R, kind: 'ball', ignite: 0, spin: 0, layers: 0, flight: 0, age: 0, since: 0, home: null, pocket: false, pcd: 0, ocd: 0, orbit: null, cds: new Map(), rings: new Map(), hot: false, dead: false, held: false, psi: 0, ...o };
    this.balls.push(b); return b;
  }
  serve() {
    const b = this.newBall(this.cat.x, PADDLE_Y + BALL_R + 0.2, 0, 0, { held: true, tier: this.perks.has('nova') ? 2 : 1 });
    this.hold = { ball: b, a: 0, serve: true, fresh: !this.ptr.down };
    this.emit('serve');
  }
  speedOf(b) { return BASE_SPEED * (b.kind === 'bullet' ? 0.5 : C.TIER_MUL[b.tier]) * (b.ignite > 0 ? 1.25 : 1) * (b.hot ? 1.15 : 1); }

  gravity(b, dt, ghost) {
    let near = 0;
    const sp = Math.hypot(b.vx, b.vy) || 1;
    let ax = 0, ay = 0;
    const tired = b.since > 13;
    if (!b.gold) for (const h of this.holes) { // 金色追踪弹不受引力影响，免得被困住打转
      const dx = h.x - b.x, dy = h.y - b.y, d = Math.hypot(dx, dy);
      if (d < h.ring) {
        const sg = this.reverse > 0 && h.sgn > 0 ? -1.1 : h.sgn;
        const f = (sg * h.g * sp * sp * (1 - smooth(0.8, 1, d / h.ring))) / (d * d + 0.85 * h.s * h.s);
        const rg = b.rings.get(h.id); // 子弹更“重”，且任何球都不会被同一个洞无限囚禁
        const wt = (b.kind === 'bullet' ? 0.35 : 1) * (rg ? 1 - smooth(2.6, 3.4, rg.t) : 1);
        if (!(tired && sg > 0)) { ax += (dx / d) * f * wt; ay += (dy / d) * f * wt; }
        near = Math.max(near, 1 - d / h.ring);
      }
      if (!ghost) this.trackRing(b, h, d, dt);
    }
    b.vx += ax * dt; b.vy += ay * dt;
    if (b.spin) { rot(b, b.spin * dt); b.spin *= Math.exp(-1.3 * dt); if (Math.abs(b.spin) < 0.02) b.spin = 0; }
    const want = this.speedOf(b) * (1 + 0.3 * near), n = Math.hypot(b.vx, b.vy) || 1;
    const k = (sp + (want - sp) * Math.min(1, 7 * dt)) / n;
    b.vx *= k; b.vy *= k;
  }

  /** 引力弹弓判定：擦进加速环、拐过足够角度又活着出来 → 点火。 */
  trackRing(b, h, d, dt) {
    if (b.kind === 'bullet' || h.sgn < 0) return;
    let s = b.rings.get(h.id);
    const ang = Math.atan2(b.vy, b.vx);
    if (d < h.ring) {
      if (!s) { s = { min: d, turn: 0, last: ang, t: 0 }; b.rings.set(h.id, s); }
      s.min = Math.min(s.min, d); s.turn += wrap(ang - s.last); s.last = ang; s.t += dt;
      if (this.perks.has('orbit') && b.tier === 3 && !b.orbit && b.ocd <= 0 && d < h.ring * 0.7 && this.reverse <= 0) {
        const cross = (b.x - h.x) * b.vy - (b.y - h.y) * b.vx;
        b.orbit = { h, a: Math.atan2(b.y - h.y, b.x - h.x), R: d, dir: Math.sign(cross) || 1, sw: 0 };
        this.emit('orbit', { x: h.x, y: h.y });
      }
    } else if (s) {
      b.rings.delete(h.id);
      if (Math.abs(s.turn) > 0.6 && s.min < h.ring * 0.72 && this.reverse <= 0) this.graze(b, h, Math.abs(s.turn));
    }
  }
  graze(b, h, turn) {
    b.ignite = 1.3; b.flight++; this.addCombo(b);
    if (this.perks.has('grow') && b.layers < 3) { b.layers++; b.r = BALL_R * (1 + 0.25 * b.layers); }
    this.score += 50;
    this.emit('graze', { x: b.x, y: b.y, vx: b.vx, vy: b.vy, h, deg: Math.round(turn * 57.3), n: b.flight, tier: b.tier });
  }
  addCombo() { this.combo++; this.maxCombo = Math.max(this.maxCombo, this.combo); const n = this.net; if (!n.ready) { n.charge = Math.min(1, n.charge + 1 / C.NET_HITS); if (n.charge >= 1) { n.ready = true; this.emit('netReady'); } } }

  /** 与墙、钢板、岩石的碰撞；真球和预测幽灵共用。 */
  bounceStatic(b, cb) {
    const topOpen = this.boss && b.kind !== 'bullet';
    if (b.x < -W + b.r && b.vx < 0) { b.x = -W + b.r; b.vx = -b.vx; this.unflat(b); cb('wall', -1, 0); }
    else if (b.x > W - b.r && b.vx > 0) { b.x = W - b.r; b.vx = -b.vx; this.unflat(b); cb('wall', 1, 0); }
    if (b.y > TOP - b.r && b.vy > 0) { b.y = TOP - b.r; b.vy = -b.vy; cb(topOpen ? 'goal' : 'wall', 0, 1); }
    for (const s of this.solids) {
      if (s.k === 'rock') this.circle(b, s.x, s.y, s.r || 0.6, s, cb);
      else if (s.k === 'bar') this.capsule(b, s.x, s.y, s.a, s.len / 2, 0.16, s, cb, true);
      else if (s.k === 'mill') { const n = s.n || 2; for (let i = 0; i < n; i++) this.capsule(b, s.x, s.y, s.a + (i * Math.PI) / n, s.len / 2, 0.15, s, cb, true); }
      else if (s.k === 'shield') {
        const dx = b.x - s.x, dy = b.y - s.y, d = Math.hypot(dx, dy), th = 0.14, half = s.span / 2;
        if (Math.abs(d - s.R) > b.r + th) continue;
        const da = wrap(Math.atan2(dy, dx) - s.a);
        if (Math.abs(da) <= half) {
          const out = d > s.R ? 1 : -1, nx = (dx / d) * out, ny = (dy / d) * out, vn = b.vx * nx + b.vy * ny;
          if (vn < 0) { b.vx -= 2 * vn * nx; b.vy -= 2 * vn * ny; const p = b.r + th - Math.abs(d - s.R); b.x += nx * p; b.y += ny * p; cb('clang', nx, ny, s); }
        } else { const e = s.a + Math.sign(da) * half; this.circle(b, s.x + Math.cos(e) * s.R, s.y + Math.sin(e) * s.R, th, s, cb); }
      }
    }
  }
  unflat(b) { const sp = Math.hypot(b.vx, b.vy), m = sp * 0.2; if (Math.abs(b.vy) < m) { b.vy = b.vy > 0 ? m : -m; b.vx = Math.sign(b.vx) * Math.sqrt(sp * sp - m * m); } }
  circle(b, cx, cy, r, s, cb) {
    const dx = b.x - cx, dy = b.y - cy, d = Math.hypot(dx, dy) || 1e-6; if (d > b.r + r) return false;
    const nx = dx / d, ny = dy / d, vn = b.vx * nx + b.vy * ny; if (vn >= 0) return false;
    b.vx -= 2 * vn * nx; b.vy -= 2 * vn * ny; b.x = cx + nx * (b.r + r); b.y = cy + ny * (b.r + r);
    cb('clang', nx, ny, s); return true;
  }
  capsule(b, x, y, a, half, th, s, cb) {
    const ux = Math.cos(a), uy = Math.sin(a), q = clamp((b.x - x) * ux + (b.y - y) * uy, -half, half);
    return this.circle(b, x + ux * q, y + uy * q, th, s, cb);
  }
  portalJump(b) {
    if (b.pcd > 0) return null;
    for (const p of this.portals) {
      if (Math.hypot(b.x - p.x, b.y - p.y) < p.r * 0.75) {
        const q = this.portals.find((o) => o !== p && o.pair === p.pair); if (!q) return null;
        const sp = Math.hypot(b.vx, b.vy);
        if (q.out != null) { b.vx = Math.cos(q.out) * sp; b.vy = Math.sin(q.out) * sp; }
        b.x = q.x + (b.vx / sp) * 0.5; b.y = q.y + (b.vy / sp) * 0.5; b.pcd = 0.35; b.rings.clear();
        return [p, q];
      }
    }
    return null;
  }

  /** 幽灵球推演：预测线、Boss 的直觉、决胜慢镜头与自动测试机器人共用。 */
  trace(src, T, { step = 1 / 120, straight = false, every = 5, through = false } = {}) {
    const g = { ...src, rings: new Map(), pcd: src.pcd || 0 }, pts = [[g.x, g.y]], t0 = this.t, rev = this.reverse;
    let end = null, bounces = 0; const cb = (k) => { bounces++; if (k === 'goal') end = { k: 'goal' }; };
    let i = 0, t = 0;
    for (; t < T && !end; t += step, i++) {
      this.place(t0 + t); this.reverse = Math.max(0, rev - t); g.ignite -= step; g.pcd -= step; g.since = (g.since || 0) + step;
      if (straight) { const sp = this.speedOf(g), n = Math.hypot(g.vx, g.vy) || 1; g.vx *= sp / n; g.vy *= sp / n; } else this.gravity(g, step, true);
      g.x += g.vx * step; g.y += g.vy * step;
      this.bounceStatic(g, cb); if (end) break;
      if (!straight) {
        for (const h of this.holes) if (h.sgn > 0 && !(this.reverse > 0) && Math.hypot(g.x - h.x, g.y - h.y) < h.r * 0.8) end = { k: 'hole', h };
        this.portalJump(g);
        if (!through) for (const m of this.mons) if (!m.dead && Math.hypot(g.x - m.x, g.y - m.y) < g.r + m.r) { end = { k: 'mon', m }; break; }
        for (const m of this.bombs) if (m.alive && Math.hypot(g.x - m.x, g.y - m.y) < g.r + m.r) end = { k: 'bomb', m };
        for (const m of this.prisms) if (Math.hypot(g.x - m.x, g.y - m.y) < g.r + m.r) end = end || { k: 'prism', m };
        for (const m of this.switches) if (m.cd <= 0 && Math.hypot(g.x - m.x, g.y - m.y) < g.r + m.r) end = end || { k: 'switch', m };
      }
      if (g.vy < 0 && g.y < PADDLE_Y + 0.2) end = { k: 'paddle' };
      if (straight && g.vy > 0 && this.boss && g.y > this.boss.y - 0.5) end = { k: 'boss' };
      if (i % every === 0) pts.push([g.x, g.y]);
    }
    pts.push([g.x, g.y]);
    this.place(t0); this.reverse = rev;
    return { pts, end, x: g.x, y: g.y, vx: g.vx, vy: g.vy, t, bounces };
  }

  // ———————————————————————— 输入（世界坐标，相对拖拽） ————————————————————————
  pointerDown(x, y) {
    const p = this.ptr; p.down = true; p.x = x; p.y = y; p.downT = this.t; p.moved = 0; p.vx = p.vy = 0; p.flick = -9;
    if (this.hold) this.hold.fresh = false; else if (this.pressParry()) p.tap = true; else p.tap = false;
  }
  pointerMove(x, y, dt = 1 / 60) {
    const p = this.ptr; if (!p.down) return;
    const dx = (x - p.x) * 1.2, dy = y - p.y; p.x = x; p.y = y; p.moved += Math.abs(dx) + Math.abs(dy);
    const k = 0.5; p.vx += (dx / Math.max(dt, 0.004) - p.vx) * k; p.vy += (dy / Math.max(dt, 0.004) - p.vy) * k; p.t = this.t;
    this.slide(dx);
    if (!this.hold && p.vy > 16 && p.vy > Math.abs(p.vx) * 1.4 && this.t - p.flick > 0.3) { p.flick = this.t; this.pressParry(); }
  }
  slide(dx) {
    const c = this.cat, lim = W - c.hw * 0.72;
    if (this.hold) { // “绳索”瞄准：先转角度，拉到头再带球滑行
      const h = this.hold; h.a += dx * 0.5; const over = Math.abs(h.a) - C.HOLD_ANGLE;
      if (over > 0) { h.a = Math.sign(h.a) * C.HOLD_ANGLE; c.tx = clamp(c.tx + Math.sign(h.a) * over * 2, -lim, lim); }
    } else {
      c.tx = clamp(c.tx + dx, -lim, lim);
      if (this.perks.has('psi')) for (const b of this.balls) if (b.kind === 'ball' && !b.held && !b.orbit && b.psi < 1.5) { const a = clamp(-dx * 0.11, -0.12, 0.12) * Math.sign(b.vy || 1); rot(b, a); b.psi += Math.abs(a); }
    }
  }
  pointerUp() {
    const p = this.ptr; if (!p.down) return; p.down = false;
    if (this.hold) { if (!this.hold.fresh) this.launch(); return; }
    if (p.tap && this.t - p.downT < 0.18) return; // 一次轻点只算一次
    this.pressParry();
  }
  /** 空格/轻点：持球时发射，否则弹反。 */
  action() { if (this.hold) this.launch(); else this.pressParry(); }
  pressParry() {
    if (this.phase !== 'play' || this.whiff > 0) return false;
    this.parryT = this.t; this.parryUsed = false; this.cat.swing = 1; this.emit('swing');
    const s = this.lastSoft; if (s && !s.b.dead && this.t - s.t < C.PARRY_LATE) { this.lastSoft = null; this.perfect(s.b, s.from); }
    return true;
  }
  launch() {
    const { ball: b, a, serve } = this.hold; this.hold = null; b.held = false;
    b.tier = Math.max(b.tier, 1); const sp = this.speedOf(b);
    b.vx = Math.sin(a) * sp; b.vy = Math.cos(a) * sp; b.since = 0; b.flight = 0; b.psi = 0; b.rings.clear();
    this.hits++; this.cat.swing = 1; this.whiff = 0.12;
    this.emit('launch', { x: b.x, y: b.y, tier: b.tier, serve });
  }

  // ———————————————————————— 球拍 ————————————————————————
  paddle(b) {
    if (b.vy >= 0) return;
    const c = this.cat, dx = b.x - c.x, y = b.y - b.r;
    const onBat = y <= PADDLE_Y + 0.18 && b.y > PADDLE_Y - 0.55 && Math.abs(dx) <= c.hw + b.r * 0.7;
    const onBody = b.y < PADDLE_Y - 0.4 && b.y > PADDLE_Y - 2.5 && Math.abs(dx) < 0.75 + b.r;
    if (!onBat && !onBody) return;
    if (b.gold) return;
    b.y = Math.max(b.y, PADDLE_Y + 0.18 + b.r);
    const parry = this.t - this.parryT <= this.window;
    if (!parry && this.perks.has('magnet') && this.ptr.down && !this.hold && b.kind === 'ball') {
      b.held = true; b.vx = b.vy = 0; b.y = PADDLE_Y + BALL_R + 0.2; this.hold = { ball: b, a: 0, serve: false, fresh: false }; b.off = clamp(dx, -c.hw, c.hw);
      this.emit('catch', { x: b.x, y: b.y }); this.combo = 0; return;
    }
    const from = { bullet: b.kind === 'bullet', tier: b.tier };
    let t = clamp(dx / c.hw, -1, 1), a = t * C.MAX_ANGLE;
    const inA = Math.atan2(b.vx, -b.vy); a = a * 0.82 + inA * 0.18;
    const sv = clamp(c.vx, -14, 14); a = clamp(a + sv * 0.012, -1.15, 1.15);
    b.spin = Math.abs(sv) > 3 ? -sv * 0.045 : 0;
    b.since = 0; b.flight = 0; b.ignite = 0; b.hot = false; b.rings.clear(); b.psi = 0; b.ocd = 0; b.layers = 0; b.r = BALL_R; b.pocket = false;
    b.kind = 'ball'; b.tier = parry ? from.tier : 1;
    const sp = this.speedOf(b); b.vx = Math.sin(a) * sp; b.vy = Math.cos(a) * sp;
    if (from.bullet) { b.back = true; b.tier = 1; if (this.type === 'barrage') b.home = 'octo'; } else { this.hits++; if (!parry) this.combo = 0; }
    c.swing = Math.max(c.swing, 0.6);
    if (this.boss) this.boss.rally++;
    if (parry) this.perfect(b, from);
    else { this.lastSoft = { b, t: this.t, from }; this.emit('block', { x: b.x, y: b.y - b.r, tier: b.tier }); }
  }
  perfect(b, from) {
    this.perfects++; this.parryUsed = true; this.whiff = 0; this.addCombo(); this.score += 30;
    if (from.bullet) { b.gold = true; b.tier = 3; b.back = true; b.home = 'octo'; }
    else b.tier = Math.min(3, from.tier + 1);
    const n = Math.hypot(b.vx, b.vy) || 1, sp = this.speedOf(b); b.vx *= sp / n; b.vy *= sp / n;
    b.pocket = this.perks.has('pocket');
    this.emit('perfect', { x: b.x, y: b.y - b.r, tier: b.tier, bullet: !!from.bullet });
    if (this.perks.has('clone') && b.kind === 'ball' && !b.phantom && this.balls.length < 20) this.newBall(b.x, b.y, -b.vx || 1.5, b.vy, { tier: b.tier, phantom: true, gold: b.gold, home: b.home, back: b.back });
  }

  // ———————————————————————— 怪物 ————————————————————————
  shockwave(x, y, R, power, dmg = 0, src) {
    this.emit('shock', { x, y, R });
    for (const m of this.mons) if (!m.dead && m !== src && !m.eatenBy) {
      const dx = m.x - x, dy = m.y - y, d = Math.hypot(dx, dy) || 1; if (d > R + m.r) continue;
      let ux = dx / d, uy = dy / d; const h = this.nearestHole(m.x, m.y);
      if (h && !dmg) { const hd = Math.hypot(h.x - m.x, h.y - m.y) || 1; ux = ux * 0.3 + ((h.x - m.x) / hd) * 0.9; uy = uy * 0.3 + ((h.y - m.y) / hd) * 0.9; }
      const k = (power * (1 - 0.5 * d / (R + m.r))) / m.mass; m.vx += ux * k; m.vy += uy * k; m.awake = true; m.stun = Math.max(m.stun, 0.5);
      if (dmg) this.hurtMon(m, dmg);
    }
  }
  nearestHole(x, y) { let best = null, bd = 1e9; for (const h of this.holes) if (h.sgn > 0) { const d = Math.hypot(h.x - x, h.y - y); if (d < bd) { bd = d; best = h; } } return best; }
  hurtMon(m, dmg, b) {
    if (m.dead) return; m.hp -= dmg; m.flash = 1;
    if (m.hp <= 0) {
      m.dead = true; this.hunger = 0; this.score += m.pts; this.emit('monDie', { m, x: m.x, y: m.y, n: b ? b.flight : 1 });
      if (m.m === 'puff') this.shockwave(m.x, m.y, 1.8, 7, 0, m);
    } else this.emit('monHit', { m, x: m.x, y: m.y, n: b ? b.flight : 1, tier: b ? b.tier : 1 });
  }
  hitMon(b, m) {
    const key = m.id; if ((b.cds.get(key) || 0) > this.t) return;
    const dx = b.x - m.x, dy = b.y - m.y, d = Math.hypot(dx, dy) || 1e-6; if (d > b.r + m.r) return;
    const nx = dx / d, ny = dy / d, sp = Math.hypot(b.vx, b.vy), vn = b.vx * nx + b.vy * ny; if (vn >= 0) return;
    b.cds.set(key, this.t + 0.22); b.flight++; this.addCombo();
    const imp = 1 << b.layers, ign = b.ignite > 0 ? 2 : 1;
    // 盾卫：正面（下方）挡住未升到 3 阶的球
    if (m.m === 'guard' && b.tier < 3 && ign < 2 && ny < -0.35) {
      b.vx -= 2 * vn * nx; b.vy -= 2 * vn * ny; m.vy += 1.6; m.awake = true;
      this.emit('clang', { x: b.x - nx * b.r, y: b.y - ny * b.r, nx, ny, n: b.flight }); return;
    }
    const dirx = -nx * 0.75 + (b.vx / sp) * 0.5, diry = -ny * 0.75 + (b.vy / sp) * 0.5;
    const kick = (sp * [0, 0.85, 1.25, 1.35][b.tier] * Math.min(imp, 3)) / m.mass; m.vx += dirx * kick; m.vy += diry * kick; m.awake = true;
    m.stun = Math.max(m.stun, b.tier >= 2 ? 1.6 : 0.5);
    if (b.pocket) { b.pocket = false; this.pocketHole(m.x, m.y); }
    const dmg = b.gold ? 3 : C.TIER_DMG[b.tier] * ign * imp; this.hurtMon(m, dmg, b);
    if (b.tier === 2) { // 范围麻痹电弧
      const arcs = []; for (const o of this.mons) if (o !== m && !o.dead && Math.hypot(o.x - m.x, o.y - m.y) < 2.1) { o.stun = 1.6; arcs.push([o.x, o.y]); this.hurtMon(o, 1, b); }
      this.emit('arc', { x: m.x, y: m.y, to: arcs });
    }
    if (b.tier === 3 && this.perks.has('shock')) this.shockwave(b.x, b.y, 2.2, 6);
    if (b.gold || (b.back && m.m === 'octo')) { b.dead = true; this.emit('burst', { x: b.x, y: b.y, tier: b.tier }); return; }
    if (b.tier < 3) { b.vx -= 2 * vn * nx; b.vy -= 2 * vn * ny; b.x = m.x + nx * (b.r + m.r); b.y = m.y + ny * (b.r + m.r); this.unflat(b); }
  }
  pocketHole(x, y) {
    const h = { id: UID++, k: 'hole', x, y, x0: x, y0: y, s0: 0.55, s: 0.55, sgn: 1, stage: 0, eaten: 0, burp: 0, mouth: 0, life: 2.5, mini: true }; this.sizeHole(h); h.ring *= 1.5; this.holes.push(h); this.emit('pocket', { x, y });
  }
  stepMons(dt) {
    if (this.type === 'sweep' && this.phase === 'play') { const o = this.hunger; this.hunger += dt; if (o < 16 && this.hunger >= 16) this.emit('hungry'); }
    for (const m of this.mons) {
      if (m.dead) continue;
      m.flash = Math.max(0, m.flash - dt * 5); m.stun = Math.max(0, m.stun - dt);
      if (m.eatenBy) { // 正在被吞：螺旋坠入
        const h = m.eatenBy; m.suck += dt * 2.6; const k = 1 - Math.min(1, m.suck); m.sa += dt * 9; m.x = h.x + Math.cos(m.sa) * m.sd * k; m.y = h.y + Math.sin(m.sa) * m.sd * k; h.mouth = 1;
        if (m.suck >= 1) { m.dead = true; this.hunger = 0; this.eat(h, 1); this.score += m.pts * 2; this.emit('swallowMon', { m, h, x: h.x, y: h.y }); }
        continue;
      }
      if (m.m === 'octo') { this.turret(m, dt); continue; }
      const orbiters = this.balls.find((b) => b.orbit);
      for (const h of this.holes) {
        if (h.sgn < 0 || this.reverse > 0) continue;
        const dx = h.x - m.x, dy = h.y - m.y, d = Math.hypot(dx, dy) || 1, orb = orbiters && orbiters.orbit.h === h, R = orb ? h.ring * 1.45 : h.ring;
        if (d < h.r + m.r * 0.35) { m.eatenBy = h; m.suck = 0; m.sd = d; m.sa = Math.atan2(m.y - h.y, m.x - h.x); this.emit('sucked', { m, x: m.x, y: m.y }); break; }
        if (d < R && (m.awake || h.stage > 0 || h.mini || orb)) { const f = ((orb ? 22 : 9) * h.s * (1.25 - d / R)) / Math.sqrt(m.mass); m.vx += (dx / d) * f * dt; m.vy += (dy / d) * f * dt; }
      }
      if (this.type === 'sweep' && this.hunger > 16) { // 久攻不下：黑洞饿急了，慢慢把所有怪都吸过来
        const h = this.nearestHole(m.x, m.y); if (h && this.reverse <= 0) { const dx = h.x - m.x, dy = h.y - m.y, d = Math.hypot(dx, dy) || 1, f = Math.min(9, 1 + (this.hunger - 16) * 0.8); m.vx += (dx / d) * f * dt; m.vy += (dy / d) * f * dt; m.awake = true; }
      }
      if (m.amp && m.stun <= 0 && this.hunger < 16) { const tx = m.x0 + m.amp * Math.sin(this.t * (m.w || 1) + (m.ph || 0)); m.vx += (clamp((tx - m.x) * 3, -3, 3) - m.vx) * Math.min(1, 3 * dt); }
      const dr = Math.exp(-1.35 * dt); m.vx *= dr; m.vy *= dr;
      const sp = Math.hypot(m.vx, m.vy); if (sp > 16) { m.vx *= 16 / sp; m.vy *= 16 / sp; }
      m.x += m.vx * dt; m.y += m.vy * dt;
      let hit = 0;
      if (m.x < -W + m.r) { m.x = -W + m.r; hit = Math.abs(m.vx); m.vx = Math.abs(m.vx) * 0.7; } else if (m.x > W - m.r) { m.x = W - m.r; hit = Math.abs(m.vx); m.vx = -Math.abs(m.vx) * 0.7; }
      if (m.y > TOP - m.r) { m.y = TOP - m.r; hit = Math.max(hit, Math.abs(m.vy)); m.vy = -Math.abs(m.vy) * 0.7; } else if (m.y < C.MON_FLOOR + m.r) { m.y = C.MON_FLOOR + m.r; m.vy = Math.abs(m.vy) * 0.7; }
      if (hit > 6.5) { this.emit('slam', { x: m.x, y: m.y, m }); this.hurtMon(m, hit > 10 ? 3 : 1); }
    }
    const A = this.mons; // 怪物之间的台球碰撞
    for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) {
      const a = A[i], b = A[j]; if (a.dead || b.dead || a.eatenBy || b.eatenBy) continue;
      const dx = b.x - a.x, dy = b.y - a.y, R = a.r + b.r; if (Math.abs(dx) > R || Math.abs(dy) > R) continue; const d = Math.hypot(dx, dy) || 1e-6; if (d >= R) continue;
      const nx = dx / d, ny = dy / d, ov = R - d, ma = a.mass, mb = b.mass, tm = ma + mb;
      a.x -= nx * ov * (mb / tm); a.y -= ny * ov * (mb / tm); b.x += nx * ov * (ma / tm); b.y += ny * ov * (ma / tm);
      const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (rv < 0) { const J = (-1.85 * rv * ma * mb) / tm; a.vx -= (J / ma) * nx; a.vy -= (J / ma) * ny; b.vx += (J / mb) * nx; b.vy += (J / mb) * ny; if (rv < -3) { a.awake = b.awake = true; this.emit('knock', { x: a.x + nx * a.r, y: a.y + ny * a.r, v: -rv }); if (rv < -6) { this.hurtMon(a, 1); this.hurtMon(b, 1); } } }
    }
    this.mons = this.mons.filter((m) => !m.dead);
  }
  turret(m, dt) {
    if (m.amp) m.x = m.x0 + m.amp * Math.sin(this.t * (m.w || 0.8) + (m.ph || 0));
    m.ft -= dt; const T = m.period || 2.4; m.charge = m.ft < 0.5 ? 1 - m.ft / 0.5 : 0;
    if (m.ft > 0 || m.stun > 0.8) return; m.ft = T;
    if (this.balls.length > 26 || this.phase !== 'play') return;
    const n = m.pat === 'fan' ? 3 : m.pat === 'twin' ? 2 : 1, sp = BASE_SPEED * 0.5;
    for (let i = 0; i < n; i++) { let a = (i - (n - 1) / 2) * 0.28; if (m.pat === 'aim') a = clamp(Math.atan2(this.cat.x - m.x, m.y - PADDLE_Y), -0.7, 0.7); this.newBall(m.x + Math.sin(a) * 0.6, m.y - 0.8, Math.sin(a) * sp, -Math.cos(a) * sp, { kind: 'bullet', r: 0.27 }); }
    this.emit('fire', { x: m.x, y: m.y - 0.7, m });
  }

  eat(h, n) {
    h.eaten += n; h.burp = 1; h.mouth = 0;
    if (h.mini) return; const s = Math.min(4, Math.floor(h.eaten / 2)); if (s > h.stage) { h.stage = s; this.sizeHole(h); this.emit('growHole', { h, x: h.x, y: h.y }); }
  }
  swallowBall(b, h) {
    b.dead = true; h.burp = 1;
    if (b.kind === 'bullet') { this.emit('gulp', { x: h.x, y: h.y, h }); return; }
    this.lastEnd = 'hole';
    if (this.type === 'feed' && !h.mini) { this.fed++; this.score += 300; this.eat(h, 1); this.emit('feed', { x: h.x, y: h.y, h, n: this.fed, tier: b.tier }); }
    else { if (!h.mini) this.eat(h, 0.5); this.emit('gulp', { x: h.x, y: h.y, h, tier: b.tier }); }
  }

  // ———————————————————————— Boss ————————————————————————
  stepBoss(dt) {
    const B = this.boss; B.flash = Math.max(0, B.flash - dt * 4); B.swing = Math.max(0, B.swing - dt * 4);
    if (B.dying) { const h = this.nearestHole(B.x, B.y); B.dying += dt; const k = smooth(0.7, 2.1, B.dying); if (!B.from) B.from = [B.x, B.y]; const a = k * 7, R = (1 - k), dx = B.from[0] - h.x, dy = B.from[1] - h.y; B.x = h.x + (dx * Math.cos(a) - dy * Math.sin(a)) * R; B.y = h.y + (dx * Math.sin(a) + dy * Math.cos(a)) * R; B.shrink = k; h.mouth = k > 0 ? 1 : 0; if (k >= 1 && !B.gone) { B.gone = true; h.burp = 1; h.mouth = 0; h.stage = Math.min(4, h.stage + 2); this.sizeHole(h); this.emit('bossGone', { x: h.x, y: h.y, h }); } return; }
    if (this.phase !== 'play') return;
    if (B.stun > 0) { B.stun -= dt; B.vx *= Math.exp(-4 * dt); return; }
    // 直觉预测：Boss 只会算直线与反弹，看不懂引力弧线 —— 这就是玩家的突破口
    B.think -= dt;
    if (B.think <= 0) {
      B.think = B.react || 0.16; let best = null;
      for (const b of this.balls) if (b.kind === 'ball' && !b.held && !b.orbit && b.vy > 0) { const tr = this.trace(b, 2.5, { straight: true, step: 1 / 60 }); if (tr.end && (!best || tr.t < best.t)) best = tr; }
      B.tx = best ? best.x + (this.rand() - 0.5) * (B.err || 0.6) : Math.sin(this.t * 0.7) * 1.2;
    }
    let ms = B.speed || 5; ms *= Math.max(0.25, 1 - 0.085 * B.rally); // 对拉越久 Boss 越喘 if (B.rush > 0) B.rush -= dt;
    const want = clamp((B.tx - B.x) * 7, -ms, ms); B.vx += (want - B.vx) * Math.min(1, 10 * dt); B.x = clamp(B.x + B.vx * dt, -W + 1, W - 1);
    if (B.smash) { const s = B.smash; s.t -= dt; s.b.x = B.x; s.b.y = B.y - 0.95; if (s.t <= 0) { const b = s.b; b.held = false; const a = clamp(Math.atan2(this.cat.x * -0.6 - b.x, b.y - PADDLE_Y), -0.6, 0.6); b.tier = Math.max(2, b.tier); const sp = this.speedOf(b); b.vx = Math.sin(a) * sp; b.vy = -Math.cos(a) * sp; B.smash = null; B.swing = 1; this.emit('smash', { x: b.x, y: b.y }); } return; }
    if (B.b === 'octo') { B.fireT -= dt; if (B.fireT <= 0) { B.fireT = B.period || 5; for (const s of [-1, 0, 1]) this.newBall(B.x + s * 0.8, B.y - 1, s * 1.6, -4.1, { kind: 'bullet', r: 0.27 }); this.emit('fire', { x: B.x, y: B.y - 1, m: B }); } }
    for (const b of this.balls) {
      if (b.held || b.dead || b.vy <= 0 || b.kind === 'bullet') continue;
      if (b.y + b.r < B.y - 0.62 || b.y > B.y + 0.35 || Math.abs(b.x - B.x) > B.hw + b.r * 0.6) continue;
      if (b.gold || b.back) { b.dead = true; B.stun = b.gold ? 1.1 : 0.4; B.flash = 1; this.emit('bossHit', { x: b.x, y: b.y, gold: b.gold }); continue; }
      B.returns++; B.rally++; B.swing = 1; b.since = 0; b.flight = 0; b.rings.clear(); b.ignite = 0; b.y = B.y - 0.62 - b.r;
      if (B.rally >= 4 && !b.hot) { b.hot = true; this.emit('hot', { x: b.x, y: b.y }); }
      if (B.returns % (B.every || 4) === 0) { b.held = true; b.vx = b.vy = 0; B.smash = { b, t: 0.65 }; this.emit('charge', { x: b.x, y: b.y }); break; }
      const t = clamp((b.x - B.x) / B.hw, -1, 1), a = clamp(t * 0.7 + (this.rand() - 0.5) * 0.7, -0.95, 0.95), sp = this.speedOf(b); b.vx = Math.sin(a) * sp; b.vy = -Math.cos(a) * sp;
      this.emit('bossReturn', { x: b.x, y: b.y, rally: B.rally, tier: b.tier });
    }
  }
  bossGoal(b) {
    const B = this.boss; if (B.dying || this.phase !== 'play') return; const dmg = b.hot || b.ignite > 0 ? 2 : 1;
    B.hp = Math.max(0, B.hp - dmg); B.flash = 1; B.stun = 1.2; B.rally = 0; if (B.smash) { const o = B.smash.b; o.held = false; o.vy = -this.speedOf(o); B.smash = null; } this.score += 500 * dmg; b.hot = false; b.tier = 1; b.ignite = 0;
    this.emit('goal', { x: b.x, y: TOP, dmg, left: B.hp });
    if (B.hp <= 0) { B.dying = 0.01; for (const o of this.balls) if (o !== b) o.dead = true; b.dead = true; this.win(1.0); }
  }

  // ———————————————————————— 主循环 ————————————————————————
  update(dt) { this.acc += Math.min(dt, 0.05); while (this.acc >= C.STEP) { this.acc -= C.STEP; this.step(C.STEP); } }
  step(dt) {
    this.t += dt; this.place(this.t);
    const c = this.cat, ox = c.x; c.x += (c.tx - c.x) * (1 - Math.exp(-24 * dt)); c.vx += ((c.x - ox) / dt - c.vx) * Math.min(1, 40 * dt); c.swing = Math.max(0, c.swing - dt * 4.5);
    if (this.whiff > 0) this.whiff -= dt; if (!this.parryUsed && this.t - this.parryT > this.window) { this.parryUsed = true; this.whiff = 0.14; }
    if (this.reverse > 0) { this.reverse -= dt; if (this.reverse <= 0) { this.reverse = 0; this.emit('unreverse'); } }
    if (this.perks.has('spring') && !this.net.ready) { this.net.charge += dt / 6; if (this.net.charge >= 1) { this.net.charge = 1; this.net.ready = true; this.emit('netReady'); } }
    for (const h of this.holes) { h.burp = Math.max(0, h.burp - dt * 1.6); h.life -= dt; h.mouth = Math.max(0, h.mouth - dt * 3); }
    if (this.holes.some((h) => h.life <= 0)) { for (const m of this.mons) if (m.eatenBy && m.eatenBy.life <= 0) { m.eatenBy = null; } this.holes = this.holes.filter((h) => h.life > 0); }
    for (const s of this.solids) s.hit = Math.max(0, s.hit - dt * 4);
    for (const k of this.coinsArr) { k.a += k.w * dt; k.x = k.h.x + Math.cos(k.a) * k.R; k.y = k.h.y + Math.sin(k.a) * k.R; }
    for (const p of this.prisms) p.cd = Math.max(0, p.cd - dt); for (const p of this.switches) p.cd = Math.max(0, p.cd - dt);
    if (this.hold) { const b = this.hold.ball; if (b.off) b.off *= Math.exp(-10 * dt); b.x = c.x + (b.off || 0); b.y = PADDLE_Y + BALL_R + 0.2; b.age += dt; }
    for (const b of this.balls) if (!b.held && !b.dead) this.stepBall(b, dt);
    this.balls = this.balls.filter((b) => !b.dead);
    this.stepMons(dt); if (this.boss) this.stepBoss(dt);
    this.rules(dt);
  }
  stepBall(b, dt) {
    b.age += dt; b.since += dt; b.pcd -= dt; b.ocd -= dt; if (b.ignite > 0) b.ignite -= dt;
    if (b.back && b.since > 4.5) { b.dead = true; this.emit('burst', { x: b.x, y: b.y, tier: b.tier }); return; } // 弹回的敌弹有寿命，避免占满弹幕上限
    if (b.orbit) {
      const o = b.orbit, h = o.h, sp = this.speedOf(b) * 1.25; o.R += (h.ring * 0.6 - o.R) * Math.min(1, 5 * dt); const da = (sp / o.R) * dt; o.a += da * o.dir; o.sw += da;
      b.x = h.x + Math.cos(o.a) * o.R; b.y = h.y + Math.sin(o.a) * o.R; b.vx = -Math.sin(o.a) * o.dir * sp; b.vy = Math.cos(o.a) * o.dir * sp;
      if (b.x < -W + b.r || b.x > W - b.r) b.x = clamp(b.x, -W + b.r, W - b.r);
      const tgt = this.mons.find((m) => !m.eatenBy && Math.hypot(m.x - h.x, m.y - h.y) > h.ring * 1.3), al = tgt ? (b.vx * (tgt.x - b.x) + b.vy * (tgt.y - b.y)) / (sp * Math.hypot(tgt.x - b.x, tgt.y - b.y)) : b.vy / sp;
      if ((o.sw > TAU * 2 && al > 0.93) || o.sw > TAU * 3.1) { b.orbit = null; b.ocd = 2.5; b.x += (b.x - h.x) * 0.02; b.rings.clear(); this.graze(b, h, TAU * 2); b.x += (Math.cos(o.a)) * (h.ring - o.R) * 0.4; b.y += Math.sin(o.a) * (h.ring - o.R) * 0.4; }
    } else {
      if (b.home && this.mons.length) { let best = null, bd = 1e9; for (const m of this.mons) { const d = Math.hypot(m.x - b.x, m.y - b.y); if (d < bd) { bd = d; best = m; } } const da = wrap(Math.atan2(best.y - b.y, best.x - b.x) - Math.atan2(b.vy, b.vx)); const tr = (b.gold ? 7 + b.age * 9 : 1.5) * dt; rot(b, clamp(da, -tr, tr)); }
      if (b.gold && this.boss) { const da = wrap(Math.atan2(this.boss.y - b.y, this.boss.x - b.x) - Math.atan2(b.vy, b.vx)); rot(b, clamp(da, -6 * dt, 6 * dt)); }
      this.gravity(b, dt); b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.since > 13 && b.vy > 0 && b.y > 4) b.vy = -b.vy;
    }
    this.bounceStatic(b, (k, nx, ny, s) => {
      if (k === 'goal') { if (b.back) { b.dead = true; return; } this.bossGoal(b); return; }
      if (b.kind === 'bullet') { if (ny > 0) b.dead = true; return; }
      if (s) s.hit = 1; b.flight++; this.emit(k, { x: b.x - (k === 'wall' ? -nx * b.r : nx * b.r), y: b.y - (k === 'wall' ? -ny * b.r : ny * b.r), nx, ny, n: b.flight, tier: b.tier, s });
      if (b.tier === 3 && this.perks.has('shock') && (b.shk || 0) < this.t) { b.shk = this.t + 0.15; this.shockwave(b.x, b.y, 2.2, 6); }
    });
    if (b.dead) return;
    for (const h of this.holes) if (h.sgn > 0 && this.reverse <= 0 && !(b.orbit && b.orbit.h === h)) { const d = Math.hypot(b.x - h.x, b.y - h.y); if (d < h.r * 0.8 && !b.gold) { this.swallowBall(b, h); return; } if (d < h.ring * 0.62) h.mouth = Math.max(h.mouth, 0.55); }
    for (const h of this.holes) if (h.sgn < 0) this.circle(b, h.x, h.y, h.r * 0.8, h, () => { b.flight++; this.emit('boing', { x: b.x, y: b.y, h, n: b.flight }); });
    const pj = this.portals.length && this.portalJump(b); if (pj) { b.flight++; this.addCombo(); this.emit('portal', { a: pj[0], b: pj[1], x: pj[0].x, y: pj[0].y, n: b.flight, ball: b }); }
    if (b.kind !== 'bullet') {
      for (const m of this.mons) if (!m.dead && !m.eatenBy) { this.hitMon(b, m); if (b.dead) return; }
      for (const p of this.prisms) { if (p.cd > 0 || b.split > this.t || Math.hypot(b.x - p.x, b.y - p.y) > b.r + p.r) continue;
        if (b.tier >= 2 && this.balls.length < 20) { p.cd = 1.2; b.flight++; this.addCombo(); b.split = this.t + 0.6; for (const s of [-1, 1]) { const n = this.newBall(b.x, b.y, b.vx, b.vy, { tier: b.tier, hue: s < 0 ? 1 : 2, since: b.since, flight: b.flight, split: this.t + 0.6, phantom: true, gold: b.gold, home: b.home, back: b.back }); rot(n, s * 0.42); } b.hue = 3; this.emit('prism', { x: p.x, y: p.y, n: b.flight }); }
        else this.circle(b, p.x, p.y, p.r, p, (k, nx, ny) => { b.flight++; this.emit('tink', { x: b.x, y: b.y, nx, ny, n: b.flight, p }); }); }
      for (const p of this.switches) { if (p.cd > 0 || Math.hypot(b.x - p.x, b.y - p.y) > b.r + p.r) continue;
        p.cd = C.REVERSE_TIME + 1; b.flight++; this.addCombo(); this.circle(b, p.x, p.y, p.r, p, () => {}); this.reverse = C.REVERSE_TIME; this.emit('switch', { x: p.x, y: p.y, n: b.flight });
        for (const m of this.mons) for (const h of this.holes) if (h.sgn > 0 && !m.eatenBy) { const dx = m.x - h.x, dy = m.y - h.y, d = Math.hypot(dx, dy) || 1; if (d < h.ring * 1.35) { const k = 20 / Math.sqrt(m.mass); m.vx += (dx / d) * k; m.vy += (dy / d) * k; m.awake = true; m.stun = 1; } } }
      for (const p of this.bombs) if (p.alive && Math.hypot(b.x - p.x, b.y - p.y) < b.r + p.r) { p.alive = false; this.circle(b, p.x, p.y, p.r, p, () => {}); b.flight++; this.addCombo(); this.emit('bomb', { x: p.x, y: p.y, n: b.flight }); this.shockwave(p.x, p.y, 2.5, 13, 3); for (const q of this.bombs) if (q.alive && Math.hypot(q.x - p.x, q.y - p.y) < 1.6) { q.alive = false; this.emit('bomb', { x: q.x, y: q.y, n: b.flight }); this.shockwave(q.x, q.y, 2.5, 13, 3); } }
      for (const k of this.coinsArr) if (!k.got && Math.hypot(b.x - k.x, b.y - k.y) < b.r + 0.34) { k.got = true; this.coins++; this.score += 20; b.coin = (b.coin || 0) + 1; this.emit('coin', { x: k.x, y: k.y, n: b.coin }); }
    }
    this.paddle(b); if (b.dead || b.held) return;
    if (b.vy < 0 && b.y - b.r < NET_Y && b.y > NET_Y - 0.6) {
      if (b.kind === 'ball' && !b.back && this.net.ready) { this.net.ready = false; this.net.charge = 0; b.vy = -b.vy; b.since = 0; b.y = NET_Y + b.r; if (this.perks.has('spring')) { b.tier = Math.min(3, b.tier + 1); } const n = Math.hypot(b.vx, b.vy); if (b.vy < n * 0.75) { b.vy = n * 0.86; b.vx = Math.sign(b.vx || 1) * n * 0.5; } b.x = clamp(b.x, -W + 0.6, W - 0.6); this.emit('net', { x: b.x, y: NET_Y }); }
    }
    if (b.y < C.DEAD_Y) { b.dead = true; if (b.kind === 'ball' && !b.back) this.lastEnd = 'lost'; if (b.kind === 'bullet') { this.missed++; this.combo = 0; this.emit('missBullet', { x: b.x, y: b.y }); } }
  }

  remaining() {
    if (this.type === 'feed') return this.need - this.fed;
    if (this.boss) return this.boss.hp; return this.mons.length;
  }
  win(delay = 0) { if (this.phase !== 'play') return; this.phase = 'won'; this.endT = this.t + delay; this.reverse = 0; this.emit('win', { stars: this.stars() }); }
  stars() {
    const [c, s] = this.level.par; const v = this.type === 'barrage' ? this.missed : this.type === 'boss' ? this.hurt : this.hits;
    return v <= c ? 3 : v <= s ? 2 : 1;
  }
  rules(dt) {
    if (this.phase !== 'play') return;
    if (this.type === 'feed' && this.fed >= this.need) return this.win();
    if ((this.type === 'sweep' || this.type === 'barrage') && !this.mons.length) return this.win();
    if (this.type !== 'barrage' && !this.balls.some((b) => b.kind === 'ball' && !b.back)) {
      if (this.serveDelay <= 0) { this.serveDelay = 0.55; const lost = this.lastEnd !== 'hole'; this.lastEnd = ''; if (lost) { this.combo = 0; this.lives--; this.hurt++; this.emit('lost', { lives: this.lives }); if (this.lives <= 0) { this.phase = 'lost'; this.endT = this.t; this.emit('lose'); return; } } }
      this.serveDelay -= dt; if (this.serveDelay <= 0) this.serve();
    }
    this.finisherCd -= dt;
    if (this.finisherCd <= 0 && this.remaining() === 1 && !this.hold) this.checkFinisher();
  }
  /** 决胜预判：若当前这一球必定终结本关，提前发出 finisher 供镜头慢放。 */
  checkFinisher() {
    this.finisherCd = 0.06;
    if (this.boss) { const b = this.balls.find((b) => b.y > this.boss.y + 0.3 && b.vy > 0 && !b.back && !b.held && b.kind === 'ball'); if (b) this.finisher(b, b.x, TOP); return; }
    if (this.type === 'sweep') { const m = this.mons[0]; if (m.eatenBy) return this.finisher(null, m.eatenBy.x, m.eatenBy.y); }
    for (const b of this.balls) { if (b.kind !== 'ball' || b.held || b.orbit) continue;
      const tr = this.trace(b, 0.6, { step: 1 / 120 }); if (!tr.end) continue;
      if (this.type === 'feed' && tr.end.k === 'hole') return this.finisher(b, tr.end.h.x, tr.end.h.y);
      if (this.type !== 'feed' && tr.end.k === 'mon' && tr.t < 0.4) { const m = tr.end.m, d = b.gold ? 3 : b.back && b.tier === 1 ? 1 : C.TIER_DMG[b.tier] * (b.ignite > 0.4 ? 2 : 1) * (1 << b.layers); if (m.m !== 'guard' && m.hp <= d) return this.finisher(b, m.x, m.y); } }
  }
  finisher(b, x, y) { this.finisherCd = 4; this.emit('finisher', { x, y, ball: b }); }
}
