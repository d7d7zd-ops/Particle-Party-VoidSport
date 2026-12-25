import * as THREE from 'three';
import { C, G, part, build, candy, eyeMat, glassMat, addMat } from './materials.js';

const ORANGE = '#ff9a3d', DEEP = '#e8691f', CREAM = '#fff1dc', PINK = '#ff8fab', SUIT = '#f6f7ff', NAVY = '#3a36b0', LIME = '#b8f23c', GOLD = '#ffc93c';
const furHead = (x, y, z) => { // 虎斑纹 + 白鼻梁，直接画在顶点色里
  const n = Math.hypot(x, y, z), X = x / n, Y = y / n, Z = z / n;
  if (Z > 0.1 && (X * X) / 0.2 + ((Y + 0.42) * (Y + 0.42)) / 0.2 < 1) return CREAM; if (Z > 0.3 && Math.abs(X) < 0.1 - Y * 0.09 && Y < 0.35) return CREAM;
  if (Y > 0.4 && Z > -0.3 && (Math.abs(X) < 0.055 || Math.abs(Math.abs(X) - 0.24) < 0.05) && Y < 0.93) return DEEP;
  if (Math.abs(X) > 0.72 && (Math.abs(Y + 0.02) < 0.05 || Math.abs(Y + 0.24) < 0.05) && Z > -0.2) return DEEP; return ORANGE;
};

