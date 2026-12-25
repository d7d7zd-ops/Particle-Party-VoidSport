import * as THREE from 'three';
import { C, addMat, preMat, glsl } from './materials.js';

export const TIER_COL = [null, ['#7df0ff', '#2f8cff', '#e8ffff'], ['#d58bff', '#7a3cff', '#ffe6ff'], ['#ffc93a', '#ff6a2a', '#fffbe0']];
export const HUES = ['#ff5a8a', '#5affc0', '#ffe04a'];
const MAXB = 32, TL = 34;

/** 粒子池：形状 0 圆光 1 星芒 2 彩带 3 小鱼干 4 泡泡 5 烟 */
export class Particles {
  constructor(scene, n = 1300) {
    this.n = n; this.i = 0; this.d = Array.from({ length: n }, () => ({ life: 0 })); const g = (this.g = new THREE.BufferGeometry()); this.P = new Float32Array(n * 3); this.C = new Float32Array(n * 4); this.S = new Float32Array(n * 3);
    g.setAttribute('position', new THREE.BufferAttribute(this.P, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('c', new THREE.BufferAttribute(this.C, 4).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('s', new THREE.BufferAttribute(this.S, 3).setUsage(THREE.DynamicDrawUsage));
    this.u = { px: { value: 1 } }; const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: this.u,
      vertexShader: 'attribute vec4 c; attribute vec3 s; uniform float px; varying vec4 vC; varying vec2 vS; void main(){ vC = c; vS = s.yz; vec4 m = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m; gl_PointSize = s.x * px / -m.z; }',
      fragmentShader: `varying vec4 vC; varying vec2 vS; void main(){ vec2 p = (gl_PointCoord - .5) * 2.; p.y = -p.y; float c = cos(vS.y), s = sin(vS.y); vec2 q = mat2(c, -s, s, c) * p; float r = length(p), a = 0., o = 0.; vec3 col = vC.rgb; float k = vS.x;
        if (k < .5) { a = exp(-r * r * 5.) * smoothstep(1., .7, r); col += a * a * .8; } else if (k < 1.5) { float d = abs(q.x * q.y) * 26. + r * r * 2.2; a = exp(-d * 1.6) * smoothstep(1., .6, r); col += a * .9; } else if (k < 2.5) { float z = .25 + .75 * abs(cos(vS.y * 1.7)); a = step(abs(q.x), .75) * step(abs(q.y), .34 * z); o = a; col *= .55 + .5 * z; }
        else if (k < 3.5) { float b = length((q - vec2(-.14, 0.)) / vec2(.62, .36)); float t = step(.25, q.x) * step(q.x, .82) * step(abs(q.y), (q.x - .2) * .62); a = max(smoothstep(1., .92, b), t); a *= 1. - smoothstep(.09, .06, length(q - vec2(-.45, .08))) * .8; o = a; col *= .9 + .5 * smoothstep(.1, .3, q.y); } else if (k < 4.5) { a = exp(-pow((r - .72) / .1, 2.)) * .8 + smoothstep(.2, .1, length(p - vec2(-.3, .35))) + .1 * step(r, .72); } else { a = exp(-r * r * 3.) * smoothstep(1., .5, r) * .5; o = a * .3; }
        gl_FragColor = vec4(col * a * vC.a, o * vC.a); }` });
    const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 20; scene.add(pts); this.tmp = new THREE.Color();
  }
  add(x, y, o) { const p = this.d[(this.i = (this.i + 1) % this.n)]; Object.assign(p, { x, y, z: 0.4, vx: 0, vy: 0, g: 0, drag: 1.5, life: 0.6, size: 0.3, kind: 0, a: 1, rot: 0, vr: 0, grow: 0, pull: null }, o); p.max = p.life; const c = this.tmp.set(o.color || '#fff'), k = o.k || 1; p.r = c.r * k; p.gg = c.g * k; p.b = c.b * k; }
  burst(x, y, n, o = {}) { const cs = Array.isArray(o.color) ? o.color : [o.color || '#fff']; for (let i = 0; i < n; i++) { const a = o.dir != null ? o.dir + (Math.random() - 0.5) * (o.spread ?? 1) : Math.random() * 6.283, s = (o.speed || 5) * (0.3 + Math.random() * 0.9), j = o.jitter || 0; this.add(x + (Math.random() - 0.5) * j, y + (Math.random() - 0.5) * j, { ...o, color: cs[i % cs.length], vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: (o.life || 0.6) * (0.5 + Math.random() * 0.8), size: (o.size || 0.3) * (0.5 + Math.random() * 0.9), rot: Math.random() * 6, vr: (Math.random() - 0.5) * (o.vr ?? 8) }); } }
  update(dt, scale) {
    this.u.px.value = scale; const { P, C: K, S } = this; let i = 0;
    for (const p of this.d) { if (p.life > 0) { p.life -= dt; const e = Math.exp(-p.drag * dt); p.vx *= e; p.vy = p.vy * e - p.g * dt; if (p.pull) { const dx = p.pull.x - p.x, dy = p.pull.y - p.y, d = Math.hypot(dx, dy) + 0.2; const f = (p.pull.f || 30) / d; p.vx += dx / d * f * dt - dy / d * f * 0.4 * dt; p.vy += dy / d * f * dt + dx / d * f * 0.4 * dt; if (d < 0.5) p.life = 0; } p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; } const f = Math.max(0, p.life / (p.max || 1)), j = i * 3, k = i * 4; P[j] = p.x || 0; P[j + 1] = p.y || 0; P[j + 2] = p.z || 0; S[j] = p.life > 0 ? p.size * (1 + p.grow * (1 - f)) * (p.kind === 0 || p.kind === 1 ? 0.3 + 0.7 * f : 1) : 0; S[j + 1] = p.kind || 0; S[j + 2] = p.rot || 0; K[k] = p.r || 0; K[k + 1] = p.gg || 0; K[k + 2] = p.b || 0; K[k + 3] = (p.a || 0) * Math.min(1, f * 2.5); i++; }
    this.g.attributes.position.needsUpdate = this.g.attributes.c.needsUpdate = this.g.attributes.s.needsUpdate = true;
  }
}

/** 所有弹道尾迹共用一张网格、一次绘制。 */
export class Trails {
  constructor(scene) {
    const N = MAXB * TL * 2; this.P = new Float32Array(N * 3); this.U = new Float32Array(N * 3); this.K = new Float32Array(N * 3); const id = []; for (let b = 0; b < MAXB; b++) for (let i = 0; i < TL - 1; i++) { const k = (b * TL + i) * 2; id.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); }
    const g = (this.g = new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(this.P, 3)); g.setAttribute('u', new THREE.BufferAttribute(this.U, 3)); g.setAttribute('k', new THREE.BufferAttribute(this.K, 3)); g.setIndex(id); this.t = { value: 0 };
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { t: this.t }, vertexShader: 'attribute vec3 u, k; varying vec3 vU, vK; void main(){ vU = u; vK = k; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec3 vU, vK; uniform float t; ${glsl.noise} void main(){ float s = vU.x, w = abs(vU.y), e = vU.z; float n = vn(vec2(s * 9. - t * 7., vU.y * 2. + s * 3.)); float edge = 1. - w; float body = smoothstep(0., .55, edge - s * .35 * n); float core = smoothstep(.55, 1., edge) * (1. - s); vec3 c = vK * body * (1. - s) * (.75 + n * .5) * (.75 + e * .6) + (vK * .5 + .5) * core * (.7 + e * .8); float st = smoothstep(.82, .95, vn(vec2(s * 26. + t * 3., vU.y * 5.))) * (1. - s) * edge; c += (vK + .3) * st * (.6 + e); gl_FragColor = vec4(c, 1.); }` });
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 8; scene.add(mesh); this.slots = Array.from({ length: MAXB }, () => ({ pts: [], w: 0, e: 0, c: new THREE.Color(), on: false }));
  }
  update(dt, t) {
    this.t.value = t; const { P, U, K } = this;
    this.slots.forEach((s, b) => { if (!s.on && s.pts.length) { s.pts.splice(Math.max(0, s.pts.length - 2)); } const n = s.pts.length; for (let i = 0; i < TL; i++) { const p = s.pts[Math.min(i, n - 1)], k = (b * TL + i) * 2 * 3; if (!p || n < 2) { P.fill(0, k, k + 6); continue; } const q = s.pts[Math.min(i + 1, n - 1)], o = s.pts[Math.max(Math.min(i, n - 1) - 1, 0)]; let dx = o[0] - q[0], dy = o[1] - q[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l; const f = Math.min(i / (n - 1), 1), w = s.w * (1 - f * 0.75) * (i >= n ? 0 : 1); for (let j = 0; j < 2; j++) { const g = j ? 1 : -1, m = k + j * 3; P[m] = p[0] - dy * w * g; P[m + 1] = p[1] + dx * w * g; P[m + 2] = 0.12; U[m] = f; U[m + 1] = g; U[m + 2] = s.e; K[m] = s.c.r; K[m + 1] = s.c.g; K[m + 2] = s.c.b; } } });
    this.g.attributes.position.needsUpdate = this.g.attributes.u.needsUpdate = this.g.attributes.k.needsUpdate = true;
  }
}

export class Balls {
  constructor(scene, trails) {
    this.tr = trails; this.list = []; const geo = new THREE.SphereGeometry(1, 32, 22), qg = new THREE.PlaneGeometry(1, 1);
    for (let i = 0; i < MAXB; i++) {
      const u = { a: { value: C('#fff') }, b: { value: C('#fff') }, c: { value: C('#fff') }, tier: { value: 1 }, t: { value: 0 }, bul: { value: 0 }, gh: { value: 1 } };
      const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec3 n, o; void main(){ o = position; n = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
        fragmentShader: `varying vec3 n, o; uniform vec3 a, b, c; uniform float tier, t, bul; ${glsl.noise} void main(){ vec3 N = normalize(n), O = normalize(o); float f = 1. - N.z; float dif = .55 + .45 * dot(N, normalize(vec3(-.45, .65, .6))); vec3 col;
          if (bul > .5) { float s = smoothstep(-.1, .1, sin(atan(O.y, O.x) * 3. + O.z * 5. + t * 6.)); col = mix(vec3(1., .22, .5), vec3(1., .6, .82), s) * dif * 1.1 + vec3(1., .3, .6) * pow(f, 2.) * 1.8; }
          else { float y1 = sin(dot(O, normalize(vec3(.8, .5, .2))) * 24.), y2 = sin(dot(O, normalize(vec3(-.4, .75, .6))) * 24.), y3 = sin(dot(O, normalize(vec3(.1, -.5, .9))) * 24.); float w1 = smoothstep(-.1, .1, sin(O.x * 3.1 + O.y * 2.)), w2 = smoothstep(-.1, .1, sin(O.z * 3.4 - O.y * 2.6)); float y = mix(mix(y1, y2, w1), y3, w2); float th = .5 + .5 * y; col = mix(b * .5, a, smoothstep(.1, .8, th)) * dif * 1.05; col += c * smoothstep(.82, 1., th) * .5 * dif; col += a * pow(f, 2.2) * (1.1 + tier * .5); col += c * (tier - 1.) * .16; if (tier > 2.5) { float n = vn(vec2(atan(O.y, O.x) * 3., O.z * 4. - t * 5.)); col += vec3(1., .4, .08) * n * .6; } }
          col += vec3(1.4) * smoothstep(.16, .1, length(N.xy - vec2(-.36, .42))); gl_FragColor = vec4(col, 1.); }` })); m.visible = false; m.renderOrder = 9;
      const h = new THREE.Mesh(qg, preMat(`uniform vec3 a, b; uniform float tier, t, bul, gh; ${glsl.noise} void main(){ vec2 p = (vUv - .5) * 2.; float r = length(p), an = atan(p.y, p.x); float g = exp(-r * r * 6.) * .75 * smoothstep(1., .75, r); vec3 c = mix(b, a, g) * g; if (tier > 1.5 && bul < .5) { float n = vn(vec2(an * 2.5 + t * 2., r * 5. - t * 7.)) ; float fl = smoothstep(.34 + n * .4 * (tier - 1.) * .5, .2, r) ; c += (tier > 2.5 ? vec3(1., .5, .1) : b) * fl * .5; } float dark = smoothstep(.5, .3, r) * .55; gl_FragColor = vec4(c, dark); }`, u)); h.visible = false; h.renderOrder = 7; h.position.z = -0.05; scene.add(m, h); this.list.push({ m, h, u, id: 0, col: new THREE.Color() });
    }
  }
  update(dt, t, balls) {
    const used = new Set(); const by = new Map(this.list.filter((v) => v.id).map((v) => [v.id, v]));
    for (const b of balls) { let v = by.get(b.id); if (!v) { v = this.list.find((q) => !q.id && !this.tr.slots[this.list.indexOf(q)].pts.length) || this.list.find((q) => !q.id); if (!v) continue; v.id = b.id; const s = this.tr.slots[this.list.indexOf(v)]; s.pts.length = 0; v.m.rotation.set(0, 0, 0); v.sc = 0.2; } used.add(v);
      const i = this.list.indexOf(v), s = this.tr.slots[i], bul = b.kind === 'bullet', c = bul ? ['#ff7ab8', '#ff2a6a', '#fff'] : TIER_COL[b.tier]; v.u.a.value.set(b.hue ? HUES[b.hue - 1] : c[0]); v.u.b.value.set(b.hue ? HUES[b.hue - 1] : c[1]); v.u.c.value.set(c[2]); v.u.tier.value = b.tier; v.u.t.value = t; v.u.bul.value = bul ? 1 : 0; v.sc += (1 - v.sc) * Math.min(1, dt * 14);
      const r = b.r * 1.12 * v.sc * (b.hot ? 1 + 0.08 * Math.sin(t * 40) : 1); v.m.visible = v.h.visible = true; v.m.position.set(b.x, b.y, 0.15); v.m.scale.setScalar(r); v.m.rotation.x -= b.vy * dt * 0.9; v.m.rotation.y += b.vx * dt * 0.9; v.h.position.set(b.x, b.y, 0.05); v.h.scale.setScalar(r * (bul ? 5 : 6 + b.tier * 1.2));
      if (!b.held) { const L = s.pts[0]; if (L && Math.hypot(L[0] - b.x, L[1] - b.y) > 2) s.pts.length = 0; if (!L || Math.hypot(L[0] - b.x, L[1] - b.y) > 0.13) s.pts.unshift([b.x, b.y]); else { L[0] = b.x; L[1] = b.y; } const ml = bul ? 9 : [0, 18, 25, 32][b.tier]; if (s.pts.length > ml) s.pts.length = ml; } else s.pts.length = 0;
      s.on = true; s.w = b.r * (bul ? 0.7 : 0.92) * (b.ignite > 0 ? 1.35 : 1); s.e = b.ignite > 0 ? 1.6 : b.tier * 0.3; s.c.copy(v.u.a.value).lerp(v.u.b.value, 0.35); if (b.hot) s.c.set('#ff4a2a');
    }
    this.list.forEach((v, i) => { if (v.id && !used.has(v)) { v.id = 0; v.m.visible = v.h.visible = false; this.tr.slots[i].on = false; } });
  }
}

