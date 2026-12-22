// 形を作る道具：断面をつないで曲面を作り、色・金属感つきで1つにまとめる
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.js';
const V3 = THREE.Vector3;
export const v3 = (x, y, z) => new V3(x, y, z);

// rings: 同じ数の点の輪の並び。閉じた輪としてつなぐ
export function loft(rings, { capA = true, capB = true, closed = true } = {}) {
  const m = rings.length, n = rings[0].length, w = closed ? n + 1 : n, pos = [], uv = [], idx = [];
  let acc = [0]; for (let i = 1; i < m; i++) acc.push(acc[i - 1] + rings[i][0].distanceTo(rings[i - 1][0]) + 1e-6);
  for (let i = 0; i < m; i++) for (let j = 0; j < w; j++) { const p = rings[i][j % n]; pos.push(p.x, p.y, p.z); uv.push(j / (w - 1), acc[i] / acc[m - 1]); }
  for (let i = 0; i < m - 1; i++) for (let j = 0; j < w - 1; j++) { const a = i * w + j, b = a + 1, c = a + w, d = c + 1; idx.push(a, c, b, b, c, d); }
  const cap = (i, flip) => { const c = new V3(); rings[i].forEach(p => c.add(p)); c.divideScalar(n); const o = pos.length / 3; pos.push(c.x, c.y, c.z); uv.push(0.5, i ? 1 : 0); for (let j = 0; j < n; j++) { const p = rings[i][j]; pos.push(p.x, p.y, p.z); uv.push(j / n, i ? 1 : 0); } for (let j = 0; j < n; j++) { const a = o + 1 + j, b = o + 1 + (j + 1) % n; flip ? idx.push(o, b, a) : idx.push(o, a, b); } };
  if (capA) cap(0, false); if (capB) cap(m - 1, true);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  if (closed) { const N = g.attributes.normal; for (let i = 0; i < m; i++) { const a = i * w, b = a + w - 1, x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, y, z) || 1; N.setXYZ(a, x / l, y / l, z / l); N.setXYZ(b, x / l, y / l, z / l); } }
  return fixWinding(g);
}
// 面の表裏を、かたまりの中心から外へそろえる（体積の符号で判定）
function fixWinding(g) {
  const p = g.attributes.position, i = g.index.array, a = new V3(), b = new V3(), c = new V3(), o = new V3(); g.computeBoundingSphere(); o.copy(g.boundingSphere.center); let vol = 0;
  for (let k = 0; k < i.length; k += 3) { a.fromBufferAttribute(p, i[k]).sub(o); b.fromBufferAttribute(p, i[k + 1]).sub(o); c.fromBufferAttribute(p, i[k + 2]).sub(o); vol += a.dot(b.cross(c)); }
  if (vol < 0) { for (let k = 0; k < i.length; k += 3) { const t = i[k]; i[k] = i[k + 1]; i[k + 1] = t; } const N = g.attributes.normal.array; for (let k = 0; k < N.length; k++) N[k] *= -1; }
  return g;
}
export function ring(c, U, V, a, b, n = 2, seg = 16, a2 = a, b2 = b) {
  const out = []; for (let i = 0; i < seg; i++) { const t = i / seg * Math.PI * 2, ct = Math.cos(t), st = Math.sin(t), e = 2 / n, x = Math.sign(ct) * Math.pow(Math.abs(ct), e) * (ct > 0 ? a : a2), y = Math.sign(st) * Math.pow(Math.abs(st), e) * (st > 0 ? b : b2); out.push(new V3(c.x + U.x * x + V.x * y, c.y + U.y * x + V.y * y, c.z + U.z * x + V.z * y)); } return out;
}
// 点をなめらかに通る管。r は数または t の関数。flat でつぶす
export function tube(pts, r, { seg = 10, steps = 0, flat = 1, up = null, n = 2, cap = true, curve = true } = {}) {
  const P = pts.map(p => Array.isArray(p) ? new V3(...p) : p), rf = typeof r === 'function' ? r : () => r; let C;
  if (!curve || P.length === 2) { C = new THREE.CurvePath(); for (let i = 0; i < P.length - 1; i++) C.add(new THREE.LineCurve3(P[i], P[i + 1])); } else C = new THREE.CatmullRomCurve3(P, false, 'centripetal');
  steps = steps || (P.length === 2 ? 1 : P.length * 5); const rings = []; let U = null;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, c = C.getPointAt(t), T = C.getTangentAt(Math.min(0.9999, Math.max(0.0001, t))).normalize();
    if (up) U = new V3().crossVectors(up, T).normalize(); else if (!U) { U = new V3(0, 1, 0); if (Math.abs(T.y) > 0.9) U.set(1, 0, 0); U.cross(T).normalize(); } else U.addScaledVector(T, -U.dot(T)).normalize();
    const W = new V3().crossVectors(T, U); rings.push(ring(c, U, W, rf(t), rf(t) * flat, n, seg));
  }
  return loft(rings, { capA: cap, capB: cap });
}
// 厚みのある曲面板 f(u,v) → V3
export function shell(f, nu, nv, th) {
  const F = [], pos = [], uv = [], idx = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) F.push(f(i / nu, j / nv));
  const w = nv + 1, nm = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const a = F[Math.max(0, i - 1) * w + j], b = F[Math.min(nu, i + 1) * w + j], c = F[i * w + Math.max(0, j - 1)], d = F[i * w + Math.min(nv, j + 1)]; nm.push(new V3().subVectors(b, a).cross(new V3().subVectors(d, c)).normalize()); }
  const N = []; for (const s of [0, 1]) for (let k = 0; k < F.length; k++) { const p = F[k], q = nm[k]; pos.push(p.x - q.x * th * s, p.y - q.y * th * s, p.z - q.z * th * s); N.push(q.x * (1 - 2 * s), q.y * (1 - 2 * s), q.z * (1 - 2 * s)); uv.push((k / w | 0) / nu, (k % w) / nv); }
  const o = F.length; for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * w + j, b = a + 1, c = a + w, d = c + 1; idx.push(a, c, b, b, c, d, o + a, o + b, o + c, o + b, o + d, o + c); }
  const rim = [];for (let i = 0; i < nu; i++) rim.push([i * w, (i + 1) * w, 0], [(i + 1) * w + nv, i * w + nv, 0]); for (let j = 0; j < nv; j++) rim.push([j + 1, j, 0], [nu * w + j, nu * w + j + 1, 0]);
  for (const [a, b] of rim) { const k = pos.length / 3, p = F[a], q = F[b], e = new V3().subVectors(q, p).cross(nm[a]).normalize(); for (const [i, s] of [[a, 0], [b, 0], [a, 1], [b, 1]]) { const r = F[i], m = nm[i]; pos.push(r.x - m.x * th * s, r.y - m.y * th * s, r.z - m.z * th * s); N.push(e.x, e.y, e.z); uv.push((i / w | 0) / nu, (i % w) / nv); } idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
// (z,y) の輪かくを x 方向に押し出した部品
export function plate(pts, x0, x1, bevel = 0.004, smoothPts = true, holes = []) {
  const mk = p => { if (!smoothPts) return p.map(q => new THREE.Vector2(q[0], q[1])); const c = new THREE.CatmullRomCurve3(p.map(q => new V3(q[0], q[1], 0)), true, 'centripetal'); return c.getPoints(p.length * 5).slice(0, -1).map(q => new THREE.Vector2(q.x, q.y)); };
  const s = new THREE.Shape(mk(pts)); for (const h of holes) s.holes.push(new THREE.Path(mk(h)));
  const d = Math.abs(x1 - x0) - 2 * bevel, g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.0005, d), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 8 });
  g.translate(0, 0, Math.min(x0, x1) + bevel); // 形は (z,y)、押し出しは x へ
  const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { p.setXYZ(i, p.getZ(i), p.getY(i), p.getX(i)); n.setXYZ(i, n.getZ(i), n.getY(i), n.getX(i)); }
  const ix = [...Array(p.count).keys()]; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } g.setIndex(ix); return g;
}
export function cyl(a, b, r, seg = 12, r2 = r) { return tube([a, b], t => r + (r2 - r) * t, { seg }); }
export function ball(c, r, sx = 1, sy = 1, sz = 1, seg = 12) { const g = new THREE.SphereGeometry(r, seg, Math.ceil(seg * 0.7)); g.scale(sx, sy, sz); g.translate(...c); return g; }
export function boxy(c, s, r = 0.008) { return plate([[c[2] - s[2] / 2, c[1] - s[1] / 2], [c[2] + s[2] / 2, c[1] - s[1] / 2], [c[2] + s[2] / 2, c[1] + s[1] / 2], [c[2] - s[2] / 2, c[1] + s[1] / 2]], c[0] - s[0] / 2, c[0] + s[0] / 2, Math.min(r, s[0] * 0.4, s[1] * 0.4, s[2] * 0.4), false); }