/** 球拍皮肤：都做成宽 2.76 的横向物件，击球面在 y=0.18。 */
export function makePaddle(skin) {
  const g = new THREE.Group(), mat = candy({ rim: '#ffd0e6', rimK: 1.1 }), P = []; let glow = '#ff7fb0';
  if (skin === 'pingpong') {
    glow = '#ff5a4a'; P.push(part(G.cyl(1.24, 1.24, 0.1, 56), '#ff3b3b', { r: [0.5, 0, 0], p: [-0.12, 0.05, 0], s: [1, 1, 0.62], rough: 0.5 }), part(G.cyl(1.27, 1.27, 0.07, 56), '#ffcf8f', { r: [0.5, 0, 0], p: [-0.12, 0.0, -0.02], s: [1, 1, 0.64] }), part(G.cyl(1.24, 1.24, 0.08, 56), '#241a3a', { r: [0.5, 0, 0], p: [-0.12, -0.06, -0.04], s: [1, 1, 0.62] }), part(G.cap(0.13, 0.5), '#e8a75a', { r: [0, 0, 1.57], p: [1.36, -0.03, 0.02], s: [1, 1, 1.2] }), part(G.cap(0.137, 0.12), '#ff3b3b', { r: [0, 0, 1.57], p: [1.55, -0.03, 0.02], s: [1, 1, 1.2] }));
    for (const x of [-0.45, 0, 0.45]) P.push(part(G.sph(0.09, 14, 8), '#fff4d0', { p: [x - 0.12, 0.02, 0.42], s: [1, 0.55, 1], emit: 0.5 }));
  } else if (skin === 'pan') {
    glow = '#ffb04a'; P.push(part(G.lathe([[0, 0], [0.95, 0], [1.06, 0.03], [1.22, 0.24], [1.28, 0.24], [1.12, -0.05], [0.96, -0.09], [0, -0.09]], 56), '#4a4668', { r: [0.42, 0, 0], p: [-0.15, 0, 0], s: [1, 1, 0.62], rough: 0.25, metal: 0.7 }), part(G.cyl(0.9, 0.9, 0.02, 40), '#2a2742', { r: [0.42, 0, 0], p: [-0.15, 0.03, 0.01], s: [1, 1, 0.6], rough: 0.2, metal: 0.5 }), part(G.sph(0.5, 28, 12), '#fffdf2', { r: [0.42, 0, 0], p: [-0.3, 0.05, 0.02], s: [1, 0.1, 0.62], rough: 0.2 }), part(G.sph(0.22, 24, 14), '#ffc21f', { r: [0.42, 0, 0], p: [-0.25, 0.09, 0.04], s: [1, 0.55, 0.8], rough: 0.12, emit: 0.25 }), part(G.cap(0.1, 0.55), '#ff5a5a', { r: [0, 0, 1.45], p: [1.36, 0.12, 0] }), part(G.cyl(0.07, 0.07, 0.3), '#c9c8e6', { r: [0, 0, 1.4], p: [1.08, 0.08, 0], metal: 0.8, rough: 0.2 }));
  } else if (skin === 'saber') {
    glow = '#8a7bff'; P.push(part(G.cap(0.12, 2.2, 10, 20), '#9a7bff', { r: [0, 0, 1.57], p: [-0.12, 0.05, 0], emit: 2.2 }), part(G.cap(0.055, 2.2, 8, 12), '#ffffff', { r: [0, 0, 1.57], p: [-0.12, 0.05, 0.09], emit: 1.6 }), part(G.cap(0.15, 0.35), '#dfe2f7', { r: [0, 0, 1.57], p: [1.28, 0.05, 0], metal: 0.8, rough: 0.2 }), part(G.tor(0.17, 0.05), GOLD, { r: [0, 1.57, 0], p: [1.05, 0.05, 0], metal: 0.6, rough: 0.2 }));
    for (let i = 0; i < 3; i++) P.push(part(G.sph(0.2, 14, 10), ['#ff8fc0', '#ffd24a', '#7affd0'][i], { p: [1.66, -0.02 - i * 0.05, (i - 1) * 0.1], r: [0, 0, -0.5 - i * 0.4], s: [1.3, 0.3, 0.4], emit: 0.4 }));
  } else { // 粉嫩猫肉垫
    P.push(part(G.cap(0.33, 2.02, 12, 26), '#fff0e4', { r: [0, 0, 1.57], p: [0, -0.14, 0], s: [1, 1, 0.95], rough: 0.45 }), part(G.cap(0.2, 0.62, 10, 20), '#ff7fa6', { r: [0, 0, 1.57], p: [0, -0.24, 0.23], s: [1, 1, 0.55], rough: 0.2, emit: 0.18 }));
    for (const [x, y] of [[-0.98, -0.12], [-0.64, 0.0], [0.64, 0.0], [0.98, -0.12]]) P.push(part(G.sph(0.145, 20, 14), '#ff7fa6', { p: [x, y - 0.08, 0.24], s: [1, 1.12, 0.6], rough: 0.2, emit: 0.18 }));
    for (const x of [-1.05, -0.35, 0.35, 1.05]) P.push(part(G.sph(0.3, 22, 14), '#fff0e4', { p: [x, -0.06, -0.02], s: [1.25, 0.8, 0.9], rough: 0.45 }));
  }
  const m = new THREE.Mesh(build(P), mat); g.add(m);
  const gu = { c: { value: C(glow) }, k: { value: 1 }, t: { value: 0 } }; // 等离子击球面
  const gl = new THREE.Mesh(new THREE.PlaneGeometry(3.9, 1.5), addMat(`uniform vec3 c; uniform float k, t; void main(){ vec2 p = (vUv - .5) * vec2(3.9, 1.5); float x = max(abs(p.x) - 1.28, 0.); float d = length(vec2(x, p.y)); float w = .035 + .012 * sin(p.x * 9. + t * 9.); float core = smoothstep(w, 0., abs(p.y + .06 * p.x * p.x * .3)) * smoothstep(.22, 0., x); float g = exp(-d * d * 9.) * .5; gl_FragColor = vec4((c * (g * .55 + core * 1.1) + vec3(1.) * core * .5) * k, 1.); }`, gu)); gl.position.set(0, 0.2, 0.1); g.add(gl);
  g.userData = { mat, glow: gu, w: 1.38 }; return g;
}

