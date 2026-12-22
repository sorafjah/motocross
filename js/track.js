// コースの中心線・地形の高さマップ（three に依存しない。node でも動く）
import { clamp, lerp, smooth, noise, fbm } from './util.js?v=20261222d';
import { CFG } from './cfg.js?v=20261222d';

const cr = (a, b, c, d, t) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);

export function buildTrack(course) {
  const pts = course.pts, n = pts.length, raw = [];
  for (let i = 0; i < n; i++) for (let k = 0; k < 40; k++) {
    const a = pts[(i + n - 1) % n], b = pts[i], c = pts[(i + 1) % n], d = pts[(i + 2) % n], t = k / 40;
    raw.push([cr(a[0], b[0], c[0], d[0], t), cr(a[1], b[1], c[1], d[1], t)]);
  }
  // 等間隔（約0.5m）に置きなおし、少しならす
  const resample = (src, step) => {
    const cum = [0]; for (let i = 1; i <= src.length; i++) { const p = src[i % src.length], q = src[i - 1]; cum.push(cum[i - 1] + Math.hypot(p[0] - q[0], p[1] - q[1])); }
    const L = cum[src.length], N = Math.round(L / step), out = []; let j = 0;
    for (let i = 0; i < N; i++) { const s = i * L / N; while (cum[j + 1] < s) j++; const t = (s - cum[j]) / (cum[j + 1] - cum[j]), p = src[j], q = src[(j + 1) % src.length]; out.push([lerp(p[0], q[0], t), lerp(p[1], q[1], t)]); }
    return { out, L };
  };
  let { out } = resample(raw, 0.5);
  for (let k = 0; k < 60; k++) out = out.map((p, i) => { const a = out[(i + out.length - 4) % out.length], b = out[(i + 4) % out.length]; return [p[0] * 0.6 + (a[0] + b[0]) * 0.2, p[1] * 0.6 + (a[1] + b[1]) * 0.2]; });
  const r2 = resample(out, 0.5), P = r2.out, N = P.length, L = r2.L, ds = L / N;
  const X = new Float32Array(N), Z = new Float32Array(N), TX = new Float32Array(N), TZ = new Float32Array(N), K = new Float32Array(N), KS = new Float32Array(N);
  for (let i = 0; i < N; i++) { X[i] = P[i][0]; Z[i] = P[i][1]; }
  for (let i = 0; i < N; i++) { const a = (i + N - 2) % N, b = (i + 2) % N; let tx = X[b] - X[a], tz = Z[b] - Z[a]; const l = Math.hypot(tx, tz); TX[i] = tx / l; TZ[i] = tz / l; }
  // 曲がり K>0 は「左（+lat 側）」へ曲がる
  for (let i = 0; i < N; i++) { const a = (i + N - 6) % N, b = (i + 6) % N; K[i] = -(TX[a] * TZ[b] - TZ[a] * TX[b]) / (12 * ds); }
  const box = (src, w) => { const d = new Float32Array(N); let s = 0; for (let k = -w; k <= w; k++) s += src[(k + N) % N]; for (let i = 0; i < N; i++) { d[i] = s / (2 * w + 1); s += src[(i + w + 1) % N] - src[(i - w + N) % N]; } return d; };
  KS.set(box(box(K, 8), 8));

  // もとの地形
  const sd = course.seed * 13.7;
  const natural = (x, z) => {
    const r = Math.hypot(x / 215, z / 165), rim = smooth(0.85, 1.7, r);
    return course.hills * (fbm(x * 0.0085 + sd, z * 0.0085 + sd, 3) * 1.15) + fbm(x * 0.05 + sd, z * 0.05, 3) * 0.7 + rim * rim * (22 + 26 * fbm(x * 0.006 + 5, z * 0.006 + sd, 3));
  };
  let base = new Float32Array(N); for (let i = 0; i < N; i++) base[i] = natural(X[i], Z[i]);
  base = box(box(base, 26), 26);

  // ジャンプなど
  const feat = new Float32Array(N), jumps = [];
  const put = (s, h) => { const i = ((Math.round(s / ds) % N) + N) % N; feat[i] = Math.max(feat[i], h); };
  const span = (s0, len, f) => { for (let d = 0; d <= len; d += ds * 0.5) put(s0 + d, f(d, d / len)); };
  for (const f of course.feats || []) {
    if (f.t === 'table' || f.t === 'double' || f.t === 'triple') {
      const { s, h, up, top, down } = f, h2 = f.h2 ?? h;
      span(s, up, (d, t) => h * Math.pow(t, 1.55));
      if (f.t === 'table') span(s + up, top, (d, t) => lerp(h, h2, t));
      else {
        const e = Math.min(3.2, top * 0.24);
        span(s + up, top, (d, t) => { const v = Math.max(0.12 * h, h * (1 - smooth(0, e, d)), h2 * smooth(top - e * 1.7, top, d)); return f.t === 'triple' ? Math.max(v, h * 0.62 * Math.pow(Math.max(0, Math.cos((d - top / 2) * 0.62)) * (Math.abs(d - top / 2) < 2.5 ? 1 : 0), 1)) : v; });
      }
      span(s + up + top, down, (d, t) => h2 * (1 - t) * (1 - t * t * 0.0) * (t > 0.8 ? 1 - (t - 0.8) * 0.6 : 1));
      jumps.push({ type: f.t, s0: s, lip: s + up, land: s + up + top, end: s + up + top + down, h, h2, up, top, down });
    } else if (f.t === 'whoops') { for (let i = 0; i < f.n; i++) span(f.s + i * f.gap, f.gap, (d, t) => f.h * Math.pow(Math.sin(t * Math.PI), 1.6)); }
    else if (f.t === 'roll') { for (let i = 0; i < f.n; i++) span(f.s + i * f.gap, f.gap, (d, t) => f.h * Math.pow(Math.sin(t * Math.PI), 2)); }
  }
  const prof = box(feat, 1);
  // ブレーキバンプ（曲がりの手前のデコボコ）
  const chop = new Float32Array(N);
  for (let i = 0; i < N; i++) { let k = 0; for (let j = 10; j < 60; j += 5) k = Math.max(k, Math.abs(KS[(i + j) % N])); if (Math.abs(KS[i]) < 0.03) chop[i] = smooth(0.05, 0.085, k); }
  const chopS = box(chop, 10);

  // 高さマップ
  const { cell, w, d } = CFG.grid, nx = Math.round(w / cell) + 1, nz = Math.round(d / cell) + 1, x0 = -w / 2, z0 = -d / 2;
  const H = new Float32Array(nx * nz), S = new Float32Array(nx * nz).fill(-1), LT = new Float32Array(nx * nz).fill(99), D2 = new Float32Array(nx * nz).fill(1e9);
  const R = 17, half = course.half;
  for (let i = 0; i < N; i++) {
    const cx = X[i], cz = Z[i], ix0 = Math.max(0, Math.ceil((cx - R - x0) / cell)), ix1 = Math.min(nx - 1, Math.floor((cx + R - x0) / cell)), iz0 = Math.max(0, Math.ceil((cz - R - z0) / cell)), iz1 = Math.min(nz - 1, Math.floor((cz + R - z0) / cell));
    for (let iz = iz0; iz <= iz1; iz++) for (let ix = ix0; ix <= ix1; ix++) {
      const dx = x0 + ix * cell - cx, dz = z0 + iz * cell - cz, q = dx * dx + dz * dz, k = iz * nx + ix;
      if (q < D2[k]) { D2[k] = q; S[k] = i * ds + dx * TX[i] + dz * TZ[i]; LT[k] = dx * TZ[i] - dz * TX[i]; }
    }
  }
  const at = (arr, s) => { let u = ((s / ds) % N + N) % N; const i = u | 0, f = u - i; return arr[i % N] * (1 - f) + arr[(i + 1) % N] * f; };
  const surf = (s, lat) => {
    const k = at(KS, s), a = Math.abs(k), side = -Math.sign(k) * lat;       // side>0 が外側
    const berm = smooth(0.022, 0.06, a) * 1.75;
    const t = clamp((side + 0.6) / (half + 0.2), 0, 1.25);
    const edge = 0.16 * smooth(half - 1.2, half, Math.abs(lat));
    return at(base, s) + at(prof, s) + berm * Math.pow(t, 1.9) + edge
      + at(chopS, s) * 0.075 * (1 + 0.7 * noise(lat * 0.5, s * 0.1)) * Math.sin(s * 2.9 + noise(s * 0.3, lat * 0.35) * 2.2)
      + noise(s * 0.33, lat * 0.45) * 0.045 + noise(s * 0.9, lat * 1.4) * 0.018;
  };
  for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
    const k = iz * nx + ix, x = x0 + ix * cell, z = z0 + iz * cell; let h = natural(x, z);
    if (S[k] >= 0 || LT[k] < 90) {
      const al = Math.sqrt(D2[k]), b = 1 - smooth(half + 0.6, half + 9.5, al);
      if (b > 0) {
        const s = S[k], lat = LT[k], over = Math.max(0, al - half), flat = at(base, s);
        // ジャンプとバームは外へ早めに落とす
        const local = surf(s, clamp(lat, -half - 0.5, half + 0.5)) - flat;
        h = lerp(h, flat, b) + local * (1 - smooth(0.4, 3.6, over));
      }
    }
    H[k] = h;
  }
  const height = (x, z) => {
    let u = (x - x0) / cell, v = (z - z0) / cell; if (u < 0 || v < 0 || u >= nx - 1 || v >= nz - 1) return natural(x, z);
    const i = u | 0, j = v | 0, k = j * nx + i; u -= i; v -= j;
    // 表示の三角形とぴったり同じ面で補間する
    const a = H[k], b = H[k + 1], c = H[k + nx], e = H[k + nx + 1];
    return u + v <= 1 ? a + (b - a) * u + (c - a) * v : e + (c - e) * (1 - u) + (b - e) * (1 - v);
  };
  const normal = (x, z, o, e = 0.45) => { const a = (height(x - e, z) - height(x + e, z)) / (2 * e), b = (height(x, z - e) - height(x, z + e)) / (2 * e), l = 1 / Math.hypot(a, 1, b); o.x = a * l; o.y = l; o.z = b * l; return o; };
  const pos = (s, lat, o = {}) => { const tx = at(TX, s), tz = at(TZ, s); o.x = at2(X, s) + tz * lat; o.z = at2(Z, s) - tx * lat; o.tx = tx; o.tz = tz; return o; };
  const at2 = at;
  // 近くだけ探して s と lat を更新する（ショートカットで周回数が増えないように）
  const locate = (x, z, sPrev, o, win = 14) => {
    let bi = 0, bd = 1e9; const c = Math.round(sPrev / ds), m = Math.ceil(win / ds);
    for (let k = -m; k <= m; k += 2) { const i = ((c + k) % N + N) % N, dx = x - X[i], dz = z - Z[i], q = dx * dx + dz * dz; if (q < bd) { bd = q; bi = i; } }
    for (const i0 of [(bi + 1) % N, (bi + N - 1) % N]) { const dx = x - X[i0], dz = z - Z[i0], q = dx * dx + dz * dz; if (q < bd) { bd = q; bi = i0; } }
    const dx = x - X[bi], dz = z - Z[bi]; o.s = ((bi * ds + dx * TX[bi] + dz * TZ[bi]) % L + L) % L; o.lat = dx * TZ[bi] - dz * TX[bi]; return o;
  };
  const tr = { course, D2, L, N, ds, X, Z, TX, TZ, K: KS, base, prof, jumps, half, H, S, LT, nx, nz, x0, z0, cell, height, normal, natural, pos, locate, at };
  tr.speed = speedProfile(tr); tr.line = racingLine(tr);
  return tr;
}

