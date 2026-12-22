// 乗り手：1枚のスキンメッシュ。関節の位置から骨を決めるので、乗る姿勢も転倒も同じしくみで動く
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.js';
import { Builder, loft, ring, tube, shell, v3, ball, partMaterial } from './geo.js?v=20261222b';
import { lerp, smooth, clamp, noise, damp } from './util.js?v=20261222b';
const V3 = THREE.Vector3;
// 関節番号
export const J = { pel: 0, chest: 1, head: 2, shL: 3, elL: 4, haL: 5, shR: 6, elR: 7, haR: 8, hipL: 9, knL: 10, anL: 11, hipR: 12, knR: 13, anR: 14, toL: 15, toR: 16 };
const REST = [[0, 1.0, 0], [0, 1.42, 0], [0, 1.68, 0.02], [0.185, 1.44, 0], [0.215, 1.15, 0], [0.235, 0.885, 0], [-0.185, 1.44, 0], [-0.215, 1.15, 0], [-0.235, 0.885, 0], [0.095, 0.95, 0], [0.105, 0.52, 0], [0.11, 0.1, 0], [-0.095, 0.95, 0], [-0.105, 0.52, 0], [-0.11, 0.1, 0], [0.12, 0.04, 0.17], [-0.12, 0.04, 0.17]].map(p => v3(...p));
export const LEN = { ua: 0.292, fa: 0.266, th: 0.43, sh: 0.42 };
// 骨：[始点, 終点, 前むきの手がかり]
const BONES = [['pel', 'chest'], ['chest', 'pel'], ['head', 'chest'], ['shL', 'elL'], ['elL', 'haL'], ['haL', 'elL'], ['shR', 'elR'], ['elR', 'haR'], ['haR', 'elR'], ['hipL', 'knL'], ['knL', 'anL'], ['anL', 'toL'], ['hipR', 'knR'], ['knR', 'anR'], ['anR', 'toR'], ['chest', 'pel']];
const B_ = { pel: 0, chest: 1, head: 2, uaL: 3, faL: 4, haL: 5, uaR: 6, faR: 7, haR: 8, thL: 9, shL: 10, ftL: 11, thR: 12, shR: 13, ftR: 14, mid: 15 };

