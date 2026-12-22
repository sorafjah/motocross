import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.js';
import { CFG, COURSES, VERSION } from './cfg.js?v=20261222b';
import { clamp, lerp, smooth, damp, angDiff, rng } from './util.js?v=20261222b';
import { buildTrack } from './track.js?v=20261222b';
import { makeBike, stepBike, stepAI, track, respawn, pilot, collide } from './phys.js?v=20261222b';
import { World, FIN, GATE } from './world.js?v=20261222b';
import { BikeModel } from './bike.js?v=20261222b';
import { RiderModel, J } from './rider.js?v=20261222b';
import { FX } from './fx.js?v=20261222b';
import { Sound } from './audio.js?v=20261222b';

const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search), touch = Q.has('touch') || matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 1;
document.body.classList.toggle('nokey', touch); $('ver').textContent = 'v' + VERSION;
// 古い iPhone（iOS 16.3 以前や、初代SEの大きさ）は、はじめから軽くする
const old = Q.get('q') === 'min' || (!Q.has('q') && touch && (!HTMLScriptElement.supports?.('importmap') || Math.min(screen.width, screen.height) <= 320));
const hi = Q.get('q') ? Q.get('q') === 'hi' : !touch;
const ql = { hi, msaa: true, grass: hi ? 1 : 0.6, crowd: hi ? 1 : 0.7, dust: hi ? 420 : 240, clods: hi ? 620 : 320, marks: hi ? 5000 : 2600, lod: hi ? 0.8 : 1.15, post: hi, shadow: hi ? 2048 : 1024 };
if (old) Object.assign(ql, { grass: 0.25, crowd: 0.3, dust: 130, clods: 160, marks: 1400, lod: 1.9, shadow: 0 });
const STY = [
  { name: 'あなた', main: '#1257d6', sub: '#0b1d4a', acc: '#ffffff', ink: '#ffffff', plate: '#f4f4f0', numC: '#111', num: '7', brand: 'PIYO' },
  { name: 'ハヤテ', main: '#ff6a10', sub: '#16171a', acc: '#ffffff', ink: '#ffffff', plate: '#16171a', numC: '#fff', num: '1', brand: 'HAYATE' },
  { name: 'アカネ', main: '#d8201c', sub: '#f4f4f2', acc: '#1a1a1a', ink: '#ffffff', plate: '#f4f4f0', numC: '#d8201c', num: '24', brand: 'BURUN' },
  { name: 'ミドリ', main: '#3cb521', sub: '#101312', acc: '#ffffff', ink: '#ffffff', plate: '#101312', numC: '#7dff52', num: '88', brand: 'DORON' },
  { name: 'カナリ', main: '#ffd400', sub: '#1b3f9c', acc: '#ffffff', ink: '#1b3f9c', plate: '#ffd400', numC: '#111', num: '53', brand: 'MOKO' },
  { name: 'シロウ', main: '#f2f2ef', sub: '#d8201c', acc: '#1d3f8f', ink: '#d8201c', plate: '#f2f2ef', numC: '#1d3f8f', num: '16', brand: 'SORA' },
  { name: 'クロベ', main: '#22242a', sub: '#e8b400', acc: '#ffffff', ink: '#e8b400', plate: '#e8b400', numC: '#111', num: '99', brand: 'TSUCHI' },
  { name: 'スミレ', main: '#7a35c9', sub: '#f4f4f2', acc: '#ffb300', ink: '#ffffff', plate: '#f4f4f0', numC: '#7a35c9', num: '31', brand: 'GATA' },
  { name: 'モモタ', main: '#f0488c', sub: '#23253a', acc: '#ffffff', ink: '#ffffff', plate: '#ffffff', numC: '#f0488c', num: '10', brand: 'MOKO' },
  { name: 'ソラト', main: '#19a7d8', sub: '#ffffff', acc: '#ff6a10', ink: '#ffffff', plate: '#ffffff', numC: '#0d5f80', num: '42', brand: 'SORA' },
];

// ---- 描画 ----
const renderer = new THREE.WebGLRenderer({ canvas: $('cv'), antialias: !ql.post, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = ql.shadow > 0; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(60, 1, 0.08, 1000), hemi = new THREE.HemisphereLight(), sun = new THREE.DirectionalLight(); scene.add(hemi, sun, sun.target);
sun.castShadow = ql.shadow > 0; sun.shadow.mapSize.setScalar(ql.shadow || 512); { const c = sun.shadow.camera, r = hi ? 24 : 17; c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = 110; sun.shadow.normalBias = 0.025; sun.shadow.bias = -0.0004; }
let comp = null, blur = null, bloom = null, scale = 1;
async function setupPost() { // きれいな描画（PC）だけで使うので、必要なときだけ読みこむ
  const [{ EffectComposer }, { RenderPass }, { ShaderPass }, { UnrealBloomPass }, { OutputPass }] = await Promise.all(['EffectComposer', 'RenderPass', 'ShaderPass', 'UnrealBloomPass', 'OutputPass'].map(n => import(`three/addons/postprocessing/${n}.js`)));
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); comp = new EffectComposer(renderer, rt); comp.addPass(new RenderPass(scene, cam)); bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.2, 0.55, 1.05); comp.addPass(bloom);
  blur = new ShaderPass({ uniforms: { tDiffuse: { value: null }, k: { value: 0 }, c: { value: new THREE.Vector2(0.5, 0.55) } }, vertexShader: 'varying vec2 u; void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform sampler2D tDiffuse; uniform float k; uniform vec2 c; varying vec2 u; void main(){ vec2 d=u-c; float r=smoothstep(.16,.75,length(d*vec2(1.25,1.))); vec3 s=vec3(0.); float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.23)))*43758.5); for(int i=0;i<9;i++){ float t=(float(i)+j)/9.; s+=texture2D(tDiffuse,u-d*r*k*t).rgb; } gl_FragColor=vec4(s/9.,1.); }' }); comp.addPass(blur); comp.addPass(new OutputPass());
}
function resize() { const w = innerWidth, h = innerHeight, pr = Math.min(devicePixelRatio || 1, old ? 1.25 : 2) * scale; renderer.setPixelRatio(pr); renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); if (comp) { comp.setPixelRatio(pr); comp.setSize(w, h); } }
// メモリ不足などで描画が止まったら、軽い設定で開きなおす
$('cv').addEventListener('webglcontextlost', e => { e.preventDefault(); if (Q.get('q') !== 'min') { const u = new URL(location.href); u.searchParams.set('q', 'min'); location.replace(u); } else fail('この きかいでは うごかせませんでした'); });
function fail(t) { S.mode = 'load'; $('load').classList.remove('off'); $('load').querySelector('b').textContent = t; }
const panel = () => document.body.classList.toggle('panel', !$('menu').classList.contains('hide') || !$('result').classList.contains('hide'));
for (const id of ['menu', 'result']) new MutationObserver(panel).observe($(id), { attributes: true, attributeFilter: ['class'] }); panel();
addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 250));

