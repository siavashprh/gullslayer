import * as THREE from 'three';
import { W, U, surf, arcLen, frame, phiOfX, heightAt, curlAt, makeWave, makeClaws, makeSea, makeSky, makePost } from './wave.js';
import { Surfer, Bird, Strokes, Particles, Wake, makeTorii, makeBoat } from './actors.js';
import * as snd from './audio.js';
const fx = snd.fx;

// ---------- tuning: change these to change the feel ----------
const T = {
  cruise: 46, vMax: 92, turn: 3.0, faceG: 0.46, airG: 25,
  launchBase: 15, launchK: .60, chargeK: .55, lip: 1.46,
  bounce: [24, 20, 16, 13, 10, 8, 5, 0], reach: 34, bossReach: 75,
  spin: 8, flip: 7, landTol: .95, runLen: 120, bossLen: 100, bossHP: 22
};
const PHASES = [
  { at: 0, name: 'Dawn swell', a: 25, b: 22, rain: 0, mus: 0, deep: '#1f3f6b', mid: '#4a7ea3', pale: '#a9c6cc', foam: '#f5ecd6', haze: '#ecdcb8', top: '#b9a981', cloud: '#e3cfa4', fuji: '#3d5b7f', sun: '#c8412b' },
  { at: 40, name: 'Black rain', a: 34, b: 32, rain: 1, mus: 1, deep: '#1a2f52', mid: '#3d6486', pale: '#8fb0ba', foam: '#efe8d6', haze: '#b9b8a8', top: '#47566a', cloud: '#7d8791', fuji: '#2c3d58', sun: '#a9a898' },
  { at: 82, name: 'The great wave', a: 46, b: 46, rain: 0, mus: 2, deep: '#183a66', mid: '#3f7ba0', pale: '#a6cbd0', foam: '#fbf2dc', haze: '#eec79a', top: '#2f5f8c', cloud: '#f3e6c9', fuji: '#a8432c', sun: '#d9502f' },
  { at: 120, name: 'The albatross', a: 44, b: 42, rain: .35, mus: 3, deep: '#142746', mid: '#345a80', pale: '#8fb3c2', foam: '#f3ead4', haze: '#c98f6c', top: '#1b2846', cloud: '#3c4a68', fuji: '#1d2a48', sun: '#f3e3bb' }
];
const RANKS = ['', 'Ripple', 'Swell', 'Breaker', 'Monster', 'Great wave'];

const $ = id => document.getElementById(id), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), rnd = (a, b) => a + Math.random() * (b - a), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
THREE.ColorManagement.enabled = false;
for (const p of PHASES) for (const k of ['deep', 'mid', 'pale', 'foam', 'haze', 'top', 'cloud', 'fuji', 'sun']) p[k] = new THREE.Color(p[k]);

// ---------- renderer ----------
let R; try { R = new THREE.WebGLRenderer({ canvas: $('c'), antialias: false, powerPreference: 'high-performance' }); } catch (e) { $('nogl').hidden = false; throw e; }
R.outputColorSpace = THREE.LinearSRGBColorSpace; R.autoClear = false;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(62, 1, .5, 3000), post = makePost();
scene.add(makeSky(), makeSea(), makeWave(), makeClaws());
const hero = new Surfer(); scene.add(hero.g, hero.sash, hero.trail);
const parts = new Particles(scene), strokes = new Strokes(scene), wake = new Wake(scene);
const birds = Array.from({ length: 13 }, () => new Bird(scene)), boss = new Bird(scene); boss.set('boss'); boss.g.scale.setScalar(8.5);
const gates = Array.from({ length: 6 }, () => ({ g: makeTorii(), on: false })), boats = Array.from({ length: 4 }, () => ({ g: makeBoat(), on: false }));
for (const o of [...gates, ...boats]) { o.g.visible = false; scene.add(o.g); }
let rt, dpr = Math.min(devicePixelRatio || 1, 1.5), VW = 1, VH = 1;
function resize() {
  VW = innerWidth; VH = innerHeight; R.setPixelRatio(dpr); R.setSize(VW, VH, false); const w = Math.max(2, Math.round(VW * dpr)), h = Math.max(2, Math.round(VH * dpr)); rt?.dispose(); rt?.depthTexture?.dispose();
  rt = new THREE.WebGLRenderTarget(w, h, { samples: window.__TEST ? 0 : 4, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) });
  post.uniforms.tC.value = rt.texture; post.uniforms.tD.value = rt.depthTexture; post.uniforms.uPx.value.set(1 / w, 1 / h); post.uniforms.uK.value = Math.max(1, h / 900); cam.aspect = VW / VH; cam.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

