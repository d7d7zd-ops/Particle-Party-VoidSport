import * as THREE from 'three';

const QUAD_VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const pass = (fs, uniforms, defines = {}) => new THREE.ShaderMaterial({ vertexShader: QUAD_VS, fragmentShader: `precision highp float; varying vec2 vUv;\n${fs}`, uniforms, defines, depthTest: false, depthWrite: false, toneMapped: false });

/** 渲染舞台：HDR 场景 → 多级柔光金字塔 → 调色合成。全部自写，专为手机带宽优化。 */
export class Stage {
  constructor(canvas) {
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false, stencil: false }));
    r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.info.autoReset = false;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, 1, 5, 120);
    this.view = { x: 0, y: 0.15, zoom: 1, tilt: 0.17, roll: 0 }; this.goal = { ...this.view };
    this.shake = 0; this.punch = 0; this.flash = 0; this.dark = 0; this.tint = new THREE.Color(1, 1, 1); this.heat = 0;
    this.quality = 2; this.time = 0;
    this.qs = new THREE.Scene(); this.qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null); this.quad.frustumCulled = false; this.qs.add(this.quad);
    const px = () => ({ value: new THREE.Vector2() }), tex = () => ({ value: null });
    this.mDown = pass(`uniform sampler2D t; uniform vec2 px; uniform float first;
      vec3 s(vec2 o){ vec3 c = min(texture2D(t, vUv + o * px).rgb, vec3(12.0)); if (first > .5) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(.95, 2.1, l); c /= 1. + l * .3; } return c; }
      void main(){ vec3 c = s(vec2(0.)) * .25; c += (s(vec2(-1.,-1.)) + s(vec2(1.,-1.)) + s(vec2(-1.,1.)) + s(vec2(1.,1.))) * .125; c += (s(vec2(-2.,0.)) + s(vec2(2.,0.)) + s(vec2(0.,2.)) + s(vec2(0.,-2.))) * .0625; gl_FragColor = vec4(c, 1.); }`, { t: tex(), px: px(), first: { value: 0 } });
    this.mUp = pass(`uniform sampler2D t, u; uniform vec2 px; uniform float k;
      void main(){ vec3 c = texture2D(t, vUv).rgb * 4.; vec2 d = px; c += (texture2D(t, vUv + vec2(d.x,0.)).rgb + texture2D(t, vUv - vec2(d.x,0.)).rgb + texture2D(t, vUv + vec2(0.,d.y)).rgb + texture2D(t, vUv - vec2(0.,d.y)).rgb) * 2.; c += texture2D(t, vUv + d).rgb + texture2D(t, vUv - d).rgb + texture2D(t, vUv + vec2(d.x,-d.y)).rgb + texture2D(t, vUv + vec2(-d.x,d.y)).rgb; gl_FragColor = vec4(texture2D(u, vUv).rgb + c / 16. * k, 1.); }`, { t: tex(), u: tex(), px: px(), k: { value: 0.9 } });
    this.mOut = pass(`uniform sampler2D t, b; uniform float bloom, ca, flash, dark, time, heat; uniform vec3 tint;
      vec3 shoulder(vec3 x){ vec3 k = vec3(.72); return mix(x, k + (1. - k) * (1. - exp(-(x - k) / (1. - k) * .72)), step(k, x)); }
      void main(){ vec2 c = vUv - .5; float r2 = dot(c, c); vec3 col;
        #if Q > 0
        float a = ca * (.4 + r2 * 3.); col = vec3(texture2D(t, vUv + c * a).r, texture2D(t, vUv).g, texture2D(t, vUv - c * a).b);
        #else
        col = texture2D(t, vUv).rgb;
        #endif
        vec3 g = texture2D(b, vUv).rgb; col += g * bloom; col *= tint;
        col += vec3(1., .16, .07) * heat * smoothstep(.12, .5, r2) * .35;
        col *= 1. - smoothstep(.18, .62, r2) * .36; col = mix(col, col * vec3(.34,.3,.5), dark); col *= 1. + flash * 5.; col += vec3(.5, .4, .9) * flash * .4;
        float l = dot(col, vec3(.3,.55,.15)); col = max(mix(vec3(l), col, 1.1), 0.); col = shoulder(col);
        col = pow(col, vec3(1. / 2.2));
        float n = fract(sin(dot(gl_FragCoord.xy + time, vec2(12.9898, 78.233))) * 43758.5453); col += (n - .5) / 170.;
        gl_FragColor = vec4(col, 1.); }`, { t: tex(), b: tex(), bloom: { value: 0.62 }, ca: { value: 0 }, flash: { value: 0 }, dark: { value: 0 }, time: { value: 0 }, heat: { value: 0 }, tint: { value: this.tint } }, { Q: 1 });
    this.W = this.H = 0; this.ray = new THREE.Raycaster(); this.plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  }
  setQuality(q) { this.quality = q; this.mOut.defines.Q = q > 0 ? 1 : 0; this.mOut.needsUpdate = true; this.W = 0; this.resize(); }
  resize() {
    const w = window.innerWidth, h = window.innerHeight; if (!w || !h) return; const pr = Math.min(window.devicePixelRatio || 1, [1.25, 1.75, 2.25][this.quality]);
    if (w === this.W && h === this.H && pr === this.pr) return; this.W = w; this.H = h; this.pr = pr;
    this.renderer.setPixelRatio(pr); this.renderer.setSize(w, h, false); this.camera.aspect = w / h;
    for (const t of [this.rt, ...(this.dn || []), ...(this.up || [])]) t && t.dispose();
    const W = Math.round(w * pr), H = Math.round(h * pr), o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
    this.rt = new THREE.WebGLRenderTarget(W, H, { ...o, depthBuffer: true, samples: [0, 2, 4][this.quality] });
    this.dn = []; this.up = []; let a = W, b = H; const n = this.quality > 0 ? 6 : 5;
    for (let i = 0; i < n; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.dn.push(new THREE.WebGLRenderTarget(a, b, o)); if (i < n - 1) this.up.push(new THREE.WebGLRenderTarget(a, b, o)); }
    this.fit();
  }
  /** 让 10 × 19 的场地在任何宽高比下都完整可见。 */
  fit() { const t = Math.tan((this.camera.fov * Math.PI) / 360), needH = 19.9, needW = 10.9; this.dist = Math.max(needH / 2 / t, needW / 2 / t / this.camera.aspect) * 1.015; this.halfH = this.dist * t; }
  update(dt) {
    this.time += dt; const v = this.view, g = this.goal, k = 1 - Math.exp(-dt * (g.speed || 5)); for (const i of ['x', 'y', 'zoom', 'tilt', 'roll']) v[i] += (g[i] - v[i]) * k;
    this.shake *= Math.exp(-dt * 7); this.punch *= Math.exp(-dt * 9); this.flash *= Math.exp(-dt * 10);
    const s = this.shake, T = this.time, ox = (Math.sin(T * 71) + Math.sin(T * 113)) * 0.11 * s, oy = (Math.cos(T * 83) + Math.sin(T * 97)) * 0.11 * s, d = this.dist / (v.zoom * (1 + this.punch * 0.05));
    const c = this.camera; c.position.set(v.x + ox, v.y + oy - Math.sin(v.tilt) * d, Math.cos(v.tilt) * d); c.up.set(Math.sin(v.roll), Math.cos(v.roll), 0); c.lookAt(v.x + ox * 0.5, v.y + oy * 0.5, 0); c.updateProjectionMatrix(); c.updateMatrixWorld();
  }
  draw(m, target) { this.quad.material = m; this.renderer.setRenderTarget(target); this.renderer.render(this.qs, this.qc); }
  render() {
    const r = this.renderer; r.info.reset(); r.setRenderTarget(this.rt); r.render(this.scene, this.camera);
    const D = this.dn, U = this.up, d = this.mDown.uniforms, u = this.mUp.uniforms; let src = this.rt;
    for (let i = 0; i < D.length; i++) { d.t.value = src.texture; d.px.value.set(1 / src.width, 1 / src.height); d.first.value = i ? 0 : 1; this.draw(this.mDown, D[i]); src = D[i]; }
    for (let i = U.length - 1; i >= 0; i--) { u.t.value = src.texture; u.u.value = D[i].texture; u.px.value.set(1 / src.width, 1 / src.height); this.draw(this.mUp, U[i]); src = U[i]; }
    const o = this.mOut.uniforms; o.t.value = this.rt.texture; o.b.value = src.texture; o.ca.value = 0.0012 + this.shake * 0.005; o.flash.value = this.flash; o.dark.value = this.dark; o.time.value = this.time % 10; o.heat.value = this.heat;
    this.draw(this.mOut, null);
  }
  toWorld(px, py) { this.ray.setFromCamera(new THREE.Vector2((px / this.W) * 2 - 1, 1 - (py / this.H) * 2), this.camera); const o = new THREE.Vector3(); return this.ray.ray.intersectPlane(this.plane, o) || o; }
  toScreen(x, y, z = 0) { const v = new THREE.Vector3(x, y, z).project(this.camera); return [((v.x + 1) / 2) * this.W, ((1 - v.y) / 2) * this.H]; }
}
