// モトクロッサーの3Dモデル（すべてコードで生成）
// 座標：z が前、x が左、y=0 が（ふつうに沈んだときの）地面
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.js';
import { Builder, tube, loft, ring, shell, plate, cyl, ball, boxy, v3, partMaterial } from './geo.js?v=20261222b';
import { lerp, smooth, clamp } from './util.js?v=20261222b';

export const AX = { f: [0.345, 0.74], r: [0.345, -0.74], pivot: [0.44, -0.13] };
const RAKE = 0.46; // フォークの寝かせ角
const AL = 0xb9bdc2, DK = 0x1b1c1f, BLK = 0x0d0d0f, GOLD = 0xb8862f, STEEL = 0xa7abb0, TI = 0x8d8a86;
const mech = (m, r) => ({ m, r });

export function bikeAtlas(o) {
  const W = 1024, c = document.createElement('canvas'); c.width = c.height = W; const g = c.getContext('2d');
  g.fillStyle = o.main; g.fillRect(0, 0, W, W);
  const R = (x, y, w, h, f) => { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); f(w, h); g.restore(); };
  const poly = (col, ...p) => { g.fillStyle = col; g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.fill(); };
  const text = (t, x, y, px, col, sk = -0.18, st) => { g.save(); g.translate(x, y); g.transform(1, 0, sk, 1, 0, 0); g.font = `900 ${px}px "Arial Black",Arial,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; if (st) { g.lineWidth = px * 0.16; g.strokeStyle = st; g.lineJoin = 'round'; g.strokeText(t, 0, 0); } g.fillStyle = col; g.fillText(t, 0, 0); g.restore(); };
  // シュラウド（u: 前→後ろ、v: 上→下）
  R(0, 0, 512, 256, (w, h) => { poly(o.main, 0, 0, w, 0, w, h, 0, h); poly(o.sub, 0, h * 0.62, w * 0.5, h * 0.3, w, h * 0.42, w, h, 0, h); poly(o.acc, 0, h * 0.54, w * 0.5, h * 0.22, w, h * 0.34, w, h * 0.42, w * 0.5, h * 0.3, 0, h * 0.62); text(o.brand, w * 0.47, h * 0.62, 84, o.ink, -0.22, o.main); });
  // ゼッケン（横）
  R(512, 0, 512, 256, (w, h) => { poly(o.plate, 0, 0, w, 0, w, h, 0, h); poly(o.main, 0, 0, w * 0.12, 0, w * 0.02, h, 0, h); poly(o.main, w, 0, w * 0.86, 0, w * 0.94, h, w, h); text(o.num, w * 0.5, h * 0.54, 190, o.numC, -0.08); });
  // ゼッケン（前）
  R(0, 256, 256, 256, (w, h) => { poly(o.plate, 0, 0, w, 0, w, h, 0, h); poly(o.main, 0, 0, w, 0, w, h * 0.12, 0, h * 0.12); poly(o.acc, 0, h * 0.12, w, h * 0.12, w, h * 0.15, 0, h * 0.15); text(o.num, w * 0.5, h * 0.56, String(o.num).length > 2 ? 104 : 140, o.numC, 0); });
  // フェンダー（前・後ろ）u: 前→後ろ、v: 左→右
  for (const x of [256, 512]) R(x, 256, 256, 256, (w, h) => { poly(o.main, 0, 0, w, 0, w, h, 0, h); poly(o.sub, 0, h * 0.36, w, h * 0.42, w, h * 0.58, 0, h * 0.64); poly(o.acc, 0, h * 0.33, w, h * 0.4, w, h * 0.42, 0, h * 0.36); poly(o.acc, 0, h * 0.67, w, h * 0.6, w, h * 0.58, 0, h * 0.64); });
  // シート（すべりどめ）
  R(768, 256, 256, 256, (w, h) => { poly('#17181b', 0, 0, w, 0, w, h, 0, h); g.fillStyle = '#0c0d0f'; for (let i = 0; i < 16; i++) g.fillRect(i * 16, 0, 7, h); poly(o.main, 0, h * 0.84, w, h * 0.84, w, h, 0, h); poly(o.main, 0, 0, w, 0, w, h * 0.16, 0, h * 0.16); });
  // フォークガード
  R(0, 512, 256, 128, (w, h) => { poly(o.main, 0, 0, w, 0, w, h, 0, h); text(o.brand, w / 2, h / 2, 58, o.ink, -0.15); });
  // 使いこんだ小キズ
  g.globalAlpha = 0.1; g.strokeStyle = '#fff'; for (let i = 0; i < 260; i++) { const x = Math.random() * W, y = Math.random() * 640; g.lineWidth = Math.random() * 1.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (Math.random() - 0.5) * 46, y + (Math.random() - 0.5) * 16); g.stroke(); } g.globalAlpha = 1;
  g.fillStyle = '#fff'; g.fillRect(960, 960, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const UV = { shroud: [0, 0.75, 0.5, 0.25], side: [0.5, 0.75, 0.5, 0.25], front: [0, 0.5, 0.25, 0.25], ff: [0.25, 0.5, 0.25, 0.25], rf: [0.5, 0.5, 0.25, 0.25], seat: [0.75, 0.5, 0.25, 0.25], guard: [0, 0.375, 0.25, 0.125] };
// f(u,v) の v を上→下に使う板は、アトラスの上下に合わせる
const vflip = g => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setY(i, 1 - u.getY(i)); return g; };

function wheelGeo(front) {
  const b = new Builder(), R = front ? 0.345 : 0.338, w = front ? 0.04 : 0.056, rim = front ? 0.268 : 0.243, seg = 44;
  const spin = prof => { const rings = []; for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2; rings.push(prof.map(([r, x]) => v3(x, Math.sin(a) * r, Math.cos(a) * r))); } const g = loft(rings, { capA: false, capB: false }); return g; };
  const car = R - 0.014; // カーカス
  b.add(spin([[rim, -w * 0.72], [rim + (car - rim) * 0.45, -w * 1.02], [car - 0.012, -w * 0.86], [car, -w * 0.4], [car + 0.002, 0], [car, w * 0.4], [car - 0.012, w * 0.86], [rim + (car - rim) * 0.45, w * 1.02], [rim, w * 0.72], [rim - 0.004, 0]]), { color: 0x141414, r: 0.92 });
  // ブロック（ノブ）
  const kn = (a, x, r, sx, sy, sz, tilt) => { const m = new THREE.Matrix4().makeRotationX(-a).multiply(new THREE.Matrix4().makeTranslation(x, r, 0)).multiply(new THREE.Matrix4().makeRotationZ(tilt)); const g = new THREE.BoxGeometry(sx, sy, sz); b.add(g, { color: 0x1a1a1a, r: 0.88, mat: m }); };
  const n = front ? 34 : 30; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, h = Math.PI / n; if (front) { kn(a, 0.011, R - 0.007, 0.017, 0.02, 0.022, 0); kn(a, -0.011, R - 0.007, 0.017, 0.02, 0.022, 0); kn(a + h, 0.026, R - 0.012, 0.014, 0.02, 0.026, -0.5); kn(a + h, -0.026, R - 0.012, 0.014, 0.02, 0.026, 0.5); } else { kn(a, 0.015, R - 0.006, 0.026, 0.024, 0.019, 0); kn(a, -0.015, R - 0.006, 0.026, 0.024, 0.019, 0); kn(a + h, 0, R - 0.006, 0.026, 0.024, 0.018, 0); kn(a + h, 0.042, R - 0.013, 0.02, 0.026, 0.024, -0.5); kn(a + h, -0.042, R - 0.013, 0.02, 0.026, 0.024, 0.5); } }
  // リム・ハブ・スポーク
  b.add(spin([[rim + 0.006, -w * 0.72], [rim + 0.004, -w * 0.58], [rim - 0.012, -w * 0.4], [rim - 0.016, 0], [rim - 0.012, w * 0.4], [rim + 0.004, w * 0.58], [rim + 0.006, w * 0.72], [rim - 0.006, w * 0.6], [rim - 0.03, w * 0.3], [rim - 0.03, -w * 0.3], [rim - 0.006, -w * 0.6]]), { color: 0x16181d, m: 0.75, r: 0.34 });
  b.add(cyl(v3(-0.05, 0, 0), v3(0.05, 0, 0), 0.026, 14), { color: 0x2f6fd0, m: 0.8, r: 0.35 }); for (const s of [-1, 1]) { b.add(cyl(v3(s * 0.034, 0, 0), v3(s * 0.043, 0, 0), 0.044, 18), { color: 0x2f6fd0, m: 0.8, r: 0.35 }); }
  for (let i = 0; i < 32; i++) { const a = i / 32 * Math.PI * 2, s = i % 2 ? 1 : -1, t = a + (i % 4 < 2 ? 0.42 : -0.42); b.add(tube([v3(s * 0.038, Math.sin(a) * 0.042, Math.cos(a) * 0.042), v3(s * 0.004, Math.sin(t) * (rim - 0.025), Math.cos(t) * (rim - 0.025))], 0.0019, { seg: 4, cap: false }), { color: 0xd8dbe0, ...mech(1, 0.25) }); }
  // ブレーキディスク（左前・右後ろ）、うしろはスプロケット
  const dr = front ? 0.132 : 0.12, dx = front ? 0.062 : -0.066, C = (r, k = 40) => [...Array(k)].map((_, i) => [Math.cos(i / k * 6.2832) * (r + (r > 0.1 ? Math.sin(i / k * 6.2832 * 10) * 0.0035 : 0)), Math.sin(i / k * 6.2832) * (r + (r > 0.1 ? Math.sin(i / k * 6.2832 * 10) * 0.0035 : 0))]);
  b.add(plate(C(dr), dx - 0.0018, dx + 0.0018, 0.0004, false, [C(dr - 0.034)]), { color: STEEL, ...mech(1, 0.28) });
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; b.add(tube([v3(dx, Math.sin(a) * 0.03, Math.cos(a) * 0.03), v3(dx, Math.sin(a + 0.3) * (dr - 0.03), Math.cos(a + 0.3) * (dr - 0.03))], 0.006, { seg: 5 }), { color: 0x33363b, ...mech(0.9, 0.4) }); }
  if (!front) { const T = 50, sp = []; for (let i = 0; i < T * 2; i++) { const a = i / T / 2 * Math.PI * 2, r = i % 2 ? 0.108 : 0.1; sp.push([Math.cos(a) * r, Math.sin(a) * r]); } b.add(plate(sp, 0.058, 0.064, 0, false, [C(0.078, 24)]), { color: 0xd8b04a, ...mech(0.95, 0.35) }); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; b.add(tube([v3(0.061, Math.sin(a) * 0.03, Math.cos(a) * 0.03), v3(0.061, Math.sin(a) * 0.082, Math.cos(a) * 0.082)], 0.007, { seg: 5 }), { color: 0xd8b04a, ...mech(0.95, 0.35) }); } }
  return b.build();
}

function chassisGeo() {
  const b = new Builder(), P = { r: 0.33 };
  // フレーム（左右のアルミの桁）
  b.add(tube([[0.045, 0.93, 0.36], [0.105, 0.84, 0.2], [0.118, 0.68, 0.02], [0.108, 0.54, -0.1], [0.098, 0.4, -0.15]], t => 0.026 + 0.006 * Math.sin(t * 3.14), { seg: 10, flat: 1.5, n: 3.4 }), { color: AL, ...mech(0.9, 0.42), mirror: true });
  b.add(tube([[0, 0.98, 0.335], [0, 0.82, 0.41]], 0.036, { seg: 14 }), { color: AL, ...mech(0.9, 0.4) });
  b.add(tube([[0, 0.8, 0.395], [0, 0.6, 0.34], [0.03, 0.4, 0.28], [0.055, 0.31, 0.2]], 0.021, { seg: 8, n: 3 }), { color: AL, ...mech(0.9, 0.42) });
  b.add(tube([[0.055, 0.31, 0.2], [0.085, 0.285, 0.05], [0.09, 0.3, -0.1], [0.095, 0.41, -0.16]], 0.017, { seg: 8 }), { color: AL, ...mech(0.9, 0.42), mirror: true });
  b.add(tube([[0.1, 0.74, 0.0], [0.09, 0.84, -0.22], [0.075, 0.885, -0.5]], 0.012, { seg: 8 }), { color: AL, ...mech(0.9, 0.42), mirror: true });
  b.add(tube([[0.1, 0.54, -0.13], [0.085, 0.7, -0.32], [0.075, 0.86, -0.5]], 0.011, { seg: 8 }), { color: AL, ...mech(0.9, 0.42), mirror: true });
  // エンジン
  const cs = (z, y, hx, hy, n = 4) => ring(v3(0, y, z), v3(1, 0, 0), v3(0, 1, 0), hx, hy, n, 20);
  b.add(loft([cs(-0.14, 0.45, 0.06, 0.06), cs(-0.12, 0.45, 0.095, 0.085), cs(-0.02, 0.44, 0.1, 0.1), cs(0.1, 0.42, 0.1, 0.105), cs(0.2, 0.41, 0.085, 0.09), cs(0.225, 0.41, 0.05, 0.055)]), { color: 0x6d6f72, ...mech(0.8, 0.5) });
  const Y = v3(0, 0.96, 0.24).normalize(), cr = (t, hx, hz, n = 4) => ring(v3(0, 0.48 + t * 0.98, 0.12 + t * 0.2), v3(1, 0, 0), v3(0, -0.2, 0.98), hx, hz, n, 20);
  b.add(loft([cr(0, 0.07, 0.08), cr(0.04, 0.07, 0.08), cr(0.045, 0.078, 0.09), cr(0.12, 0.078, 0.09), cr(0.125, 0.07, 0.082), cr(0.15, 0.076, 0.09), cr(0.215, 0.074, 0.088), cr(0.235, 0.064, 0.076), cr(0.27, 0.05, 0.062)]), { color: 0x54575b, ...mech(0.75, 0.5) });
  for (let i = 0; i < 4; i++) b.add(loft([cr(0.055 + i * 0.018, 0.083, 0.096), cr(0.062 + i * 0.018, 0.083, 0.096)]), { color: 0x77797c, ...mech(0.8, 0.45) });
  b.add(cyl(v3(-0.1, 0.45, -0.02), v3(-0.128, 0.45, -0.02), 0.078, 26, 0.07), { color: 0x9a7a45, ...mech(0.85, 0.38) });
  b.add(cyl(v3(-0.1, 0.4, 0.115), v3(-0.122, 0.4, 0.115), 0.042, 18, 0.036), { color: 0x7d7f83, ...mech(0.85, 0.4) });
  b.add(cyl(v3(0.09, 0.42, 0.1), v3(0.122, 0.42, 0.1), 0.066, 24, 0.056), { color: 0x9a7a45, ...mech(0.85, 0.38) });
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; b.add(cyl(v3(-0.126, 0.45 + Math.sin(a) * 0.066, -0.02 + Math.cos(a) * 0.066), v3(-0.133, 0.45 + Math.sin(a) * 0.066, -0.02 + Math.cos(a) * 0.066), 0.006, 6), { color: STEEL, ...mech(1, 0.3) }); }
  b.add(plate([[-0.1, 0.3], [0.2, 0.3], [0.27, 0.36], [0.2, 0.33], [-0.08, 0.33]], -0.09, 0.09, 0.006), { color: DK, r: 0.6 });   // スキッドプレート
  // エキゾースト（右側）
  b.add(tube([[-0.02, 0.66, 0.25], [-0.03, 0.64, 0.33], [-0.09, 0.56, 0.335], [-0.142, 0.54, 0.24], [-0.15, 0.58, 0.08], [-0.145, 0.66, -0.08], [-0.13, 0.735, -0.24]], t => 0.02 + 0.004 * t, { seg: 12 }), { color: TI, ...mech(1, 0.28), shade: (x, y, z) => z > 0.2 ? 0.55 : z > 0 ? 0.8 : 1 });
  b.add(tube([[-0.13, 0.735, -0.24], [-0.132, 0.755, -0.3], [-0.135, 0.79, -0.42], [-0.138, 0.845, -0.68]], t => t < 0.12 ? 0.026 : 0.05, { seg: 16, flat: 1.12, steps: 18, n: 2.6 }), { color: 0xa3a5a8, ...mech(0.95, 0.36) });
  b.add(cyl(v3(-0.138, 0.845, -0.68), v3(-0.139, 0.857, -0.735), 0.05, 16, 0.03), { color: BLK, r: 0.5, m: 0.4 }); b.add(cyl(v3(-0.139, 0.857, -0.735), v3(-0.139, 0.86, -0.752), 0.019, 12), { color: 0x050505, r: 0.9 });
  // リアサス（赤いバネ）
  b.add(cyl(v3(0, 0.5, -0.16), v3(0, 0.8, -0.13), 0.013, 8), { color: STEEL, ...mech(1, 0.25) }); { const pts = []; for (let i = 0; i <= 84; i++) { const a = i / 84 * 6.283 * 7, y = 0.52 + i / 84 * 0.2; pts.push(v3(Math.cos(a) * 0.036, y, -0.158 + (y - 0.5) * 0.1 + Math.sin(a) * 0.036)); } b.add(tube(pts, 0.0065, { seg: 6, steps: 110 }), { color: 0xc92a22, r: 0.35, m: 0.2 }); }
  b.add(cyl(v3(0, 0.73, -0.137), v3(0, 0.82, -0.13), 0.034, 14), { color: GOLD, ...mech(0.9, 0.35) });
  // ラジエーター
  b.add(boxy([0.135, 0.8, 0.25], [0.07, 0.25, 0.035]), { color: 0x2b2d30, ...mech(0.7, 0.5), mirror: true });
  for (let i = 0; i < 9; i++) b.add(boxy([0.137, 0.7 + i * 0.025, 0.274], [0.082, 0.006, 0.02], 0.001), { color: 0x101113, r: 0.55, mirror: true });
  // ステップ・ペダル
  b.add(boxy([0.185, 0.418, -0.115], [0.115, 0.016, 0.055], 0.003), { color: 0x9a9da2, ...mech(0.95, 0.4), mirror: true }); for (let i = 0; i < 6; i++) for (const z of [-0.138, -0.092]) b.add(boxy([0.14 + i * 0.019, 0.43, z], [0.005, 0.014, 0.005], 0.001), { color: STEEL, ...mech(1, 0.35), mirror: true });
  b.add(tube([[-0.13, 0.4, -0.08], [-0.155, 0.38, 0.03], [-0.145, 0.4, 0.11]], 0.008, { seg: 7 }), { color: AL, ...mech(0.95, 0.35) }); b.add(tube([[0.13, 0.42, -0.02], [0.15, 0.42, 0.05], [0.15, 0.43, 0.13]], 0.007, { seg: 7 }), { color: AL, ...mech(0.95, 0.35) });
  // チェーンの前スプロケットカバー
  b.add(plate([[-0.14, 0.37], [-0.03, 0.36], [0.0, 0.44], [-0.05, 0.52], [-0.14, 0.51]], 0.09, 0.112, 0.006), { color: BLK, r: 0.5 });

  // 外装 -------------------------------------------------
  // タンク〜シート（前から後ろへ）
  const tk = (z, y, hx, hu, hd, n) => ring(v3(0, y, z), v3(1, 0, 0), v3(0, 1, 0), hx, hu, n, 22, hx, hd);
  b.add(loft([tk(0.36, 0.92, 0.045, 0.045, 0.06, 3), tk(0.31, 0.93, 0.085, 0.06, 0.08, 3), tk(0.2, 0.935, 0.105, 0.052, 0.12, 3), tk(0.08, 0.915, 0.098, 0.042, 0.14, 3), tk(0.0, 0.905, 0.09, 0.035, 0.12, 3)]), { color: 0x1b1c1f, r: 0.42 });
  b.add(cyl(v3(0, 0.98, 0.235), v3(0, 1.005, 0.238), 0.03, 16), { color: 0x2f6fd0, ...mech(0.8, 0.35) });
  const st = (z, y, hx, hu, hd) => ring(v3(0, y, z), v3(1, 0, 0), v3(0, 1, 0), hx, hu, 2.7, 24, hx, hd);
  b.add(loft([st(0.225, 0.965, 0.05, 0.026, 0.03), st(0.2, 0.965, 0.066, 0.034, 0.05), st(0.05, 0.94, 0.074, 0.04, 0.07), st(-0.15, 0.93, 0.088, 0.04, 0.06), st(-0.35, 0.94, 0.096, 0.034, 0.05), st(-0.52, 0.957, 0.088, 0.024, 0.036), st(-0.6, 0.965, 0.06, 0.012, 0.016)]), { color: 0x202226, r: 0.86 });
  // シュラウド
  const top = [[0.075, 0.955, 0.14], [0.13, 0.965, 0.25], [0.178, 0.955, 0.36], [0.205, 0.915, 0.455]], bot = [[0.115, 0.73, -0.02], [0.15, 0.69, 0.12], [0.19, 0.69, 0.27], [0.212, 0.8, 0.44]];
  const cT = new THREE.CatmullRomCurve3(top.map(p => v3(...p))), cB = new THREE.CatmullRomCurve3(bot.map(p => v3(...p)));
  b.add(vflip(shell((u, v) => { const a = cT.getPoint(1 - u), c = cB.getPoint(1 - u), p = a.lerp(c, v); p.x += 0.022 * Math.sin(v * Math.PI) - 0.012 * smooth(0.45, 0.55, v) * Math.sin(u * 3.14); return p; }, 18, 10, 0.004)), { uv: UV.shroud, ...P, mirror: true, flipU: false });
  // サイドゼッケン
  const sT = new THREE.CatmullRomCurve3([v3(0.112, 0.86, 0.0), v3(0.122, 0.885, -0.22), v3(0.115, 0.915, -0.52)]), sB = new THREE.CatmullRomCurve3([v3(0.125, 0.67, -0.04), v3(0.165, 0.685, -0.25), v3(0.125, 0.82, -0.5)]);
  b.add(vflip(shell((u, v) => { const p = sT.getPoint(u).lerp(sB.getPoint(u), v); p.x += 0.024 * Math.sin(v * Math.PI); return p; }, 14, 8, 0.004)), { uv: UV.side, ...P, mirror: true, flipU: false });
  // リアフェンダー
  b.add(shell((u, v) => { const z = lerp(-0.4, -1.03, u), y = 0.9 + 0.035 * u + 0.09 * Math.pow(u, 1.7), h = lerp(0.105, 0.078, u) * (1 - 0.55 * Math.pow(u, 9)), a = v * 2 - 1; return v3(-a * h, y + 0.028 * (1 - a * a) - 0.02 * Math.pow(Math.abs(a), 6), z); }, 18, 12, 0.005), { uv: UV.rf, ...P });
  // エアクリーナーボックス・泥よけ
  b.add(loft([tk(-0.05, 0.8, 0.09, 0.07, 0.12, 3), tk(-0.25, 0.82, 0.1, 0.07, 0.13, 3), tk(-0.45, 0.87, 0.075, 0.05, 0.08, 3)]), { color: BLK, r: 0.7 });
  b.add(shell((u, v) => { const a = v * 2 - 1, y = lerp(0.84, 0.5, u); return v3(a * 0.075, y, lerp(-0.36, -0.24, u) - 0.03 * (1 - a * a)); }, 6, 6, 0.004), { color: BLK, r: 0.7 });
  return b.build();
}
function steerGeo() { // ハンドルと一緒に回る部分。原点＝ステアリング軸の上の点 (0,0.93,0.405)
  const b = new Builder(), O = v3(0, 0.93, 0.405), ax = v3(0, Math.cos(RAKE), -Math.sin(RAKE)), fw = v3(0, Math.sin(RAKE), Math.cos(RAKE)), P = { r: 0.33 };
  const at = (x, t, f = 0.045) => v3(x, ax.y * t + fw.y * f, ax.z * t + fw.z * f);
  for (const t of [-0.115, 0.075]) { b.add(plate([[-0.03, -0.012], [0.075, -0.012], [0.075, 0.012], [-0.03, 0.012]], -0.125, 0.125, 0.004, false), { color: 0x2f6fd0, ...mech(0.85, 0.35), mat: new THREE.Matrix4().makeRotationX(-RAKE).setPosition(ax.clone().multiplyScalar(t)) }); }
  for (const s of [-1, 1]) { b.add(tube([at(s * 0.1, -0.4), at(s * 0.1, 0.1)], t => t < 0.02 ? 0.03 : 0.027, { seg: 14, steps: 8 }), { color: GOLD, ...mech(0.92, 0.32) }); b.add(tube([at(s * 0.1, -0.41), at(s * 0.1, -0.385)], 0.032, { seg: 14 }), { color: BLK, r: 0.5 }); b.add(tube([at(s * 0.1, 0.1), at(s * 0.1, 0.115)], 0.022, { seg: 12 }), { color: 0xc92a22, ...mech(0.8, 0.35) }); }
  // ハンドルバー
  const B = [[0.4, 0.262, -0.085], [0.26, 0.268, -0.05], [0.17, 0.255, -0.03], [0.09, 0.165, -0.02], [0, 0.16, -0.018], [-0.09, 0.165, -0.02], [-0.17, 0.255, -0.03], [-0.26, 0.268, -0.05], [-0.4, 0.262, -0.085]];
  b.add(tube(B, 0.0125, { seg: 10, steps: 48 }), { color: 0x24262a, ...mech(0.8, 0.35) }); b.add(tube([v3(0.03, 0.09, -0.04), v3(0.03, 0.165, -0.018)], 0.018, { seg: 10 }), { color: AL, ...mech(0.9, 0.4), mirror: true });
  b.add(tube([v3(-0.075, 0.185, -0.012), v3(0.075, 0.185, -0.012)], 0.032, { seg: 14, flat: 0.9, n: 3 }), { color: 0x15161a, r: 0.8 });
  b.add(tube([v3(0.268, 0.268, -0.052), v3(0.4, 0.262, -0.085)], t => t < 0.06 ? 0.026 : 0.0175, { seg: 12, steps: 14 }), { color: 0x101114, r: 0.95, mirror: true });
  b.add(tube([v3(0.24, 0.272, -0.03), v3(0.27, 0.262, 0.025), v3(0.385, 0.252, -0.002)], t => 0.0065, { seg: 6, flat: 0.7 }), { color: AL, ...mech(0.95, 0.3), mirror: true });
  b.add(boxy([-0.225, 0.285, -0.035], [0.05, 0.03, 0.035]), { color: 0x2b2d31, ...mech(0.7, 0.45) });
  for (const s of [-1, 1]) b.add(tube([v3(s * 0.22, 0.27, -0.03), v3(s * 0.15, 0.24, 0.09), v3(s * 0.05, 0.08, 0.115), v3(s * 0.08, -0.12, 0.1)], 0.0045, { seg: 5 }), { color: BLK, r: 0.6 });
  // フロントゼッケン
  b.add(vflip(shell((u, v) => { const a = u * 2 - 1, y = lerp(0.215, -0.03, v), w = lerp(0.115, 0.082, v * v); return v3(a * w, y, 0.118 - 0.055 * v * -0.35 + (0.215 - y) * 0.16 - 0.035 * a * a); }, 10, 10, 0.004)), { uv: UV.front, ...P });
  // フロントフェンダー
  b.add(shell((u, v) => { const z = lerp(0.72, -0.24, u), a = v * 2 - 1, h = u < 0.2 ? lerp(0.05, 0.095, Math.sqrt(u / 0.2)) : lerp(0.095, 0.07, (u - 0.2) / 0.8), y = -0.105 - 0.13 * Math.pow(Math.max(0, (z - 0.05)) / 0.67, 1.8) - 0.12 * Math.pow(Math.max(0, 0.05 - z) / 0.29, 1.5); return v3(a * h, y + 0.03 * (1 - Math.pow(Math.abs(a), 2.4)) - 0.012, z); }, 22, 12, 0.005), { uv: UV.ff, ...P });
  const g = b.build(); g.userData.O = O; return g;
}
function lowerForkGeo() { // 前の車輪と一緒に上下する部分。原点＝前の車軸
  const b = new Builder(), ax = v3(0, Math.cos(RAKE), -Math.sin(RAKE)), fw = v3(0, Math.sin(RAKE), Math.cos(RAKE)), off = -0.028;
  for (const s of [-1, 1]) {
    const A = v3(s * 0.1, 0, 0).addScaledVector(fw, off), Bp = A.clone().addScaledVector(ax, 0.52); b.add(tube([A, Bp], 0.0235, { seg: 12 }), { color: 0xd9dce0, ...mech(1, 0.14) });
    b.add(tube([A.clone().addScaledVector(ax, -0.045), A.clone().addScaledVector(ax, 0.075)], t => 0.031, { seg: 12 }), { color: 0x7c7f84, ...mech(0.85, 0.42) }); b.add(boxy([s * 0.1, 0, 0.0], [0.035, 0.06, 0.06]), { color: 0x7c7f84, ...mech(0.85, 0.42) });
    b.add(shell((u, v) => { const a = (v * 2 - 1) * 1.3, p = A.clone().addScaledVector(ax, lerp(0.03, 0.36, u)); p.x += Math.sin(a) * 0.037; p.addScaledVector(fw, Math.cos(a) * 0.04); return p; }, 8, 8, 0.003), { uv: UV.guard, r: 0.4 });
  }
  b.add(cyl(v3(-0.115, 0, 0), v3(0.115, 0, 0), 0.012, 10), { color: STEEL, ...mech(1, 0.3) });
  b.add(boxy([0.064, 0.075, -0.1], [0.045, 0.085, 0.05]), { color: 0xb98a2c, ...mech(0.8, 0.4) });
  return b.build();
}
function swingGeo() { // 原点＝ピボット、後ろへ -z
  const b = new Builder(), L = 0.61;
  b.add(tube([[0.075, 0, 0.02], [0.085, 0.012, -0.2], [0.098, -0.02, -0.42], [0.1, -0.095, -L]], t => 0.029 - 0.008 * t, { seg: 12, flat: 1.35, n: 3.4, up: v3(0, 1, 0) }), { color: AL, ...mech(0.9, 0.4), mirror: true });
  b.add(boxy([0, 0.0, -0.11], [0.17, 0.06, 0.09]), { color: AL, ...mech(0.9, 0.42) }); b.add(boxy([0.1, -0.095, -L], [0.022, 0.055, 0.12]), { color: 0x8c8f94, ...mech(0.9, 0.42), mirror: true });
  // チェーン
  for (const [ya, yb] of [[0.058, 0.008], [-0.03, -0.19]]) b.add(tube([v3(0.061, ya, 0.05), v3(0.061, yb, -L)], 0.0085, { seg: 6, flat: 1.4 }), { color: 0x9b8a4c, ...mech(0.9, 0.45) });
  b.add(boxy([0.062, -0.13, -0.42], [0.034, 0.05, 0.1]), { color: BLK, r: 0.7 }); b.add(boxy([-0.066, -0.05, -0.5], [0.04, 0.045, 0.08]), { color: 0xb98a2c, ...mech(0.8, 0.4) });
  b.add(cyl(v3(-0.13, -0.095, -L), v3(0.13, -0.095, -L), 0.012, 10), { color: STEEL, ...mech(1, 0.3) });
  return b.build();
}
let G = null; const geos = () => G || (G = { ch: chassisGeo(), st: steerGeo(), lf: lowerForkGeo(), sw: swingGeo(), wf: wheelGeo(true), wr: wheelGeo(false) });

export class BikeModel {
  constructor(style, dirtC) {
    const g = geos(); this.style = style; this.mat = partMaterial(bikeAtlas(style), { dirtC });
    const M = geo => { const m = new THREE.Mesh(geo, this.mat); m.castShadow = true; m.receiveShadow = true; return m; };
    this.root = new THREE.Group(); this.ch = M(g.ch); this.st = M(g.st); this.st.position.copy(g.st.userData.O); this.lf = M(g.lf); this.sw = M(g.sw); this.sw.position.set(0, ...AX.pivot); this.wf = M(g.wf); this.wr = M(g.wr);
    this.stG = new THREE.Group(); this.root.add(this.ch, this.sw, this.wr, this.stG); this.steerPivot = g.st.userData.O;
    // ハンドルの回転は寝かせた軸まわり
    this.stG.position.copy(this.steerPivot); this.st.position.set(0, 0, 0); this.stG.add(this.st, this.lf, this.wf); this.axis = v3(0, Math.cos(RAKE), -Math.sin(RAKE));
    this.grip = [v3(0.335, 0.265, -0.069), v3(-0.335, 0.265, -0.069)];
  }
  // cF,cR: サスの縮み（0.09がふつう）
  pose(cF, cR, steer, rf, rr) {
    const d = cF - 0.09, e = cR - 0.09, y = AX.f[0] + d - this.steerPivot.y, z = AX.f[1] - d * Math.tan(RAKE) - this.steerPivot.z;
    this.lf.position.set(0, y, z); this.wf.position.set(0, y, z); this.wf.rotation.x = rf % 6.28318; this.stG.quaternion.setFromAxisAngle(this.axis, steer);
    const a = Math.asin(clamp((AX.r[0] + e - AX.pivot[0]) / 0.617, -0.9, 0.9)), a0 = Math.asin((AX.r[0] - AX.pivot[0]) / 0.617); this.sw.rotation.x = a - a0; this.wr.position.set(0, AX.pivot[0] + Math.sin(a) * 0.617, AX.pivot[1] - Math.cos(a) * 0.617); this.wr.rotation.x = rr % 6.28318;
  }
  gripPos(i, out) { return out.copy(this.grip[i]).applyQuaternion(this.stG.quaternion).add(this.steerPivot); }
}