// ---------- input ----------
const keys = {}, I = { x: 0, y: 0, jump: false, slash: false }; let touch = { x: 0, y: 0, jump: false }, slashQ = 0, bot = false;
const press = { ArrowLeft: 1, ArrowRight: 1, ArrowUp: 1, ArrowDown: 1, Space: 1 };
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; if (press[e.code] && mode !== 'title' && mode !== 'over') e.preventDefault(); if (e.repeat) return; keys[e.code] = 1;
  if (e.code === 'KeyJ' || e.code === 'KeyX' || e.code === 'ShiftLeft') slashQ = .16;
  if ((e.code === 'Escape' || e.code === 'KeyP') && (mode === 'play' || mode === 'paused')) togglePause(); if (e.code === 'KeyM') toggleMute(); if (e.code === 'KeyR' && mode === 'over') begin();
});
addEventListener('keyup', e => { keys[e.code] = 0; }); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; if (mode === 'play' && !window.__TEST) togglePause(); });
$('c').addEventListener('pointerdown', e => { if (e.pointerType !== 'touch') slashQ = .16; });
let gpPrev = {};
function readInput() {
  if (bot) return botInput(); const k = keys;
  I.x = (k.ArrowRight || k.KeyD ? 1 : 0) - (k.ArrowLeft || k.KeyA ? 1 : 0); I.y = (k.ArrowUp || k.KeyW ? 1 : 0) - (k.ArrowDown || k.KeyS ? 1 : 0); I.jump = !!k.Space;
  if (Math.abs(touch.x) > .25) I.x = clamp(touch.x * 1.3, -1, 1); if (Math.abs(touch.y) > .45) I.y = Math.sign(touch.y); I.jump ||= touch.jump;
  const gp = [...(navigator.getGamepads?.() || [])].find(Boolean); if (gp) { const x = gp.axes[0] || 0, y = gp.axes[1] || 0, b = i => gp.buttons[i]?.pressed; if (Math.abs(x) > .2) I.x = x; if (Math.abs(y) > .5) I.y = -Math.sign(y); if (b(14)) I.x = -1; if (b(15)) I.x = 1; if (b(12)) I.y = 1; if (b(13)) I.y = -1; I.jump ||= b(0); if (b(2) && !gpPrev.s) slashQ = .16; if (b(9) && !gpPrev.p) togglePause(); gpPrev = { s: b(2), p: b(9) }; }
}
// The bot rides on the title screen, and plays whole runs in tests.
function botInput() {
  I.x = 0; I.y = 0; I.jump = false; if (S.mode === 'wave') {
    let goal; S.botT = (S.botT || 0) + S.dt; const up = S.botT > 2.6; goal = up ? 1.25 : .05; if (S.band.z > 0) goal = S.band.x > .6 ? S.band.x - .75 : S.band.x + .8; for (const b of boats) if (b.on && S.z - b.z > 0 && S.z - b.z < 45 && Math.abs(b.phi - S.phi) < .35) goal = b.phi + (b.phi > .4 ? -.6 : .6); const d = goal - S.phi; if (Math.abs(d) > .06) I.x = up ? -1 : clamp(-d * 3, -1, 1); I.jump = up && S.phi < 1.2;
  } else if (S.mode === 'air') { S.botT = 0; const dn = S.y - 8 < surfaceY(S.x, S.z) && S.vy < 0; if (!dn && S.airT > .3) { const c = Math.floor(S.time * 1.1) % 4; if (S.target?.type === 'armor') I.y = -1; else if (c === 1) I.x = 1; else if (c === 2) I.y = 1; else if (c === 3) I.y = -1; if (S.target && S.cool <= 0) slashQ = .1; } }
}

// ---------- state ----------
let mode = 'title', S, best = 0; try { best = +localStorage.getItem('gullslayer.best') || 0; } catch { }
function fresh() {
  return { mode: 'wave', dt: 0, time: 0, phase: 0, z: 0, phi: .15, th: .2, v: 46, x: 0, y: 0, vy: 0, vz: -46, spin: 0, flip: 0, spinA: 0, flipA: 0, tw: V(), charge: 0, prime: 0, held: false, cool: 0, chain: 0, airT: 0, airTop: 0, lunge: null, target: null, ts: 1, stop: 0, shake: 0, fov: 62, open: 0, steer: 0, wipeT: 0, safe: 1.5, q: new THREE.Quaternion(), pos: V(), normal: V(0, 1, 0), tan: V(-1, 0, 0), score: 0, pend: 0, mult: 1, last: '', lastTrick: '', stats: { gulls: 0, chain: 0, air: 0, bank: 0 }, nextZ: -150, gateN: 0, barrel: 0, wakeZ: 0, band: { x: 0, z: 0, t: 0 }, bossT: 0, bossHP: T.bossHP, bossOn: false, bossHits: 0, bossDead: 0, bossX: 0, bossY: 60, bossZ: 0, over: 0, done: {} };
}
S = fresh(); const camP = V(0, 12, 16), camL = V();
const surfaceY = (x, z) => { const p = phiOfX(x); return surf(p, z, _s).y; }, _s = V();

function reset() { S = fresh(); for (const b of birds) { b.alive = false; b.g.visible = false; b.wait = rnd(0, 1.5); } boss.g.visible = false; for (const o of [...gates, ...boats]) { o.on = false; o.g.visible = false; } applyPhase(1); surf(S.phi, 0, S.pos); camP.set(2, 9, 16); wake.h.length = 0; }
function applyPhase(k) { const p = PHASES[S.phase]; for (const [u, n] of [['uDeep', 'deep'], ['uMid', 'mid'], ['uPale', 'pale'], ['uFoam', 'foam'], ['uHaze', 'haze'], ['uSkyTop', 'top'], ['uCloud', 'cloud'], ['uFuji', 'fuji'], ['uSun', 'sun']]) U[u].value.lerp(p[n], k); W.a += (p.a - W.a) * k * .6; W.b += (p.b - W.b) * k * .6; if (k === 1) { W.a = p.a; W.b = p.b; } post.uniforms.uRain.value += (p.rain - post.uniforms.uRain.value) * k; }

// ---------- scoring ----------
function points(n, label, key) { if (key && key === S.last) { n = Math.round(n * .4); } else S.mult = Math.min(12, S.mult + .5); if (key) S.last = key; S.pend += n; if (label) pop(label); }
function bank(clean) { if (S.pend > 0) { const got = Math.round(S.pend * S.mult * (clean ? 1.25 : 1)); S.score += got; S.stats.bank = Math.max(S.stats.bank, got); if (S.chain > 0 || got > 600) { pop((clean ? 'Clean landing  +' : 'Banked  +') + got.toLocaleString('en'), 1); fx.bank(); } } S.pend = 0; S.mult = 1; S.last = ''; }
const rank = () => S.mult >= 10 ? 5 : S.mult >= 7 ? 4 : S.mult >= 4.5 ? 3 : S.mult >= 2.5 ? 2 : S.pend > 0 ? 1 : 0;
let popI = 0; function pop(t, big) { if (mode === 'title') return; const e = $('pops').children[popI++ % 5]; e.textContent = t; e.className = ''; void e.offsetWidth; e.className = 'go' + (big ? ' big' : ''); }
function shout(t, s) { if (mode === 'title') return; const e = $('shout'); e.firstElementChild.textContent = t; e.lastElementChild.textContent = s || ''; e.className = ''; void e.offsetWidth; e.className = 'go'; }