// ジャンプの「ちょうどいい速さ」：ふみきりの角度と、着地の坂の中ほどまでの距離から求める
export function jumpSpeed(tr, j) {
  const g = CFG.bike.g, e = 0.9, tan = (tr.at(tr.prof, j.lip - 0.4) + tr.at(tr.base, j.lip - 0.4) - tr.at(tr.prof, j.lip - 0.4 - 2 * e) - tr.at(tr.base, j.lip - 0.4 - 2 * e)) / (2 * e);
  const land = j.land + j.down * 0.36, d = land - j.lip, y0 = tr.at(tr.prof, j.lip) + tr.at(tr.base, j.lip), y1 = tr.at(tr.prof, land) + tr.at(tr.base, land);
  const c2 = 1 / (1 + tan * tan), drop = d * tan - (y1 - y0);
  return { v: Math.sqrt(g * d * d / (2 * c2 * drop)), ang: Math.atan(tan), land };
}
function speedProfile(tr) {
  const { N, ds, K } = tr, v = new Float32Array(N);
  for (let i = 0; i < N; i++) { const k = Math.max(Math.abs(K[i]), 0.004); v[i] = Math.min(25, Math.sqrt((7.6 + 50 * Math.min(k, 0.1)) / k)); }
  for (const j of tr.jumps) {
    const q = jumpSpeed(tr, j); q.v *= 0.95; /* サスの反発で少し高く飛ぶぶん */ j.v = q.v; j.ang = q.ang; j.sweet = q.land;
    for (let s = j.lip - 7; s < j.land; s += ds) { const i = ((Math.round(s / ds) % N) + N) % N; v[i] = Math.min(v[i], q.v * 1.0); }
  }
  for (const f of tr.course.feats || []) if (f.t === 'whoops') for (let s = f.s - 2; s < f.s + f.n * f.gap; s += ds) { const i = ((Math.round(s / ds) % N) + N) % N; v[i] = Math.min(v[i], 14.5); }
  for (let r = 0; r < 2; r++) for (let i = N - 1; i >= 0; i--) { const n = v[(i + 1) % N]; v[i] = Math.min(v[i], Math.sqrt(n * n + 2 * 6.2 * ds)); }
  return v;
}
function racingLine(tr) {
  // 曲がりでは外のバームに乗り、出口で広がる
  const { N, K } = tr, l = new Float32Array(N); for (let i = 0; i < N; i++) l[i] = -Math.sign(K[i]) * smooth(0.02, 0.07, Math.abs(K[i])) * 2.5;
  let a = l; for (let r = 0; r < 3; r++) { const b = new Float32Array(N); for (let i = 0; i < N; i++) { let s = 0; for (let k = -12; k <= 12; k++) s += a[(i + k + N) % N]; b[i] = s / 25; } a = b; } return a;
}
