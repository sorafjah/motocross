// バイクの物理と、コンピューターの乗り手（three に依存しない。node でも動く）
import { CFG } from './cfg.js?v=20261222c';
import { clamp, lerp, smooth, damp, angDiff, noise } from './util.js?v=20261222c';
const B = CFG.bike, _n = { x: 0, y: 1, z: 0 }, _p = {};

export function makeBike(tr, s, lat, id) {
  const p = tr.pos(s, lat, {}), y = tr.height(p.x, p.z);
  return {
    id, x: p.x, y: y + B.wheelR + B.len - 0.1, z: p.z, vx: 0, vy: 0, vz: 0,
    yaw: Math.atan2(p.tx, p.tz), pitch: 0, wp: 0, lean: 0, yawRate: 0, whip: 0,
    s, lat, dist: s, lap: 0, cF: 0.1, cR: 0.1, gF: true, gR: true, air: 0, speed: 0, slip: 0, spin: 0, wheelF: 0, wheelR: 0,
    rpm: 0.2, load: 0, gear: 1, crash: 0, popT: 0, popCd: 0, offT: 0, landHit: 0, n: { x: 0, y: 1, z: 0 }, hF: 0, hR: 0,
    airTime: 0, airS: 0, wobble: 0, done: false, time: 0, laps: [], ev: [], steerF: 0,
    in: { steer: 0, gas: 0, brake: 0, pitch: 0, pop: false },
  };
}

function wheel(tr, b, sgn, cx, cy, fx, fz, dt) {
  const wx = b.x + fx * cx * sgn, wz = b.z + fz * cx * sgn, ay = b.y + cy * sgn, h = tr.height(wx, wz);
  const c = B.len - (ay - h - B.wheelR), front = sgn > 0;
  const prev = front ? b.cFr : b.cRr; const cd = prev === undefined ? 0 : clamp((c - prev) / dt, -14, 14); if (front) { b.cFr = c; b.hF = h; } else { b.cRr = c; b.hR = h; }
  if (c <= 0) return 0;
  let f = B.k * c + (cd > 0 ? B.dampC : B.dampR) * cd;
  if (c > B.travel) f += B.bottomK * (c - B.travel) + B.bottomD * Math.max(0, cd);
  return clamp(f, 0, 160);
}