// ---------- surfing ----------
function launch(vy, ollie) {
  S.mode = 'air'; S.x = S.pos.x + S.normal.x * .4; S.y = S.pos.y + S.normal.y * .4; S.vy = vy; S.vz = -Math.max(26, S.v * Math.max(.6, Math.cos(S.th))); S.chain = 0; S.airT = 0; S.airTop = 0; S.spin = S.flip = S.spinA = S.flipA = 0; S.lunge = null; S.ollie = ollie; S.charge = S.prime = 0;
  if (!ollie) { layFlock(); S.shake = .5; fx.launch(vy / 80); parts.burst(S.pos, 60, 22, 1.5, 1, 0, V(5, 18, S.vz * .75)); S.done.launch = 1; } else fx.slash();
}
function wipe(why) {
  if (S.safe > 0 && why !== 'land') return; S.mode = 'wipe'; S.wipeT = 0; S.lunge = null; S.target = null; S.shake = 1; fx.wipe(); parts.burst(S.pos, 90, 24, 2, 1.3, 0, V(0, 14, S.vz * .5)); if (S.pend > 0) pop('Lost ' + Math.round(S.pend * S.mult).toLocaleString('en'), 1); S.pend = 0; S.mult = 1; S.last = ''; S.charge = S.prime = 0;
  shout('Wipeout', { land: 'Let go of the keys to level out before you land', boat: 'Mind the boats', gust: 'Get off the red stripe' }[why]);
}
function onWave(dt) {
  const z = S.z, L = arcLen(S.phi, z), slope = S.phi > 0 ? heightAt(z) * Math.sin(S.phi) / L : 0, sn = Math.sin(S.th); S.steer = damp(S.steer, I.x, 9, dt);
  // gravity on the face scales with wave size so every wave is climbable
  const gf = T.faceG * T.cruise * T.cruise / (2 * W.b); S.v += -gf * slope * sn * (sn < 0 ? 1.75 : 1) * dt; const crouch = I.jump; const want = T.cruise + S.phase * 3 + (crouch ? 7 : 0); S.v += (want - S.v) * (S.v < want ? .9 : .14) * dt; S.v = clamp(S.v, 24, T.vMax);
  S.th -= S.steer * T.turn * dt; if (Math.abs(I.x) < .1) S.th = damp(S.th, S.phi > .5 ? -.25 : 0, 1.6, dt); S.th -= slope * Math.cos(S.th) * gf / S.v * 1.0 * dt; S.th = clamp(S.th, -1.3, 1.38); if (S.phi < -.75) S.th = Math.max(S.th, damp(S.th, .5, 8, dt)); if (S.phi < -1) S.phi = -1;
  S.phi += S.v * Math.sin(S.th) / L * dt; S.z -= S.v * Math.cos(S.th) * dt; S.vz = -S.v * Math.cos(S.th);
  if (crouch) { S.charge = Math.min(1, S.charge + dt / .8); S.held = true; } else if (S.held) { S.held = false; if (S.phi > .85 && S.th > .15) { S.prime = Math.max(.3, S.charge); S.primeT = .7; pop('Perfect pop'); } else { surf(S.phi, S.z, S.pos); launch(13 + S.charge * 13, true); return; } }
  if (S.prime && (S.primeT -= dt) < 0) S.prime = 0; if (!crouch && !S.prime) S.charge = Math.max(0, S.charge - dt * 3);
  surf(S.phi, S.z, S.pos); frame(S.phi, S.z, S.tan, S.normal);
  if (S.phi >= T.lip) { const up = S.v * Math.sin(S.th); if (up > 10) { const c = S.prime ? S.prime : S.charge * .7; launch((T.launchBase + up * T.launchK) * (1 + c * T.chargeK), false); return; } S.phi = T.lip; S.th = -.35; }
  // barrel
  if (curlAt(S.z) > .42 && S.phi > -.2 && S.phi < 1.1 && S.open < .5) { S.barrel += dt; if (S.barrel > .5) { S.v = Math.min(T.vMax, S.v + 9 * dt); S.pend += 140 * dt; if (!S.inTube) { S.inTube = 1; pop('In the barrel'); S.mult = Math.min(12, S.mult + .5); } } } else { if (S.inTube) S.inTube = 0; S.barrel = 0; } if (S.pend > 0 && !S.inTube) { S.bankT = (S.bankT || 0) + dt; if (S.bankT > 2.2) { bank(false); S.bankT = 0; } } else S.bankT = 0;
  // orientation
  const f = V(0, 0, -Math.cos(S.th)).addScaledVector(S.tan, Math.sin(S.th)); orient(f, S.normal, S.tw); S.q.slerp(_q, 1 - Math.exp(-14 * dt)); hero.g.quaternion.copy(S.q); hero.g.rotateZ(-S.steer * .42);
  // spray and wake
  const hard = Math.abs(S.steer) * S.v / 60; if (Math.random() < .45 + hard) for (let i = 0; i < 1 + hard * 3; i++) parts.add(S.pos, V().copy(S.normal).multiplyScalar(rnd(3, 11) + hard * 5).addScaledVector(S.tan, S.steer * rnd(3, 13)).add(V(0, 0, S.vz * rnd(.25, .7))), rnd(.25, .7) + hard * .5, rnd(.35, .8));
}
const _q = new THREE.Quaternion(), _mx = new THREE.Matrix4(); function orient(f, up) { const z = f.clone().negate().normalize(), x = V().crossVectors(up, z).normalize(), y = V().crossVectors(z, x); _q.setFromRotationMatrix(_mx.makeBasis(x, y, z)); }