// ---- 状態 ----
const S = { mode: 'load', course: 0, level: 1, t: 0, count: 0, view: 0, paused: false, slow: 1, frames: 0, fin: [], best: null, shake: 0, manual: false };
let tr, world, fx, bikes = [], snd = new Sound();
const models = STY.map(s => { const o = { dirt: { value: new THREE.Color() } }; o.bike = new BikeModel(s, o.dirt); o.rider = new RiderModel(s, o.dirt); scene.add(o.bike.root, o.rider.mesh); o.bike.root.rotation.order = 'YXZ'; o.air = 0; o.pvy = 0; o.ac = 0; o.body = null; return o; });
const shadowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(0,0,0,.62)'); r.addColorStop(0.55, 'rgba(0,0,0,.34)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
for (const m of models) { m.blob = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 2.3).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); m.blob.renderOrder = 2; scene.add(m.blob); }
const L = () => CFG.levels[S.level], laps = () => L().laps, me = () => bikes[0];

async function load(i) {
  S.mode = 'load'; $('load').classList.remove('off'); const tick = p => { $('lb').style.width = (p * 100) + '%'; return new Promise(r => setTimeout(r, 16)); }; await tick(0.05);
  if (world) { world.dispose(); fx.dispose(); } S.course = i; tr = buildTrack(COURSES[i]); world = new World(tr, renderer, ql); await world.build(tick); scene.add(world.g); const th = world.th;
  renderer.toneMappingExposure = th.exp; scene.environment = world.sky.env; scene.environmentIntensity = 0.62; scene.fog = new THREE.FogExp2(th.fog, th.fogD); scene.background = new THREE.Color(th.fog); if (world.sky.bad) S.q = 'simplesky'; hemi.color.set(th.hemi[0]); hemi.groundColor.set(th.hemi[1]); hemi.intensity = th.hemi[2] * 0.85; sun.color.set(th.sunC); sun.intensity = th.sunI; for (const m of models) m.dirt.value.setRGB(...th.dirt);
  fx = new FX(scene, tr, th, ql); drawMap(); models.forEach((m, i) => { const on = i < CFG.race.riders; m.blob.visible = m.bike.root.visible = m.rider.mesh.visible = on; }); grid(); S.mode = 'menu'; S.t = 0; renderer.compile(scene, cam); $('load').classList.add('off');
}
function grid() {
  const n = CFG.race.riders; bikes = []; for (let i = 0; i < n; i++) { const mid = n >> 1, slot = i === 0 ? mid : i <= mid ? i - 1 : i, b = makeBike(tr, GATE - 1.32, -(slot - (n - 1) / 2) * 1.3, i), r = rng(i * 91 + 7); b.st = STY[i]; b.ai = { lane: b.lat, goal: b.lat * 0.75, next: 5 + r() * 2, skill: [1, 1.03, 1.01, 0.985, 0.955, 0.92, 0.91, 0.9, 0.89, 0.88][i], k: 1, r, style: 0.3 + r() * 0.7 }; for (let k = 0; k < 200; k++) stepBike(tr, b, 1 / 120, { pitch: 9, land: 0 }); b.vx = b.vz = 0; b.dist = b.s = GATE - 1.32; b.finT = 0; b.lapT = 0; b.ev.length = 0; bikes.push(b); }
  models.slice(0, bikes.length).forEach((m, i) => { m.rider.rag = null; m.body = null; m.bike.mat.userData.dirt.value = m.rider.mat.userData.dirt.value = 0.18; m.air = 0; m.pvy = 0; m.ac = 0; for (let k = 0; k < 30; k++) pose(bikes[i], m, 1 / 60); }); world.bar.rotation.x = 0; S.fin = []; S.time = 0; S.shake = 0; S.slow = 1; S.camA = null; S.wrong = 0; S.act = 0.6;
}
function start() { snd.init(); snd.setMute(snd.mute); $('menu').classList.add('hide'); $('result').classList.add('hide'); if (S.help) { S.help = false; S.paused = false; return; } grid(); S.mode = 'count'; S.t = 0; S.count = 4; $('hud').classList.remove('hide'); $('ctl').classList.remove('hide'); document.body.classList.toggle('auto', L().gas); $('lapT').textContent = '/' + laps(); $('posT').textContent = '/' + bikes.length; }
function menu() { $('menu').classList.remove('hide'); $('result').classList.add('hide'); $('hud').classList.add('hide'); $('ctl').classList.add('hide'); S.help = false; S.paused = false; S.mode = 'menu'; S.t = 0; grid(); snd.quiet(); $('go').innerHTML = '<ruby>始<rt>はじ</rt></ruby>める'; $('menu').querySelector('.sel').style.visibility = ''; lock(false); }
const lock = v => document.querySelectorAll('.opts button').forEach(b => { b.disabled = v; b.style.opacity = v && !b.classList.contains('on') ? 0.35 : 1; });

