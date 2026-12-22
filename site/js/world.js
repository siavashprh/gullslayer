// Renderer, scene, and everything placed in it.
import * as THREE from 'three';
import { STAGES, SPACE, KINDS } from './config.js';
import { pick } from './state.js';
import { W, U, makeWaveData, slotUniforms, makeWave, makeClaws, makeSea, makeSky, makePost, makeSmooth } from './wave.js';
import { opt } from './settings.js';
import { paintFuji } from './fuji.js';
import { Surfer, Bird, Strokes, Particles, Wake, makeTorii, makeBoat, Lanterns, Fish, makeWhale, makeFlotsam, Koi } from './actors.js';

const PAL = { uDeep: 'deep', uMid: 'mid', uPale: 'pale', uFoam: 'foam', uHaze: 'haze', uSkyTop: 'top', uCloud: 'cloud', uFuji: 'fuji', uSun: 'sun' };
THREE.ColorManagement.enabled = false;
for (const s of [...STAGES, SPACE]) for (const k of Object.values(PAL)) s[k] = new THREE.Color(s[k]);

let R;
try { R = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: false, powerPreference: 'high-performance' }); }
catch (e) { document.getElementById('nogl').hidden = false; document.getElementById('load').hidden = true; throw e; }
R.outputColorSpace = THREE.LinearSRGBColorSpace; R.autoClear = false; paintFuji(R, U);

export const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(62, 1, .5, 3000), post = makePost(), smooth = makeSmooth();
export const detail = () => { const d = devicePixelRatio || 1; return opt.picture === 'sharp' ? Math.min(d, 2) : opt.picture === 'fast' ? Math.min(d, 1) * .7 : Math.min(d, 1.5); };
export const view = { w: 1, h: 1, dpr: detail() };
export const setDetail = () => { view.dpr = detail(); resize(); };
// slide the picture out from under the menu strip
export function frameFor(menu, room) { const s = menu && view.w > (room ? 640 : 800) ? Math.min(200, view.w * .24) : 0, y = room && view.w <= 640 ? Math.round(view.h * .24) : 0; if (s + y * 1e4 === view.shift) return; view.shift = s + y * 1e4; if (s || y) cam.setViewOffset(view.w, view.h, -s, y, view.w, view.h); else cam.clearViewOffset(); }
scene.add(makeSky(), makeSea());
const slots = {};
for (const k of ['cur', 'left', 'right']) { const u = slotUniforms(); u.uOcean.value = k === 'cur' ? 7 : 2.1; const m = makeWave(u, k === 'cur' ? 300 : 150), c = makeClaws(u); scene.add(m, c); slots[k] = { u, m, c }; }
export const curUniforms = slots.cur.u;

export const hero = new Surfer(); scene.add(hero.g, hero.sash, hero.trail);
export const kois = [new Koi(scene), new Koi(scene)];
export const parts = new Particles(scene), strokes = new Strokes(scene), wake = new Wake(scene);
export const birds = Array.from({ length: 13 }, () => new Bird(scene)), boss = new Bird(scene);
boss.set('boss'); boss.g.scale.setScalar(8.5);
export const lanterns = new Lanterns(scene), fish = new Fish(scene), whale = makeWhale(), gates = Array.from({ length: 9 }, () => ({ g: makeTorii(), on: false })), boats = Array.from({ length: 4 }, () => ({ g: makeBoat(), on: false }));
for (const o of [...gates, ...boats]) { o.g.visible = false; scene.add(o.g); }
export const flotsam = Array.from({ length: 18 }, (_, i) => ({ kind: ['barrel', 'crate', 'melon'][i % 3], g: makeFlotsam(['barrel', 'crate', 'melon'][i % 3]), on: false })); for (const o of flotsam) { o.g.visible = false; scene.add(o.g); }
whale.visible = false; scene.add(whale);