// ---------- air ----------
const near0 = (a, p) => { const r = ((a % p) + p) % p; return Math.min(r, p - r); };
function inAir(dt) {
  S.airT += dt;
  if (S.lunge) { const l = S.lunge, tg = l.b; l.t += dt / .1; const p = tg.p, k = Math.min(1, l.t), rx = tg === boss ? 9 : 1.5; S.x = l.x + (p.x + (l.x > p.x ? 1 : -1) * 1.5 - l.x) * k; S.y = l.y + (p.y - 1 - l.y) * k; S.z = l.z + (p.z + rx + 1.5 - l.z) * k; if (k >= 1) { S.lunge = null; strike(tg, l.dir); } }
  else {
    S.vy -= T.airG * dt; S.y += S.vy * dt; S.z += S.vz * dt; S.x += (-W.a * .5 - S.x) * .55 * dt; if (S.x < -W.a * .97 && S.airT > .5) S.x = -W.a * .97; if (I.x) S.spin -= I.x * T.spin * dt; else { const g = Math.round(S.spin / (2 * Math.PI)) * 2 * Math.PI; S.spin += clamp((g - S.spin) * 9 * dt, -9 * dt, 9 * dt); } if (I.y) S.flip -= I.y * T.flip * dt; else { const g = Math.round(S.flip / (2 * Math.PI)) * 2 * Math.PI; S.flip += clamp((g - S.flip) * 9 * dt, -9 * dt, 9 * dt); }
    if (Math.abs(S.spin - S.spinA) > 5.9) { S.spinA += Math.sign(S.spin - S.spinA) * 2 * Math.PI; points(150, 'Spin', 'spin'); } if (Math.abs(S.flip - S.flipA) > 5.9) { const b = S.flip > S.flipA; S.flipA += Math.sign(S.flip - S.flipA) * 2 * Math.PI; points(250, b ? 'Backflip' : 'Front flip', b ? 'bf' : 'ff'); }
  }
  const lipY = heightAt(S.z); S.airTop = Math.max(S.airTop, S.y - lipY); S.stats.air = Math.max(S.stats.air, S.airTop); S.pos.set(S.x, S.y, S.z);
  const f = V(0, clamp(S.vy, -45, 45) * .55, S.vz); orient(f, V(0, 1, 0)); S.q.slerp(_q, 1 - Math.exp(-5 * dt)); hero.g.quaternion.copy(S.q); hero.g.rotateY(S.spin); hero.g.rotateX(S.flip);
  if (!S.lunge && S.vy < 0) { const sy = surfaceY(S.x, S.z); if (S.y <= sy + .1) land(); }
}
function land() {
  S.phi = clamp(phiOfX(S.x), -.9, 1.3); surf(S.phi, S.z, S.pos); frame(S.phi, S.z, S.tan, S.normal); const bad = near0(S.flip, 2 * Math.PI) > T.landTol || near0(S.spin, Math.PI) > T.landTol; if (bad && !S.ollie) { wipe('land'); return; }
  const clean = near0(S.flip, 2 * Math.PI) < .25 && near0(S.spin, 2 * Math.PI) < .3; S.mode = 'wave'; S.v = clamp(-S.vz + Math.min(-S.vy, 60) * (clean ? .38 : .12), 30, T.vMax); S.th = -.55; S.steer = 0; S.held = I.jump; S.charge = 0; S.target = null; if (!S.ollie) { if (S.airTop > 45) points(Math.round(S.airTop) * 8, Math.round(S.airTop) + ' m air'); bank(clean); S.shake = .45; fx.land(clean); S.done.land = 1; parts.burst(S.pos, 60, 20, 1.6, 1, 0, V(4, 12, S.vz * .8)); } S.stats.chain = Math.max(S.stats.chain, S.chain); S.chain = 0;
}
function layFlock() { // put gulls along the arc the surfer is about to fly
  let t = .45, vy = Math.max(S.vy, 12), i = 0; const y0 = S.y; const list = birds.filter(b => b.alive && !b.falling).sort((a, b) => a.p.distanceToSquared(S.pos) - b.p.distanceToSquared(S.pos)); for (const b of list) { const y = y0 + vy * t - T.airG * t * t / 2; b.home = { x: clamp(S.x + rnd(-10, 13), -W.a * 1.1, W.a * .5), y: Math.max(heightAt(S.z) + 7, y + rnd(-2, 7)), rz: rnd(13, 24) + i * 2.5 }; t += .42; i++; }
}
function trySlash() {
  if (slashQ <= 0 || S.cool > 0 || S.lunge || S.mode === 'wipe') return; slashQ = 0; const dir = I.y > 0 ? 'up' : I.y < 0 ? 'down' : 'side'; hero.slash(dir); fx.slash(); S.cool = .17; if (S.mode === 'air' && S.target) { S.lunge = { b: S.target, dir, t: 0, x: S.x, y: S.y, z: S.z }; } else if (S.mode === 'wave') { for (const b of birds) if (b.alive && !b.falling && b.p.distanceTo(S.pos) < 9) { kill(b, dir); points(120, 'Low cut', 'low'); } }
}
function bounce(k = 1) { const n = Math.min(S.chain, T.bounce.length - 1); S.vy = Math.max(T.bounce[n] * k, Math.min(S.vy, 30 - n * 3)); S.chain++; if (S.chain === T.bounce.length) pop('Arms spent. Land it', 1); S.stats.chain = Math.max(S.stats.chain, S.chain); }
function strike(b, dir) {
  const isB = b === boss, p = b.p; S.stop = isB ? .07 : .055; S.ts = .4; S.shake = Math.max(S.shake, .35); S.done.slash = 1; strokes.add(p, dir, isB ? 15 : 8, S.vz); const name = { side: 'Wheel cut', up: 'Rising cut', down: 'Falling cut' }[dir];
  if (isB) { S.bossHP--; S.bossHits++; fx.hit(S.chain); parts.burst(p, 26, 24, 2.1, 1.2, 1, V(0, 5, S.vz * .9), 4); parts.burst(p, 7, 16, 2.6, .5, 2, V(0, 0, S.vz)); points(400, name, dir); bounce(); if (S.bossHP <= 0) return bossDie(); if (S.bossHits >= 5) { S.bossHits = 0; S.bossRest = 2.6; S.vy = -14; fx.screech(); shout('Swatted', 'Ride the wave and come back at it'); parts.burst(S.pos, 20, 18, 2, .8, 1, V(0, -8, S.vz)); } return; }
  if (b.type === 'armor' && dir !== 'down' && b.hp > 1) { b.hp = 1; b.helm.visible = false; fx.clang(); points(60, 'Helmet off', 'helm'); bounce(.8); b.home.rz = 18; parts.burst(p, 8, 16, 1.2, .6, 4, V(0, 6, S.vz)); return; }
  const t = b.type; kill(b, dir); points({ gull: 100, armor: 260, bomber: 220, gold: 900 }[t], t === 'gold' ? 'Golden gull' : t === 'armor' ? 'Helmet splitter' : name, t === 'gull' ? dir : t);
  if (t === 'gold') { S.chain = Math.max(0, S.chain - 4); S.mult = Math.min(12, S.mult + 1.5); } bounce(dir === 'up' ? 1.12 : dir === 'down' ? .85 : 1);
  if (t === 'bomber') { fx.boom(); S.vy = 31; S.shake = 1; S.flash = .5; parts.burst(p, 26, 30, 4, .7, 3, V(0, 0, S.vz)); parts.burst(p, 20, 26, 3, .8, 2, V(0, 0, S.vz)); let n = 0; for (const o of birds) if (o.alive && !o.falling && o.p.distanceTo(p) < 27) { kill(o, 'side'); n++; } if (n) points(150 * n, n + ' caught in the blast', 'blast'); } layFlock();
}
function kill(b, dir) { b.falling = .001; b.fv = V(rnd(-8, 8), { up: 24, down: -34, side: 7 }[dir], S.vz * .85 + rnd(-8, 8)); S.stats.gulls++; fx.hit(S.chain); parts.burst(b.p, 16, 17, 1.5, 1.1, 1, V(0, 4, S.vz * .9), 5); parts.burst(b.p, 5, 11, 1.9, .4, b.type === 'gold' ? 4 : 2, V(0, 0, S.vz)); }