// ---- 入力 ----
const K = {}, T = { x: 0, y: 0, id: null, btn: {} }, bot = {};
addEventListener('keydown', e => { if (e.repeat) return; K[e.code] = 1; if (/Arrow|Space/.test(e.code)) e.preventDefault(); if (e.code === 'KeyC') view(); if (e.code === 'Enter' && !$('menu').classList.contains('hide')) start(); }); addEventListener('keyup', e => { K[e.code] = 0; }); addEventListener('blur', () => { for (const k in K) K[k] = 0; });
const cv = $('cv'), ctl = [['pGas', 'gas'], ['pBrk', 'brake'], ['pJump', 'pop']], ptr = new Map(); let SC = null;
function hitBtn(x, y) { let best = null, bd = 1e9; for (const [id, k] of ctl) { const r = $(id).getBoundingClientRect(); if (!r.width) continue; const d = Math.hypot(x - r.left - r.width / 2, y - r.top - r.height / 2) - r.width / 2; if (d < 26 && d < bd) { bd = d; best = k; } } return best; }
function syncBtn() { const on = new Set([...ptr.values()]); for (const [id, k] of ctl) { T.btn[k] = on.has(k) ? 1 : 0; $(id).classList.toggle('on', on.has(k)); } }
function stick(x, y) { const r = $('stick').getBoundingClientRect(), R = r.width * 0.42; if (!SC) { SC = { x: r.left + r.width / 2, y: r.top + r.height / 2 }; if (Math.hypot(x - SC.x, y - SC.y) > R * 1.5) SC = { x, y }; } let dx = (x - SC.x) / R, dy = (y - SC.y) / R; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } T.x = dx; T.y = dy; $('knob').style.transform = `translate(${dx * R}px,${dy * R}px)`; }
cv.addEventListener('pointerdown', e => { if (S.mode === 'menu') return; e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (_) { } if (e.clientX < innerWidth * 0.46) { if (T.id === null) { T.id = e.pointerId; SC = null; stick(e.clientX, e.clientY); } } else { ptr.set(e.pointerId, hitBtn(e.clientX, e.clientY)); syncBtn(); } });
cv.addEventListener('pointermove', e => { if (e.pointerId === T.id) stick(e.clientX, e.clientY); else if (ptr.has(e.pointerId)) { ptr.set(e.pointerId, hitBtn(e.clientX, e.clientY)); syncBtn(); } });
const up = e => { if (e.pointerId === T.id) { T.id = null; T.x = T.y = 0; $('knob').style.transform = ''; } if (ptr.delete(e.pointerId)) syncBtn(); }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
document.addEventListener('gesturestart', e => e.preventDefault()); document.addEventListener('touchmove', e => { if (!e.target.closest('.card')) e.preventDefault(); }, { passive: false }); { let lt = 0; document.addEventListener('touchend', e => { const n = Date.now(); if (n - lt < 300 && !e.target.closest('button')) e.preventDefault(); lt = n; }, { passive: false }); } document.addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('dblclick', e => e.preventDefault());
const VN = ['うしろから', 'たかいところから', 'ちかく', 'ヘルメット'];
function view() { S.view = (S.view + 1) % 4; S.camA = null; toast('カメラ：' + VN[S.view], S.view === 1 ? 'さきの コースが みえる' : ''); }
$('bView').onclick = () => { view(); snd.ui(); }; $('bSnd').onclick = () => { snd.setMute(!snd.mute); $('bSnd').classList.toggle('off', snd.mute); }; $('bHelp').onclick = () => { if (S.mode === 'menu' || S.mode === 'load' || !$('result').classList.contains('hide')) return; if (S.help) { start(); return; } S.help = true; S.paused = true; snd.quiet(); $('menu').classList.remove('hide'); $('go').textContent = 'つづける'; lock(true); };
$('go').onclick = start; $('again').onclick = start; $('back').onclick = menu;
const LT = { 1: 'アクセルは じどう。まがるだけで はしれる。ころばない。', 2: 'じぶんで アクセルと ブレーキ。すこし てだすけが つく。', 3: 'てだすけなし。かたむきも じぶんで。ライバルが はやい。3しゅう。' };
COURSES.forEach((c, i) => { const b = document.createElement('button'); b.innerHTML = `<span class="th" style="background:${i ? 'linear-gradient(#5b6fae,#f0a060 48%,#b5642e 52%,#8f4720)' : 'linear-gradient(#5f9fe0,#cfe4f3 48%,#5f8f3a 52%,#80552f)'}"></span>${i ? '<ruby>夕日<rt>ゆうひ</rt></ruby>の<ruby>谷<rt>たに</rt></ruby>' : 'みどりの<ruby>丘<rt>おか</rt></ruby>'}`; b.onclick = async () => { if (S.mode !== 'menu' || i === S.course) return; pick(); b.classList.add('on'); await load(i); pick(); }; $('oCourse').append(b); });
for (const k of [1, 2, 3]) { const b = document.createElement('button'); b.textContent = CFG.levels[k].name; b.onclick = () => { if (S.help) return; S.level = k; pick(); snd.ui(); }; $('oLevel').append(b); }
function pick() { [...$('oCourse').children].forEach((b, i) => b.classList.toggle('on', i === S.course)); [...$('oLevel').children].forEach((b, i) => b.classList.toggle('on', i + 1 === S.level)); $('lvTx').textContent = LT[S.level]; }
pick(); document.addEventListener('visibilitychange', () => { if (document.hidden) { snd.quiet(); snd.ok && snd.c.suspend(); } else snd.ok && snd.c.resume(); });

