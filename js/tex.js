// 地面・草・葉などのテクスチャ（すべて計算で作る）
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.js';
import { noise, fbm, rng, clamp, smooth, lerp } from './util.js?v=20261222b';

function data(n, f, { srgb = false, aniso = 8 } = {}) {
  const d = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const c = f(x, y), i = (y * n + x) * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = c[3] ?? 255; }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}
// 高さ → 法線xy + 高さ（RG=法線, B=高さ, A=ちがう粗さのノイズ）
function normalTex(H, n, k, A) { return data(n, (x, y) => { const h = (i, j) => H[((j + n) % n) * n + (i + n) % n], dx = (h(x + 1, y) - h(x - 1, y)) * k, dy = (h(x, y + 1) - h(x, y - 1)) * k, l = 1 / Math.hypot(dx, dy, 1); return [128 - dx * l * 127, 128 - dy * l * 127, clamp(h(x, y), 0, 1) * 255, A ? A[y * n + x] * 255 : 255]; }); }

export function dirtTex(n = 512) {
  const H = new Float32Array(n * n), A = new Float32Array(n * n), r = rng(5);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n, v = y / n; H[y * n + x] = 0.42 + 0.34 * fbm(u * 6, v * 6, 5, 6) + 0.16 * Math.abs(noise(u * 40, v * 40, 40)) + 0.07 * noise(u * 120, v * 120, 120); A[y * n + x] = 0.5 + 0.6 * fbm(u * 4 + 9, v * 4, 4, 4); }
  // 土のかたまり・小石
  for (let k = 0; k < 1500; k++) { const cx = r() * n, cy = r() * n, big = r() < 0.12, R = big ? 6 + r() * 10 : 1.6 + r() * 4, h = big ? 0.24 : 0.17, ax = 0.7 + r() * 0.6, an = r() * 6.28, ca = Math.cos(an), sa = Math.sin(an), q = Math.ceil(R * 1.5), id = k * 3.1; for (let j = -q; j <= q; j++) for (let i = -q; i <= q; i++) { const px = (i * ca + j * sa) * ax, py = (-i * sa + j * ca) / ax, a = Math.atan2(py, px), d = Math.hypot(px, py) / (R * (1 + 0.28 * noise(a * 1.4 + id, id))); if (d < 1) { const o = (((cy | 0) + j + n) % n) * n + (((cx | 0) + i + n) % n); H[o] += h * Math.pow(1 - d * d, 0.6) * 0.9; A[o] = lerp(A[o], 0.75 + 0.25 * r(), 0.3); } } }
  return normalTex(H, n, 5.5, A);
}
// わだち（x=横 3.6m, y=進む向き 14m）
export function rutTex(n = 512) {
  const H = new Float32Array(n * n).fill(0.55), r = rng(9);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n, v = y / n; H[y * n + x] += 0.16 * noise(u * 18 + 0.6 * noise(v * 3, u * 4, 3), v * 2, 18) + 0.1 * noise(u * 44, v * 5, 44) + 0.05 * noise(u * 80, v * 60, 80); }
  for (let k = 0; k < 13; k++) { // タイヤのあと
    const u0 = r(), a1 = r() * 0.07, a2 = r() * 0.03, p1 = r() * 6.28, p2 = r() * 6.28, w = 0.017 + r() * 0.014, dp = 0.12 + r() * 0.2, fade = r() * 6.28;
    for (let y = 0; y < n; y++) { const v = y / n, c = u0 + a1 * Math.sin(v * 6.2832 + p1) + a2 * Math.sin(v * 12.566 + p2), q = Math.ceil(w * 2.4 * n), f = 0.65 + 0.35 * Math.sin(v * 6.28 + fade), kn = Math.sin(v * 6.2832 * 150) > 0.1 ? 1 : 0; for (let i = -q; i <= q; i++) { const x = Math.floor(c * n) + i, d = Math.abs((x + 0.5) / n - c) / w, o = y * n + ((x % n) + n) % n; if (d < 1) H[o] -= dp * f * (1 - d * d * 0.5) - (kn && d < 0.85 ? 0.055 : 0); else if (d < 1.9) H[o] += dp * 0.42 * f * Math.sin((d - 1) / 0.9 * 3.14); } }
  }
  return normalTex(H, n, 4.2);
}
export function grassTex(n = 512) { // 色＋高さ
  const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), r = rng(21); g.fillStyle = '#4a4a4a'; g.fillRect(0, 0, n, n);
  for (let k = 0; k < 15000; k++) { const x = r() * n, y = r() * n, a = r() * 6.28, l = 6 + r() * 15, L = 50 + (k / 15000) * 110 + r() * 45, y2 = r() < 0.13 ? 30 : 0; g.strokeStyle = `rgb(${L + y2},${L + y2 * 0.7},${L * 0.9})`; g.lineWidth = 0.8 + r() * 1.4; for (const ox of x < 20 ? [0, n] : x > n - 20 ? [0, -n] : [0]) for (const oy of y < 20 ? [0, n] : y > n - 20 ? [0, -n] : [0]) { g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(x + ox + Math.cos(a) * l * 0.5, y + oy + Math.sin(a) * l * 0.5, x + ox + Math.cos(a + 0.4) * l, y + oy + Math.sin(a + 0.4) * l); g.stroke(); } }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