// ---------- gulls ----------
function spawnBird(b) {
  const ph = S.phase, r = Math.random(); let t = 'gull'; if (ph >= 1 && r < .2) t = 'armor'; else if (ph >= 1 && r < .34 + ph * .02) t = 'bomber'; else if (r > .955 - ph * .01) t = 'gold'; b.set(t); b.hp = t === 'armor' ? 2 : 1; b.alive = true; b.falling = 0; b.g.visible = true; b.g.scale.setScalar(t === 'gold' ? 1.35 : 1.75); b.p ||= V(); const air = S.mode === 'air';
  b.home = { x: rnd(-W.a * 1.1, W.a * .4), y: heightAt(S.z) + rnd(9, 45), rz: rnd(45, 120) }; if (air) { const tt = rnd(.5, 1.7); b.home.y = Math.max(heightAt(S.z) + 6, S.y + S.vy * tt - T.airG * tt * tt / 2 + rnd(-2, 9)); b.home.rz = rnd(15, 30); b.home.x = clamp(S.x + rnd(-11, 14), -W.a * 1.1, W.a * .5); } b.p.set(b.home.x + rnd(-40, 40), b.home.y + rnd(20, 45), S.z - rnd(110, 190));
}
function moveBirds(dt) {
  const cap = S.bossOn ? 5 : [7, 9, 12][Math.min(2, S.phase)], hold = S.mode === 'air' && S.airTop > 18; birds.forEach((b, i) => {
    if (!b.alive) { b.wait = (b.wait ?? 0) - dt; if (i < cap && b.wait <= 0) spawnBird(b); return; }
    if (b.falling) { b.falling += dt; b.fv.y -= 34 * dt; b.p.addScaledVector(b.fv, dt); b.g.rotation.x += 9 * dt; b.g.rotation.z += 13 * dt; if (b.falling > 1.3) { b.alive = false; b.g.visible = false; b.wait = hold ? .25 : rnd(.4, 2); } }
    else { const h = b.home, k = 1 - Math.exp(-(S.mode === 'air' ? 3.4 : 1.1) * dt), wob = S.time * 1.7 + b.ph; const ox = b.p.x, oy = b.p.y; b.p.z += S.vz * dt; b.p.z += (S.z - h.rz - b.p.z) * k; b.p.x += (h.x + Math.sin(wob) * 2.5 - b.p.x) * k; b.p.y += (h.y + Math.cos(wob * 1.3) * 1.5 - b.p.y) * k; if (S.mode !== 'air') { h.y += (heightAt(S.z) + 10 + (i % 6) * 7 - h.y) * dt * .5; h.rz += (45 + i * 7 - h.rz) * dt * .6; } b.g.rotation.set(clamp((b.p.y - oy) / (dt || 1) * .02, -.5, .5), 0, clamp(-(b.p.x - ox) / (dt || 1) * .05, -.9, .9)); b.flap(S.time, 11, .55); }
    b.g.position.copy(b.p);
  });
  // choose a target
  S.target = null; if (S.mode === 'air' && !S.lunge && !S.ollie && S.chain < T.bounce.length) { let bd = T.reach; for (const b of birds) if (b.alive && !b.falling && b.p.z < S.z + 5) { const d = b.p.distanceTo(S.pos); if (d < bd) { bd = d; S.target = b; } } if (S.bossOn && !S.bossDead && !(S.bossRest > 0) && boss.p.distanceTo(S.pos) < T.bossReach) S.target = boss; }
}