const _o = {};
function control(b) {
  const l = L(), I = b.in, k = (a, c) => (K[a] || K[c] ? 1 : 0); let st = k('ArrowRight', 'KeyD') - k('ArrowLeft', 'KeyA'), gas = k('ArrowUp', 'KeyK'), br = k('ArrowDown', 'KeyJ'), pop = !!(K.Space || T.btn.pop), py = k('KeyS') - k('KeyW');
  const dz = v => Math.abs(v) < 0.12 ? 0 : Math.sign(v) * Math.pow((Math.abs(v) - 0.12) / 0.88, 1.25); st = clamp(st + dz(T.x), -1, 1); py = clamp(py + (Math.abs(T.y) > 0.35 ? T.y : 0), -1, 1); if (T.btn.gas) gas = 1; if (T.btn.brake) br = 1; if (bot.on) { st = bot.steer ?? st; gas = bot.gas ?? gas; br = bot.brake ?? br; pop = bot.pop ?? pop; }
  S.act = damp(S.act ?? 0, Math.abs(st) > 0.25 || pop ? 1 : 0, Math.abs(st) > 0.25 || pop ? 2.5 : 0.16, S.h); // かんたん：じぶんで操作するほど速くなる
  pilot(tr, b, _o, l.gas ? lerp(0.8, 1.02, S.act) : 1, clamp(b.lat, -2.5, 2.5));
  const as = lerp(l.steer0, l.steer, smooth(0, 0.5, Math.abs(st))); I.steer = damp(I.steer, clamp(st * (1 - l.steer * 0.35) + _o.steer * as, -1, 1), 13, S.h); I.brake = br; I.gas = l.gas ? (br ? 0 : _o.gas) : gas; if (l.gas && !br) I.brake = _o.brake; I.pitch = -py * -1 * (b.air > 0.1 ? 1 : 0.5); I.pop = pop;
}

// ---- 1こま進める ----
const AI0 = { pitch: 9, land: 1, crash: false };
function step(dt) {
  S.h = dt; const run = S.mode === 'race' || S.mode === 'finish', p = me(); if (run) S.time += dt;
  for (const b of bikes) {
    if (b.crash) { b.speed = damp(b.speed, 0, 3, dt); b.crash += dt; if (b.crash > CFG.crashTime) { respawn(tr, b); models[b.id].rider.rag = null; models[b.id].body = null; if (b === p) { S.camA = null; $('flash').style.opacity = 0; } } else if (b === p && b.crash > CFG.crashTime - 0.25) $('flash').style.opacity = 1; continue; }
    let opt = AI0; if (!run) { b.in.gas = S.mode === 'count' ? (b === p ? (K.ArrowUp || T.btn.gas ? 1 : 0) : 0.5 + 0.5 * Math.sin(S.t * 7 + b.id * 2)) : 0; b.rpm = damp(b.rpm, 0.17 + b.in.gas * 0.55, 7, dt); b.load = damp(b.load, b.in.gas * 0.7, 9, dt); continue; }
    if (b === p && !b.done) { control(b); opt = L(); } else { const gap = p.dist - b.dist, k = b === p ? 0.9 : L().ai * (1 + clamp(gap / 900, -0.07, 0.06)); stepAI(tr, b, dt, b.done && b !== p ? 0.8 : k, S.time); if (S.time < 1.2) b.in.gas = S.time > b.id * 0.03 ? 1 : 0; }
    stepBike(tr, b, dt, opt); track(tr, b);
    // コースから大きく外れた・動けなくなった
    if (Math.abs(b.lat) > tr.half + 11 || (b.speed < 1.2 && S.time > 5 && (b !== p || Math.abs(b.lat) > tr.half + 2))) b.offT += dt; else b.offT = 0; if (b.offT > 2) { respawn(tr, b, 2); if (b === p) S.camA = null; }
    if (b === p) { const d = Math.cos(angDiff(b.yaw, Math.atan2(tr.at(tr.TX, b.s), tr.at(tr.TZ, b.s)))); S.wrong = d < -0.3 && b.speed > 2 ? S.wrong + dt : 0; }
    // 周回
    const lap = Math.floor((b.dist - FIN) / tr.L); if (!b.done && lap > b.lap) { b.lap = lap; const lt = S.time - b.lapT; b.lapT = S.time; b.laps.push(lt); if (lap >= laps()) { b.done = true; b.finT = S.time; S.fin.push(b); if (b === p) finish(); } else if (b === p) { toast(lap === laps() - 1 ? 'さいごの 1しゅう！' : `${lap + 1}しゅうめ`, 'ラップ ' + fmt(lt)); snd.horn(); } }
  }
  if (run) collide(bikes);
  for (const b of bikes) { for (const e of b.ev) event(b, e); b.ev.length = 0; }
}
function event(b, e) {
  const p = me(), near = Math.hypot(b.x - p.x, b.z - p.z), mine = b === p, k = mine ? 1 : clamp(1 - near / 26, 0, 1) * 0.5;
  if (e[0] === 'land') { if (near < 50) fx.land(b, e[1]); if (k) snd.land(e[1] * k); if (mine) { S.shake = Math.max(S.shake, clamp((e[1] - 3) / 9, 0, 1)); if (e[1] > 7 && navigator.vibrate) try { navigator.vibrate(30); } catch (_) { } if (e[2] > 1.05 && !b.done) S.jump = Math.round(e[2] * b.speed); if (e[1] > 9 && e[2] > 0.7) toast('ドスン！', 'とびすぎ'); } }
  if (e[0] === 'nice' && mine && !b.done && e[1] > 0.75) toast('ナイスちゃくち！', S.jump ? `${S.jump}m ジャンプ` : ''); if (e[0] === 'land' && mine) S.jump = 0;
  if (e[0] === 'bump' && k) { snd.bump(); if (mine) S.shake = Math.max(S.shake, 0.25); }
  if (e[0] === 'crash') { const m = models[b.id], r = Math.random; m.rider.startRag(b.vx, b.vy, b.vz, r); m.body = { p: new THREE.Vector3(b.x, b.y, b.z), v: new THREE.Vector3(b.vx * 0.8, Math.max(1.5, -b.vy * 0.3), b.vz * 0.8), q: m.bike.root.quaternion.clone(), w: new THREE.Vector3((r() - 0.3) * 6, (r() - 0.5) * 5, (r() < 0.5 ? -1 : 1) * (2 + r() * 3)) }; fx.land(b, 14); if (mine) { snd.crash(); S.shake = 1; toast('てんとう！', 'すぐ もどれるよ'); } }
}
function finish() {
  const n = S.fin.length; S.mode = 'finish'; S.t = 0; S.rank = n; snd.fanfare(); snd.horn(); toast(n === 1 ? 'ゆうしょう！' : `${n}い で ゴール！`, 'タイム ' + fmt(me().finT)); $('ctl').classList.add('hide'); $('guide').classList.remove('on');
}
function results() {
  const p = me(), ord = [...bikes].map(b => ({ b, t: b.done ? b.finT : S.time + (FIN + laps() * tr.L - b.dist) / Math.max(9, b.dist / S.time) })).sort((a, b) => a.t - b.t), n = ord.findIndex(o => o.b === p) + 1, best = Math.min(...p.laps);
  $('rT').textContent = n === 1 ? 'ゆうしょう！ おめでとう！' : n <= 3 ? `${n}い！ ひょうしょうだい！` : `${n}い で ゴール！`; $('rB').innerHTML = `タイム <b>${fmt(p.finT)}</b>　いちばん はやい 1しゅう <b>${fmt(best)}</b>`; $('rL').innerHTML = ord.map((o, i) => `<li class="${o.b === p ? 'me' : ''}"><b>${i + 1}</b><i style="background:${o.b.st.main}"></i><span>${o.b.st.name}</span>${fmt(o.t)}</li>`).join(''); $('hud').classList.add('hide'); $('result').classList.remove('hide');
}
const fmt = t => `${t / 60 | 0}:${(t % 60).toFixed(1).padStart(4, '0')}`;
let toT = 0; function toast(a, b = '') { const e = $('toast'); e.textContent = a; if (b) { const s = document.createElement('small'); s.textContent = b; e.append(s); } e.classList.add('on'); toT = 1.7; }
function count(t) { const e = $('count'); e.textContent = t; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }

