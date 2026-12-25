import * as THREE from 'three';
const C = (h) => new THREE.Color(h);
// 每章一套糖果太空配色：底 / 雾1 / 雾2 / 高光 / 网格 / 星球
export const PALETTES = [
  { base: '#0b0a3a', a: '#2b2aa8', b: '#ff6f9c', c: '#ffd27a', grid: '#7d8cff', p1: ['#ff9ab8', '#ff6f91', '#ffe0b0'], p2: ['#b8f23c', '#4fc47a', '#e9ffb0'] },
  { base: '#231063', a: '#6a2bbd', b: '#ff7fd0', c: '#fff0b8', grid: '#d59bff', p1: ['#ffe38a', '#ffb648', '#fff6cf'], p2: ['#c79bff', '#7a4ff0', '#ffd0f0'] },
  { base: '#062052', a: '#0b5fa8', b: '#25d8c8', c: '#ffa860', grid: '#5fd4ff', p1: ['#ff9d4d', '#ff6a3a', '#ffe0a8'], p2: ['#56c8ff', '#2a6df0', '#c8fbff'] },
  { base: '#160a45', a: '#3d3cd6', b: '#ff5fae', c: '#7affd8', grid: '#9fa8ff', p1: ['#8affda', '#2fc6c0', '#f0fff8'], p2: ['#ff8ad0', '#c94bff', '#ffe08a'] },
  { base: '#26105e', a: '#7a1f8a', b: '#ff5a4a', c: '#ffcf5a', grid: '#ff9ab0', p1: ['#ff7a5a', '#d92f5a', '#ffd98a'], p2: ['#6fa8ff', '#5a4bff', '#e0d0ff'] },
];
const NOISE = `
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 6; i++) { s += a * vn(p); p = mat2(1.6,1.2,-1.2,1.6) * p + 7.3; a *= .5; } return s; }`;