// ---------- boss ----------
function startBoss() { S.bossOn = true; S.bossT = 0; S.bossHP = T.bossHP; S.bossRest = 3; boss.alive = true; boss.p = V(0, 170, S.z - 260); boss.g.visible = true; fx.screech(); shout('The albatross', 'Launch, then cut it out of the sky'); $('boss').hidden = false; S.gust = 7; }
function moveBoss(dt) {
  if (!S.bossOn) return; S.bossT += dt; S.bossRest = Math.max(0, (S.bossRest || 0) - dt); const t = S.bossT, p = boss.p, lip = heightAt(S.z);
  if (S.bossDead) { S.bossDead += dt; p.y -= S.bossDead * 26 * dt; p.z += S.vz * dt * .8; boss.g.rotation.z += dt * 1.4; boss.g.rotation.x += dt * .5; if (Math.random() < .6) parts.burst(p, 3, 26, 3, 1.4, 1, V(0, 4, S.vz * .8), 3); if (S.bossDead > 3.6 && S.mode === 'wave') finish(true); }
  else {
    const air = S.mode === 'air' && !S.ollie; let x = -W.a * .45 + Math.sin(t * .6) * 15, y = lip + 34 + Math.sin(t * .9) * 7, rz = 85; if (air && !S.bossRest) { y = clamp(S.y + 4, lip + 14, lip + 120); rz = 36; } if (S.band.z > 0 && S.band.t > 1.55) { y = lip * .7; rz = 26; x = -W.a * .2; } const k = 1 - Math.exp(-(air ? 3 : 1.8) * dt); p.z += S.vz * dt; p.z += (S.z - rz - p.z) * k; const ox = p.x; p.x += (x - p.x) * k; p.y += (y - p.y) * k; boss.g.rotation.set(0, Math.PI * .0, clamp(-(p.x - ox) / (dt || 1) * .02, -.5, .5)); boss.flap(S.time, 3.4, .42);
    // gust: paint a stripe on the face, then rake it
    if (S.band.z > 0) { S.band.t += dt; if (S.band.t > 1.75 && !S.band.hit) { S.band.hit = 1; fx.boom(); S.shake = .7; for (let i = 0; i < 50; i++) { const z = S.z - rnd(-10, 90); surf(clamp(S.band.x + rnd(-.25, .25), -.6, 1.6), z, _s); parts.add(_s, V(rnd(3, 12), rnd(6, 20), S.vz * .4), rnd(1, 3), 1); } if (S.mode === 'wave' && Math.abs(S.phi - S.band.x) < .3) wipe('gust'); } if (S.band.t > 2.1) S.band.z = 0; }
    else if (S.mode === 'wave' && !S.safe) { S.gust -= dt; if (S.gust < 0) { S.gust = rnd(6, 9); S.band = { x: clamp(S.phi, .0, 1.1), z: 1, t: 0 }; fx.warn(); fx.screech(); } } if (t > T.bossLen) { shout('It got away', ''); finish(false); }
  } boss.g.position.copy(p); $('bossbar').style.width = S.bossHP / T.bossHP * 100 + '%';
}
function bossDie() { S.bossDead = .001; S.band.z = 0; S.shake = 1.4; S.ts = .12; S.flash = .8; fx.boom(); fx.screech(); S.score += 0; points(6000, 'Albatross slain'); parts.burst(boss.p, 90, 40, 4, 2, 1, V(0, 6, S.vz * .9), 3); parts.burst(boss.p, 24, 34, 7, .9, 2, V(0, 0, S.vz)); shout('Gullslayer', 'Now stick the landing'); $('boss').hidden = true; }

// ---------- things on the wave ----------
function place(o, phi, z) { o.on = true; o.phi = phi; o.z = z; o.hit = false; o.g.visible = true; }
function moveProps(dt) {
  if (S.z < S.nextZ + 520) {
    if (S.nextZ > S.z - 120) S.nextZ = S.z - 200; const free = gates.filter(g => !g.on); if (Math.random() < .58 && free.length >= 3) { const p0 = rnd(0, .25); for (let i = 0; i < 3; i++) place(free[i], p0 + i * .36, S.nextZ - i * 42); S.nextZ -= 150; } else { const b = boats.find(b => !b.on); if (b && !S.bossOn) place(b, rnd(.1, .95), S.nextZ); S.nextZ -= S.phase ? 90 : 120; }
  }
  for (const o of [...gates, ...boats]) if (o.on) {
    const boat = boats.includes(o); if (boat) o.z -= 9 * dt; surf(o.phi, o.z, o.g.position); const t = V(), n = V(); frame(o.phi, o.z, t, n); orient(V(0, 0, -1), n); o.g.quaternion.copy(_q); if (boat) { o.g.rotateX(Math.sin(S.time * 1.6 + o.phi * 9) * .12); o.g.scale.setScalar(1.25); }
    const ds = Math.abs(o.phi - S.phi) * arcLen(S.phi, S.z), dz = S.z - o.z; if (S.mode === 'wave' && !o.hit) { if (boat) { if (Math.abs(dz) < 7 && ds < 2.9) { o.hit = true; wipe('boat'); } else if (dz < -7 && dz > -14) { o.hit = true; if (ds < 7) { points(200, 'Close shave', 'shave'); fx.slash(); } } } else if (dz < 0 && dz > -9) { o.hit = true; if (ds < 5.6) { S.gateN = S.time - (S.gateT || 0) < 4 ? S.gateN + 1 : 0; S.gateT = S.time; S.v = Math.min(T.vMax, S.v + 9); points(80 + S.gateN * 60, S.gateN >= 2 ? 'Gate run' : ''); fx.gate(Math.min(S.gateN, 4)); S.gateFx = .4; } } } if (dz < -60) { o.on = false; o.g.visible = false; }
  }
}