// ---- 見た目を物理に合わせる ----
const _v = new THREE.Vector3(), _up = new THREE.Vector3(), _q = new THREE.Quaternion(), _dq = new THREE.Quaternion(), _cg = new THREE.Vector3(0, 0.995, 0), RS = {};
function pose(b, m, dt) {
  const R = m.bike.root; if (m.body) { const d = m.body; d.v.y -= 10.2 * dt; d.p.addScaledVector(d.v, dt); const g = tr.height(d.p.x, d.p.z); _up.set(0, 1, 0).applyQuaternion(d.q); const h = 0.42 + 0.5 * Math.abs(_up.y); if (d.p.y < g + h) { d.p.y = g + h; if (d.v.y < -2 && Math.random() < 0.5) snd.hit(500, 0.15, 0.25); d.v.y = Math.abs(d.v.y) * 0.28; d.v.x *= Math.exp(-2.6 * dt * 6); d.v.z *= Math.exp(-2.6 * dt * 6); d.w.multiplyScalar(Math.exp(-dt * 9)); if (Math.abs(_up.y) > 0.25) { _v.set(0, 0, 1).applyQuaternion(d.q); d.w.addScaledVector(_v, dt * 26); } } _dq.setFromAxisAngle(_v.copy(d.w).normalize(), d.w.length() * dt); d.q.premultiply(_dq).normalize(); R.quaternion.copy(d.q); R.position.copy(d.p).sub(_v.copy(_cg).applyQuaternion(d.q)); m.bike.pose(0.03, 0.03, 0.5, b.wheelF, b.wheelR); R.updateMatrixWorld(true); m.blob.visible = false; if (m.rider.rag) { let n = Math.max(1, Math.round(dt * 60)); while (n--) m.rider.stepRag(tr.height); } return; }
  const air = b.air > 0.06; m.air = damp(m.air, air ? 1 : 0, 9, dt); const wob = b.wobble * Math.sin(S.time * 26) * 0.05; R.rotation.set(-b.pitch, b.yaw + b.slip - b.whip * 0.55, b.lean + wob); R.updateMatrix();
  // 地面では接地点、空中では重心を中心にかたむける
  _q.setFromEuler(R.rotation); _up.set(0, 1, 0).applyQuaternion(_q); const cp = Math.cos(b.pitch), sp = Math.sin(b.pitch), fx0 = Math.sin(b.yaw), fz0 = Math.cos(b.yaw); _v.set(-fx0 * sp, cp, -fz0 * sp); // かたむき0のときの上むき
  R.position.set(b.x, b.y, b.z).addScaledVector(_v, -0.995 * (1 - m.air)).addScaledVector(_up, -0.995 * m.air); R.position.y -= (1 - Math.cos(b.lean)) * 0.02 * (1 - m.air); 
  const cF = air ? lerp(b.cF, 0, m.air) : b.cF, cR = air ? lerp(b.cR, 0, m.air) : b.cR; m.sF = damp(m.sF ?? 0.09, cF, 45, dt); m.sR = damp(m.sR ?? 0.09, cR, 45, dt); m.bike.pose(m.sF, m.sR, -b.steerF + wob * 2, b.wheelF, b.wheelR); R.updateMatrixWorld(true);
  const a = clamp((b.vy - m.pvy) / dt, -14, 45); m.pvy = b.vy; m.ac = damp(m.ac, a, 26, dt); RS.lean = b.lean; RS.pitch = b.pitch - (air ? 0 : 0); RS.steer = -b.steerF; RS.turn = air ? b.whip * 0.6 : clamp(b.lean / 0.72, -1, 1); RS.gas = b.in.gas; RS.brake = b.in.brake; RS.air = air; RS.ac = air ? -3 : m.ac; RS.speed = b.speed; RS.lift = air ? clamp(-b.vy * 0.05, -0.4, 0.4) : 0; m.rider.ride(m.bike, RS, dt, R);
  const g = tr.height(b.x, b.z), hgt = b.y - 0.995 - g; m.blob.visible = true; m.blob.position.set(b.x, g + 0.03, b.z); m.blob.rotation.set(-Math.atan2(tr.height(b.x + fx0, b.z + fz0) - tr.height(b.x - fx0, b.z - fz0), 2), b.yaw, 0, 'YXZ'); m.blob.material.opacity = clamp(0.8 - hgt * 0.3, 0.12, 0.8); const d = m.bike.mat.userData.dirt; if (b.speed > 3) d.value = m.rider.mat.userData.dirt.value = Math.min(0.82, d.value + dt * 0.006);
}