export class Cat {
  constructor() {
    const g = (this.group = new THREE.Group()); this.root = new THREE.Group(); g.add(this.root);
    this.mat = candy({ rim: '#a9c4ff', rimK: 1.15 }); this.head = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body); this.root.add(this.head);
    // —— 头 ——
    const hp = [part(G.sph(0.62, 72, 52), furHead, { s: [1.14, 0.94, 0.98], rough: 0.5 })];
    for (const s of [-1, 1]) { hp.push(part(G.ext(G.ear(0.27, 0.5), 0.12, 0.06), ORANGE, { p: [s * 0.42, 0.42, 0], r: [-0.12, s * 0.22, -s * 0.34], rough: 0.5 }), part(G.ext(G.ear(0.15, 0.32), 0.05, 0.03), PINK, { p: [s * 0.415, 0.455, 0.1], r: [-0.12, s * 0.22, -s * 0.34], rough: 0.5 }), part(G.sph(0.17, 24, 16), CREAM, { p: [s * 0.13, -0.2, 0.545], s: [1.1, 0.85, 0.7], rough: 0.5 }), part(G.sph(0.1, 16, 12), '#ff7f8f', { p: [s * 0.47, -0.17, 0.43], s: [1, 0.6, 0.35], rough: 0.7, emit: 0.12 }));
      for (let i = 0; i < 2; i++) hp.push(part(G.cap(0.011, 0.36, 4, 6), '#fffaf0', { p: [s * 0.6, -0.15 - i * 0.1, 0.42], r: [0, -s * 0.5, s * (1.5 + (i - 0.5) * 0.3)] })); }
    hp.push(part(G.sph(0.062, 16, 12), '#ff6f91', { p: [0, -0.115, 0.665], s: [1.3, 0.85, 0.7], rough: 0.15 }));
    this.headMesh = new THREE.Mesh(build(hp), this.mat); this.head.add(this.headMesh);
    this.eye = eyeMat({ iris: ['#d4ff6a', '#18b487'], slit: 0.42 }); this.eye.uniforms.skin.value.set('#ff9a3d').multiplyScalar(0.9);
    this.eyes = [-1, 1].map((s) => { const e = new THREE.Mesh(G.sph(0.215, 40, 28), this.eye); e.scale.set(1, 1.12, 0.72); e.position.set(s * 0.275, 0.06, 0.45); e.rotation.y = s * 0.25; this.head.add(e); return e; });
    // 开心眯眼 / 张嘴
    const hm = candy(); this.happy = new THREE.Mesh(build([-1, 1].map((s) => part(G.tor(0.15, 0.036, 10, 20, Math.PI), '#3a1420', { p: [s * 0.275, 0.0, 0.615], r: [0, s * 0.3, 0] }))), hm); this.happy.visible = false; this.head.add(this.happy);
    this.mouth = new THREE.Mesh(build([part(G.sph(0.11, 20, 14), '#8a1c3c', { s: [1, 1, 0.4] }), part(G.sph(0.075, 16, 12), '#ff7f9f', { p: [0, -0.045, 0.025], s: [1, 0.7, 0.4] })]), hm); this.mouth.position.set(0, -0.31, 0.6); this.head.add(this.mouth);
    // 头盔
    this.glass = new THREE.Mesh(G.sph(0.92, 40, 28), glassMat('#a8dcff')); this.glass.renderOrder = 6; this.glass.position.y = 0.05; this.head.add(this.glass);
    this.head.position.y = -1.18; this.head.scale.setScalar(0.9);
    // —— 身体（宇航服） ——
    const b = [part(G.cap(0.36, 0.32, 12, 28), SUIT, { p: [0, -2.05, 0], s: [1.08, 1, 0.92], rough: 0.38 }), part(G.tor(0.42, 0.085, 14, 40), GOLD, { p: [0, -1.74, 0.02], r: [1.57, 0, 0], rough: 0.2, metal: 0.4 }), part(G.sph(0.115, 20, 14), LIME, { p: [0, -1.99, 0.35], s: [1, 1, 0.5], emit: 0.9 }), part(G.tor(0.125, 0.03, 10, 24), NAVY, { p: [0, -1.99, 0.345] }), part(G.cap(0.05, 0.26, 6, 10), PINK, { p: [-0.27, -2.02, 0.27], r: [0, -0.5, 0.15] }), part(G.cap(0.05, 0.26, 6, 10), PINK, { p: [0.27, -2.02, 0.27], r: [0, 0.5, -0.15] }), part(G.cap(0.22, 0.24, 8, 16), '#8f8bff', { p: [0, -2.0, -0.34] })];
    for (const s of [-1, 1]) b.push(part(G.cap(0.13, 0.12, 8, 16), SUIT, { p: [s * 0.21, -2.45, 0.05] }), part(G.sph(0.18, 22, 16), PINK, { p: [s * 0.23, -2.58, 0.13], s: [0.95, 0.66, 1.3], rough: 0.3 }));
    this.body.add(new THREE.Mesh(build(b), this.mat));
    // 手臂与手套：举着球拍
    const arm = build([part(G.cap(0.115, 0.62, 8, 16), SUIT, { p: [0, 0.36, 0], rough: 0.38 }), part(G.tor(0.125, 0.035, 8, 20), GOLD, { p: [0, 0.68, 0], r: [1.57, 0, 0], metal: 0.4, rough: 0.2 }), part(G.sph(0.19, 22, 16), ORANGE, { p: [0, 0.84, 0.02], rough: 0.5 }), part(G.sph(0.07, 12, 10), CREAM, { p: [0.0, 0.88, 0.16] })]);
    this.arms = [-1, 1].map((s) => { const a = new THREE.Mesh(arm, this.mat); a.position.set(s * 0.33, -1.88, 0.02); this.root.add(a); return a; });
    // 滑板
    const bs = new THREE.Shape(); bs.absarc(0.78, 0, 0.26, -Math.PI / 2, Math.PI / 2); bs.absarc(-0.78, 0, 0.26, Math.PI / 2, Math.PI * 1.5); this.board = new THREE.Group(); this.board.position.y = -2.82;
    this.board.add(new THREE.Mesh(build([part(G.ext(bs, 0.1, 0.06, 5), LIME, { r: [1.35, 0, 0], rough: 0.22 }), part(G.ext(bs, 0.04, 0.09, 4), NAVY, { r: [1.35, 0, 0], p: [0, -0.09, 0], rough: 0.2 }), ...[-1, 1].flatMap((s) => [part(G.cyl(0.15, 0.2, 0.16), '#ecebff', { p: [s * 0.72, -0.2, 0], metal: 0.6, rough: 0.2 }), part(G.cyl(0.15, 0.15, 0.04), '#8ffcff', { p: [s * 0.72, -0.285, 0], emit: 2 }), part(G.sph(0.07, 12, 8), GOLD, { p: [s * 0.96, 0.02, 0.18], emit: 0.8 })])]), this.mat));
    this.fu = { t: { value: 0 }, k: { value: 1 } }; const fm = addMat(`uniform float t, k; void main(){ float y = 1. - vUv.y, x = (vUv.x - .5) * 2.; float w = mix(.62, .08, y) * (1. + .12 * sin(t * 40. + y * 9.)); float a = smoothstep(w, w * .2, abs(x)) * (1. - y) * smoothstep(0., .06, y); vec3 c = mix(vec3(.55, 1., 1.), vec3(.35, .4, 1.), y); gl_FragColor = vec4(c * a * 1.5 * k, 1.); }`, this.fu);
    for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.85), fm); f.position.set(s * 0.72, -0.7, 0); this.board.add(f); } this.root.add(this.board);
    // 尾巴：每帧重建的小管子
    this.tn = 14; this.tm = 8; const tg = (this.tg = new THREE.BufferGeometry()), N = this.tn * this.tm; tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); tg.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); const tc = new Float32Array(N * 3), ta = new Float32Array(N * 3), id = [];
    for (let i = 0; i < this.tn; i++) for (let j = 0; j < this.tm; j++) { const k = i * this.tm + j, c = C(i > 11 ? CREAM : i % 4 === 3 ? DEEP : ORANGE); tc.set([c.r, c.g, c.b], k * 3); ta.set([0.5, 0, 0], k * 3); if (i < this.tn - 1) { const a = k, b2 = i * this.tm + ((j + 1) % this.tm); id.push(a, a + this.tm, b2, b2, a + this.tm, b2 + this.tm); } }
    tg.setAttribute('color', new THREE.BufferAttribute(tc, 3)); tg.setAttribute('aMat', new THREE.BufferAttribute(ta, 3)); tg.setIndex(id); this.tail = new THREE.Mesh(tg, this.mat); this.tail.frustumCulled = false; this.root.add(this.tail);
    this.look = new THREE.Vector3(0, 1, 1); this.blink = 2; this.mood = 0; this.moodT = 0; this.setPaddle('paw');
  }
  setPaddle(id) { if (this.paddle) { this.root.remove(this.paddle); this.paddle.children.forEach((m) => { m.geometry.dispose(); m.material.dispose(); }); } this.skin = id; this.paddle = makePaddle(id); this.root.add(this.paddle); }
  cheer(t = 1.2) { this.mood = 1; this.moodT = t; }
  oops(t = 1) { this.mood = -1; this.moodT = t; }
  /** x 位置, vx 速度, swing 挥拍, look 目标世界坐标 */
  update(dt, t, { x, vx, swing, target, y, sway = 1 }) {
    const g = this.group; g.position.set(x, y + Math.sin(t * 2.2) * 0.045 * sway, 0.1); const lean = Math.max(-0.4, Math.min(0.4, vx * 0.03));
    this.lean = (this.lean || 0) + (lean - (this.lean || 0)) * Math.min(1, dt * 14); const L = this.lean, sw = Math.sin(Math.min(1, swing) * Math.PI);
    this.board.rotation.z = -L * 0.8 + Math.sin(t * 1.7) * 0.03; this.body.rotation.z = -L * 0.5; this.body.position.x = L * 0.5; this.head.position.x = L * 0.35; this.head.position.y = -1.18 + sw * 0.1 + Math.sin(t * 2.2 + 0.7) * 0.02; this.head.rotation.z = -L * 0.55 + Math.sin(t * 1.1) * 0.03;
    this.paddle.position.y = sw * 0.24; this.paddle.rotation.z = -L * 0.14; this.paddle.rotation.x = -sw * 0.35; this.paddle.userData.glow.t.value = t; this.paddle.userData.glow.k.value = 0.7 + swing * 1.5;
    this.arms.forEach((a, i) => { const s = i ? 1 : -1; a.position.x = s * 0.33 + L * 0.4; const tx = s * 0.88 - a.position.x, ty = -0.34 + this.paddle.position.y - a.position.y; a.rotation.z = -Math.atan2(tx, ty); a.scale.y = Math.hypot(tx, ty) / 0.92; });
    const d = this.tmp || (this.tmp = new THREE.Vector3()); d.set(target.x - x, target.y - (y - 1.2), 2.6).normalize(); this.look.lerp(d, Math.min(1, dt * 12));
    this.head.rotation.y = this.look.x * 0.5; this.head.rotation.x = -this.look.y * 0.3; this.eye.uniforms.look.value.set(this.look.x * 0.62, this.look.y * 0.5, 1); this.eye.uniforms.big.value += ((swing > 0.1 ? 1.5 : 1.12) - this.eye.uniforms.big.value) * Math.min(1, dt * 10);
    this.blink -= dt; if (this.blink < -0.16) this.blink = 1.5 + Math.random() * 3; this.eye.uniforms.lid.value = this.blink < 0 ? Math.sin((-this.blink / 0.16) * Math.PI) : 0;
    this.moodT -= dt; if (this.moodT < 0) this.mood = 0; const hp = this.mood > 0; this.happy.visible = hp; this.eyes.forEach((e) => (e.visible = !hp)); this.eye.uniforms.dizzy.value = this.mood < 0 ? t : 0; const mo = hp ? 1 : this.mood < 0 ? 0.7 : swing > 0.2 ? 0.7 : 0.12; this.mouth.scale.set(0.7 + mo * 0.4, Math.max(0.12, (this.mouth.scale.y || 0) + (mo - this.mouth.scale.y) * Math.min(1, dt * 16)), 1);
    if (hp) this.head.position.y += Math.abs(Math.sin(t * 11)) * 0.07;
    this.fu.t.value = t; this.fu.k.value = 0.8 + Math.min(1, Math.abs(vx) * 0.08);
    this.wag(t, L);
  }
  wag(t, L) {
    const P = this.tg.attributes.position, N = this.tg.attributes.normal, n = this.tn, m = this.tm; let px = 0, py = -2.25, pz = -0.32, a = 0.1 - L;
    for (let i = 0; i < n; i++) { const f = i / (n - 1), w = Math.sin(t * 2.6 - f * 3.2) * 0.2 + 0.23 * Math.sin(f * 3.4 + 0.5); a += w - L * 0.08; const r = 0.1 * (i === n - 1 ? 0.35 : 1 - f * 0.12), c = Math.cos(a), s = Math.sin(a); if (i) { px += (s * 0.1 + 0.055); py += c * 0.075 + 0.01; } for (let j = 0; j < m; j++) { const k = i * m + j, q = (j / m) * Math.PI * 2, u = Math.cos(q), v = Math.sin(q); P.setXYZ(k, px + c * u * r, py - s * u * r, pz + v * r); N.setXYZ(k, c * u, -s * u, v); } }
    P.needsUpdate = N.needsUpdate = true;
  }
}