/** 冲击环 / 电弧 / 预测虚线 */
export class Rings {
  constructor(scene, n = 14) { this.l = Array.from({ length: n }, () => { const u = { c: { value: C('#fff') }, k: { value: 0 }, w: { value: 0.1 }, st: { value: 0 } }, m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), addMat('uniform vec3 c; uniform float k, w, st; void main(){ vec2 p = (vUv - .5) * 2.; float r = length(p), a = atan(p.y, p.x); float R = .9; float d = (r - R) / w; float g = exp(-d * d) + exp(-pow((r - R * .8) / (w * 2.2), 2.)) * .3; if (st > .5) g *= .45 + .9 * pow(.5 + .5 * sin(a * 12.), 3.); gl_FragColor = vec4((c + g * .3) * g * k * smoothstep(1., .96, r), 1.); }', u)); m.visible = false; m.renderOrder = 12; scene.add(m); return { m, u, t: 0 }; }); this.i = 0; }
  add(x, y, R, color, { life = 0.45, w = 0.09, k = 1.4, star = 0, inward = false } = {}) { const r = this.l[(this.i = (this.i + 1) % this.l.length)]; r.m.visible = true; r.m.position.set(x, y, 0.3); r.u.c.value.set(color); r.R = R; r.t = r.life = life; r.u.w.value = w; r.k = k; r.u.st.value = star; r.inw = inward; }
  update(dt) { for (const r of this.l) if (r.m.visible) { r.t -= dt; if (r.t <= 0) { r.m.visible = false; continue; } const f = 1 - r.t / r.life, e = 1 - Math.pow(1 - f, 3); r.m.scale.setScalar(Math.max(0.01, r.R * 2.2 * (r.inw ? 1 - e : e))); r.u.k.value = r.k * (1 - f) * (1 - f * 0.3); } }
}
export class Arcs {
  constructor(scene) { this.N = 8; this.S = 11; this.P = new Float32Array(this.N * this.S * 6); const id = []; for (let b = 0; b < this.N; b++) for (let i = 0; i < this.S - 1; i++) { const k = (b * this.S + i) * 2; id.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); } this.g = new THREE.BufferGeometry(); this.g.setAttribute('position', new THREE.BufferAttribute(this.P, 3)); this.g.setIndex(id); this.m = new THREE.MeshBasicMaterial({ color: C('#d8a4ff').multiplyScalar(2.4), transparent: true, blending: THREE.AdditiveBlending, depthTest: false, side: THREE.DoubleSide }); const q = new THREE.Mesh(this.g, this.m); q.frustumCulled = false; q.renderOrder = 13; scene.add(q); this.l = []; }
  add(x, y, to) { for (const t of to.slice(0, 6)) this.l.push({ a: [x, y], b: t, t: 0.3 }); if (this.l.length > this.N) this.l.splice(0, this.l.length - this.N); }
  update(dt) { this.P.fill(0); this.l = this.l.filter((a) => (a.t -= dt) > 0); this.l.forEach((a, b) => { const dx = a.b[0] - a.a[0], dy = a.b[1] - a.a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L; for (let i = 0; i < this.S; i++) { const f = i / (this.S - 1), j = i && i < this.S - 1 ? (Math.random() - 0.5) * 0.5 : 0, w = 0.055 * (a.t / 0.3), x = a.a[0] + dx * f + nx * j, y = a.a[1] + dy * f + ny * j, k = (b * this.S + i) * 6; this.P.set([x + nx * w, y + ny * w, 0.4, x - nx * w, y - ny * w, 0.4], k); } }); this.g.attributes.position.needsUpdate = true; }
}
export class Aim {
  constructor(scene, n = 60) { this.n = n; this.P = new Float32Array(n * 3); this.K = new Float32Array(n); const g = (this.g = new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(this.P, 3)); g.setAttribute('k', new THREE.BufferAttribute(this.K, 1)); this.u = { px: { value: 1 }, c: { value: C('#d8fbff') } }; const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: this.u, vertexShader: 'attribute float k; uniform float px; varying float v; void main(){ v = k; vec4 m = modelViewMatrix * vec4(position,1.); gl_Position = projectionMatrix * m; gl_PointSize = (.13 + .17 * k) * px / -m.z; }', fragmentShader: 'uniform vec3 c; varying float v; void main(){ float r = length(gl_PointCoord - .5) * 2.; float a = smoothstep(1., .72, r); gl_FragColor = vec4(c * a * v * 1.3, 1.); }' }); this.m = new THREE.Points(g, m); this.m.frustumCulled = false; this.m.renderOrder = 11; scene.add(this.m); }
  set(pts, t, px) { this.u.px.value = px; if (!pts) { this.m.visible = false; return; } this.m.visible = true; const seg = [0]; for (let i = 1; i < pts.length; i++) seg.push(seg[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const T = seg[seg.length - 1], gap = 0.42; let j = 1, i = 0; for (let d = ((t * 1.6) % 1) * gap + 0.35; i < this.n; d += gap, i++) { if (d > T) { this.K[i] = 0; this.P[i * 3 + 1] = -99; continue; } while (seg[j] < d && j < pts.length - 1) j++; const f = (d - seg[j - 1]) / (seg[j] - seg[j - 1] || 1); this.P[i * 3] = pts[j - 1][0] + (pts[j][0] - pts[j - 1][0]) * f; this.P[i * 3 + 1] = pts[j - 1][1] + (pts[j][1] - pts[j - 1][1]) * f; this.P[i * 3 + 2] = 0.1; this.K[i] = 1 - 0.85 * (d / Math.max(T, 1)); } this.g.attributes.position.needsUpdate = this.g.attributes.k.needsUpdate = true; }
}
