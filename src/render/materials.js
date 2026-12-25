import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const C = (h) => new THREE.Color(h);
export const glsl = {
  noise: `float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }`,
};

/** 摄影棚环境光：几块彩色柔光箱，给所有“糖果树脂”材质提供高级反射。 */
export function makeEnv(renderer) {
  const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', fragmentShader: 'varying vec3 d; void main(){ vec3 c = mix(vec3(.1,.07,.34), vec3(.2,.24,.75), smoothstep(-.6,.7,d.y)); c = mix(c, vec3(.75,.25,.5), smoothstep(.2,-.9,d.y)*.55); gl_FragColor = vec4(c, 1.); }' })));
  const box = (x, y, z, w, h, c, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: C(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  box(-7, 9, 6, 8, 5, '#fff2dc', 9); box(9, 3, 5, 3, 9, '#ff9ac4', 5); box(-10, -2, 4, 2.5, 8, '#7ad8ff', 5); box(0, -9, 5, 9, 3, '#9a7bff', 3); box(2, 10, -4, 9, 4, '#ffffff', 4);
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, 0.03).texture; p.dispose(); return t;
}

/** 糖果树脂材质：颜色/粗糙度/自发光/金属度全部走顶点属性，一个部件多的角色也只要 1 次 draw call。 */
let candyId = 0;
export function candy({ rim = '#9fb4ff', rimK = 1, opacity = 1 } = {}) {
  const u = { uFlash: { value: new THREE.Color(0, 0, 0) }, uRim: { value: C(rim).multiplyScalar(rimK) }, uFreeze: { value: 0 } };
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: opacity < 1, opacity });
  m.userData.u = u; m.userData.id = candyId++;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = 'attribute vec3 aMat; varying vec3 vMat;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vMat = aMat;');
    s.fragmentShader = 'varying vec3 vMat; uniform vec3 uFlash, uRim; uniform float uFreeze;\n' + s.fragmentShader
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vMat.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMat.z;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vColor.rgb * vMat.y;')
      .replace('#include <opaque_fragment>', `float nv = saturate(dot(normal, normalize(vViewPosition))); float rf = pow(1. - nv, 2.8); outgoingLight += uRim * rf * (.35 + .65 * saturate(normal.y * .6 + .5)) * .8; outgoingLight += vColor.rgb * pow(1. - nv, 1.5) * .12; outgoingLight = mix(outgoingLight, vec3(.45, .3, 1.) * (.4 + rf * 1.6 + dot(outgoingLight, vec3(.33))), uFreeze * .55); outgoingLight += uFlash;\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'candy'; return m;
}

const M4 = new THREE.Matrix4(), QQ = new THREE.Quaternion(), EE = new THREE.Euler(), V1 = new THREE.Vector3(), V2 = new THREE.Vector3();
/** 部件：geometry + 颜色（可为函数 (x,y,z)=>hex）+ 变换。 */
export const part = (g, c, { p = [0, 0, 0], r = [0, 0, 0], s = 1, rough = 0.32, emit = 0, metal = 0 } = {}) => ({ g, c, p, r, s, rough, emit, metal });
export function build(parts) {
  const cache = new Map(), col = (h) => { let c = cache.get(h); if (!c) cache.set(h, (c = C(h))); return c; };
  return mergeGeometries(parts.map(({ g, c, p, r, s, rough, emit, metal }) => {
    g = g.index ? g.toNonIndexed() : g.clone(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    const P = g.attributes.position, n = P.count, cc = new Float32Array(n * 3), mm = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const q = col(typeof c === 'function' ? c(P.getX(i), P.getY(i), P.getZ(i)) : c); cc[i * 3] = q.r; cc[i * 3 + 1] = q.g; cc[i * 3 + 2] = q.b; mm[i * 3] = rough; mm[i * 3 + 1] = emit; mm[i * 3 + 2] = metal; }
    g.setAttribute('color', new THREE.BufferAttribute(cc, 3)); g.setAttribute('aMat', new THREE.BufferAttribute(mm, 3));
    g.applyMatrix4(M4.compose(V1.set(...p), QQ.setFromEuler(EE.set(...r)), Array.isArray(s) ? V2.set(...s) : V2.setScalar(s))); return g;
  }));
}
export const G = {
  sph: (r = 1, a = 32, b = 22) => new THREE.SphereGeometry(r, a, b), cap: (r, l, a = 8, b = 18) => new THREE.CapsuleGeometry(r, l, a, b), cyl: (a, b, h, n = 28) => new THREE.CylinderGeometry(a, b, h, n), tor: (R, r, a = 14, b = 40, arc = Math.PI * 2) => new THREE.TorusGeometry(R, r, a, b, arc), cone: (r, h, n = 18) => new THREE.ConeGeometry(r, h, n),
  lathe: (pts, n = 36) => new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(...p)), n),
  tube: (pts, r, n = 24, m = 10) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), n, r, m),
  ear: (w, h) => { const s = new THREE.Shape(); s.moveTo(-w, 0); s.quadraticCurveTo(-w * 0.75, h * 0.8, -w * 0.12, h); s.quadraticCurveTo(0, h * 1.07, w * 0.12, h); s.quadraticCurveTo(w * 0.75, h * 0.8, w, 0); s.quadraticCurveTo(0, -h * 0.25, -w, 0); return s; },
  ext: (shape, d, b = 0.05, seg = 4) => { const g = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: seg, curveSegments: 12 }); g.translate(0, 0, -d / 2); return g; },
};

/** 眼睛：瞳孔/虹膜/眼睑/高光全在 shader 里算，任意分辨率都锐利，且能盯着球转。 */
export function eyeMat({ iris = ['#c8ff5a', '#1fa86a'], slit = 0.5, cat = true, white = '#ffffff' } = {}) {
  return new THREE.ShaderMaterial({ uniforms: { look: { value: new THREE.Vector3(0, 0, 1) }, a: { value: C(iris[0]) }, b: { value: C(iris[1]) }, w: { value: C(white) }, slit: { value: slit }, lid: { value: 0 }, big: { value: 1 }, cat: { value: cat ? 1 : 0 }, skin: { value: C('#ffb35c') }, dizzy: { value: 0 }, angry: { value: 0 } },
    vertexShader: 'varying vec3 o, n; void main(){ o = normalize(position); n = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 o, n; uniform vec3 look, a, b, w, skin; uniform float slit, lid, big, cat, dizzy, angry;
    void main(){ vec3 O = normalize(o), L = normalize(look); vec3 X = normalize(cross(vec3(0,1,0), L)), Y = cross(L, X); vec2 e = vec2(dot(O, X), dot(O, Y)); if (dot(O, L) < 0.) e = normalize(e); float r = length(e);
      vec3 c; float px = fwidth(r) + .004;
      if (cat > .5) { float R = .93; vec3 ir = mix(a, b, smoothstep(-.7, .75, e.y)); ir *= .85 + .3 * vec3(smoothstep(.1, .8, abs(sin(atan(e.y, e.x) * 14.))) * smoothstep(.3, .8, r)); ir += a * .5 * smoothstep(.0, -.8, e.y); c = mix(ir, vec3(.03, .015, .07), smoothstep(R - .12, R, r)); float pr = length(e / vec2(slit * big, .7 * mix(1., big, .4))); c = mix(vec3(.015, .008, .04), c, smoothstep(1. - px * 2., 1. + px * 2., pr)); }
      else { c = w * (.82 + .18 * O.y); float pr = r / (.52 * big); c = mix(vec3(.05, .02, .12), c, smoothstep(1. - px * 2., 1. + px * 2., pr)); }
      if (dizzy > .5) { float an = atan(e.y, e.x); c = mix(vec3(.08, .03, .2), vec3(1.), smoothstep(-.25, .25, sin(r * 16. - an + dizzy * 6.))); }
      float h1 = smoothstep(.21, .17, length(n.xy - vec2(-.3, .42))), h2 = smoothstep(.1, .07, length(n.xy - vec2(.3, -.3))); if (dizzy < .5) c += vec3(1.5) * h1 + vec3(.8) * h2;
      float ly = O.y + angry * O.x * .6; float up = mix(1.2, -.2, lid), dn = mix(-1.2, -.2, lid); float cl = max(smoothstep(up - .02, up + .02, ly), 1. - smoothstep(dn - .02, dn + .02, ly)); c = mix(c, skin * (.65 + .35 * n.y), cl); c = mix(c, vec3(.08,.03,.1), cl * smoothstep(.09, .03, min(abs(ly - up), abs(ly - dn))));
      gl_FragColor = vec4(c * .95, 1.); }` });
}
export function glassMat(c1 = '#8fd8ff', k = 1) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { c: { value: C(c1) }, k: { value: k } },
    vertexShader: 'varying vec3 n, v; void main(){ vec4 m = modelViewMatrix * vec4(position, 1.); n = normalize(normalMatrix * normal); v = normalize(-m.xyz); gl_Position = projectionMatrix * m; }',
    fragmentShader: `varying vec3 n, v; uniform vec3 c; uniform float k; void main(){ vec3 N = normalize(n); float f = pow(1. - abs(dot(N, v)), 3.); float arc = smoothstep(.06, .0, abs(length(N.xy - vec2(.1, -.12)) - .92)) * smoothstep(-.2, .7, dot(normalize(N.xy), normalize(vec2(-.7, .75)))); float win = smoothstep(.13, .1, length((N.xy - vec2(-.5, .55)) * mat2(.77,.63,-.63,.77) * vec2(1., 2.1))); vec3 col = c * f * 1.25 + vec3(1.) * (arc * .45 + win * .85); gl_FragColor = vec4(col * k, clamp(f * .45 + win * .5, 0., 1.)); }` });
}
export const addMat = (fs, uniforms, vs) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms, vertexShader: vs || 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec2 vUv;\n${fs}` });
export const preMat = (fs, uniforms) => { const m = addMat(fs, uniforms); m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; return m; };