// ---- カメラ ----
const C = { p: new THREE.Vector3(), l: new THREE.Vector3(), a: 0, y: 0, f: 60, r: 0 };
function camera(dt) {
  const b = me(), m = models[0]; S.shake = damp(S.shake, 0, 6, dt); const cp = cam.position;
  if (S.mode === 'menu') { const t = S.t * 0.09 + 0.55, q = tr.pos(GATE + 1.2, 1.5, {}), h = tr.height(q.x, q.z), base = Math.atan2(q.tx, q.tz), a = base + 0.62 * Math.sin(t) - 0.5; cp.set(q.x + Math.sin(a) * 6.3, h + 1.35 + 0.35 * Math.sin(t * 1.3), q.z + Math.cos(a) * 6.3); cp.y = Math.max(cp.y, tr.height(cp.x, cp.z) + 0.6); const sx = Math.cos(a) * 1.9, sz = -Math.sin(a) * 1.9; cam.lookAt(q.x - sx, h + 0.95, q.z - sz); fov(38); return; }
  if (S.mode === 'finish' && !b.crash) { const a = b.yaw + 2.5 + S.t * 0.5, d = 4.3; const x = b.x + Math.sin(a) * d, z = b.z + Math.cos(a) * d; _v.set(x, Math.max(b.y + 0.7, tr.height(x, z) + 0.6), z); if (!S.camF) { S.camF = true; C.p.copy(cp); C.l.set(b.x, b.y, b.z); } C.p.lerp(_v, 1 - Math.exp(-5 * dt)); cp.copy(C.p); cam.lookAt(b.x, b.y + 0.25, b.z); fov(46); return; } S.camF = false;
  let tx = b.x, ty = b.y, tz = b.z; if (b.crash && m.rider.rag) { const w = m.rider.W[J.pel]; tx = w.x; ty = w.y + 0.3; tz = w.z; }
  if (S.view === 3 && !b.crash) { const w = m.rider.W[J.head], F = m.rider.FW.head; _v.copy(w).addScaledVector(F, -0.17).addScaledVector(m.rider.FW.headUp, 0.07); if (!S.camA) { C.y = _v.y; S.camA = true; } C.y = damp(C.y, _v.y, 38, dt); cp.set(_v.x, C.y, _v.z); const yw = b.yaw - b.lean * 0.22, dn = -0.34 + b.pitch * 0.55; cam.up.set(0, 1, 0); cam.lookAt(cp.x + Math.sin(yw), cp.y + dn, cp.z + Math.cos(yw)); cam.rotateZ(-b.lean * 0.5); cam.rotateX((Math.random() - 0.5) * S.shake * 0.03); fov(78 + b.speed * 0.35); return; }
  const top = S.view === 1, near = S.view === 2, dist = top ? CFG.cam.highDist : near ? 3.3 : CFG.cam.dist, high = top ? CFG.cam.highUp : near ? 1.1 : CFG.cam.high, va = b.speed > 2 && !b.crash ? Math.atan2(b.vx, b.vz) : b.yaw, fwd = Math.cos(angDiff(va, b.yaw)) > 0 ? va : b.yaw; if (!S.camA) { S.camA = true; C.a = b.yaw; C.y = C.ty = ty; C.v = 0; C.tv = 0; C.py = undefined; C.p.set(tx, ty, tz); C.r = 0; }
  const ahead = tr.pos(b.s + 9, 0, {}), ta = Math.atan2(ahead.tx, ahead.tz); C.a += angDiff(fwd + clamp(angDiff(ta, fwd), -0.6, 0.6) * 0.28, C.a) * (1 - Math.exp(-5.2 * dt)); 
  // 高さ：空中では「ふみきり→着地」を結ぶ線を基準にし、そこからの高さの一部だけを追う。
  // ただ追いかけるとカメラの遅れで、画面では一定の速さで落ちて見えてしまうため
  let gy = ty; if (b.air > 0 && b.airPlan && !b.crash) { const line = lerp(b.airY0, b.airPlan.y, clamp(b.air / b.airPlan.at, 0, 1)); gy = line + (ty - line) * CFG.cam.airFollow; } 
  C.tv = damp(C.tv, clamp((gy - C.ty) / dt, -12, 12), 14, dt); C.ty = gy; const w0 = 7; for (let i = 0; i < 2; i++) { C.v += (w0 * w0 * (gy - C.y) + 2 * w0 * (C.tv - C.v)) * dt / 2; C.y += C.v * dt / 2; }
  const d = dist + b.speed * 0.028, x = tx - Math.sin(C.a) * d, z = tz - Math.cos(C.a) * d; C.p.set(x, Math.max(C.y - 0.99 + high, tr.height(x, z) + 0.75), z); const g2 = tr.height(tx - Math.sin(C.a) * d * 0.5, tz - Math.cos(C.a) * d * 0.5) + 0.75; if (C.p.y < g2) C.p.y = g2; { const lift = C.p.y - (C.y - 0.99 + high); C.py = C.py === undefined || Math.abs(C.py - lift) > 4 ? lift : damp(C.py, lift, 9, dt); } const camY = C.y - 0.99 + high + C.py; cp.set(x, camY, z); const sh = S.shake * 0.11 + (b.air > 0.05 ? 0 : b.speed * 0.00045 * (Math.abs(b.lat) > tr.half ? 3 : 1)); cp.x += (Math.random() - 0.5) * sh; cp.y += (Math.random() - 0.5) * sh * 1.5; cp.z += (Math.random() - 0.5) * sh;
  cam.up.set(0, 1, 0); const la = top ? CFG.cam.highAhead : 3.2; cam.lookAt(tx + Math.sin(C.a) * la, C.y + (top ? -0.9 : CFG.cam.look - 0.72), tz + Math.cos(C.a) * la); C.r = damp(C.r, b.lean, 4, dt); cam.rotateZ(-C.r * 0.13); fov(CFG.cam.fov + CFG.cam.fovSpeed * smooth(5, 25, b.speed));
}
function fov(f) { C.f = lerp(C.f, f, 0.12); if (S.mode === 'menu') C.f = f; const k = cam.aspect < 1.5 ? 1 + (1.5 - cam.aspect) * 0.16 : 1; cam.fov = C.f * k; cam.updateProjectionMatrix(); }