const cv = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
// 透明部分の色も葉の色で うめる（遠くで黒ずまないように）
const leafy = (c, cr, cg, cb) => { const n = c.width, d = c.getContext('2d').getImageData(0, 0, n, c.height).data, o = new Uint8Array(d.length); for (let y = 0; y < c.height; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4, j = ((c.height - 1 - y) * n + x) * 4, a = d[i + 3], k = Math.min(1, a / 200); o[j] = cr + (d[i] - cr) * k; o[j + 1] = cg + (d[i + 1] - cg) * k; o[j + 2] = cb + (d[i + 2] - cb) * k; o[j + 3] = a; } const t = new THREE.DataTexture(o, n, c.height); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };
const ct = (c, a = 4) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = a; return t; };
export function tuftTex(dry) { // 草のかたまり（草の葉は白〜灰。色は材質側）
  const [c, g] = cv(256), r = rng(dry ? 3 : 4); 
  for (let k = 0; k < 86; k++) { const x = 24 + r() * 208, h = (60 + r() * 185) * (1 - Math.abs(x - 128) / 260), bend = (x - 128) * (0.35 + r() * 0.6) + (r() - 0.5) * 60, w = 3 + r() * 5, L = 120 + r() * 120; const gr = g.createLinearGradient(0, 256, 0, 256 - h); gr.addColorStop(0, `rgb(${L * 0.72},${L * 0.72},${L * 0.66})`); gr.addColorStop(1, `rgb(${L},${L},${L * 0.86})`); g.fillStyle = gr; g.beginPath(); g.moveTo(x - w, 256); g.quadraticCurveTo(x - w * 0.5 + bend * 0.25, 256 - h * 0.6, x + bend, 256 - h); g.quadraticCurveTo(x + w * 0.8 + bend * 0.25, 256 - h * 0.55, x + w, 256); g.fill(); }
  return leafy(c, 165, 165, 145);
}
export function leafTex(kind) { // 葉のしげみ
  const [c, g] = cv(512), r = rng(kind === 'pine' ? 8 : 6);
  if (kind === 'pine') { for (let b = 0; b < 15; b++) { const y0 = 256, a = -0.65 + b / 14 * 1.3, L = 300 + r() * 180; g.save(); g.translate(14, y0); g.rotate(a); g.strokeStyle = '#3c2f22'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, 0); g.lineTo(L, 0); g.stroke(); for (let k = 0; k < 150; k++) { const x = r() * L, s = r() < 0.5 ? 1 : -1, l = (24 + r() * 26) * (1.1 - x / L * 0.6), q = 46 + r() * 74; g.strokeStyle = `rgb(${q * 0.62},${q},${q * 0.55})`; g.lineWidth = 2.2; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + l * 0.75, s * l * 0.7); g.stroke(); } g.restore(); } }
  else for (let k = 0; k < 620; k++) { const a = r() * 6.28, d = Math.sqrt(r()) * 215 * (0.75 + 0.25 * Math.sin(a * 5 + 1)), x = 256 + Math.cos(a) * d, y = 256 + Math.sin(a) * d, l = 15 + r() * 15, q = 62 + (k / 620) * 78 + r() * 34; g.save(); g.translate(x, y); g.rotate(r() * 6.28); g.fillStyle = `rgb(${q * 0.72},${q},${q * 0.34})`; g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, -l * 0.62, l, 0); g.quadraticCurveTo(0, l * 0.62, -l, 0); g.fill(); g.strokeStyle = `rgba(${q * 1.15},${q * 1.3},${q * 0.7},.55)`; g.lineWidth = 1; g.beginPath(); g.moveTo(-l, 0); g.lineTo(l, 0); g.stroke(); g.restore(); }
  return kind === 'pine' ? leafy(c, 50, 78, 44) : leafy(c, 74, 104, 36);
}
export function barkTex() { const [c, g] = cv(128, 256), r = rng(12); g.fillStyle = '#5a4938'; g.fillRect(0, 0, 128, 256); for (let i = 0; i < 700; i++) { const q = 40 + r() * 80; g.fillStyle = `rgba(${q},${q * 0.84},${q * 0.66},.5)`; g.fillRect(r() * 128, r() * 256, 1 + r() * 4, 10 + r() * 40); } const t = ct(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
export function puffTex() { const n = 128, d = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n * 2 - 1, v = y / n * 2 - 1, q = Math.hypot(u, v), a = clamp((1 - q) * 1.6, 0, 1) * clamp(0.55 + 1.1 * fbm(u * 2.2 + 7, v * 2.2 + 3, 5), 0, 1), i = (y * n + x) * 4; d[i] = d[i + 1] = d[i + 2] = 205 + 50 * clamp(0.5 - v * 0.5 + 0.7 * fbm(u * 3, v * 3 + 9, 4), 0, 1); d[i + 3] = a * a * 255; } const t = new THREE.DataTexture(d, n, n); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; }
// 看板アトラス（8種）。会社名はすべて架空
export const BRANDS = [['PIYO OIL', '#ffd21f', '#1a1a1a'], ['DORON TIRE', '#e02b20', '#ffffff'], ['BURUN', '#0b3fa8', '#ffffff'], ['SORA MX', '#0fa36b', '#ffffff'], ['MOKO GEAR', '#ffffff', '#d41f5a'], ['HAYATE', '#141414', '#ff7a00'], ['GATAGATA', '#ff6a00', '#111111'], ['TSUCHI WORKS', '#f4f1e6', '#7a3f14']];
export function bannerTex() { const [c, g] = cv(1024, 1024); BRANDS.forEach(([t, b, f], i) => { const y = i * 128; g.fillStyle = b; g.fillRect(0, y, 1024, 128); g.fillStyle = f; g.globalAlpha = 0.9; g.beginPath(); g.moveTo(0, y); g.lineTo(90, y); g.lineTo(40, y + 128); g.lineTo(0, y + 128); g.fill(); g.beginPath(); g.moveTo(1024, y); g.lineTo(984, y); g.lineTo(934, y + 128); g.lineTo(1024, y + 128); g.fill(); g.globalAlpha = 1; g.font = 'italic 900 92px "Arial Black",Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 512, y + 70, 800); }); return ct(c, 8); }