const _c = new THREE.Color(), _v = new V3(), _m3 = new THREE.Matrix3();
export class Builder {
  constructor(skin = false) { this.p = []; this.n = []; this.u = []; this.c = []; this.mr = []; this.i = []; this.skin = skin; this.si = []; this.sw = []; }
  // uv: [x,y,w,h]（アトラス上の場所、省略時は白）  bone: 番号 または (x,y,z)=>[[番号,重み],...]
  add(g, { color = 0xffffff, m = 0, r = 0.6, uv = null, flipU = false, mirror = false, mat = null, bone = 0, shade = null } = {}) {
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv; _c.set(color); if (mat) _m3.getNormalMatrix(mat);
    for (const sx of mirror ? [1, -1] : [1]) {
      const o = this.p.length / 3, neg = (sx < 0) !== (mat ? mat.determinant() < 0 : false);
      for (let k = 0; k < P.count; k++) {
        _v.fromBufferAttribute(P, k); if (mat) _v.applyMatrix4(mat); _v.x *= sx; this.p.push(_v.x, _v.y, _v.z); const sh = shade ? shade(_v.x, _v.y, _v.z) : 1;
        if (this.skin) { const w = typeof bone === 'function' ? bone(_v.x, _v.y, _v.z) : [[sx < 0 && bone.length ? bone[1] : (bone.length ? bone[0] : bone), 1]]; for (let q = 0; q < 4; q++) { this.si.push(w[q] ? w[q][0] : 0); this.sw.push(w[q] ? w[q][1] : 0); } }
        _v.fromBufferAttribute(N, k); if (mat) _v.applyMatrix3(_m3).normalize(); this.n.push(_v.x * sx, _v.y, _v.z);
        if (uv && U) { let a = U.getX(k); if (flipU ? sx > 0 : sx < 0) if (flipU !== null) a = 1 - a; this.u.push(uv[0] + a * uv[2], uv[1] + U.getY(k) * uv[3]); } else this.u.push(0.999, 0.001);
        this.c.push(_c.r * sh, _c.g * sh, _c.b * sh); this.mr.push(m, r);
      }
      const I = g.index ? g.index.array : [...Array(P.count).keys()]; for (let k = 0; k < I.length; k += 3) neg ? this.i.push(o + I[k + 1], o + I[k], o + I[k + 2]) : this.i.push(o + I[k], o + I[k + 1], o + I[k + 2]);
    }
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n); g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('uv', f(this.u, 2)); g.setAttribute('color', f(this.c, 3)); g.setAttribute('aMR', f(this.mr, 2));
    if (this.skin) { g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4)); g.setAttribute('skinWeight', f(this.sw, 4)); } g.setIndex(this.i); g.computeBoundingSphere(); return g;
  }
}
// 頂点ごとに 色・金属感・ざらつき を持つ材質（部品をまとめて1回で描くため）
export function partMaterial(map, opt = {}) {
  const m = new THREE.MeshStandardMaterial({ map, vertexColors: true, metalness: 1, roughness: 1, envMapIntensity: opt.env ?? 1, ...opt.std });
  m.userData.dirt = { value: 0 }; m.userData.fade = { value: 1 }; m.userData.dirtC = opt.dirtC || { value: new THREE.Color(0.17, 0.1, 0.055) };
  m.onBeforeCompile = s => {
    s.uniforms.uDirt = m.userData.dirt; s.uniforms.uFade = m.userData.fade; s.uniforms.uDirtC = m.userData.dirtC;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aMR; varying vec2 vMR; varying vec3 vOP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMR=aMR; vOP=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec2 vMR; varying vec3 vOP; uniform float uDirt,uFade; uniform vec3 uDirtC;
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float dirtA;`)
      // カメラのすぐ前に来たバイクは、点々にすけさせる
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif(uFade<.99&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>uFade) discard;')
      .replace('#include <color_fragment>', `#include <color_fragment>
{ float q=n3(vOP*9.)*.55+n3(vOP*31.)*.45; float lo=${opt.dirtLow || 'smoothstep(1.05,.25,vOP.y)'}; dirtA=clamp(smoothstep(.72-uDirt*lo*.62,.86-uDirt*lo*.4,q)*uDirt*1.1,0.,.93); diffuseColor.rgb=mix(diffuseColor.rgb,uDirtC*(.7+.6*q),dirtA); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(vMR.y,.96,dirtA);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMR.x*(1.-dirtA);');
  };
  m.customProgramCacheKey = () => 'part' + (opt.dirtLow || ''); return m;
}
