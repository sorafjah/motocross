// 音：単気筒エンジンの「爆発」を1回ずつ計算して並べ、回転数に合わせて混ぜる
import { clamp, rng } from './util.js?v=20261222c';
export class Sound {
  constructor() { this.ok = false; this.mute = false; this.v = []; }
  init() {
    if (this.ok) { this.c.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const c = this.c = new C(); c.resume(); this.ok = true;
    this.out = c.createGain(); this.out.gain.value = this.mute ? 0 : 0.85; const cp = c.createDynamicsCompressor(); cp.threshold.value = -16; cp.ratio.value = 5; this.out.connect(cp).connect(c.destination);
    this.F = [20, 42, 78]; this.on = this.F.map(f => this.engine(f, true)); this.off = this.F.map(f => this.engine(f, false)); this.noiseB = this.mkNoise();
    for (let i = 0; i < 4; i++) this.v.push(this.voice(i ? 0.5 : 0.9));
    const loop = (f, q, type = 'bandpass') => { const s = c.createBufferSource(); s.buffer = this.noiseB; s.loop = true; const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(b).connect(g).connect(this.out); s.start(); return { b, g }; };
    this.wind = loop(500, 0.5); this.dirt = loop(900, 0.7); this.crowd = loop(1050, 0.8); this.crowd2 = loop(480, 1.2);
  }
  mkNoise() { const c = this.c, b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }
  engine(f, on) {
    const c = this.c, sr = c.sampleRate, cyc = 26, n = Math.round(sr / f * cyc), b = c.createBuffer(1, n, sr), d = b.getChannelData(0), r = rng(f * 7 + (on ? 1 : 0)), H = on ? [[92, 46, 1], [184, 70, 0.75], [310, 95, 0.6], [560, 150, 0.42], [1150, 260, 0.3], [2300, 420, 0.16]] : [[84, 52, 0.8], [168, 80, 0.5], [300, 120, 0.25], [640, 220, 0.1]];
    for (let k = 0; k < cyc; k++) { const o = Math.round((k + (r() - 0.5) * 0.02) * n / cyc), a = (on ? 0.92 : 0.7) + r() * (on ? 0.16 : 0.5), pop = !on && r() < 0.12 ? 1.7 : 1, len = Math.min(n, Math.round(sr * 0.085)), nz = on ? 0.5 : 0.28, ph = H.map(() => r() * 0.5); let lp = 0; for (let i = 0; i < len; i++) { const t = i / sr; let s = 0; for (let q = 0; q < H.length; q++) { const h = H[q]; s += h[2] * Math.exp(-t * h[1]) * Math.sin(6.2832 * h[0] * t * (1 - t * 1.2) + ph[q]); } lp += ((r() * 2 - 1) - lp) * 0.45; s += lp * nz * Math.exp(-t * 130) * 2; d[(((o + i) % n) + n) % n] += s * a * pop * Math.min(1, i / 14); } }
    for (let i = 0; i < n; i++) d[i] += (r() * 2 - 1) * 0.02; let m = 0; for (let i = 0; i < n; i++) { d[i] = Math.tanh(d[i] * (on ? 1.5 : 0.9)); m += d[i] * d[i]; } m = Math.sqrt(m / n); for (let i = 0; i < n; i++) d[i] *= 0.24 / m; return b;
  }
  voice(vol) {
    const c = this.c, g = c.createGain(), lp = c.createBiquadFilter(), pan = c.createStereoPanner ? c.createStereoPanner() : null, L = []; g.gain.value = 0; lp.type = 'lowpass'; lp.frequency.value = 3000; for (const set of [this.on, this.off]) for (const b of set) { const s = c.createBufferSource(), k = c.createGain(); s.buffer = b; s.loop = true; k.gain.value = 0; s.connect(k).connect(lp); s.start(0, Math.random() * b.duration); L.push({ s, k }); } lp.connect(g); if (pan) g.connect(pan).connect(this.out); else g.connect(this.out); return { g, lp, pan, L, vol };
  }
  setVoice(i, rpm, load, gain, pan = 0, dop = 1) {
    if (!this.ok) return; const v = this.v[i], t = this.c.currentTime, f = (13 + rpm * 76) * dop, F = this.F; let w = [0, 0, 0]; if (f < F[0]) w[0] = 1; else if (f > F[2]) w[2] = 1; else { const a = f < F[1] ? 0 : 1, k = Math.log(f / F[a]) / Math.log(F[a + 1] / F[a]); w[a] = Math.cos(k * 1.5708); w[a + 1] = Math.sin(k * 1.5708); }
    for (let q = 0; q < 3; q++) for (const o of [0, 3]) { const L = v.L[q + o]; L.s.playbackRate.setTargetAtTime(clamp(f / F[q], 0.3, 3), t, 0.025); L.k.gain.setTargetAtTime(w[q] * (o ? 1 - load * 0.92 : 0.15 + load * 0.95), t, 0.03); } v.lp.frequency.setTargetAtTime(700 + 3600 * load + 2600 * rpm, t, 0.04); v.g.gain.setTargetAtTime(gain * v.vol, t, 0.05); if (v.pan) v.pan.pan.setTargetAtTime(clamp(pan, -0.9, 0.9), t, 0.05);
  }
  amb(speed, ground, slip, cheer) { if (!this.ok) return; const t = this.c.currentTime, s = (p, v) => p.setTargetAtTime(v, t, 0.08); s(this.wind.g.gain, Math.pow(clamp(speed / 26, 0, 1), 2) * 0.13); s(this.wind.b.frequency, 350 + speed * 22); s(this.dirt.g.gain, ground ? clamp(speed / 22, 0, 1) * 0.045 + slip * 0.1 : 0); const w = 0.75 + 0.25 * Math.sin(t * 1.7) * Math.sin(t * 0.9); s(this.crowd.g.gain, cheer * 0.075 * w); s(this.crowd2.g.gain, cheer * 0.06 * w); }
  quiet() { if (!this.ok) return; const t = this.c.currentTime; for (const v of this.v) v.g.gain.setTargetAtTime(0, t, 0.08); for (const v of [this.wind, this.dirt, this.crowd, this.crowd2]) v.g.gain.setTargetAtTime(0, t, 0.1); }
  hit(f, dur, gain, type = 'lowpass', q = 0.8, delay = 0) { if (!this.ok) return; const c = this.c, t = c.currentTime + delay, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noiseB; b.type = type; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(Math.max(40, f * 0.35), t + dur); b.Q.value = q; g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); s.connect(b).connect(g).connect(this.out); s.start(t, Math.random()); s.stop(t + dur + 0.05); }
  tone(f, dur, gain, type = 'square', delay = 0, f2 = f) { if (!this.ok) return; const c = this.c, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + 0.01); g.gain.setValueAtTime(gain, t + dur * 0.7); g.gain.linearRampToValueAtTime(0.0001, t + dur); o.connect(g).connect(this.out); o.start(t); o.stop(t + dur + 0.02); }
  land(i) { const k = clamp(i / 11, 0.1, 1); this.hit(260, 0.22, 0.55 * k); this.tone(82, 0.16, 0.4 * k, 'sine', 0, 42); this.hit(2400, 0.12, 0.09 * k, 'bandpass'); if (k > 0.6) this.hit(1500, 0.09, 0.16, 'bandpass', 5, 0.03); }
  crash() { this.hit(900, 0.5, 0.6); this.hit(3200, 0.28, 0.22, 'bandpass', 3, 0.05); this.hit(420, 0.5, 0.5, 'lowpass', 1, 0.22); for (let i = 0; i < 4; i++) this.tone(300 + Math.random() * 900, 0.07, 0.07, 'triangle', 0.05 + i * 0.13); }
  bump() { this.hit(700, 0.1, 0.22, 'bandpass', 1.5); this.tone(210, 0.06, 0.08, 'triangle'); }
  gate() { this.hit(2600, 0.18, 0.4, 'bandpass', 2); this.tone(520, 0.1, 0.15, 'square', 0, 180); this.hit(500, 0.2, 0.4, 'lowpass', 1, 0.06); }
  beep(go) { this.tone(go ? 1040 : 620, go ? 0.55 : 0.16, 0.13); }
  horn() { for (const f of [311, 392, 466]) this.tone(f, 0.9, 0.07, 'sawtooth'); }
  fanfare() { [523, 659, 784, 1047].forEach((f, i) => { this.tone(f, i === 3 ? 0.7 : 0.16, 0.12, 'square', i * 0.15); this.tone(f / 2, i === 3 ? 0.7 : 0.16, 0.1, 'triangle', i * 0.15); }); }
  ui() { this.tone(880, 0.06, 0.06, 'triangle'); }
  setMute(m) { this.mute = m; if (this.ok) this.out.gain.setTargetAtTime(m ? 0 : 0.85, this.c.currentTime, 0.03); }
}