// opt: { pitch, land, crash, crashAng, crashImp }（レベルごとの補助）
export function stepBike(tr, b, dt, opt) {
  const I = b.in;
  if (b.crash > 0) return;
  const cp = Math.cos(b.pitch), sp = Math.sin(b.pitch), fx = Math.sin(b.yaw), fz = Math.cos(b.yaw);
  const NF = wheel(tr, b, 1, B.half * cp, B.half * sp, fx, fz, dt), NR = wheel(tr, b, -1, B.half * cp, B.half * sp, fx, fz, dt);
  b.cF = clamp(b.cFr, 0, B.travel + 0.05); b.cR = clamp(b.cRr, 0, B.travel + 0.05);
  const gF = NF > 0, gR = NR > 0, N = NF + NR, was = b.air;
  tr.normal(b.x, b.z, _n, 0.6); b.n.x = damp(b.n.x, _n.x, 18, dt); b.n.y = damp(b.n.y, _n.y, 18, dt); b.n.z = damp(b.n.z, _n.z, 18, dt);
  let ax = 0, ay = -B.g, az = 0, tq = 0;
  let vf = b.vx * fx + b.vz * fz; const rx = -fz, rz = fx; let vs = b.vx * rx + b.vz * rz;  // r は右むき
  b.speed = Math.hypot(b.vx, b.vz);
  // サスペンション：それぞれの車輪の下の面に垂直に押し返す
  for (const [f, sg] of [[NF, 1], [NR, -1]]) if (f > 0) {
    tr.normal(b.x + fx * B.half * cp * sg, b.z + fz * B.half * cp * sg, _n, 0.5);
    ax += _n.x * f; ay += _n.y * f; az += _n.z * f; tq += sg * f * B.half * cp;
  }
  const slope = Math.atan2(-(b.n.x * fx + b.n.z * fz), b.n.y), gripN = clamp(N / B.g, 0, 1.8);
  let gas = clamp(I.gas, 0, 1), brk = clamp(I.brake, 0, 1); const off = Math.abs(b.lat) > tr.half + 1.2;
  if (N > 0) {
    // 駆動・ブレーキは地面にそって
    const k = clamp(vf / B.vmax, 0, 1.2); let drv = gR ? gas * B.engine * Math.max(0, 1 - Math.pow(k, 2.6)) * clamp(NR / (B.g * 0.42), 0, 1) : 0;
    if (off) drv *= 0.72;
    const turnLoad = Math.min(1, Math.abs(b.yawRate * vf) / 13); drv *= 1 - 0.3 * turnLoad;
    let res = (B.coast * (1 - gas) + 0.0022 * vf * vf + (off ? B.grass * smooth(3, 14, vf) : 0)) * Math.sign(vf) * Math.min(1, Math.abs(vf));
    let br = 0; if (brk > 0) { if (vf > 0.4) br = brk * B.brake * Math.min(1, gripN); else if (!gas) br = -2.6 * brk * (vf > -2.5 ? 1 : 0); }
    const f = drv - res - br, cs = Math.cos(slope), sn = Math.sin(slope);
    ax += fx * f * cs; az += fz * f * cs; ay += f * sn; tq += clamp(drv * 0.28 - Math.max(0, br) * 0.3, -3, 3) * 0.9;
    // 曲がる：バームに乗ると、よりよく曲がれる
    const inside = Math.sign(I.steer) || 1, bank = clamp((b.n.x * rx + b.n.z * rz) * inside, -0.5, 0.8);
    const latMax = (off ? 0.75 : 1) * (B.grip + (bank > 0 ? B.bermGrip * bank : 9 * bank)), v = Math.abs(vf);
    const yr = Math.min(v / B.steerMin, latMax / Math.max(v, 1.5), 2.6);
    b.yawRate = damp(b.yawRate, I.steer * yr * (vf < -0.3 ? -1 : 1), 7.5, dt);
    const want = -vs * B.latDamp, lim = (B.grip * 1.5 + B.bermGrip * Math.max(0, bank)) * Math.min(1.2, gripN), la = clamp(want, -lim, lim);
    ax += rx * la; az += rz * la;
    b.slip = damp(b.slip, clamp(-I.steer * (0.10 + 0.2 * gas) * smooth(4, 11, v) - brk * I.steer * 0.12, -0.4, 0.4), 6, dt);
    b.spin = gR ? clamp(gas * (1.25 - k) + brk * 0.3, 0, 1) : 0;
  } else {
    b.spin = 0; b.slip = damp(b.slip, 0, 4, dt);
    b.yawRate = damp(b.yawRate, I.steer * B.airYaw * 0.35, 3, dt);
    ax += rx * I.steer * B.airSide; az += rz * I.steer * B.airSide;
  }
  // コースの外へは行きすぎない（やわらかい壁）
  const over = Math.abs(b.lat) - (tr.half + 3.2);
  if (over > 0 && over < 12) { const q = tr.at(tr.TX, b.s), w = tr.at(tr.TZ, b.s), sd = Math.sign(b.lat), ox = w * sd, oz = -q * sd, vo = b.vx * ox + b.vz * oz, f = over * 7 + Math.max(0, vo) * 3.2; ax -= ox * f; az -= oz * f; }
  // ふみきり
  b.popCd -= dt; b.popT = Math.max(0, b.popT - dt);
  if (I.pop && b.popCd <= 0 && gR && !I.popHeld) { const lip = smooth(0.12, 0.3, slope); const u = lerp(B.pop, B.popLip, lip); b.vy += u; b.wp += 0.5 * (1 - lip); b.popCd = 0.7; b.popT = 0.25; b.ev.push(['pop', u]); }
  I.popHeld = I.pop;

  // 空中
  if (N <= 0) {
    if (b.air === 0) { b.airS = b.s; b.airTrim = 0; b.airPlan = null; }
    b.air += dt; if (!b.airPlan) { b.airY0 = b.y; b.airPlan = plan(tr, b); }
    if (b.air > 0.12) {
      if ( b.airPlan.t < b.air - 0.1) b.airPlan = plan(tr, b);
      const pl = b.airPlan, left = Math.max(0.05, pl.at - b.air);
      let goal = clamp(pl.slope, -0.7, 0.6); if (left > 0.5) goal = lerp(goal, clamp(Math.atan2(b.vy, Math.max(3, b.speed)) * 0.6, -0.6, 0.6), smooth(0.5, 1.1, left));
      const a = opt.pitch; tq += B.inertia * (a * a * 0.9 * (goal - b.pitch) - a * 1.75 * b.wp);
      tq += B.inertia * (I.pitch * B.airPitch + (gas - 0.35) * 0.35 - brk * 1.6);
      // 着地点が坂の頭や手前なら、ほんの少しだけ前後にずらす（チート）
      if (opt.land && pl.j) { const err = clamp((pl.j.sweet - pl.s) / Math.max(0.3, left), -1.1, 1.1) * opt.land; ax += fx * err * 0.9; az += fz * err * 0.9; }
      b.whip = damp(b.whip, I.steer * smooth(0.25, 0.7, left) * smooth(0.15, 0.4, b.air) * 0.95, 5, dt);
    }
    tq -= B.inertia * b.wp * 0.8;
  } else {
    if (was > 0.16) {
      const imp = Math.max(0, -(b.vx * b.n.x + b.vy * b.n.y + b.vz * b.n.z)), mis = b.pitch - slope;
      b.landHit = imp; b.airTime = was; const flat = imp > 7.2;
      b.ev.push(['land', imp, was, mis, b.whip]);
      if (opt.crash && was > 0.3 && (Math.abs(mis) > opt.crashAng || imp > opt.crashImp || Math.abs(b.whip) > 0.75)) { b.ev.push(['crash', imp]); b.crash = 1e-6; return; }
      if (was > 0.5) { if (flat) { const k = 1 - clamp((imp - 7.2) * 0.075, 0, 0.38); b.vx *= k; b.vz *= k; b.wobble = 1; } else if (imp < 5.2 && Math.abs(mis) < 0.3) { b.ev.push(['nice', was]); b.vx += fx * 0.8; b.vz += fz * 0.8; } }
    }
    b.air = 0; b.whip = damp(b.whip, 0, 12, dt);
    // 前輪がういたままひっくり返らないように
    const e = b.pitch - slope; if (e > 0.35) tq -= B.inertia * 26 * (e - 0.35); if (e < -0.35) tq -= B.inertia * 26 * (e + 0.35);
    tq += B.inertia * I.pitch * 2.2 - B.inertia * b.wp * 2.2;
  }
  b.wp += tq / B.inertia * dt; b.wp = clamp(b.wp, -5, 5); b.pitch += b.wp * dt; b.pitch = clamp(b.pitch, -1.5, 1.5);
  b.yaw -= b.yawRate * dt;   // steer>0 は右
  b.vx += ax * dt; b.vy += ay * dt; b.vz += az * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
  // 地面にめりこまない
  const gy = tr.height(b.x, b.z) + B.wheelR + B.len - B.travel - 0.12; if (b.y < gy) { b.y = gy; const vn = b.vx * b.n.x + b.vy * b.n.y + b.vz * b.n.z; if (vn < 0) { b.vx -= b.n.x * vn; b.vy -= b.n.y * vn; b.vz -= b.n.z * vn; } }
  // 見た目のかたむき
  const lg = b.air > 0.1 ? b.whip : clamp(Math.atan(b.yawRate * vf / B.g) * 0.98, -0.98, 0.98);
  b.lean = damp(b.lean, lg, b.air > 0.1 ? 6 : 8, dt); b.steerF = damp(b.steerF, I.steer * clamp(1.1 - b.speed / 16, 0.12, 1) * 0.5 - b.slip * 0.9, 9, dt); b.wobble = damp(b.wobble, 0, 2.6, dt);
  // 車輪・エンジン
  b.wheelF += vf / B.wheelR * dt; b.wheelR += (vf + b.spin * 5 + (gR ? 0 : gas * 6)) / B.wheelR * dt;
  const G = [0, 6.5, 10.5, 15, 20, 27]; if (vf > G[b.gear] * 0.95 && b.gear < 5) b.gear++; else if (b.gear > 1 && vf < G[b.gear - 1] * 0.72) b.gear--;
  const rp = gR ? clamp(vf / G[b.gear], 0.16, 1) * 0.86 + b.spin * 0.13 : lerp(0.3, 1.05, gas); b.rpm = damp(b.rpm, clamp(rp, 0.16, 1.08), gR ? 12 : 9, dt); b.load = damp(b.load, gas * (gR ? 1 : 0.55), 14, dt);
}