// ---------- one step ----------
function step(real) {
  readInput(); let dt = real; if (S.stop > 0) { S.stop -= real; dt = real * .04; } else { S.ts = Math.min(1, S.ts + real * 1.5); dt = real * S.ts; } S.dt = dt; S.time += dt; S.safe = Math.max(0, S.safe - dt); S.cool -= real; W.pz = S.z;
  if (mode === 'play' || window.__run) { const np = PHASES.reduce((a, p, i) => S.time >= p.at ? i : a, 0); if (np !== S.phase) { S.phase = np; if (np < 3) shout(PHASES[np].name, np === 1 ? 'Armoured gulls: hold down and slash' : 'Go higher'); else startBoss(); } }
  applyPhase(1 - Math.exp(-.9 * dt)); if (S.phase === 1 || S.phase === 3) { S.boltT = (S.boltT ?? 4) - dt; if (S.boltT < 0) { S.boltT = rnd(4, 9); U.uBolt.value = 1; U.uSeed.value = Math.random(); } } U.uBolt.value = Math.max(0, U.uBolt.value - real * 2.6);
  const oldPos = S.pos.clone(); if (S.mode === 'wave') onWave(dt); else if (S.mode === 'air') inAir(dt); else { S.wipeT += dt; const vz = S.vz * (1 - Math.min(1, S.wipeT) * .55); S.z += vz * dt; S.phi = damp(clamp(phiOfX(S.pos.x), -.9, 1.3), .1, 2, dt); surf(S.phi, S.z, _s); S.pos.set(_s.x, _s.y + Math.abs(Math.sin(S.wipeT * 4)) * 5 * Math.max(0, 1.2 - S.wipeT), S.z); hero.g.rotateX(dt * 9); hero.g.rotateZ(dt * 6); if (Math.random() < .7) parts.burst(S.pos, 2, 9, 1.4, .7, 0, V(0, 8, vz * .8)); if (S.wipeT > 1.45) { S.mode = 'wave'; S.v = 40; S.th = 0; S.safe = 2; S.spin = S.flip = 0; S.q.identity(); S.held = I.jump; } }
  trySlash(); slashQ -= real; moveBirds(dt); moveProps(dt); moveBoss(dt); if (S.mode === 'air') S.pos.set(S.x, S.y, S.z);
  // visuals
  hero.g.position.copy(S.pos); hero.update(dt, { mode: S.mode, crouch: I.jump, steer: S.mode === 'wave' ? S.steer : 0, tumble: S.mode === 'wipe' ? S.wipeT : 0 }); hero.after(dt, S.pos, hero.slashT < .9); hero.g.visible = !(S.safe > 0 && S.mode === 'wave' && S.time > 2 && Math.floor(S.time * 14) % 2);
  if (Math.abs(S.wakeZ - S.z) > 1.1) { S.wakeZ = S.z; const on = S.mode === 'wave', p = S.pos.clone().addScaledVector(S.normal, .12).add(V(0, 0, 2)); wake.push(p.clone().addScaledVector(S.tan, 1.9), p.clone().addScaledVector(S.tan, -1.9), on); }
  parts.update(dt); strokes.update(real, cam); const climbing = S.mode === 'air' || (S.phi > .8 && S.th > 0); S.open = damp(S.open, climbing ? 1 : 0, climbing ? 6 : 1.3, dt); W.open = S.open;
  Object.assign(U, {}); U.uA.value = W.a; U.uB.value = W.b; U.uCurl.value = W.curl; U.uOpen.value = S.open; U.uPz.value = S.z; U.uT.value = S.time; U.uBand.value.set(S.band.x, .28, S.band.z ? .55 + .45 * Math.sin(S.time * 22) : 0); camera(real, dt);
  const sp = clamp((S.v - 40) / 50, 0, 1); post.uniforms.uSpeed.value = calm ? 0 : damp(post.uniforms.uSpeed.value, S.mode === 'wave' ? sp * .9 : S.lunge ? 1 : S.vy < -30 ? .6 : 0, 6, real); S.flash = Math.max(0, (S.flash || 0) - real * 2.2); post.uniforms.uFlash.value = calm ? 0 : S.flash; snd.ambience(sp, S.mode === 'air', S.inTube); if (mode === 'play') snd.music(PHASES[S.phase].mus);
}
let lookY = 0;
function camera(real, dt) { // always behind the surfer, further back the higher you fly
  const air = S.mode === 'air', h = air ? Math.max(0, S.y - heightAt(S.z)) : 0, back = air ? 15 + Math.min(11, h * .09) + (S.target === boss || S.bossOn ? 5 : 0) : 14 + S.v * .035; const up = air ? 5 : 3.2, nk = air ? 0 : 3.6; const tx = S.pos.x + S.normal.x * nk * (air ? 0 : 1) + (air ? 2 : 0), ty = S.pos.y + up + S.normal.y * nk * .6; const kx = air ? 5 : 7; camP.x = damp(camP.x, tx, kx, dt); camP.y = damp(camP.y, ty, S.lunge ? 9 : air ? 7 : 8, dt); camP.y = clamp(camP.y, ty - 15, ty + 15); S.back = damp(S.back || 16, back, 4, dt); camP.z = S.z + S.back; if (S.lunge) camP.z = Math.max(S.z + 10, Math.min(S.z + 40, (S.camZ || camP.z) + S.vz * dt)); S.camZ = camP.z;
  S.shake = Math.max(0, S.shake - real * 1.9); const sh = calm ? 0 : S.shake * S.shake * .9; cam.position.copy(camP).add(V(rnd(-sh, sh), rnd(-sh, sh), 0)); const sy = air ? -200 : surfaceY(clamp(camP.x, -W.a * .95, 99), camP.z) + 1.6; if (cam.position.y < sy) cam.position.y = sy;
  lookY = damp(lookY, air ? clamp(S.vy * .06, -4, 2.5) : 1.2, 3, dt); camL.set(S.pos.x * .8 + camP.x * .2, S.pos.y + 1.8 + lookY - (air ? Math.min(7, h * .06) : 0), S.z - 14); cam.up.set(air ? 0 : -S.normal.x * -.22, 1, 0).normalize(); S.upx = damp(S.upx || 0, air ? 0 : S.normal.x * .26 + S.steer * .05, 5, dt); cam.up.set(S.upx, 1, 0).normalize(); cam.lookAt(camL);
  const fv = (VW < VH ? 78 : 62) + clamp((S.v - 40) / 50, 0, 1) * 15 + (S.lunge ? 9 : 0); S.fov = damp(S.fov, fv, 5, real); if (Math.abs(cam.fov - S.fov) > .05) { cam.fov = S.fov; cam.updateProjectionMatrix(); }
}
function render() { R.setRenderTarget(rt); R.clear(); R.render(scene, cam); R.setRenderTarget(null); R.render(post.scene, post.cam); }