function atlas(o) {
  const W = 1024, c = document.createElement('canvas'); c.width = c.height = W; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, W);
  const R = (x, y, w, h, f) => { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); f(w, h); g.restore(); };
  const poly = (col, ...p) => { g.fillStyle = col; g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.fill(); };
  const text = (t, x, y, px, col, st) => { g.font = `900 ${px}px "Arial Black",Arial,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; if (st) { g.lineWidth = px * 0.14; g.strokeStyle = st; g.lineJoin = 'round'; g.strokeText(t, x, y); } g.fillStyle = col; g.fillText(t, x, y); };
  // ジャージ（u: 左わき→前→右わき→背中 とぐるり、v: 上が首）
  R(0, 0, 512, 512, (w, h) => {
    poly(o.main, 0, 0, w, 0, w, h, 0, h); for (const k of [0.25, 0.75]) { const x = w * k; poly(o.sub, x - 128, h * 0.52, x, h * 0.72, x + 128, h * 0.52, x + 128, h, x - 128, h); poly(o.acc, x - 128, h * 0.48, x, h * 0.68, x + 128, h * 0.48, x + 128, h * 0.52, x, h * 0.72, x - 128, h * 0.52); }
    text(o.num, w * 0.25, h * 0.36, 150, o.acc, o.sub); text(o.brand, w * 0.25, h * 0.82, 44, o.acc); text(o.brand, w * 0.75, h * 0.4, 54, o.acc, o.sub);
  });
  // そで
  R(0, 512, 512, 512, (w, h) => { poly(o.main, 0, 0, w, 0, w, h, 0, h); poly(o.sub, 0, h * 0.45, w, h * 0.38, w, h, 0, h); poly(o.acc, 0, h * 0.4, w, h * 0.33, w, h * 0.38, 0, h * 0.45); poly('#111', 0, h * 0.95, w, h * 0.95, w, h, 0, h); text(o.brand, w * 0.5, h * 0.22, 70, o.acc); });
  // パンツ
  R(512, 0, 512, 512, (w, h) => { poly(o.sub, 0, 0, w, 0, w, h, 0, h); poly(o.main, 0, h * 0.2, w * 0.5, h * 0.4, w, h * 0.2, w, h * 0.42, w * 0.5, h * 0.62, 0, h * 0.42); poly(o.acc, 0, h * 0.17, w * 0.5, h * 0.37, w, h * 0.17, w, h * 0.2, w * 0.5, h * 0.4, 0, h * 0.2); poly('#141518', 0, h * 0.74, w, h * 0.74, w, h, 0, h); g.save(); g.translate(w * 0.5, h * 0.1); text(o.brand, 0, 0, 52, o.acc); g.restore(); });
  // ヘルメット（u: 前中央から左→後ろ→右、v: 上が頭のてっぺん）
  R(512, 512, 480, 480, (w, h) => {
    poly(o.main, 0, 0, w, 0, w, h, 0, h); poly(o.sub, 0, h * 0.62, w * 0.3, h * 0.5, w * 0.5, h * 0.7, w * 0.7, h * 0.5, w, h * 0.62, w, h, 0, h); poly(o.acc, 0, h * 0.56, w * 0.3, h * 0.44, w * 0.5, h * 0.64, w * 0.7, h * 0.44, w, h * 0.56, w, h * 0.62, w * 0.7, h * 0.5, w * 0.5, h * 0.7, w * 0.3, h * 0.5, 0, h * 0.62);
    poly(o.acc, w * 0.42, 0, w * 0.58, 0, w * 0.54, h * 0.5, w * 0.46, h * 0.5); for (const x of [0.25, 0.75]) text(o.num, w * x, h * 0.32, 90, o.acc, o.sub);
  });
  // ぬい目・しわの陰
  g.globalAlpha = 0.07; for (let i = 0; i < 900; i++) { const x = Math.random() * W, y = Math.random() * 1000; if (x > 512 && y > 512) continue; g.strokeStyle = Math.random() < 0.6 ? '#000' : '#fff'; g.lineWidth = 1 + Math.random() * 5; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 20, y + (Math.random() - 0.5) * 20, x + 40 + Math.random() * 40, y + (Math.random() - 0.5) * 24); g.stroke(); } g.globalAlpha = 1;
  g.fillStyle = '#fff'; g.fillRect(996, 996, 28, 28);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const U = { torso: [0.5, 0.5, -0.5, 0.5], arm: [0.5, 0, -0.5, 0.5], leg: [1, 0.5, -0.5, 0.5], helm: [0.969, 0.031, -0.469, 0.469] };

let GEO = null;
function geo() {
  if (GEO) return GEO; const b = new Builder(true), X = v3(1, 0, 0), Z = v3(0, 0, 1);
  const pick = (a, k, bb) => [[a, 1 - k], [bb, k]];
  const flipV = g => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setY(i, 1 - u.getY(i)); return g; };
  // 胴：上から下へ。u=0 が左わき、前へ回る
  const T = [[1.535, 0.062, 0.066, -0.005], [1.5, 0.085, 0.078, -0.005], [1.475, 0.135, 0.092, -0.008], [1.445, 0.182, 0.105, -0.008], [1.4, 0.194, 0.122, 0], [1.33, 0.19, 0.134, 0.006], [1.25, 0.18, 0.132, 0.006], [1.17, 0.168, 0.122, 0.002], [1.1, 0.162, 0.116, 0], [1.04, 0.165, 0.122, -0.004], [0.985, 0.17, 0.128, -0.01]];
  const TC = new THREE.CatmullRomCurve3(T.map(t => v3(t[1], t[0], t[2]))), TZ = new THREE.CatmullRomCurve3(T.map(t => v3(t[3], t[0], 0))), rings = [];
  for (let i = 0; i <= 30; i++) { const p = TC.getPoint(i / 30), z = TZ.getPoint(i / 30).x, q = i / 30; rings.push(ring(v3(0, p.y, z), X, Z, p.x, p.z, 2.35, 36).map((w, j) => { const f = 1 + (0.03 * noise(j * 0.5, q * 13, 18) + 0.02 * noise(j, q * 26, 36)) * smooth(0.12, 0.35, q); return v3(w.x * f, w.y, z + (w.z - z) * f); })); }
  const spine = (x, y) => { if (y > 1.3) return pick(B_.mid, smooth(1.3, 1.4, y), B_.chest); return pick(B_.pel, smooth(1.03, 1.26, y), B_.mid); };
  b.add(flipV(loft(rings)), { uv: U.torso, flipU: null, r: 0.82, bone: spine });
  // 腰まわり（パンツ）
  b.add(loft([[1.09, 0.13, 0.095], [1.04, 0.158, 0.116], [0.97, 0.168, 0.13], [0.9, 0.155, 0.12], [0.86, 0.1, 0.08]].map(q => ring(v3(0, q[0], -0.012), X, Z, q[1], q[2], 2.4, 28))), { uv: [0.53, 0.955, 0.02, 0.02], r: 0.8, bone: B_.pel });
  // 首と肩
  b.add(tube([[0, 1.48, -0.005], [0, 1.6, 0.01]], 0.056, { seg: 14 }), { color: 0x1b1c20, r: 0.9, bone: (x, y) => pick(B_.chest, smooth(1.5, 1.6, y), B_.head) });
  // 腕
  const limb = (pts, rf, seg, steps, fold) => { const C = new THREE.CatmullRomCurve3(pts), R = []; for (let i = 0; i <= steps; i++) { const t = i / steps, c = C.getPointAt(t), [a, d, o] = rf(t); R.push(ring(v3(c.x, c.y, c.z + (o || 0)), X, Z, a, d, 2.1, seg).map((w, j) => { const f = 1 + fold(t) * (noise(j * 0.45, t * 22, 256) * 0.7 + noise(j * 0.9 + 9, t * 44) * 0.4); return v3(c.x + (w.x - c.x) * f, w.y, c.z + (w.z - c.z) * f); })); } return flipV(loft(R)); };
  const ip = (tab, t) => { let i = 0; while (i < tab.length - 2 && tab[i + 1][0] < t) i++; const a = tab[i], c = tab[i + 1], k = smooth(a[0], c[0], t); return a.slice(1).map((v, q) => lerp(v, c[q + 1], k)); };
  const armT = [[0, 0.052, 0.058], [0.08, 0.064, 0.07], [0.25, 0.06, 0.066], [0.45, 0.052, 0.058], [0.55, 0.053, 0.058], [0.75, 0.046, 0.05], [0.95, 0.034, 0.038], [1, 0.032, 0.036]];
  for (const s of [1, -1]) {
    const ua = s > 0 ? B_.uaL : B_.uaR, fa = s > 0 ? B_.faL : B_.faR, ha = s > 0 ? B_.haL : B_.haR;
    b.add(limb([v3(s * 0.165, 1.468, 0), v3(s * 0.19, 1.41, 0), v3(s * 0.215, 1.15, 0), v3(s * 0.235, 0.9, 0)], t => ip(armT, t), 22, 40, t => 0.09 * smooth(0.05, 0.3, t) * smooth(1, 0.85, t)), { uv: U.arm, r: 0.82, bone: (x, y) => y > 1.4 ? pick(ua, smooth(1.43, 1.49, y) * 0.6, B_.chest) : pick(fa, smooth(1.09, 1.21, y), ua) });
    // グローブ：こぶしを にぎった形
    b.add(loft([[0.925, 0.034, 0.036, 0], [0.9, 0.037, 0.037, 0], [0.87, 0.043, 0.036, 0.004], [0.835, 0.046, 0.042, 0.012], [0.81, 0.044, 0.045, 0.018], [0.79, 0.036, 0.036, 0.02]].map(q => ring(v3(s * 0.236, q[0], q[3]), Z, X, q[1], q[2], 2.8, 16))), { color: 0x1c1d21, r: 0.75, bone: ha });
    for (let i = 0; i < 4; i++) b.add(ball([s * (0.236 + 0.028), 0.838 - i * 0.003, -0.026 + i * 0.022], 0.012, 1, 1.4, 1, 8), { color: 0xe8e8e8, r: 0.5, bone: ha });
    // 脚
    const th = s > 0 ? B_.thL : B_.thR, sh = s > 0 ? B_.shL : B_.shR, ft = s > 0 ? B_.ftL : B_.ftR;
    const legT = [[0, 0.09, 0.115], [0.12, 0.094, 0.112], [0.35, 0.08, 0.092], [0.55, 0.068, 0.077, 0.006], [0.62, 0.069, 0.08, 0.01], [0.75, 0.066, 0.072, 0], [1, 0.062, 0.066, -0.004]].map(q => q.length < 4 ? [...q, 0] : q);
    b.add(limb([v3(s * 0.082, 1.03, -0.008), v3(s * 0.095, 0.85, 0), v3(s * 0.105, 0.52, 0), v3(s * 0.109, 0.33, 0)], t => ip(legT, t), 24, 44, t => 0.075 * smooth(0.08, 0.3, t)), { uv: U.leg, r: 0.8, bone: (x, y) => y > 0.86 ? pick(th, smooth(0.9, 1.0, y) * 0.75, B_.pel) : pick(sh, smooth(0.44, 0.6, y), th) });
    // ひざ当て
    b.add(shell((u, v) => { const a = (v * 2 - 1) * 1.15, y = lerp(0.62, 0.42, u), q = 0.082 + 0.012 * Math.sin(u * 3.14); return v3(s * 0.105 + Math.sin(a) * q * 0.92, y, 0.004 + Math.cos(a) * q); }, 8, 8, 0.004), { color: 0x17181b, r: 0.55, bone: (x, y) => pick(sh, smooth(0.46, 0.58, y), th) });
    // ブーツ
    const bt = [[0.39, 0.068, 0.074, -0.004], [0.36, 0.069, 0.076, -0.004], [0.28, 0.063, 0.071, -0.006], [0.2, 0.053, 0.062, -0.004], [0.14, 0.05, 0.062, 0], [0.09, 0.048, 0.072, 0.006]];
    b.add(loft(bt.map(q => ring(v3(s * 0.11, q[0], q[3]), X, Z, q[1], q[2], 2.5, 20))), { color: 0xf0f0ee, r: 0.42, bone: sh });
    b.add(shell((u, v) => { const a = (v * 2 - 1) * 1.0, y = lerp(0.385, 0.13, u), q = lerp(0.079, 0.066, u); return v3(s * 0.11 + Math.sin(a) * q * 0.9, y, Math.cos(a) * q); }, 8, 6, 0.004), { color: 0x202227, r: 0.4, bone: sh });
    for (let i = 0; i < 3; i++) b.add(shell((u, v) => v3(s * (0.11 + 0.063 - i * 0.004) + s * 0.012 * Math.sin(v * 3.14), 0.33 - i * 0.075 + (u - 0.5) * 0.024, lerp(-0.04, 0.062, v)), 2, 6, 0.004), { color: 0xc4c8cc, m: 0.8, r: 0.35, bone: sh });
    const fo = (z, y, hx, hy, n = 3) => ring(v3(s * 0.115, y, z), X, v3(0, 1, 0), hx, hy, n, 18);
    b.add(loft([fo(-0.075, 0.07, 0.03, 0.05), fo(-0.06, 0.075, 0.041, 0.062), fo(0, 0.08, 0.045, 0.066), fo(0.07, 0.066, 0.047, 0.052), fo(0.14, 0.052, 0.049, 0.038), fo(0.19, 0.046, 0.044, 0.031), fo(0.21, 0.042, 0.03, 0.02)]), { color: 0xf0f0ee, r: 0.42, bone: ft });
    b.add(loft([fo(-0.08, 0.012, 0.03, 0.012, 4), fo(0.05, 0.012, 0.046, 0.012, 4), fo(0.17, 0.014, 0.05, 0.012, 4), fo(0.22, 0.02, 0.034, 0.01, 4)]), { color: 0x141416, r: 0.9, bone: ft });
    b.add(ball([s * 0.115, 0.048, 0.165], 0.052, 0.98, 0.72, 0.92, 12), { color: 0x202227, r: 0.45, bone: ft });
  }
  // ヘルメット -----------------------------------------
  const hc = v3(0, 1.715, 0.018), hb = B_.head;
  const dome = (u, v, k = 0) => { const a = u * 6.28318, t = lerp(0.0, 2.35, v), sr = Math.sin(t), cy = Math.cos(t), z = Math.cos(a), x = Math.sin(a); return v3(hc.x + x * sr * (0.129 + k) * (1 - 0.05 * Math.max(0, -cy)), hc.y + cy * (0.142 + k) + 0.004 * z, hc.z + z * sr * (z < 0 ? 0.162 + k : 0.142 + k) - 0.014 * (1 - sr)); };
  { const R = []; for (let i = 0; i <= 22; i++) { const v = Math.max(0.008, i / 22); R.push([...Array(40)].map((_, j) => dome(j / 40, v))); } b.add(flipV(loft(R)), { uv: U.helm, flipU: null, r: 0.2, bone: hb }); }
  // 目のあな（暗い）→ ゴーグル
  b.add(shell((u, v) => { const a = (v * 2 - 1) * 1.02, y = lerp(0.052, -0.058, u); return v3(Math.sin(a) * 0.128, hc.y + y, hc.z + Math.cos(a) * 0.15 + 0.002); }, 6, 18, 0.004), { color: 0x0b0b0c, r: 0.8, bone: hb });
  b.add(shell((u, v) => { const w = v * 2 - 1, a = w * 0.84, y = lerp(0.044, -0.05, u) + (u > 0.5 ? 0.02 * Math.exp(-w * w * 30) : 0); return v3(Math.sin(a) * 0.123, hc.y + y, hc.z + Math.cos(a) * 0.156 + 0.006); }, 6, 18, 0.006), { color: 0x24262b, r: 0.5, bone: hb });
  b.add(shell((u, v) => { const w = v * 2 - 1, a = w * 0.7, y = lerp(0.033, -0.036, u) + (u > 0.5 ? 0.02 * Math.exp(-w * w * 30) * (u - 0.5) * 2 : 0); return v3(Math.sin(a) * 0.122, hc.y + y, hc.z + Math.cos(a) * 0.158 + 0.011 + 0.004 * Math.sin(u * 3.14)); }, 8, 18, 0.002), { color: 0xe08a2e, m: 1, r: 0.07, bone: hb });
  b.add(shell((u, v) => { const a = lerp(0.95, 6.283 - 0.95, v), y = lerp(0.022, -0.02, u); const p = dome(a / 6.28318, 0.63 - y * 2.6, 0.003); return p; }, 3, 30, 0.002), { color: 0x24262b, r: 0.8, bone: hb });
  // あごガード
  const chin = []; for (let i = 0; i <= 20; i++) { const w = i / 20 * 2 - 1, a = w * 1.42, k = Math.pow(Math.cos(a), 1.5), c = v3(Math.sin(a) * 0.118 * (1 - 0.18 * k), hc.y - 0.098 - 0.012 * k, hc.z + 0.014 + Math.cos(a) * (0.136 + 0.05 * k)); const out = v3(Math.sin(a), 0, Math.cos(a)); chin.push(ring(c, out, v3(0, 1, 0), 0.016, 0.034 + 0.006 * (1 - k), 2.6, 14)); }
  b.add(loft(chin), { color: 0xffffff, r: 0.22, uv: [0.52, 0.06, 0.02, 0.02], bone: hb });
  for (const x of [-0.034, 0, 0.034]) b.add(ball([x, hc.y - 0.108, hc.z + 0.203 - Math.abs(x) * 0.28], 0.013, 1, 0.8, 0.5, 8), { color: 0x0c0c0d, r: 0.8, bone: hb });
  // ひさし
  b.add(shell((u, v) => { const w = v * 2 - 1, q = lerp(0, 1, u), h = lerp(0.128, 0.088, q) * (1 - 0.35 * Math.pow(q, 6) * Math.abs(w)); return v3(w * h, hc.y + 0.102 + 0.02 * q - 0.032 * w * w - 0.012 * q * q + (Math.abs(w) < 0.3 ? 0.006 : 0), hc.z + 0.062 + 0.185 * q - 0.05 * w * w * (1 - q)); }, 12, 14, 0.004), { color: 0xffffff, r: 0.25, uv: [0.6, 0.3, 0.02, 0.02], bone: hb });
  GEO = b.build(); return GEO;
}

// 骨の向き（a→b を Y、hint を Z 側に）
const _x = new V3(), _y = new V3(), _z = new V3();
function basis(m, o, y, hint) { _y.copy(y).normalize(); _x.crossVectors(_y, hint); if (_x.lengthSq() < 1e-8) _x.set(1, 0, 0); _x.normalize(); _z.crossVectors(_x, _y); return m.makeBasis(_x, _y, _z).setPosition(o); }
function boneMats(P, F, out) { // P: 関節の位置, F: {chest, pel, head, haL, haR} の前むき
  const d = _bd, s = (i, o, a, b, h) => basis(out[i], P[o], d.subVectors(P[b], P[a]), h);
  s(0, J.pel, J.pel, J.chest, F.pel); s(1, J.chest, J.pel, J.chest, F.chest); s(15, J.chest, J.pel, J.chest, _mid.copy(F.pel).add(F.chest));
  basis(out[2], P[J.head], F.headUp, F.head);
  for (const [k, sh, el, ha, bu, bf, bh, fw] of ARM) { _e1.subVectors(P[el], P[sh]).normalize(); _e2.subVectors(P[ha], P[el]).normalize(); _h.subVectors(_e2, _e1); if (_h.lengthSq() < 1e-4) _h.copy(F.chest); s(bu, sh, sh, el, _h); s(bf, el, el, ha, _h.negate().negate()); basis(out[bh], P[ha], F[fw + 'D'], F[fw]); }
  for (const [hp, kn, an, to, bt, bs, bf] of LEG) { _e1.subVectors(P[kn], P[hp]).normalize(); _e2.subVectors(P[an], P[kn]).normalize(); _h.subVectors(_e1, _e2); if (_h.lengthSq() < 1e-3) _h.copy(F.pel); s(bt, hp, hp, kn, _h); s(bs, kn, kn, an, _h); _e1.subVectors(P[to], P[an]); basis(out[bf], P[an], _e1, _e2.negate()); }
}
const _bd = new V3(), _mid = new V3(), _e1 = new V3(), _e2 = new V3(), _h = new V3();
const ARM = [['L', J.shL, J.elL, J.haL, 3, 4, 5, 'haL'], ['R', J.shR, J.elR, J.haR, 6, 7, 8, 'haR']], LEG = [[J.hipL, J.knL, J.anL, J.toL, 9, 10, 11], [J.hipR, J.knR, J.anR, J.toR, 12, 13, 14]];
function ik(a, t, l1, l2, pole, out) { // a から t へ、pole の向きにひじ・ひざを曲げる
  _e1.subVectors(t, a); let d = _e1.length(); const mx = (l1 + l2) * 0.996; if (d > mx) { t.copy(a).addScaledVector(_e1, mx / d); d = mx; _e1.subVectors(t, a); } _e1.normalize();
  const c = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), s = Math.sqrt(1 - c * c); _e2.copy(pole).addScaledVector(_e1, -pole.dot(_e1)).normalize(); return out.copy(a).addScaledVector(_e1, l1 * c).addScaledVector(_e2, l1 * s);
}

export class RiderModel {
  constructor(style, dirtC) {
    const g = geo(); this.mat = partMaterial(atlas(style), { dirtC, dirtLow: '(.35+.65*smoothstep(1.5,.2,vOP.y))' });
    this.bones = [...Array(16)].map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; b.matrixWorldAutoUpdate = false; return b; });
    const rest = [...Array(16)].map(() => new THREE.Matrix4()), P = REST.map(p => p.clone()), f = v3(0, 0, 1), dn = v3(0, -1, 0);
    // 休み姿勢の骨。ひざ・ひじの曲がる向きを決めるため、わずかに曲げておく
    P[J.knL].z += 0.02; P[J.knR].z += 0.02; P[J.elL].z -= 0.02; P[J.elR].z -= 0.02;
    boneMats(P, { pel: f, chest: f, head: f, headUp: v3(0, 1, 0), haL: v3(-1, 0, 0), haR: v3(1, 0, 0), haLD: dn, haRD: dn }, rest);
    this.mesh = new THREE.SkinnedMesh(g, this.mat); this.mesh.castShadow = true; this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.bindMode = 'detached';
    this.sk = new THREE.Skeleton(this.bones, rest.map(m => m.clone().invert())); this.mesh.bind(this.sk, new THREE.Matrix4());
    this.P = REST.map(p => p.clone()); this.W = REST.map(p => p.clone()); this.M = [...Array(16)].map(() => new THREE.Matrix4());
    this.F = { pel: v3(0, 0, 1), chest: v3(0, 0, 1), head: v3(0, 0, 1), headUp: v3(0, 1, 0), haL: v3(-1, 0, 0), haR: v3(1, 0, 0), haLD: v3(0, -1, 0), haRD: v3(0, -1, 0) }; this.FW = {}; for (const k in this.F) this.FW[k] = this.F[k].clone();
    this.sit = 0; this.legOut = 0; this.bob = 0; this.bobV = 0; this.lx = 0; this.back = 0; this.fw = 0; this.look = 0; this.rag = null;
  }
  // bike: BikeModel, s: { cF,cR, lean, pitch, steer, turn(-1..1 右), gas, brake, air, ac(上下加速度), slope }
  ride(bike, s, dt, root) {
    const P = this.P, F = this.F, turn = clamp(s.turn, -1, 1), at = Math.abs(turn);
    const sitT = s.air ? 0 : smooth(0.35, 0.75, at) * 0.95 + (s.gas > 0.5 && at < 0.3 && s.speed < 7 ? 0.6 : 0); this.sit = damp(this.sit, clamp(sitT, 0, 1), 5, dt);
    this.legOut = damp(this.legOut, s.air || s.speed > 17 ? 0 : clamp((at - 0.45) * 2.4, 0, 1) * Math.sign(turn), 6, dt);
    this.lx = damp(this.lx, turn, 6, dt); this.back = damp(this.back, (s.gas - s.brake * 1.0) * 0.5 + s.lift, 5, dt);
    // 体の上下は、ひざのバネとして動く
    const f = (-this.bob * 150 - this.bobV * 15) - clamp(s.ac, -14, 60) * 0.62; this.bobV += f * dt; this.bobV = clamp(this.bobV, -5, 5); this.bob = clamp(this.bob + this.bobV * dt, -0.24, 0.11);
    const S = this.sit, bk = this.back, lx = this.lx, stand = 1 - S, lean = s.lean;
    const px = lean * 0.10 * stand - lx * 0.02, py = lerp(1.13, 1.045, S) + this.bob * (1 - S * 0.75), pz = lerp(-0.27, -0.06, S) + s.pitch * 0.16 - bk * 0.07;
    P[J.pel].set(px, py, pz);
    // 上体：前かがみ。曲がりでは起きる
    const tilt = lerp(0.92, 0.42, S) + bk * 0.14 - this.bob * 1.2 + s.pitch * 0.35, side = lean * lerp(0.3, 0.5, S), L = 0.42;
    P[J.chest].set(px + Math.sin(side) * L * 0.8, py + Math.cos(tilt) * L, pz + Math.sin(tilt) * L);
    _u.subVectors(P[J.chest], P[J.pel]).normalize(); F.pel.set(0, -Math.sin(tilt), Math.cos(tilt)); const tw = lx * 0.3 - s.steer * 0.35; F.chest.set(-Math.sin(tw), -Math.sin(tilt), Math.cos(tilt)).normalize();
    _r.crossVectors(_u, F.chest).normalize(); // 左むき
    for (const [sh, k] of [[J.shL, 1], [J.shR, -1]]) P[sh].copy(P[J.chest]).addScaledVector(_r, 0.183 * k).addScaledVector(_u, 0.012).addScaledVector(F.chest, 0.035);
    // 頭：前を見る
    this.look = damp(this.look, lx * 0.45, 5, dt); F.head.set(-Math.sin(this.look), -0.12 - s.pitch * 0.6, Math.cos(this.look)).normalize(); F.headUp.set(lean * 0.75, 1, 0.1 + s.pitch * 0.5).normalize(); F.headUp.addScaledVector(F.head, -F.headUp.dot(F.head)).normalize();
    P[J.head].copy(P[J.chest]).addScaledVector(_u, 0.12).addScaledVector(F.headUp, 0.125).addScaledVector(F.head, 0.045);
    // 手
    for (const [i, sh, el, ha, k] of [[0, J.shL, J.elL, J.haL, 1], [1, J.shR, J.elR, J.haR, -1]]) {
      bike.gripPos(i, _g); const dir = _t.set(0, -0.35, 1).normalize(); // こぶしは握りの手前
      F[k > 0 ? 'haLD' : 'haRD'].copy(dir); F[k > 0 ? 'haL' : 'haR'].set(-k, 0, 0); _t2.copy(_g).addScaledVector(dir, -0.068); _t2.y += 0.012; _pole.set(k * 0.9, -0.28 - 0.1 * S, -0.35); ik(P[sh], _t2, LEN.ua, LEN.fa, _pole, P[el]); P[ha].copy(_t2);
    }
    // 足
    for (const [hp, kn, an, to, k] of [[J.hipL, J.knL, J.anL, J.toL, 1], [J.hipR, J.knR, J.anR, J.toR, -1]]) {
      P[hp].set(px + k * 0.095, py - 0.045, pz + 0.01); const out = clamp(-this.legOut * k, 0, 1); // 曲がる内側の足を出す
      _t.set(k * 0.19, 0.515, -0.155); _g.set(k * (0.42 + 0.05 * out), 0.30, 0.48); _t.lerp(_g, out); _pole.set(k * lerp(0.42, 0.5, out), 0.35, 1); ik(P[hp], _t, LEN.th, LEN.sh, _pole, P[kn]); P[an].copy(_t);
      P[to].copy(P[an]).add(_g.set(k * lerp(0.03, 0.05, out), lerp(-0.055, 0.03, out), 0.17));
    }
    const m = root.matrixWorld; for (let i = 0; i < 17; i++) this.W[i].copy(P[i]).applyMatrix4(m); for (const k in F) this.FW[k].copy(F[k]).transformDirection(m); this.commit();
  }
  commit() { boneMats(this.W, this.FW, this.M); for (let i = 0; i < 16; i++) this.bones[i].matrixWorld.copy(this.M[i]); }
  // 転倒：関節を点と棒の物理で動かす
  startRag(vx, vy, vz, r) { this.rag = { p: this.W.map(p => p.clone()), q: this.W.map((p, i) => { const h = 1 / 60, y = p.y - this.W[0].y; return new V3(p.x - (vx * (0.75 + y * 0.25) + (r() - 0.5) * 2) * h, p.y - (Math.max(1.2, vy * 0.4) + 1 + r()) * h, p.z - (vz * (0.75 + y * 0.25) + (r() - 0.5) * 2) * h); }), t: 0, d: STICK.map(([a, b]) => this.W[a].distanceTo(this.W[b])) }; }
  stepRag(height, h = 1 / 60) {
    const R = this.rag, { p, q, d } = R; R.t += h; let hit = 0;
    for (let i = 0; i < 17; i++) { const a = p[i], b = q[i]; let vx = (a.x - b.x) * 0.997, vy = (a.y - b.y) * 0.997 - 10.2 * h * h, vz = (a.z - b.z) * 0.997; const rad = RAD[i]; b.copy(a); a.x += vx; a.y += vy; a.z += vz; const g = height(a.x, a.z) + rad; if (a.y < g) { hit = Math.max(hit, -(vy) / h); a.y = g; const fr = 0.82; b.x = a.x - vx * fr; b.z = a.z - vz * fr; b.y = a.y + vy * 0.18; } }
    for (let k = 0; k < 10; k++) STICK.forEach(([a, b, mode], i) => { _e1.subVectors(p[b], p[a]); const l = _e1.length() || 1e-4; let w = d[i]; if (mode === 1) { if (l >= w * 0.75 && l <= w * 1.25) return; w = l < w * 0.75 ? w * 0.75 : w * 1.25; } if (mode === 2) { w = 0.3; if (l > w) return; } _e1.multiplyScalar((l - w) / l * 0.5); p[a].add(_e1); p[b].sub(_e1); });
    for (let i = 0; i < 17; i++) this.W[i].copy(p[i]); const F = this.FW;
    _r.subVectors(p[J.shL], p[J.shR]).normalize(); _u.subVectors(p[J.chest], p[J.pel]).normalize(); F.chest.crossVectors(_r, _u).normalize(); _r.subVectors(p[J.hipL], p[J.hipR]).normalize(); F.pel.crossVectors(_r, _u).normalize(); F.headUp.subVectors(p[J.head], p[J.chest]).normalize(); F.head.copy(F.chest).addScaledVector(F.headUp, -F.chest.dot(F.headUp)).normalize();
    for (const [e, h2, k, sg] of [[J.elL, J.haL, 'haL', -1], [J.elR, J.haR, 'haR', 1]]) { F[k + 'D'].subVectors(p[h2], p[e]).normalize(); F[k].copy(_r).multiplyScalar(sg); if (Math.abs(F[k].dot(F[k + 'D'])) > 0.95) F[k].copy(F.chest); } this.commit(); return hit;
  }
}
const _u = new V3(), _r = new V3(), _g = new V3(), _t = new V3(), _t2 = new V3(), _pole = new V3();
const RAD = [0.13, 0.12, 0.15, 0.07, 0.06, 0.05, 0.07, 0.06, 0.05, 0.1, 0.08, 0.07, 0.1, 0.08, 0.07, 0.04, 0.04];
const STICK = [[0, 1], [1, 2], [1, 3], [1, 6], [3, 6], [3, 4], [4, 5], [6, 7], [7, 8], [0, 9], [0, 12], [9, 12], [9, 10], [10, 11], [12, 13], [13, 14], [11, 15], [14, 16], [10, 15], [13, 16], [3, 9], [6, 12], [3, 12], [6, 9], [2, 3], [2, 6], [10, 13, 2], [5, 0, 2], [8, 0, 2], [3, 5, 2], [6, 8, 2], [9, 11, 2], [12, 14, 2]];