// 着地の予想：いつ・どこに・どんな坂へ
function plan(tr, b) {
  let x = b.x, y = b.y - B.len - B.wheelR + 0.08, z = b.z, vy = b.vy, t = 0; const h = 0.05;
  while (t < 3.5) { t += h; vy -= B.g * h; x += b.vx * h; z += b.vz * h; y += vy * h; if (y < tr.height(x, z) && t > 0.1) break; }
  const sp = Math.max(0.1, b.speed), fx = b.vx / sp, fz = b.vz / sp, a = tr.height(x - fx * 0.7, z - fz * 0.7), c = tr.height(x + fx * 0.9, z + fz * 0.9);
  tr.locate(x, z, b.s + sp * t * 0.9, _p, 12); let j = null; for (const q of tr.jumps) if (b.airS > q.s0 - 1 && b.airS < q.land - 1 && _p.s > q.land - 6 && _p.s < q.end + 5) j = q;
  return { y: y + B.len + B.wheelR - 0.08, t: b.air, at: b.air + t, slope: Math.atan2(c - a, 1.6), s: _p.s, j };
}

export function track(tr, b) {
  const o = tr.locate(b.x, b.z, b.s, _p); let d = o.s - b.s; if (d < -tr.L / 2) d += tr.L; if (d > tr.L / 2) d -= tr.L; b.dist += d; b.s = o.s; b.lat = o.lat;
}
export function respawn(tr, b, back = 6) {
  // ジャンプの途中には出さない
  let s = b.s - back; for (const j of tr.jumps) if (s > j.s0 - 16 && s < j.end) s = j.end + 3;
  const lat = clamp(b.lat, -2, 2), p = tr.pos(s, lat, {}), v = 7; b.x = p.x; b.z = p.z; b.y = tr.height(p.x, p.z) + B.wheelR + B.len - 0.08; b.vx = p.tx * v; b.vz = p.tz * v; b.vy = 0; b.yaw = Math.atan2(p.tx, p.tz);
  b.pitch = b.wp = b.lean = b.yawRate = b.whip = b.slip = 0; b.crash = 0; b.air = 0; b.offT = 0; b.cFr = b.cRr = undefined; b.gear = 1;
  b.dist += s - b.s; b.s = ((s % tr.L) + tr.L) % tr.L; b.lat = lat;
}