// ---------- interface ----------
let shown = {}; const set = (id, v) => { if (shown[id] !== v) { shown[id] = v; $(id).textContent = v; } }; const pv = V();
function hud() {
  set('score', S.score.toLocaleString('en')); const r = rank(); $('combo').classList.toggle('on', r > 0); if (r) { set('rank', RANKS[r]); set('pend', Math.round(S.pend).toLocaleString('en') + ' × ' + (S.mult % 1 ? S.mult.toFixed(1) : S.mult)); $('combo').dataset.r = r; }
  const left = S.bossOn ? T.bossLen - S.bossT : T.runLen - S.time; set('time', S.bossDead ? '' : Math.max(0, Math.ceil(left)) + (S.bossOn ? ' s to nightfall' : ' s to the albatross')); set('speed', Math.round(S.v * 2.2) + ' km/h'); set('high', S.mode === 'air' && S.y > heightAt(S.z) ? Math.round(S.y - heightAt(S.z)) + ' m up' : ''); const c = S.mode === 'wave' ? S.prime || S.charge : 0; $('charge').style.transform = `scaleX(${c})`; $('charge').parentNode.style.opacity = c > .02 ? 1 : 0;
  const t = S.target, e = $('ret'); if (t && mode === 'play') { pv.copy(t.p).project(cam); const d = t.p.distanceTo(S.pos); if (pv.z < 1) { e.style.transform = `translate(${(pv.x * .5 + .5) * VW}px,${(-pv.y * .5 + .5) * VH}px) scale(${t === boss ? 2 : clamp(26 / d, .8, 1.7)})`; e.className = 'on' + (t.type === 'armor' && t.hp > 1 ? ' arm' : ''); } else e.className = ''; } else e.className = '';
  let h = ''; const D = S.done, tc = document.body.classList.contains('touch'); if (!D.land) { if (S.mode === 'wave') h = S.phi < .55 && S.th < .4 ? (tc ? 'Push the stick left to carve up the wave' : '← or A: carve up the wave') : tc ? 'Hold Jump, let go near the top' : 'Hold Space, let go near the top'; else if (S.mode === 'air') h = !D.slash ? (tc ? 'Tap Slash when a gull is circled' : 'J or click: cut the circled gull') : S.vy < 0 && S.y < heightAt(S.z) + 10 ? 'Let go of everything to land level' : 'Directions change the cut and spin you. Mix them.'; } set('hint', h); $('hint').style.opacity = h ? 1 : 0;
}
function begin() { snd.start(); bot = false; mode = 'play'; reset(); $('title').hidden = $('over').hidden = $('pause').hidden = $('boss').hidden = true; $('boss').hidden = true; $('hud').hidden = false; for (const k in keys) keys[k] = 0; slashQ = 0; document.activeElement?.blur?.(); window.focus(); shout('Dawn swell', ''); }
function finish(won) {
  if (S.over) return; S.over = 1; bank(false); fx.end(); mode = 'over'; bot = true; snd.silence(); const rec = S.score > best; if (rec) { best = S.score; try { localStorage.setItem('gullslayer.best', best); } catch { } } $('hud').hidden = true; $('over').hidden = false; $('ret').className = ''; $('ovh').textContent = won ? 'Albatross slain' : 'The albatross got away'; $('ovs').textContent = S.score.toLocaleString('en'); $('ovb').textContent = rec ? 'New best' : 'Best ' + best.toLocaleString('en'); $('ovl').innerHTML = [['Gulls cut', S.stats.gulls], ['Longest chain', S.stats.chain], ['Highest air', Math.round(S.stats.air) + ' m'], ['Biggest landing', S.stats.bank.toLocaleString('en')]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join(''); $('again').focus(); boss.g.visible = false; S.bossOn = false; S.band.z = 0;
}
function togglePause() { const p = mode === 'play'; mode = p ? 'paused' : 'play'; $('pause').hidden = !p; snd.pause(p); if (p) $('resume').focus(); else { last = performance.now(); document.activeElement?.blur?.(); } }
let muted = false; function toggleMute() { muted = !muted; snd.mute(muted); $('mute').textContent = muted ? 'Sound off' : 'Sound on'; $('mute').setAttribute('aria-pressed', muted); }
$('go').onclick = $('again').onclick = begin; $('resume').onclick = togglePause; $('restart').onclick = () => { snd.pause(false); begin(); }; $('mute').onclick = e => { toggleMute(); e.currentTarget.blur(); }; $('pbtn').onclick = togglePause; if (best) $('best').textContent = 'Best ' + best.toLocaleString('en');
// touch
if (matchMedia('(pointer:coarse)').matches) document.body.classList.add('touch'); addEventListener('touchstart', () => document.body.classList.add('touch'), { once: true, passive: true });
{ const st = $('stick'), nub = st.firstElementChild; let id = null; const mv = e => { const r = st.getBoundingClientRect(), x = clamp((e.clientX - r.left - r.width / 2) / 50, -1, 1), y = clamp((e.clientY - r.top - r.height / 2) / 50, -1, 1); touch.x = x; touch.y = -y; nub.style.transform = `translate(${x * 38}px,${y * 38}px)`; }; st.onpointerdown = e => { id = e.pointerId; st.setPointerCapture(id); mv(e); }; st.onpointermove = e => { if (e.pointerId === id) mv(e); }; st.onpointerup = st.onpointercancel = () => { id = null; touch.x = touch.y = 0; nub.style.transform = ''; }; const j = $('tj'); j.onpointerdown = e => { j.setPointerCapture(e.pointerId); touch.jump = true; }; j.onpointerup = j.onpointercancel = () => touch.jump = false; $('ts').onpointerdown = () => slashQ = .16; }
document.addEventListener('contextmenu', e => { if (e.target.closest('#stick,#tj,#ts,#c')) e.preventDefault(); });

// ---------- loop ----------
let last = performance.now(), slow = 0, fast = 0;
function loop(now) {
  requestAnimationFrame(loop); const raw = (now - last) / 1000; last = now; if (mode === 'paused' || document.hidden) return; const dt = clamp(raw, .001, .05); if (dt > .024) step(dt / 2), step(dt / 2); else step(dt); if (mode === 'title' && S.time > 38) reset(), bot = true; render(); hud();
  // drop resolution on slow machines
  if (raw > .021 && raw < .2) slow++; else slow = Math.max(0, slow - .5); if (slow > 70 && dpr > .65) { dpr = Math.max(.65, dpr * .8); slow = 0; resize(); }
}
reset(); bot = true; $('load').hidden = true;
window.game = { get S() { return S; }, step, render, hud, begin, T, birds, boss, set bot(b) { bot = b; }, get mode() { return mode; }, keys, cam, reset, startBoss };
if (!window.__TEST) requestAnimationFrame(loop);