// ---- 画面の表示 ----
let mapBg = null, mapT = null; const mc = $('map').getContext('2d'), gc = $('gauge').getContext('2d');
function drawMap() { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (let i = 0; i < tr.N; i++) { a = Math.min(a, tr.X[i]); b = Math.max(b, tr.X[i]); c = Math.min(c, tr.Z[i]); d = Math.max(d, tr.Z[i]); } const k = Math.min(216 / (b - a), 156 / (d - c)); mapT = (x, z) => [120 - (x - (a + b) / 2) * -k, 90 + (z - (c + d) / 2) * k]; mapBg = document.createElement('canvas'); mapBg.width = 240; mapBg.height = 180; const g = mapBg.getContext('2d'); g.lineJoin = 'round'; for (const [w, s] of [[13, 'rgba(15,10,5,.6)'], [6, 'rgba(255,255,255,.92)']]) { g.lineWidth = w; g.strokeStyle = s; g.beginPath(); for (let i = 0; i < tr.N; i += 4) g.lineTo(...mapT(tr.X[i], tr.Z[i])); g.closePath(); g.stroke(); } const f = tr.pos(FIN, 0, {}), [x, y] = mapT(f.x, f.z); g.fillStyle = '#e02b20'; g.fillRect(x - 3, y - 9, 6, 18); }
let hudT = 0;
function hud(dt) {
  toT -= dt; if (toT < 0) $('toast').classList.remove('on'); hudT -= dt; if (hudT > 0) return; hudT = 0.05; const b = me(), rank = b.done ? S.rank : 1 + bikes.filter(q => q !== b && (q.done || q.dist > b.dist)).length; $('posN').textContent = rank; $('lapN').textContent = clamp(b.lap + 1, 1, laps()); $('time').textContent = fmt(b.done ? b.finT : S.time);
  const f = bikes.filter(q => q !== b && q.dist > b.dist).sort((p, q) => p.dist - q.dist)[0]; $('gap').textContent = b.done ? '' : S.wrong > 1 ? 'ぎゃくそう！' : f ? `まえまで ${Math.round(f.dist - b.dist)}m` : 'トップ！';
  $('kmh').textContent = Math.round(b.speed * 3.6); $('gear').textContent = b.gear + 'そく';
  mc.clearRect(0, 0, 240, 180); mc.drawImage(mapBg, 0, 0); for (let i = bikes.length - 1; i >= 0; i--) { const q = bikes[i], [x, y] = mapT(q.x, q.z); mc.beginPath(); mc.arc(x, y, i ? 5.5 : 9, 0, 7); mc.fillStyle = q.st.main; mc.fill(); mc.lineWidth = i ? 1.5 : 3; mc.strokeStyle = i ? '#000' : '#fff'; mc.stroke(); }
  gc.clearRect(0, 0, 280, 280); const A0 = 2.36, A1 = 6.96, a = A0 + (A1 - A0) * clamp(b.rpm, 0, 1.04); gc.lineCap = 'butt'; gc.beginPath(); gc.arc(140, 140, 122, 0, 7); gc.fillStyle = 'rgba(18,12,7,.55)'; gc.fill(); gc.lineWidth = 17; gc.beginPath(); gc.arc(140, 140, 118, A0, A1); gc.strokeStyle = 'rgba(255,255,255,.2)'; gc.stroke(); gc.beginPath(); gc.arc(140, 140, 118, A0 + (A1 - A0) * 0.88, A1); gc.strokeStyle = 'rgba(230,50,30,.75)'; gc.stroke(); gc.beginPath(); gc.arc(140, 140, 118, A0, a); gc.strokeStyle = b.rpm > 0.9 ? '#ff4a28' : '#ff9a3c'; gc.stroke();
  // ジャンプの前の「ちょうどいい速さ」
  const G = $('guide'); let on = ''; if (S.level < 3 && !b.done && !b.air && S.mode === 'race' && !b.crash) for (const j of tr.jumps) { const d = j.lip - b.s; if (d > 1 && d < 36) { const e = b.speed - j.v; on = Math.abs(e) < 1.3 || (d > 14 && e < 0 && e > -4) ? 'ok' : e > 0 ? 'fast' : 'slow'; } } if (S.level === 1 && on === 'slow') on = 'ok'; G.className = on ? 'on ' + on : G.className.replace('on', ''); if (on) $('gtx').textContent = on === 'ok' ? 'ジャンプ いいはやさ！' : on === 'fast' ? 'はやすぎ！' : 'もっと はやく！';
}
function audio(dt) {
  if (!snd.ok) return; const p = me(), cx = cam.position, rx = Math.cos(C.a), rz = -Math.sin(C.a); snd.setVoice(0, p.crash ? 0.12 : p.rpm, p.load, p.crash ? 0.12 : 0.36);
  const o = bikes.slice(1).map(b => ({ b, d: Math.hypot(b.x - cx.x, b.z - cx.z) })).sort((a, b) => a.d - b.d); for (let i = 0; i < 3; i++) { const { b, d } = o[i], ux = (b.x - cx.x) / Math.max(1, d), uz = (b.z - cx.z) / Math.max(1, d), rv = (b.vx - p.vx) * ux + (b.vz - p.vz) * uz; snd.setVoice(i + 1, b.rpm, b.load, 0.5 / (1 + d * d * 0.012), -(ux * rx + uz * rz), 1 / (1 + rv / 330)); }
  let ch = 0.12; for (const j of tr.jumps) if (p.s > j.s0 - 10 && p.s < j.end + 12) ch = 0.6; if (p.s < 160) ch = 0.45; if (S.mode === 'finish') ch = 1; S.ch = damp(S.ch || 0, ch, 1.5, dt); world.cheer.value = clamp(S.ch * 1.2, 0, 1); snd.amb(S.mode === 'count' ? 0 : p.speed, !p.air && !p.crash, Math.abs(p.slip) * 1.6 + p.spin * 0.3, S.ch);
}

