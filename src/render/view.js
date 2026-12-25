import * as THREE from 'three';
import { Background, PALETTES } from './background.js';
import { makeEnv, C, G, part, build, candy, addMat } from './materials.js';
import { Cat } from './cat.js';
import { Monster, HoleView, WhiteView, BossView, makeSolid, makeBomb, makePrism, makeSwitch, makePortal, fishGeo } from './actors.js';
import { Particles, Trails, Balls, Rings, Arcs, Aim, TIER_COL } from './fx.js';
import { PADDLE_Y, NET_Y, W, TOP } from '../sim/config.js';

const CANDY = ['#ff6f9c', '#b8f23c', '#ffd24a', '#6fd8ff', '#c79bff'];

/** 把逻辑世界翻译成画面。所有表现都由 world 状态 + events 驱动。 */
export class View {
  constructor(stage) {
    this.stage = stage; const s = stage.scene; s.environment = makeEnv(stage.renderer); s.environmentIntensity = 0.42;
    const key = new THREE.DirectionalLight('#fff0dd', 1.7); key.position.set(-4, 8, 9); s.add(key); const fill = new THREE.DirectionalLight('#8a7bff', 0.8); fill.position.set(7, -3, 5); s.add(fill); s.add(new THREE.HemisphereLight('#a8b8ff', '#ff6f9c', 0.4));
    this.bg = new Background(stage); this.bg.setChapter(0); this.world = null; this.level = new THREE.Group(); s.add(this.level);
    this.cat = new Cat(); s.add(this.cat.group); this.parts = new Particles(s); this.trails = new Trails(s); this.balls = new Balls(s, this.trails); this.rings = new Rings(s); this.arcs = new Arcs(s); this.aim = new Aim(s);
    this.waves = []; this.t = 0; this.holeSkin = 0; this.target = { x: 0, y: 3 }; this.frame(); this.show = 0; this.hero = 1; this.items = new Map(); this.bossV = null; this.warm();
  }
  /** 开机预编译所有着色器，避免新怪物/机关首次登场时掉帧。常驻引用让程序不被回收。 */
  warm() {
    const g = (this.warmG = new THREE.Group()), h = { ring: 2.7, r: 0.6, x: 0, y: 0 }; g.add(new HoleView(h, 0).group, new WhiteView().group, makePrism(), makePortal(false), makeSwitch(), makeSolid({ k: 'bar', len: 2 }), new Monster({ m: 'ufo', hp: 1 }).group, new BossView({ b: 'shiba', hw: 1.25 }).group, new THREE.InstancedMesh(fishGeo(), candy(), 1));
    const S = this.stage; S.scene.add(g); S.scene.traverse((o) => { o.userData.v0 = o.visible; o.visible = true; }); S.renderer.setRenderTarget(S.rt); S.renderer.compile(S.scene, S.camera); S.renderer.setRenderTarget(null); S.scene.traverse((o) => { o.visible = o.userData.v0; }); S.scene.remove(g);
  }
  frame() { // 场地霓虹边框 + 激光保护网
    const g = (this.frameG = new THREE.Group()), u = (this.fu = { t: { value: 0 }, c: { value: C('#7d8cff') }, k: { value: 1 }, hl: { value: 0 }, hr: { value: 0 }, ht: { value: 0 }, goal: { value: 0 } });
    const rail = (x) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 18.4), addMat(`uniform float t, k, hl, hr; uniform vec3 c; void main(){ float x = (vUv.x - .5) * 1.1, y = vUv.y; float h = ${x < 0 ? 'hl' : 'hr'}; float d = abs(x); float f = smoothstep(0., .12, y) * smoothstep(1., .985, y); float g = smoothstep(.035, .018, d) * (1.1 + h * 2.) + exp(-d * 9.) * (.24 + h * .9); float fl = smoothstep(.9, 1., sin(y * 16. - t * 2.4)) * smoothstep(.07, .02, d) * 1.4; gl_FragColor = vec4((c + h * .5) * (g + fl) * f * k, 1.); }`, u)); m.position.set(x, 0, 0); m.renderOrder = -4; g.add(m); }; rail(-W - 0.05); rail(W + 0.05);
    const top = new THREE.Mesh(new THREE.PlaneGeometry(10.6, 1.5), addMat('uniform float t, k, ht, goal; uniform vec3 c; void main(){ float y = (vUv.y - .5) * 1.5, x = (vUv.x - .5) * 10.6; float d = abs(y); vec3 q = mix(c, vec3(1., .35, .3), goal); float e = smoothstep(5.3, 5., abs(x)); float g = smoothstep(.04, .02, d) * (1.1 + ht * 2.) + exp(-d * 8.) * (.24 + ht); float ch = goal * step(y, 0.) * smoothstep(-.75, 0., y) * step(.5, fract(x * 1.2 + y * 1.2 - t * .6)) * .35; gl_FragColor = vec4((q + ht * .4) * (g + ch) * e * k, 1.); }', u)); top.position.y = TOP + 0.05; top.renderOrder = -4; g.add(top);
    this.nu = { t: { value: 0 }, on: { value: 1 }, ch: { value: 1 }, hit: { value: 0 }, hx: { value: 0 }, k: { value: 1 }, sp: { value: 0 } };
    const net = new THREE.Mesh(new THREE.PlaneGeometry(10.1, 1.1), addMat('uniform float t, on, ch, hit, hx, k, sp; void main(){ float x = (vUv.x - .5) * 10.1, y = (vUv.y - .5) * 1.1; float w = hit * .3 * sin((x - hx) * 5. - t * 30.) * exp(-abs(x - hx) * .6); y += w + sp * .06 * sin(x * 7.); float a = smoothstep(.032, .012, abs(y)) * 1.4 + exp(-abs(y) * 11.) * .35; float z = smoothstep(.9, 1., sin(x * 3. + t * 5.)) * exp(-abs(y) * 20.); vec3 c = mix(vec3(.45, 1., .75), vec3(1., .8, .3), sp); float prog = step(vUv.x, ch); float off = smoothstep(.02, .01, abs(y)) * (step(.5, fract(x * 2.)) * .22 + prog * .5); gl_FragColor = vec4((mix(vec3(.6, .6, 1.) * off, c * (a + z + hit * exp(-abs(x - hx) * 1.1) * exp(-abs(y) * 5.) * 2.), on)) * k * smoothstep(5.05, 4.8, abs(x)), 1.); }', this.nu)); net.position.y = NET_Y; net.renderOrder = -3; g.add(net);
    const cap = new THREE.Mesh(build([-1, 1].flatMap((s) => [part(G.cap(0.17, 0.28, 8, 18), '#eef0ff', { p: [s * 5.08, NET_Y, 0], metal: 0.4, rough: 0.2 }), part(G.sph(0.11, 16, 12), '#7dffc0', { p: [s * 4.95, NET_Y, 0.12], emit: 1.4 }), part(G.sph(0.2, 20, 14), '#ff9ab8', { p: [s * 5.05, TOP + 0.05, 0], rough: 0.15 })])), candy()); g.add(cap); this.stage.scene.add(g);
  }
  load(world, chapter) {
    this.clear(); this.world = world; this.bg.setChapter(chapter); this.fu.c.value.set(PALETTES[chapter].grid); this.fu.goal.value = world.boss ? 1 : 0; const add = (o) => { this.level.add(o); return o; };
    this.solids = world.solids.map((s) => { const o = add(makeSolid(s)); return [s, o]; }); this.bombs = world.bombs.map((s) => [s, add(makeBomb())]); this.prisms = world.prisms.map((s) => [s, add(makePrism())]); this.switches = world.switches.map((s) => [s, add(makeSwitch())]); const seen = {}; this.portals = world.portals.map((s) => { const o = add(makePortal(seen[s.pair])); seen[s.pair] = 1; return [s, o]; });
    if (world.coinsArr.length) { this.coinM = new THREE.InstancedMesh(fishGeo(), candy({ rim: '#fff2b0' }), world.coinsArr.length); this.coinM.frustumCulled = false; add(this.coinM); }
    if (world.boss) { this.bossV = new BossView(world.boss); add(this.bossV.group); }
    this.fu.k.value = 1; this.intro = 0;
  }
  clear() { this.level.traverse((o) => { if (o.material) { o.material.dispose(); if (!o.geometry.userData.keep) o.geometry.dispose(); } if (o.isInstancedMesh) o.dispose(); }); this.mh = null; this.level.clear(); this.items.clear(); this.bossV = null; this.coinM = null; this.solids = this.bombs = this.prisms = this.switches = this.portals = []; this.waves.length = 0; this.world = null; }
  wave(x, y, a = 1, sp = 13, max = 8) { this.waves.push({ x, y, R: 0.1, a, sp, max, a0: a }); if (this.waves.length > 6) this.waves.shift(); }

  /** 事件 → 粒子、冲击环、震屏 */
  onEvent(e) {
    const { parts: P, rings: R, stage: S } = this, V = (id) => this.items.get(id), T = TIER_COL[e.tier || 1];
    switch (e.type) {
      case 'launch': P.burst(e.x, e.y, 14, { color: T, speed: 6, dir: 1.57, spread: 1.6, size: 0.35 }); R.add(e.x, e.y, 1, T[0]); S.punch = 0.4; break;
      case 'block': P.burst(e.x, e.y, 8, { color: ['#bff4ff', '#ffffff'], speed: 4, dir: 1.57, spread: 2.4, size: 0.24, life: 0.35 }); R.add(e.x, e.y, 0.7, '#8fdcff', { life: 0.3 }); break;
      case 'perfect': P.burst(e.x, e.y, 26, { color: ['#ffd24a', '#fff6c8', T[0]], speed: 11, dir: 1.57, spread: 2.6, size: 0.42, kind: 1, life: 0.55 }); P.burst(e.x, e.y, 14, { color: T, speed: 5, size: 0.5 }); R.add(e.x, e.y, 2.1, '#ffd24a', { life: 0.4, star: 1, k: 1.9 }); R.add(e.x, e.y, 1.3, '#ffffff', { life: 0.25 }); this.wave(e.x, e.y, 0.9); S.shake = Math.max(S.shake, 0.55 + e.tier * 0.22); S.punch = 1; S.flash = 0.07; this.cat.cheer(0.45); break;
      case 'wall': if (e.nx < 0) this.fu.hl.value = 1; else if (e.nx > 0) this.fu.hr.value = 1; else this.fu.ht.value = 1; P.burst(e.x, e.y, 5, { color: T, speed: 4, size: 0.22, life: 0.3 }); if (e.tier > 2) S.shake = Math.max(S.shake, 0.3); break;
      case 'clang': P.burst(e.x, e.y, 9, { color: ['#ffe9b0', '#ffffff', '#6ff0ff'], speed: 7, dir: Math.atan2(e.ny, e.nx), spread: 1.8, size: 0.24, kind: 1, life: 0.35 }); break;
      case 'tink': P.burst(e.x, e.y, 6, { color: CANDY, speed: 4, size: 0.24, kind: 1, life: 0.35 }); break;
      case 'boing': { const v = V(e.h.id); v && v.pop(); R.add(e.h.x, e.h.y, 2, '#fff0b0'); this.wave(e.h.x, e.h.y, 0.7); P.burst(e.x, e.y, 9, { color: ['#fff6c8', '#ffc93a'], speed: 5, kind: 1, size: 0.3 }); break; }
      case 'graze': P.burst(e.x, e.y, 22, { color: ['#ffe27a', '#ff7ab0', '#ffffff'], speed: 7, dir: Math.atan2(e.vy, e.vx) + Math.PI, spread: 1.2, size: 0.38, kind: 1 }); R.add(e.x, e.y, 1.3, '#ffb0d8', { star: 1 }); S.punch = 0.6; break;
      case 'orbit': R.add(e.x, e.y, 3.4, '#ffb03a', { life: 0.8, inward: true }); break;
      case 'monHit': { const v = V(e.m.id); v && v.kick(e.tier); P.burst(e.x, e.y, 8, { color: [T[0], '#fff'], speed: 6, size: 0.28, life: 0.35 }); S.shake = Math.max(S.shake, 0.12 * e.tier); break; }
      case 'monDie': P.burst(e.x, e.y, 20, { color: [this.monCol(e.m), '#ffffff', this.monCol(e.m)], speed: 8, size: 0.5, g: 5 }); P.burst(e.x, e.y, 9, { color: CANDY, speed: 7, size: 0.3, kind: 1 }); P.burst(e.x, e.y, 4, { color: '#ffd24a', speed: 5, size: 0.42, kind: 3, g: 6, life: 0.9 }); R.add(e.x, e.y, 1.6, this.monCol(e.m), { life: 0.35 }); S.shake = Math.max(S.shake, 0.4); break;
      case 'knock': P.burst(e.x, e.y, 5, { color: '#ffffff', speed: 4, size: 0.24, kind: 1, life: 0.3 }); break;
      case 'slam': P.burst(e.x, e.y, 14, { color: ['#fff', '#ffcf7a'], speed: 7, size: 0.34, kind: 1 }); S.shake = Math.max(S.shake, 0.45); break;
      case 'arc': this.arcs.add(e.x, e.y, e.to); R.add(e.x, e.y, 2.1, '#c07aff', { life: 0.3 }); P.burst(e.x, e.y, 8, { color: ['#d8a4ff', '#ffffff'], speed: 8, size: 0.24, life: 0.3 }); break;
      case 'shock': R.add(e.x, e.y, e.R, '#ffb04a', { life: 0.4, w: 0.13 }); this.wave(e.x, e.y, 0.6, 11, 5); break;
      case 'sucked': R.add(e.x, e.y, 1.2, '#c79bff', { inward: true }); break;
      case 'swallowMon': case 'gulp': case 'feed': { const v = V(e.h.id); v && v.pop(); const big = e.type !== 'gulp'; for (let i = 0; i < (big ? 26 : 10); i++) { const a = Math.random() * 6.28, d = e.h.ring * (0.5 + Math.random() * 0.6); P.add(e.x + Math.cos(a) * d, e.y + Math.sin(a) * d, { color: CANDY[i % 5], life: 0.5, size: 0.3, pull: { x: e.x, y: e.y, f: 60 }, drag: 0.5 }); } P.burst(e.x, e.y + 0.4, big ? 7 : 3, { color: ['#d9c4ff', '#ffc4e4'], speed: 2.4, dir: 1.57, spread: 1, size: 0.55, kind: 4, life: 1.1, g: -2 }); R.add(e.x, e.y, 2.6, '#c79bff', { life: 0.5 }); this.wave(e.x, e.y, big ? 1.2 : 0.5, 10); if (big) S.shake = Math.max(S.shake, 0.5); break; }
      case 'growHole': R.add(e.x, e.y, e.h.ring, '#b8f23c', { life: 0.7, star: 1 }); break;
      case 'pocket': R.add(e.x, e.y, 2, '#c79bff', { inward: true }); break;
      case 'bomb': P.burst(e.x, e.y, 40, { color: ['#ffd24a', '#ff6a3a', '#ff4a7a', '#fff'], speed: 12, size: 0.65 }); P.burst(e.x, e.y, 12, { color: '#6a4ab0', speed: 4, size: 1.3, kind: 5, life: 1, grow: 1 }); R.add(e.x, e.y, 2.8, '#ff9a4a', { life: 0.5, w: 0.14, k: 2 }); this.wave(e.x, e.y, 1.6); S.shake = 1.3; S.flash = 0.13; break;
      case 'portal': for (const [p, c] of [[e.a, 0], [e.b, 1]]) { P.burst(p.x, p.y, 14, { color: ['#ffa63a', '#35c8ff', '#fff'], speed: 6, size: 0.32 }); R.add(p.x, p.y, 1.4, c ? '#35c8ff' : '#ffa63a', { inward: !c }); const v = this.portals.find((q) => q[0] === p); if (v) v[1].userData.pk = 1; } break;
      case 'prism': P.burst(e.x, e.y, 34, { color: ['#ff5a8a', '#ffe04a', '#5affc0', '#5ab0ff', '#c77aff'], speed: 10, size: 0.42, kind: 1 }); R.add(e.x, e.y, 2.4, '#ffffff', { star: 1 }); S.shake = Math.max(S.shake, 0.5); S.flash = 0.06; break;
      case 'switch': R.add(e.x, e.y, 5, '#ff4a6a', { life: 0.7 }); R.add(e.x, e.y, 3.4, '#3f8cff', { life: 0.6 }); for (const h of this.world.holes) if (h.sgn > 0) { this.wave(h.x, h.y, 2, 15, 12); R.add(h.x, h.y, h.ring * 1.5, '#8af4ff', { life: 0.6, w: 0.14, k: 2 }); P.burst(h.x, h.y, 26, { color: ['#8af4ff', '#fff', '#6a7bff'], speed: 13, size: 0.4 }); } S.shake = 1; S.flash = 0.1; break;
      case 'coin': P.burst(e.x, e.y, 6, { color: ['#ffd24a', '#fff2b0'], speed: 4, size: 0.28, kind: 1, life: 0.4 }); break;
      case 'net': this.nu.hit.value = 1; this.nu.hx.value = e.x; P.burst(e.x, e.y, 22, { color: ['#7dffc0', '#fff'], speed: 8, dir: 1.57, spread: 2.2, size: 0.34 }); this.wave(e.x, e.y, 0.8); S.shake = Math.max(S.shake, 0.4); break;
      case 'netReady': P.burst(0, NET_Y, 20, { color: '#7dffc0', jitter: 9, speed: 1.5, dir: 1.57, spread: 0.4, size: 0.3 }); break;
      case 'lost': case 'missBullet': if (e.type === 'lost') { this.cat.oops(1.1); S.shake = 0.7; S.heat = 1; } break;
      case 'fire': P.burst(e.x, e.y, 6, { color: ['#ff7ab8', '#fff'], speed: 3, size: 0.32, life: 0.3 }); { const v = e.m.k === 'boss' ? this.bossV : V(e.m.id); v && v.kick(0.8); } break;
      case 'burst': P.burst(e.x, e.y, 12, { color: T, speed: 7, size: 0.4 }); R.add(e.x, e.y, 1.2, T[0], { life: 0.3 }); break;
      case 'bossReturn': case 'smash': this.bossV && this.bossV.kick(0.7); P.burst(e.x, e.y, e.type === 'smash' ? 26 : 9, { color: ['#ff6a5a', '#ffd24a', '#fff'], speed: 7, dir: -1.57, spread: 2.2, size: 0.34, kind: 1 }); if (e.type === 'smash') { S.shake = 0.9; this.wave(e.x, e.y, 1); R.add(e.x, e.y, 2, '#ff6a4a', { star: 1 }); } break;
      case 'charge': R.add(e.x, e.y, 2.2, '#ff6a4a', { life: 0.6, inward: true, k: 2 }); break;
      case 'bossHit': this.bossV.kick(1); P.burst(e.x, e.y, 14, { color: ['#ffd24a', '#fff'], speed: 6, kind: 1 }); break;
      case 'hot': R.add(e.x, e.y, 2.2, '#ff4a2a', { life: 0.5, star: 1, k: 2 }); S.shake = 0.6; break;
      case 'goal': this.bossV.kick(1.8); P.burst(e.x, e.y - 0.3, 46, { color: CANDY, speed: 11, dir: -1.57, spread: 2.8, size: 0.4, kind: 2, g: 6, life: 1.1 }); P.burst(e.x, e.y - 0.2, 20, { color: ['#fff', '#ffd24a'], speed: 10, dir: -1.57, spread: 2.8, kind: 1, size: 0.5 }); this.fu.ht.value = 2; this.wave(e.x, e.y, 1.8); S.shake = 1.2; S.flash = 0.12; break;
      case 'bossGone': P.burst(e.x, e.y, 60, { color: CANDY, speed: 13, size: 0.5, kind: 1, life: 1 }); R.add(e.x, e.y, 6, '#ffd24a', { life: 0.9, star: 1, k: 2 }); this.wave(e.x, e.y, 2.4, 12, 14); S.shake = 1.4; S.flash = 0.2; { const v = V(e.h.id); v && v.pop(); } break;
      case 'win': this.confetti(); this.cat.cheer(6); break;
      case 'lose': this.cat.oops(5); break;
    }
  }
  monCol(m) { return { slime: '#9df23a', puff: '#ff6fa8', ufo: '#a26bff', guard: '#4f8dff', bucket: '#c4cbe8', octo: '#c85cff' }[m.m]; }
  confetti() { for (const s of [-1, 1]) { this.parts.burst(s * 5, -3, 60, { color: CANDY, speed: 17, dir: 1.57 - s * -0.42 * -1, spread: 0.9, size: 0.42, kind: 2, g: 8, drag: 1.1, life: 2.6 }); this.parts.burst(s * 5, -3, 22, { color: ['#ffd24a', '#ffb02a'], speed: 16, dir: 1.57 + s * 0.42, spread: 0.8, size: 0.62, kind: 3, g: 8, drag: 1.1, life: 2.6 }); } }

  update(dt, rdt) {
    this.t += dt; const t = this.t, w = this.world, S = this.stage; S.update(rdt); const px = (S.H * S.pr) / 2 / Math.tan((S.camera.fov * Math.PI) / 360);
    for (const k of ['hl', 'hr', 'ht']) this.fu[k].value *= Math.exp(-dt * 7); this.fu.t.value = t; this.nu.t.value = t; this.nu.hit.value *= Math.exp(-dt * 5); S.heat *= Math.exp(-rdt * 2.4);
    this.waves = this.waves.filter((q) => { q.R += q.sp * dt; q.a = q.a0 * Math.max(0, 1 - q.R / q.max); return q.R < q.max; }); const H = [];
    if (w) {
      this.show += (1 - this.show) * Math.min(1, rdt * 4); const f = w.balls.find((b) => b.kind === 'ball') || w.balls[0]; if (f) { this.target.x += (f.x - this.target.x) * Math.min(1, dt * 18); this.target.y += (f.y - this.target.y) * Math.min(1, dt * 18); } else { this.target.y += (2 - this.target.y) * dt * 3; }
      const tg = this.target, live = new Set();
      for (const h of w.holes) { let v = this.items.get(h.id); if (!v) { v = h.sgn > 0 ? new HoleView(h, this.holeSkin) : new WhiteView(); this.items.set(h.id, v); this.level.add(v.group); } live.add(h.id); v.update(dt, t, h, tg, w.reverse > 0); H.push({ x: h.x, y: h.y, ring: h.ring, k: h.sgn < 0 || w.reverse > 0 ? -0.8 : 1 }); }
      for (const m of w.mons) { let v = this.items.get(m.id); if (!v) { v = new Monster(m); v.born = -0.12 * (this.items.size % 9); this.items.set(m.id, v); this.level.add(v.group); } live.add(m.id); v.update(dt, t, m, tg); }
      for (const [id, v] of this.items) if (!live.has(id)) { this.level.remove(v.group); v.dispose && v.dispose(); this.items.delete(id); }
      for (const [s, o] of this.solids) { o.position.set(s.x, s.y, 0); o.rotation.z = s.a || 0; o.userData.mat.userData.u.uFlash.value.setRGB(s.hit * 0.35, s.hit * 0.45, s.hit * 0.6); }
      for (const [s, o] of this.bombs) { o.visible = s.alive; o.position.set(s.x, s.y + Math.sin(t * 2 + s.x) * 0.05, 0); o.scale.setScalar(1 + 0.04 * Math.sin(t * 5 + s.y)); if (s.alive && Math.random() < dt * 14) this.parts.add(s.x + 0.42, s.y + 0.7, { color: '#ffb04a', vx: (Math.random() - 0.5) * 2, vy: Math.random() * 2, life: 0.35, size: 0.2, kind: 1 }); }
      for (const [s, o] of this.prisms) { o.position.set(s.x, s.y, 0); o.rotation.set(0.25 * Math.sin(t * 1.1), t * 0.9, s.cd > 0 ? s.cd * 5 : 0.1 * Math.sin(t)); o.userData.u.t.value = t; o.userData.u.k.value = 1 + s.cd * 0.8; }
      for (const [s, o] of this.switches) { const on = s.cd <= 0; o.position.set(s.x, s.y, 0); o.userData.ball.rotation.z += dt * (on ? 1 : 14); o.userData.ball.rotation.y = 0.4 * Math.sin(t); o.userData.ring.rotation.z -= dt * 0.8; const k = on ? 0.1 + 0.12 * Math.sin(t * 4) : 0; o.userData.mat.userData.u.uFlash.value.setRGB(k, k, k * 1.3); o.scale.setScalar(on ? 1 + 0.04 * Math.sin(t * 4) : 0.88); }
      this.portals.forEach(([s, o], i) => { const q = o.userData; o.position.set(s.x, s.y, 0); q.pk = (q.pk || 0) * Math.exp(-dt * 6); q.u.t.value = t + i * 3; q.u.k.value = q.pk; q.paw.rotation.z = Math.sin(t * 2.4 + i * 2) * 0.35; q.paw.position.y = -0.3 + 0.12 * Math.sin(t * 1.7 + i) + q.pk * 0.4; o.scale.setScalar(1 + q.pk * 0.25); });
      if (this.coinM) { const M = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), P0 = new THREE.Vector3(), S0 = new THREE.Vector3(); w.coinsArr.forEach((c, i) => { E.set(0, Math.sin(t * 2.6 + i) * 0.7, c.a + (c.w > 0 ? -1.571 : 1.571)); this.coinM.setMatrixAt(i, M.compose(P0.set(c.x, c.y, 0.05), Q.setFromEuler(E), S0.setScalar(c.got ? 0 : 1))); }); this.coinM.instanceMatrix.needsUpdate = true; }
      if (this.bossV) this.bossV.update(dt, t, w.boss, tg);
      this.balls.update(dt, t, w.balls);
      for (const b of w.balls) if (b.kind === 'ball' && !b.held && (b.tier > 1 || b.ignite > 0) && Math.random() < dt * (b.tier === 3 ? 60 : 26)) { const c = TIER_COL[b.tier]; this.parts.add(b.x + (Math.random() - 0.5) * 0.3, b.y + (Math.random() - 0.5) * 0.3, { color: c[(Math.random() * 3) | 0], vx: -b.vx * 0.1 + (Math.random() - 0.5) * 2, vy: -b.vy * 0.1 + (Math.random() - 0.5) * 2, life: 0.45, size: 0.3, kind: Math.random() < 0.4 ? 1 : 0 }); }
      const c = w.cat; this.cat.update(dt, t, { x: c.x, vx: c.vx, swing: c.swing, target: tg, y: PADDLE_Y });
      if (w.hold && w.phase === 'play') { const b = w.hold.ball, sp = w.speedOf(b); const tr = w.trace({ ...b, held: false, vx: Math.sin(w.hold.a) * sp, vy: Math.cos(w.hold.a) * sp }, (w.perks.has('magnet') ? 1.5 : w.type === 'feed' ? 0.85 : 0.6) / (b.tier === 2 ? 1.3 : 1), { every: 3 }); this.aim.set(tr.pts, t, px); } else this.aim.set(null, t, px);
      this.nu.on.value += ((w.net.ready ? 1 : 0) - this.nu.on.value) * Math.min(1, dt * 10); this.nu.ch.value = w.net.charge; this.nu.sp.value = w.perks.has('spring') ? 1 : 0; const nk = w.type === 'barrage' ? 0.15 : 1; this.nu.k.value = nk;
      this.frameG.visible = true;
    } else { this.show += (0 - this.show) * Math.min(1, rdt * 4); this.frameG.visible = false; this.aim.set(null, t, px); this.menu(dt, t, H); }
    this.trails.update(dt, t); this.rings.update(dt); this.arcs.update(dt); this.parts.update(dt, px); this.bg.update(t, H, this.waves, this.show, S.view);
  }
  /** 标题画面：大黑洞 + 绕轨毛线球 + 特写猫 */
  menu(dt, t, H) {
    if (!this.mh) { this.mh = { id: -1, x: 0, y: 1.5, s: 1.5, r: 1.02, ring: 3.9, burp: 0, mouth: 0, life: 9, sgn: 1 }; this.mv = new HoleView(this.mh, this.holeSkin); this.items.set(-1, this.mv); this.level.add(this.mv.group); this.mcoin = new THREE.InstancedMesh(fishGeo(), candy({ rim: '#fff2b0' }), 12); this.mcoin.frustumCulled = false; this.level.add(this.mcoin); this.mb = { id: -5, x: 0, y: 0, vx: 0, vy: 0, r: 0.34, tier: 3, kind: 'ball', ignite: 1 }; this.mv.u.skin.value = this.holeSkin; }
    const h = this.mh, a = t * 1.7, R = 2.75 + 0.35 * Math.sin(t * 0.6), b = this.mb; const x = h.x + Math.cos(a) * R, y = h.y + Math.sin(a) * R * 0.98; b.vx = (x - b.x) / Math.max(dt, 0.001); b.vy = (y - b.y) / Math.max(dt, 0.001); b.x = x; b.y = y; b.tier = 1 + (Math.floor(t / 4) % 3); h.burp = Math.max(0, h.burp - dt * 1.4); h.mouth = 0.35 + 0.35 * Math.sin(t * 1.3); this.mv.u.skin.value = this.holeSkin; this.target.x = x; this.target.y = y; this.mv.update(dt, t, h, b, false); H.push({ x: h.x, y: h.y, ring: h.ring, k: 1 }); this.balls.update(dt, t, [b]); if (Math.random() < dt * 40) this.parts.add(b.x, b.y, { color: TIER_COL[b.tier][0], vx: (Math.random() - 0.5) * 2, vy: (Math.random() - 0.5) * 2, life: 0.6, size: 0.3, kind: 1 });
    const M = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), P0 = new THREE.Vector3(), S0 = new THREE.Vector3(); for (let i = 0; i < 12; i++) { const q = (i / 12) * 6.283 - t * 0.35; E.set(0, Math.sin(t * 2.4 + i) * 0.7, q + 1.571); this.mcoin.setMatrixAt(i, M.compose(P0.set(h.x + Math.cos(q) * 3.55, h.y + Math.sin(q) * 3.55, 0.05), Q.setFromEuler(E), S0.setScalar(1.05))); } this.mcoin.instanceMatrix.needsUpdate = true;
    this.cat.update(dt, t, { x: Math.sin(t * 0.5) * 0.4, vx: Math.cos(t * 0.5) * 1.2, swing: Math.max(0, Math.sin(t * 1.7 - 1.0) - 0.9) * 8, target: b, y: this.heroY ?? -3.6 }); this.cat.group.scale.setScalar(this.heroS ?? 1.35);
  }
  leaveMenu() { if (this.mh) { this.level.remove(this.mv.group, this.mcoin); this.items.delete(-1); this.mh = null; } this.cat.group.scale.setScalar(1); }
}