export function palette(p, k) { for (const u in PAL) U[u].value.lerp(p[PAL[u]], k); for (let i = 0; i < 4; i++) { const k4 = 'xyzw'[i]; U.uMood.value[k4] += ((p.mood === i ? 1 : 0) - U.uMood.value[k4]) * k; } U.uSunP.value.x += (p.sunAt[0] - U.uSunP.value.x) * k; U.uSunP.value.y += (p.sunAt[1] - U.uSunP.value.y) * k; post.uniforms.uRain.value += (p.rain - post.uniforms.uRain.value) * k; }

// ---------- the three waves ----------
let seed = 0; const cfg = i => STAGES[Math.min(i, STAGES.length - 1)];
const spacing = (a, b) => a.a * 2.7 + b.a * 2.05;
const shaped = (i, k) => { const c = cfg(i); return { a: c.a * (k.a || 1), b: c.b * (k.b || 1), curl: Math.min(1.25, c.curl * (k.curl || 1)) }; };
let lastKinds = [];
export function resetWaves() { seed = Math.random() * 900; lastKinds = []; W.cur = makeWaveData(cfg(0), seed, 0); W.cur.kind = KINDS[0]; W.right = null; raiseNext(1); U.uShift.value = 0; }
export function raiseNext(stage, owned = []) {
  // never offer a power already held, or one just turned down
  let l = KINDS.slice(1).filter(k => !owned.includes(k.id) && !lastKinds.includes(k.id)); if (!l.length) l = KINDS.slice(1); const k = pick(l); lastKinds = [k.id, ...lastKinds].slice(0, 2);
  W.left = makeWaveData(shaped(stage, k), seed += 431, 0); W.left.kind = k; W.left.age = 0; W.left.sink = false; W.left.ox = W.cur.ox - spacing(W.cur, W.left); W.left.rise = .3; }
// The world is re-centred on the wave being ridden. Returns how far everything else must move.
export function crossOver(stage, owned) { const dx = -W.left.ox; W.right = W.cur; W.right.ox += dx; W.right.open = 0; W.cur = W.left; W.cur.ox = 0; W.cur.rise = 1; raiseNext(stage + 1, owned); U.uShift.value -= dx; return dx; }
const _c = new THREE.Color();
export function syncWaves() {
  for (const k in slots) { const w = W[k], s = slots[k]; s.m.visible = s.c.visible = !!w; if (!w) continue; const u = s.u; u.uA.value = w.a; u.uB.value = w.b * w.rise; u.uCurl.value = w.curl * w.rise; u.uOpen.value = w.open; u.uOx.value = w.ox; u.uSd.value = w.seed; const c = w.kind?.col; if (c) { _c.set(c); u.uTint.value.set(_c.r, _c.g, _c.b, k === 'left' ? .75 : k === 'cur' ? .22 : 0); } else u.uTint.value.w = 0; }
}

// ---------- drawing ----------
let rt, rt2;
export function resize() {
  view.w = innerWidth; view.h = innerHeight; view.small = Math.min(view.w, view.h) < 560; parts.k = view.small ? .5 : 1; strokes.k = view.small ? .58 : 1; const w = Math.max(2, Math.round(view.w * view.dpr)), h = Math.max(2, Math.round(view.h * view.dpr));
  R.setPixelRatio(view.dpr); R.setSize(view.w, view.h, false); rt?.depthTexture?.dispose(); rt?.dispose(); rt2?.dispose(); rt2 = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false }); smooth.uniforms.t.value = rt2.texture; smooth.uniforms.uPx.value.set(1 / rt2.width, 1 / rt2.height);
  rt = new THREE.WebGLRenderTarget(w, h, { samples: window.__TEST ? 0 : 4, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) });
  const p = post.uniforms; p.tC.value = rt.texture; p.tD.value = rt.depthTexture; p.uPx.value.set(1 / w, 1 / h); p.uK.value = Math.max(1, h / 900); cam.aspect = view.w / view.h; view.shift = null; cam.updateProjectionMatrix();
}
export function render(what = scene) { R.setRenderTarget(rt); R.clear(); R.render(what, cam); R.setRenderTarget(rt2); R.render(post.scene, post.cam); R.setRenderTarget(null); R.render(smooth.scene, smooth.cam); }
addEventListener('resize', resize); resize();