// ---- くりかえし ----
function update(dt) { // dt 秒ぶん進める（描画なし）
  if (S.mode === 'load') return; if (!S.paused) {
    S.t += dt; if (S.mode === 'count') { const n = Math.ceil(3.6 - S.t); if (n < S.count && n > 0) { S.count = n; count(n); snd.beep(); } if (S.t >= 3.6) { S.mode = 'race'; S.t = 0; count('GO!'); snd.beep(true); snd.gate(); } }
    if (S.mode === 'race' || S.mode === 'finish') world.bar.rotation.x = damp(world.bar.rotation.x, -1.52, 13, dt);
    const n = Math.max(1, Math.ceil(dt * 120 - 0.01)); for (let i = 0; i < n; i++) step(dt / n); if (S.mode === 'finish' && S.t > 5.2 && $('result').classList.contains('hide') && !S.shown) { S.shown = true; results(); } if (S.mode !== 'finish') S.shown = false;
    const p = me(); bikes.forEach((b, i) => { pose(b, models[i], dt); if (S.mode === 'race' || S.mode === 'finish') { const d = Math.hypot(b.x - cam.position.x, b.z - cam.position.z); if (d < 75) fx.wheel(b, dt, d < 30 ? 1 : 0.5); else fx.last.delete(b); } }); fx.update(dt); camera(dt); audio(dt); if (S.mode !== 'menu') hud(dt);
  }
  world.update(S.paused ? 0 : dt, cam);
}
function render() {
  const b = me(), px = S.mode === 'menu' ? b.x : lerp(cam.position.x, b.x, 1), k = 0.5; const f = S.mode === 'menu' ? 0 : 5; const tx = Math.round((b.x + Math.sin(b.yaw) * f) / k) * k, tz = Math.round((b.z + Math.cos(b.yaw) * f) / k) * k, ty = Math.round(b.y / k) * k; sun.target.position.set(tx, ty, tz); sun.position.set(tx, ty, tz).addScaledVector(world.sun, 55);
  models.slice(0, bikes.length).forEach((m, i) => { const d = Math.hypot(bikes[i].x - cam.position.x, bikes[i].z - cam.position.z); m.rider.mesh.visible = !(i === 0 && S.view === 3 && false) && d < 260; m.bike.root.visible = d < 260; const mid = Math.hypot(b.x - cam.position.x, b.z - cam.position.z); const fd = i === 0 || S.mode === 'menu' ? 1 : d < mid + 0.6 && S.view !== 3 ? smooth(1.8, 3.5, d) : 1; m.bike.mat.userData.fade.value = m.rider.mat.userData.fade.value = fd; });
  if (S.view === 3 && !b.crash && (S.mode === 'race' || S.mode === 'count')) models[0].rider.bones[2].matrixWorld.makeScale(1e-4, 1e-4, 1e-4).setPosition(models[0].rider.W[J.pel]); // 自分の頭はかくす
  if (comp) { blur.uniforms.k.value = S.mode === 'race' ? smooth(9, 26, b.speed) * 0.085 + S.shake * 0.02 : 0; comp.render(); } else renderer.render(scene, cam);
}
let last = 0, acc = 0, cnt = 0, slowN = 0;
function loop(now) {
  requestAnimationFrame(loop); if (S.manual) return; const raw = (now - last) / 1000; last = now; const dt = clamp(raw, 0.001, 1 / 30); if (S.mode === 'load') return; if (innerHeight > innerWidth * 1.02) { snd.quiet(); return; } update(dt); render(); S.frames++;
  // おそい端末では画質を自動で下げる
  if (raw < 0.25 && S.mode === 'race' && !S.paused) { acc += raw; cnt++; if (acc > 1.6) { const a = acc / cnt; acc = cnt = 0; if (a > 0.0215) slowN++; else slowN = Math.max(0, slowN - 1); if (slowN >= 2 || a > 0.045) { slowN = 0; if (comp && a > 0.024) { comp.dispose(); comp = null; S.q = 'nopost'; resize(); } else if (scale > 0.5) { scale *= a > 0.04 ? 0.68 : 0.84; S.q = 'scale' + scale.toFixed(2); resize(); } } } }
}
// ---- テスト用 ----
window.__game = { state: S, get entities() { return bikes; }, get track() { return tr; }, get world() { return world; }, models, camera: cam, renderer, scene, sound: snd,
  api: { ready: () => S.mode !== 'load', manual(v = true) { S.manual = v; }, tick(n = 1, dt = 1 / 60) { for (let i = 0; i < n; i++) update(dt); }, render, start(level = 2) { S.level = level; pick(); start(); }, course: load, input(o) { Object.assign(bot, { on: true }, o); }, clearInput() { bot.on = false; }, view(n) { S.view = n; S.camA = null; }, pilot(k = 1) { const o = {}; pilot(tr, me(), o, k); return o; }, crash() { const b = me(); b.ev.push(['crash', 9]); b.crash = 1e-6; }, state() { const b = me(); return { mode: S.mode, time: S.time, s: b.s, lat: b.lat, dist: b.dist, lap: b.lap, speed: b.speed, air: b.air, crash: b.crash, rank: 1 + bikes.filter(q => q !== b && q.dist > b.dist).length, info: renderer.info.render }; } } };
resize(); (ql.post ? setupPost().then(resize).catch(() => { comp = null; }) : Promise.resolve()).then(() => load(0)).then(() => { requestAnimationFrame(t => { last = t; loop(t); }); });