export class Background {
  constructor(stage) {
    this.stage = stage; this.group = new THREE.Group(); stage.scene.add(this.group);
    // 星云只烘焙一次，运行时只做一次贴图采样 —— 手机上几乎零成本
    this.bake = new THREE.WebGLRenderTarget(1024, 1024, { minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, wrapS: THREE.MirroredRepeatWrapping, wrapT: THREE.MirroredRepeatWrapping, depthBuffer: false, type: THREE.HalfFloatType });
    this.mBake = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { base: { value: C(0) }, a: { value: C(0) }, b: { value: C(0) }, c: { value: C(0) }, seed: { value: 0 } }, vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.,1.); }`,
      fragmentShader: `varying vec2 vUv; uniform vec3 base,a,b,c; uniform float seed; ${NOISE}
      vec3 stars(vec2 p, float dens, float sz){ vec2 g = p * dens, i = floor(g), f = fract(g) - .5; float h = h21(i + seed); vec2 o = vec2(h21(i + 3.1), h21(i + 9.7)) - .5; float d = length(f - o * .7); float m = step(.84, h) * smoothstep(sz * (.4 + h), 0., d); return m * mix(vec3(1.), mix(b, c, h21(i + 1.7)) * 1.4, .55); }
      void main(){ vec2 p = vUv * 2.3 + seed * 13.7; vec2 q = vec2(fbm(p), fbm(p + 5.2)); vec2 r = vec2(fbm(p + 2.4 * q + vec2(1.7, 9.2)), fbm(p + 2.4 * q + vec2(8.3, 2.8))); float f = fbm(p + 2.2 * r);
        f = smoothstep(.25, .75, f); vec3 col = base * (.75 + .7 * f); col = mix(col, a, smoothstep(.3, 1., f) * .8); float ribbon = smoothstep(.42, .72, r.x) * smoothstep(.2, .8, f); col = mix(col, b * .5 + a * .12, ribbon * .5) + b * ribbon * .1; float hi = smoothstep(.52, .8, r.y) * smoothstep(.45, .7, q.x); col += c * hi * .17; col *= .62 + .6 * smoothstep(.25, .7, fbm(p * .6 + 3.));
        col += stars(vUv, 44., .1) * .5 + stars(vUv + .37, 17., .055) * 1.1 + stars(vUv + .71, 80., .12) * .22; gl_FragColor = vec4(col, 1.); }` });
    this.holes = Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, 1)); this.waves = Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, -1, 0));
    this.mat = new THREE.ShaderMaterial({ depthWrite: false, depthTest: false, uniforms: { t: { value: this.bake.texture }, H: { value: this.holes }, S: { value: this.waves }, time: { value: 0 }, grid: { value: C('#fff') }, show: { value: 1 }, par: { value: new THREE.Vector2() }, rev: { value: 0 } },
      vertexShader: `varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `precision highp float; varying vec2 p; uniform sampler2D t; uniform vec4 H[6], S[6]; uniform float time, show, rev; uniform vec3 grid; uniform vec2 par;
      float ln(float x, float w){ float d = abs(fract(x - .5) - .5), a = fwidth(x); return 1. - smoothstep(w * .5, w * .5 + a * 1.4, d); }
      void main(){ vec2 q = p, g = p; float near = 0., pit = 0.;
        for (int i = 0; i < 6; i++) { vec4 h = H[i]; if (h.w <= .0 || h.z == 0.) continue; vec2 d = p - h.xy; float l = length(d) + .001, k = h.z * h.w * h.w * .13 / (l * l + h.w * h.w * .06) * smoothstep(h.w * 1.9, 0., l); vec2 n = d / l; q += n * k * 1.1 * l * .6; float s = sin(k * .8), c = cos(k * .8); vec2 dd = mat2(c, s, -s, c) * d; g = g - d + dd * (1. + k * .7); near += smoothstep(h.w * 1.35, h.w * .2, l) * step(0., h.z); pit += smoothstep(h.w * 1.1, 0., l) * max(h.z, 0.); }
        for (int i = 0; i < 6; i++) { vec4 s = S[i]; if (s.z < 0.) continue; vec2 d = p - s.xy; float l = length(d) + .001, w = (l - s.z) / .55, a = exp(-w * w) * s.w; g += d / l * a * .55; q += d / l * a * .8; near += a * .8; }
        vec3 col = texture2D(t, q * .042 + .5 + par).rgb; float inside = smoothstep(5.05, 4.95, abs(p.x)) * smoothstep(8.25, 8.1, p.y);
        float fade = smoothstep(-9.2, -6., p.y); float m = max(ln(g.x, .028), ln(g.y - .2, .028)); float pulse = .75 + .25 * sin(time * .8 + p.y * .4);
        col *= mix(.96, .8, inside * show); col *= 1. - pit * .45; col += grid * m * inside * fade * show * (.05 * pulse + .34 * min(near, 1.4)); col += grid * inside * show * .014;
        gl_FragColor = vec4(col, 1.); }` });
    const bg = new THREE.Mesh(new THREE.PlaneGeometry(90, 70), this.mat); bg.position.z = -2.2; bg.renderOrder = -10; bg.frustumCulled = false; this.group.add(bg);
    this.planets = []; for (let i = 0; i < 2; i++) this.planets.push(this.planet());
    this.motes();
  }
  planet() {
    const g = new THREE.Group(), u = { a: { value: C(0) }, b: { value: C(0) }, c: { value: C(0) }, time: { value: 0 }, ring: { value: 0 }, dim: { value: 0.6 } };
    const m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: `varying vec3 n, o; void main(){ n = normalize(mat3(modelViewMatrix) * normal); o = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `varying vec3 n, o; uniform vec3 a, b, c; uniform float time, dim; ${NOISE} void main(){ float lo = atan(o.z, o.x) + time * .05; float w = fbm(vec2(cos(lo), sin(lo)) * 1.6 + o.y * 3.) * 1.3; float s = sin(o.y * 9. + w * 4.5); vec3 col = mix(a, b, smoothstep(-.35, .35, s)); col = mix(col, c, smoothstep(.75, .95, sin(o.y * 23. + w * 7.)) * .7); vec3 N = normalize(n); float l = clamp(dot(N, normalize(vec3(-.55, .65, .5))) * .75 + .32, 0., 1.); col *= mix(vec3(.13, .08, .36), vec3(1.05), l); float f = pow(1. - N.z, 2.6); col += mix(a, vec3(.5, .6, 1.), .4) * f * (.35 + l); gl_FragColor = vec4(col * dim, 1.); }` });
    const s = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), m); g.add(s);
    const rm = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: `varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`, fragmentShader: `varying vec2 p; uniform vec3 a, c; uniform float ring, dim; ${NOISE} void main(){ float r = length(p); float b = vn(vec2(r * 16., 2.)) * .7 + vn(vec2(r * 47., 5.)) * .4; float al = smoothstep(1.35, 1.45, r) * smoothstep(2.2, 2.05, r) * (.2 + b) * ring; gl_FragColor = vec4(mix(a, c, b) * dim, al * (.3 + dim)); }` });
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6), rm); ring.rotation.set(-1.18, 0.28, 0); g.add(ring); g.userData = { u, s }; this.group.add(g); return g;
  }
  motes() { // 漂浮星尘
    const n = 110, pos = new Float32Array(n * 3), k = new Float32Array(n); for (let i = 0; i < n; i++) { pos[i * 3] = (Math.random() - 0.5) * 24; pos[i * 3 + 1] = (Math.random() - 0.5) * 26; pos[i * 3 + 2] = -1.5 + Math.random() * 5; k[i] = Math.random(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('k', new THREE.BufferAttribute(k, 1));
    this.mMote = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { time: { value: 0 }, px: { value: 1 }, c: { value: C('#fff') } }, vertexShader: `attribute float k; uniform float time, px; varying float a; void main(){ vec3 p = position; p.y = mod(p.y + 13. + time * (.12 + k * .25), 26.) - 13.; p.x += sin(time * .3 + k * 40.) * .4; vec4 m = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * m; gl_PointSize = px * (2. + 5. * k * k); a = (.35 + .65 * sin(time * (1. + k * 2.) + k * 60.)) * .5; }`, fragmentShader: `uniform vec3 c; varying float a; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(c, max(a, 0.) * smoothstep(.5, 0., d) * .7); }` });
    const m = new THREE.Points(g, this.mMote); m.frustumCulled = false; m.renderOrder = 5; this.group.add(m);
  }
  setChapter(i) {
    if (this.chapter === i) return; this.chapter = i; const p = PALETTES[i], u = this.mBake.uniforms; for (const k of ['base', 'a', 'b', 'c']) u[k].value.set(p[k]); u.seed.value = i * 1.37 + 0.6; this.stage.draw(this.mBake, this.bake); this.stage.renderer.setRenderTarget(null);
    this.mat.uniforms.grid.value.set(p.grid); this.mMote.uniforms.c.value.set(p.c);
    const L = [[-6.9, 7.2, -9, 2.5, 1], [7.4, -5.2, -12, 1.9, 0]], F = i % 2 ? -1 : 1;
    this.planets.forEach((g, j) => { const [x, y, z, s, r] = L[j]; g.position.set(x * F, y, z); g.scale.setScalar(s); const c = j ? p.p2 : p.p1, U = g.userData.u; U.a.value.set(c[0]); U.b.value.set(c[1]); U.c.value.set(c[2]); U.ring.value = r; g.rotation.z = 0.35 * F; });
  }
  update(t, holes, waves, show, view) {
    const u = this.mat.uniforms; u.time.value = t; u.show.value = show; this.mMote.uniforms.time.value = t; this.mMote.uniforms.px.value = this.stage.pr; u.par.value.set(view.x * 0.004 + Math.sin(t * 0.03) * 0.015, view.y * 0.004 + t * 0.0006);
    for (let i = 0; i < 6; i++) { const h = holes[i], s = waves[i]; if (h) this.holes[i].set(h.x, h.y, h.k, h.ring); else this.holes[i].set(0, 0, 0, 0); if (s) this.waves[i].set(s.x, s.y, s.R, s.a); else this.waves[i].z = -1; }
    for (const g of this.planets) { g.userData.u.time.value = t; g.userData.u.dim.value = 0.68 - show * 0.4; }
  }
}