// 走る線をねらうハンドルと、速さの目標
export function pilot(tr, b, o, k, lane = 0) {
  const look = 4.5 + b.speed * 0.42, ln = tr.at(tr.line, b.s + look), wide = Math.abs(ln) / 2.5, lat = clamp(ln + lane * (1 - wide * 0.45), -tr.half + 0.9, tr.half - 0.9);
  tr.pos(b.s + look, lat, _p); const want = Math.atan2(_p.x - b.x, _p.z - b.z), e = angDiff(want, b.yaw), v = Math.max(4, b.speed);
  // 曲率で追う（pure pursuit）
  const yr = 2 * Math.sin(-e) * v / look, max = Math.min(v / B.steerMin, 11.5 / v, 2.6); o.steer = clamp(yr / max * 1.05, -1, 1);
  const vt = tr.at(tr.speed, b.s + b.speed * 0.12); o.vt = vt;
  let near = false; for (const j of tr.jumps) if (b.s > j.s0 - 10 && b.s < j.lip + 1) near = true;
  const T = vt * (near ? lerp(k, 1, 0.75) : k), d = T - b.speed; o.gas = clamp(d * 0.9 + 0.25, 0, 1); o.brake = clamp(-d * 0.35 - 0.25, 0, 1); o.near = near; return o;
}
const AI_OPT = { pitch: 9, land: 1, crash: false };
export function stepAI(tr, b, dt, k, t) {
  const a = b.ai, o = b.in; a.lane = damp(a.lane, a.goal, 0.8, dt); a.next -= dt; if (a.next < 0) { a.next = 2 + 3 * a.r(); a.goal = (a.r() * 2 - 1) * 3.4; a.k = 1 + (a.r() - 0.5) * 0.05; }
  pilot(tr, b, o, k * a.skill * a.k, a.lane); o.pitch = 0; o.pop = o.near && a.r() < 0.004; if (b.air > 0.2) o.steer = clamp(o.steer * 0.5 + noise(b.dist * 0.02, b.id * 9) * a.style, -1, 1);
  return AI_OPT;
}
// バイクどうしのぶつかり（前後に2つの丸）
export function collide(list) {
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i], b = list[j]; if (a.crash || b.crash || Math.abs(a.y - b.y) > 1.1) continue; const dx0 = b.x - a.x, dz0 = b.z - a.z; if (dx0 * dx0 + dz0 * dz0 > 9) continue;
    for (const u of [-0.55, 0.55]) for (const w of [-0.55, 0.55]) {
      const dx = dx0 + Math.sin(b.yaw) * w - Math.sin(a.yaw) * u, dz = dz0 + Math.cos(b.yaw) * w - Math.cos(a.yaw) * u, d = Math.hypot(dx, dz), m = 0.92;
      if (d < m && d > 1e-3) { const q = (m - d) * 0.25, nx = dx / d, nz = dz / d; a.x -= nx * q; a.z -= nz * q; b.x += nx * q; b.z += nz * q; const rv = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz; if (rv < 0) { const f = rv * 0.3; a.vx += nx * f; a.vz += nz * f; b.vx -= nx * f; b.vz -= nz * f; if (rv < -1.2) { a.ev.push(['bump', -rv]); b.ev.push(['bump', -rv]); } } }
    }
  }
}
