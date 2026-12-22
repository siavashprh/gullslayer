// Sound. The music and blades are synthesised live; the water is modelled in advance:
// real water is mostly noise shaped by moving air, plus thousands of tiny ringing bubbles.
import { opt } from './settings.js';
const RATE = 32000, rand = (a, b) => a + Math.random() * (b - a), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
let ac, master, tune, sfx, sfxIn, seaBus, seaF, room, tubeSend, out, noise, live = null, nextCrash = 0;
const SCALE = [0, 1, 5, 7, 8]; // miyako-bushi, the dark Japanese pentatonic
const note = n => 146.83 * 2 ** ((SCALE[((n % 5) + 5) % 5] + 12 * Math.floor(n / 5)) / 12);

// ---------- modelling water ----------
const pink = () => { let a = 0, b = 0, c = 0; return () => { const w = Math.random() * 2 - 1; a = .99765 * a + w * .099; b = .963 * b + w * .2965; c = .57 * c + w * 1.0527; return (a + b + c + w * .1848) * .19; }; };
// state-variable filter whose cutoff can move every sample
const svf = () => { let lo = 0, ba = 0; return (x, f, q, kind) => { const k = 2 * Math.sin(Math.PI * Math.min(.24, f / RATE)); lo += k * ba; const hi = x - lo - q * ba; ba += k * hi; return kind === 'lo' ? lo : kind === 'hi' ? hi : ba; }; };
// a slowly wandering control value between 0 and 1
const drift = hz => { let a = Math.random(), b = Math.random(), t = 0; return () => { t += hz / RATE; if (t >= 1) { t -= 1; a = b; b = Math.random(); } const u = t * t * (3 - 2 * t); return a + (b - a) * u; }; };
// one bubble: a decaying sine whose pitch rises as it nears the surface
function bubble(d, at, f, v) {
  const len = Math.floor(RATE * Math.min(.16, .012 + 26 / f)), k = 5.5 / len, up = rand(.15, .9); let ph = 0;
  for (let i = 0; i < len && at + i < d.length; i++) { ph += 2 * Math.PI * f * (1 + up * i / len) / RATE; d[at + i] += Math.sin(ph) * v * Math.exp(-i * k) * Math.min(1, i / 24); }
}
const make = (sec, fill) => [0, 1].map(ch => { const d = new Float32Array(Math.floor(sec * RATE)); fill(d, ch); return d; });
function seamless(d, sec) { const n = Math.floor(sec * RATE), L = d.length - n, o = d.slice(0, L); for (let i = 0; i < n; i++) { const u = i / n; o[i] = d[i] * Math.sqrt(u) + d[L + i] * Math.sqrt(1 - u); } return o; }
const even = (chs, peak) => { let m = 0; for (const d of chs) for (const x of d) m = Math.max(m, Math.abs(x)); for (const d of chs) for (let i = 0; i < d.length; i++) d[i] *= peak / m; return chs; };

const RECIPES = {
  // the wave itself: a deep, uneven roar
  roar: () => even(make(15, d => { const p = pink(), f = svf(), cut = svf(), g = svf(), a = drift(.35), b = drift(1.3), c = drift(5); for (let i = 0; i < d.length; i++) { const x = p(), s = .35 + .65 * a(); d[i] = cut(f(x, 240 + 760 * s * s, 1, 'lo'), 95, 1, 'hi') * (1.1 + s) + g(x, 900 + 1700 * s, 1.1, 'band') * .3 * s * (.5 + b() * .6 + c() * .4); } }).map(d => seamless(d, 2)), .85),
  // water tearing along the board: fluttering mid band with fizz and bubbles
  rush: () => even(make(9, d => { const p = pink(), f = svf(), h = svf(), a = drift(17), b = drift(6), c = drift(41); for (let i = 0; i < d.length; i++) { const x = p(), w = a(), z = .35 + .65 * w * w; d[i] = f(x, 750 + 1500 * b(), .8, 'band') * z + h(x, 4300, 1, 'hi') * .3 * c() * z; } for (let n = 0; n < 900; n++) bubble(d, Math.floor(Math.random() * d.length), 380 * 2 ** rand(0, 2.8), .05 * Math.random() ** 2 + .01); }).map(d => seamless(d, 1)), .8),
  // trough water: slow gulps and trickles
  lap: () => even(make(11, d => { let t = 0; while (t < d.length) { const n = 2 + Math.floor(Math.random() * 9), base = 220 * 2 ** rand(0, 1.8); for (let k = 0; k < n; k++) bubble(d, Math.floor(t + rand(0, .22) * RATE), base * rand(.8, 1.9), rand(.03, .2)); t += rand(.05, .32) * RATE; } }).map(d => seamless(d, .5)), .6),
  crash: () => even(make(3.8, d => { const p = pink(), f = svf(), l = svf(), c = drift(9), hits = [[0, 1], [rand(.18, .3), .8], [rand(.45, .7), .55]]; for (let i = 0; i < d.length; i++) { const t = i / RATE; let e = 0; for (const [h, v] of hits) if (t > h) e += v * Math.min(1, (t - h) / .09) * Math.exp(-(t - h) * 1.7); const x = p(); d[i] = f(x, 350 + 5200 * Math.exp(-t * 1.5), 1, 'lo') * e * (.7 + .5 * c()) + l(x, 85, .7, 'lo') * 2.4 * Math.exp(-t * 2.6) * Math.min(1, t / .03); } for (let n = 0; n < 420; n++) { const t = .25 + rand(0, 1) ** 1.6 * 3.2; bubble(d, Math.floor(t * RATE), 260 * 2 ** rand(0, 2.6), .1 * Math.exp(-t * .9) * Math.random()); } }), .9),
  splash: () => even(make(2, d => { const p = pink(), f = svf(), h = svf(), g = drift(28); for (let i = 0; i < d.length; i++) { const t = i / RATE, x = p(); d[i] = x * 1.5 * Math.exp(-t * 95) + f(x, 380 + 2300 * Math.exp(-t * 6.5), .75, 'band') * 2.2 * Math.min(1, t / .045) * Math.exp(-t * 5.2) + h(x, 2900, 1, 'hi') * .5 * Math.min(1, t / .12) * Math.exp(-t * 3.6) * (.35 + .9 * g()); } for (let n = 0; n < 170; n++) { const t = rand(.03, 1) ** 1.5 * 1.1; bubble(d, Math.floor(t * RATE), 240 * 2 ** rand(0, 2.3), .26 * Math.exp(-t * 2.6) * Math.random()); } for (let n = 0; n < 90; n++) { const t = rand(.3, 1.8); bubble(d, Math.floor(t * RATE), rand(1900, 5200), .07 * Math.exp(-t) * Math.random()); } }), .9),
  spray: () => even(make(.95, d => { const p = pink(), h = svf(), b = svf(), g = drift(55), s = drift(14); for (let i = 0; i < d.length; i++) { const t = i / RATE, x = p(), e = Math.min(1, t / .05) * Math.exp(-t * 4.4); d[i] = (h(x, 2100 + 1900 * t, 1, 'hi') * (.3 + g()) + b(x, 1300, .9, 'band') * .8 * s()) * e; } for (let n = 0; n < 60; n++) { const t = rand(.05, .8); bubble(d, Math.floor(t * RATE), rand(1500, 5600), .1 * Math.exp(-t * 3) * Math.random()); } }), .8)
};
const COUNT = { crash: 3, splash: 3, spray: 3 }, raw = {}, buf = {};
const jobs = Object.keys(RECIPES).flatMap(k => Array.from({ length: COUNT[k] || 1 }, () => k));
const work = () => { const k = jobs.shift(); if (k) (raw[k] ||= []).push(RECIPES[k]()); return !!k; };
export function prepare() { if (work()) setTimeout(prepare, 30); } // a little at a time, while the title is up

// ---------- the desk ----------
export function start(context) {
  if (ac && !context) { ac.resume(); return; }
  offline = !!context; try { ac = context || new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  while (work()); for (const k in raw) buf[k] = raw[k].map(chs => { const b = ac.createBuffer(2, chs[0].length, RATE); chs.forEach((d, i) => b.copyToChannel(d, i)); return b; });
  const G = v => { const g = ac.createGain(); g.gain.value = v; return g; }, squeeze = (thr, knee, ratio, att, rel) => { const c = ac.createDynamicsCompressor(); c.threshold.value = thr; c.knee.value = knee; c.ratio.value = ratio; c.attack.value = att; c.release.value = rel; return c; }, tone = (type, f, g = 0, q = .5) => { const x = ac.createBiquadFilter(); x.type = type; x.frequency.value = f; x.gain.value = g; x.Q.value = q; return x; }, chain = (...l) => { for (let i = 1; i < l.length; i++) l[i - 1].connect(l[i]); };
  // the end of the desk: a light squeeze, a limiter, and a soft ceiling nothing gets past
  const comp = squeeze(-18, 18, 2.5, .01, .25), ceil = ac.createWaveShaper(), cv = new Float32Array(2049); for (let i = 0; i < 2049; i++) { const x = i / 1024 - 1, a = Math.abs(x); cv[i] = Math.sign(x) * (a < .6 ? a : .6 + .32 * Math.tanh((a - .6) / .32)); } ceil.curve = cv; chain(comp, G(.52), squeeze(-6, 4, 16, .002, .12), G(1.35), ceil, ac.destination);
  master = G(0); tune = G(1); sfx = G(1); seaBus = G(1); for (const g of [tune, sfx]) g.connect(master); master.connect(comp); sfxIn = G(1); chain(sfxIn, tone('highshelf', 2800, -8), tone('lowpass', 8500), squeeze(-20, 14, 5, .003, .16), G(.42), sfx); out = sfxIn; // blades lose their sting, and a pile of hits stays one size
  seaF = ac.createBiquadFilter(); seaF.type = 'lowpass'; seaF.frequency.value = 9500; seaF.Q.value = .4; seaBus.connect(seaF); seaF.connect(master);
  // open-air room, and the hollow ring inside a barrel
  const ir = ac.createBuffer(2, ac.sampleRate * 1.5, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < d.length; i++) { const t = i / d.length; lp += ((Math.random() * 2 - 1) - lp) * (.7 - .55 * t); d[i] = lp * (1 - t) ** 3; } }
  const conv = ac.createConvolver(); conv.buffer = ir; room = G(.16); room.connect(conv); conv.connect(seaF); tubeSend = G(0); const hollow = ac.createBiquadFilter(); hollow.type = 'peaking'; hollow.frequency.value = 340; hollow.Q.value = 1.6; hollow.gain.value = 9; tubeSend.connect(hollow); hollow.connect(conv);
  noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const loop = (k, pan, o = {}) => { const s = ac.createBufferSource(), g = G(0), p = ac.createStereoPanner(); s.buffer = buf[k][0]; s.loop = true; s.playbackRate.value = o.rate || 1; let n = s; const F = (o.f || []).map(([type, f, q]) => { const x = ac.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; n.connect(x); n = x; return x; }); n.connect(g); g.connect(p); p.pan.value = pan; p.connect(seaBus); p.connect(tubeSend); s.start(0, Math.random() * s.buffer.duration); return { s, g: g.gain, p: p.pan, F }; };
  live = { roarL: loop('roar', -.55), roarR: loop('roar', .5, { rate: .83 }), rush: loop('rush', 0), edge: loop('rush', 0, { rate: 1.5, f: [['highpass', 1700, .7]] }), lap: loop('lap', .25), wind: loop('roar', -.2, { rate: 1.7, f: [['bandpass', 500, .9]] }), whistle: loop('rush', .2, { rate: .6, f: [['bandpass', 1100, 3]] }) };
  levels(); nextCrash = ac.currentTime + 1.5;
}
export function levels() {
  if (!ac) return; const t = ac.currentTime, m = opt.mute, v = k => m[k] ? 0 : opt[k] / 100;
  master.gain.setTargetAtTime(v('volume'), t, .03); tune.gain.setTargetAtTime(v('music') / .8, t, .03); sfx.gain.setTargetAtTime(v('effects') / .8, t, .03); seaBus.gain.setTargetAtTime(v('sea') / .8, t, .03);
}
export function pause(p) { if (ac) p ? ac.suspend() : ac.resume(); }
// one-shot water, placed left or right, with a little of the room on it
let wet = 1;
function water(k, v, { rate = 1, pan = 0, at = 0 } = {}) {
  const s = ac.createBufferSource(), g = ac.createGain(), p = ac.createStereoPanner(), l = buf[k]; s.buffer = l[Math.floor(Math.random() * l.length)]; s.playbackRate.value = rate * rand(.94, 1.06); g.gain.value = v * wet; p.pan.value = clamp(pan, -1, 1); s.connect(g); g.connect(p); p.connect(seaBus); p.connect(room); s.start(ac.currentTime + at);
}
function under() { const t = ac.currentTime, f = seaF.frequency; dunk = t + 1.1; f.cancelScheduledValues(t); f.setTargetAtTime(260, t, .04); f.setTargetAtTime(9500, t + .95, .25); }
let dunk = 0, offline = false;
// called every step with how the surfer is moving
export function ambience(a) { // one body of water, plus the board through it. In the air it steps back and leaves room for the blade.
  if (!live || ac.state === 'suspended' && !a.offline) return; const t = ac.currentTime, L = live, to = (p, v, k = .5) => p.setTargetAtTime(v, t, k), sp = clamp(a.speed, 0, 1.2);
  to(L.roarL.g, a.air ? .07 : .22, .6); to(L.rush.g, a.air ? 0 : .07 + .17 * sp + .10 * clamp(a.slip / 15, 0, 1), a.air ? .15 : .35); to(L.rush.s.playbackRate, .78 + .3 * sp, .4); to(L.roarL.p, 0, .5);
  for (const k of ['roarR', 'edge', 'lap', 'wind', 'whistle']) to(L[k].g, 0, .3);
  if (t > dunk) to(seaF.frequency, a.tube ? 2400 : 8000, .3); to(tubeSend.gain, a.tube ? .4 : 0, .3);
  if (t > nextCrash) { nextCrash = t + rand(9, 16); if (!a.air) water('crash', rand(.14, .24), { rate: rand(.75, .95), pan: rand(-.6, 0) }); }
}
export function silence() { if (!live) return; const t = ac.currentTime; for (const k in live) live[k].g.setTargetAtTime(k === 'roarL' ? .13 : 0, t, .5); tubeSend.gain.setTargetAtTime(0, t, .3); }

function env(g, t, a, v, d) { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); }
function hiss(t, type, f0, f1, v, d, q = 1) { if (type === 'highpass') { type = 'bandpass'; f0 *= .6; f1 *= .6; q = .7; } const s = ac.createBufferSource(); s.buffer = noise; const F = ac.createBiquadFilter(), g = ac.createGain(); F.type = type; F.Q.value = q; F.frequency.setValueAtTime(f0, t); F.frequency.exponentialRampToValueAtTime(f1, t + d); env(g, t, .014, v, d); s.connect(F); F.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + d + .1); }
function drum(t, f, v, d = .45) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(f * 2.1, t); o.frequency.exponentialRampToValueAtTime(f, t + .07); env(g, t, .007, v, d); o.connect(g); g.connect(out); o.start(t); o.stop(t + d + .1); hiss(t, 'lowpass', 1200, 300, v * .22, .06); }
function pluck(t, f, v, d = .9) { const o = ac.createOscillator(), o2 = ac.createOscillator(), F = ac.createBiquadFilter(), g = ac.createGain(); o.type = 'sawtooth'; o2.type = 'triangle'; o.frequency.setValueAtTime(f * 1.012, t); o.frequency.exponentialRampToValueAtTime(f, t + .05); o2.frequency.value = f * 2; F.type = 'lowpass'; F.frequency.setValueAtTime(Math.min(9000, f * 9), t); F.frequency.exponentialRampToValueAtTime(f * 1.5, t + d * .6); env(g, t, .003, v, d); o.connect(F); o2.connect(F); F.connect(g); g.connect(out); for (const x of [o, o2]) { x.start(t); x.stop(t + d + .1); } }

// measured, so that every sound sits at the level its moment deserves
export const TRIM = { whale: .5, tako: .7, wipe: .7, sheathe: .75, slam: .75, land: .6, launch: .65, spray: .45, wreck: .75, dive: .5, boom: .85, end: .85, draw: .85, breakPosture: .85, warn: .7, tell: .75, perfect: .75, hit: .9, clang: .75, parry: 1.25, slash: 1.3, guard: 2.6, swoop: 1.8, rip: 2 }, heard = {};
export const fx = new Proxy({
  slash() { hiss(ac.currentTime, 'bandpass', 5200, 900, .5, .16, 1.4); },
  tick() { hiss(ac.currentTime, 'bandpass', 1900, 1500, .13, .035, 6); },
  roll() { const t = ac.currentTime; drum(t, 95, .6, .2); drum(t + .14, 62, .8, .4); },
  full() { const t = ac.currentTime; [5, 12].forEach((n, i) => pluck(t + i * .09, note(n), .22, 1)); },
  draw() { const t = ac.currentTime; hiss(t, 'highpass', 3000, 9000, .4, .5, 3); drum(t, 40, 1, 1.2); under(); },
  inkCut(n) { const t = ac.currentTime; hiss(t, 'bandpass', 6000, 1100, .45, .11, 1.6); drum(t, 90 + (n % 8) * 14, .5, .1); pluck(t, note(3 + n % 15), .16, .4); },
  sheathe() { const t = ac.currentTime; drum(t + .06, 40, 1, 1.1); [0, 7, 12].forEach((n, i) => pluck(t + .08 + i * .05, note(n), .26, 1.8)); },
  slam() { const t = ac.currentTime; drum(t, 44, 1, .5); water('splash', .7, { rate: .75 }); },
  tako() { const t = ac.currentTime; for (const [f, v] of [[70, .5], [93, .35], [141, .2]]) { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * .72, t + 1.3); const F = ac.createBiquadFilter(); F.type = 'lowpass'; F.frequency.setValueAtTime(300, t); F.frequency.linearRampToValueAtTime(1100, t + .4); F.frequency.linearRampToValueAtTime(200, t + 1.4); env(g, t, .15, v, 1.3); o.connect(F); F.connect(g); g.connect(out); o.start(t); o.stop(t + 1.6); } water('crash', .8, { rate: .8 }); },
  rip() { hiss(ac.currentTime, 'bandpass', 2600, 4200, .16, .09, 2.5); },
  dull() { const t = ac.currentTime; drum(t, 95, .4, .1); hiss(t, 'lowpass', 700, 250, .25, .08); },
  perfect() { }, // the higher string says it
  hit(n, q = 1) { pluck(ac.currentTime, note(5 + Math.min(n, 9) + (q > 1 ? 5 : 0)), q > 1 ? .34 : .28, q > 1 ? 1 : .6); }, // one string, in key, climbing with the chain
  dive() { water('splash', .5, { rate: rand(1.3, 1.7), pan: rand(-.5, .5) }); },
  wood(n) { const t = ac.currentTime; drum(t, 150 + Math.min(n, 9) * 22, .55, .09); hiss(t, 'bandpass', 1500, 600, .3, .07, 1.6); },
  wreck() { const t = ac.currentTime; drum(t, 60, 1, .35); for (let i = 0; i < 3; i++) hiss(t + i * .06, 'bandpass', rand(700, 1800), rand(300, 700), .35, .1, 2); },
  whale() { water('crash', .5, { rate: .7, pan: .6 }); },
  lantern(n) { pluck(ac.currentTime, note(5 + n % 10), .11, .45); },
  boon() { const t = ac.currentTime; [0, 5, 10].forEach((n, i) => pluck(t + i * .1, note(3 + n), .24, 1.3)); },
  spray() { water('spray', .85, { rate: rand(.9, 1.2) }); },
  guard() { hiss(ac.currentTime, 'bandpass', 2600, 3800, .16, .07, 3); },
  tell() { pluck(ac.currentTime, 1174, .22, .45); },
  swoop() { hiss(ac.currentTime, 'bandpass', 700, 3200, .35, .4, 2); },
  parry(big) { const t = ac.currentTime; for (const [f, v, d] of [[1105, .2, .8], [2210, .12, .5]]) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(f * 1.02, t); o.frequency.exponentialRampToValueAtTime(f, t + .04); env(g, t, .002, v, d); o.connect(g); g.connect(out); o.start(t); o.stop(t + d + .1); } if (big) drum(t, 70, .5, .2); },
  hurt() { const t = ac.currentTime; drum(t, 75, 1, .3); pluck(t, note(1), .3, .6); },
  breakPosture() { const t = ac.currentTime; drum(t, 46, 1, .8); [12, 8].forEach((n, i) => pluck(t + i * .09, note(n), .24, .9)); },
  clang() { const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 1870; env(g, t, .002, .14, .35); o.connect(g); g.connect(out); o.start(t); o.stop(t + .5); },
  boom() { const t = ac.currentTime; drum(t, 42, 1, .7); hiss(t, 'lowpass', 1600, 120, .5, .45); },
  launch() { water('spray', .8, { rate: .85 }); },
  land(p) { water('splash', .95, { rate: p ? .95 : .82 }); drum(ac.currentTime, 52, .6, .3); },
  wipe() { water('splash', 1.1, { rate: .62 }); drum(ac.currentTime, 38, .9, .7); under(); },
  gate(n) { pluck(ac.currentTime, note(8 + n), .26, .9); },
  bank() { const t = ac.currentTime; [5, 10].forEach((n, i) => pluck(t + i * .11, note(n), .22, 1.1)); },
  warn() { const t = ac.currentTime; drum(t, 90, .7, .2); drum(t + .22, 110, .7, .3); },
  screech() { const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(), F = ac.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.setValueAtTime(900, t); o.frequency.exponentialRampToValueAtTime(1500, t + .15); o.frequency.exponentialRampToValueAtTime(420, t + .9); F.type = 'bandpass'; F.frequency.value = 1700; F.Q.value = 1.5; env(g, t, .05, .4, .9); o.connect(F); F.connect(g); g.connect(out); o.start(t); o.stop(t + 1.1); },
  end() { const t = ac.currentTime;[0, 1, 2, 5, 7, 10].forEach((n, i) => pluck(t + i * .14, note(n), .26, 1.8)); drum(t + .9, 50, .9, 1); }
}, { get: (o, k) => (...a) => { if (!ac || ac.state !== 'running' && !offline) return; if (offline) return sound(o, k, a); asked.push([o, k, a]); if (asked.length === 1) queueMicrotask(choose); } });
// One moment, one sound. Of everything that happens in a frame only the most important is heard,
// and for a short while after it anything less important keeps quiet.
const RANK = { sheathe: 100, draw: 95, tako: 92, end: 90, hurt: 88, wipe: 87, breakPosture: 85, tell: 82, parry: 80, hit: 74, boom: 72, clang: 70, land: 68, wreck: 66, slam: 64, inkCut: 63, launch: 62, boon: 58, bank: 57, full: 56, gate: 54, warn: 53, wood: 50, screech: 46, roll: 40, dull: 36, lantern: 30, spray: 26, slash: 20, guard: 18, rip: 14, whale: 10, dive: 6, swoop: 5, tick: 4, perfect: 0 };
const GAP = { lantern: .16, wood: .11, rip: .3, spray: .5, slash: .14, guard: .14, dive: 6, inkCut: .06 }; const OWN = new Set(['hit', 'parry', 'dull', 'hurt']); /* the answer to your own button is never muted by something earlier */ let asked = [], last = { r: 0, t: -9 };
function choose() {
  const l = asked, t = ac.currentTime; asked = []; l.sort((a, b) => (RANK[b[1]] ?? 30) - (RANK[a[1]] ?? 30)); const [o, k, a] = l[0], rank = RANK[k] ?? 30;
  if (!rank || t - (heard[k] ?? -99) < (GAP[k] ?? .05) || !OWN.has(k) && rank < last.r && t - last.t < .24) return; heard[k] = t; last = { r: rank, t }; sound(o, k, a);
}
function sound(o, k, a) { const g = ac.createGain(); g.gain.value = wet = TRIM[k] ?? 1; g.connect(sfxIn); out = g; try { o[k](...a); } catch { } finally { out = sfxIn; wet = 1; } }

// Sequencer: taiko plus sparse strings, denser as the run escalates.
let next = 0, step = 0, pace = .144;
export const tempo = level => 104 + level * 9;
// where the player hears the music to be, in quarter notes; null while it isn't playing
export function beatNow() { if (!ac || ac.state !== 'running' || next < ac.currentTime - .2) return null; return (step - (next - ac.currentTime + (ac.outputLatency || ac.baseLatency || 0)) / pace) / 4; }
export const click = at => { if (ac) { drum(at, 190, .7, .1); } }; export const now = () => ac ? ac.currentTime - (ac.outputLatency || ac.baseLatency || 0) : 0;
const BIG = [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0], BIG2 = [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 1, 0], RIM = [0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 1];
const MEL = [5, null, null, 7, null, 8, null, null, 7, null, 5, null, 3, null, null, null, 5, null, 8, null, 10, null, null, 8, 7, null, null, 6, 5, null, null, null];
export function music(level) {
  if (!ac || ac.state !== 'running') return; out = tune; try { bars(level); } finally { out = sfxIn; }
}
function bars(level) {
  const t = ac.currentTime; if (next < t) next = t + .05;
  while (next < t + .14) {
    const s = step % 16, v = .3 + level * .07; if ((level > 1 ? BIG2 : BIG)[s]) drum(next, 58, v + .12, .4); if (level > 0 && RIM[s]) drum(next, 190, v * .35, .08);
    if (level > 2 && s % 2) hiss(next, 'highpass', 6000, 7000, .05, .04); const m = MEL[step % 32]; if (m != null && (level > 0 || step % 64 < 32)) pluck(next, note(m - (level > 2 ? 0 : 5) + 5) / (level > 2 ? 1 : 2), .13, .8);
    pace = 60 / tempo(level) / 4 / (opt.speed / 100); next += 60 / tempo(level) / 4 / (opt.speed / 100); step++;
  }
}

// ---------- the wardrobe: a koto, a far flute, a kettle ----------
const YO = [0, 2, 5, 7, 9], yo = n => 130.81 * 2 ** ((YO[((n % 5) + 5) % 5] + 12 * Math.floor(n / 5)) / 12); // the bright pentatonic, no dark half steps
const KOTO = [[7, 9, 10, null, 8, null, 7, null], [5, null, 7, 8, null, 10, 9, null], [12, null, 10, 9, null, 7, null, null], [8, 7, 5, null, 3, null, 5, null], [10, null, 12, 13, null, 12, 10, null], [9, 8, 7, null, 5, null, null, null]], LOW = [0, 3, 2, -1, 3, 0], BEAT = .86;
let tN = 0, tS = 0, teaBus = null, kettle = null;
function koto(t, f, v, d = 3.2) { for (const [k, a, q] of [[1, 1, 1], [2, .32, .55], [3.01, .12, .3]]) { const o = ac.createOscillator(), g = ac.createGain(); o.type = k === 1 ? 'triangle' : 'sine'; o.frequency.setValueAtTime(f * k * 1.006, t); o.frequency.exponentialRampToValueAtTime(f * k, t + .06); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v * a, t + .005); g.gain.exponentialRampToValueAtTime(.0001, t + d * q); o.connect(g); g.connect(teaBus); o.start(t); o.stop(t + d * q + .05); } }
function flute(t, f, d, v) { const o = ac.createOscillator(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain(), n = ac.createBufferSource(), F = ac.createBiquadFilter(), ng = ac.createGain(); o.frequency.setValueAtTime(f * .965, t); o.frequency.exponentialRampToValueAtTime(f, t + .3); l.frequency.value = 4.6; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * .008, t + d * .6); l.connect(lg); lg.connect(o.frequency); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .5); g.gain.setValueAtTime(v, t + d - .9); g.gain.linearRampToValueAtTime(0, t + d); o.connect(g); g.connect(teaBus); n.buffer = noise; n.loop = true; F.type = 'bandpass'; F.frequency.value = f * 2; F.Q.value = 5; ng.gain.value = .12; n.connect(F); F.connect(ng); ng.connect(g); for (const x of [o, l, n]) { x.start(t); x.stop(t + d + .1); } }
export function tea() {
  if (!ac || ac.state !== 'running') return; const t = ac.currentTime;
  if (!teaBus) { teaBus = ac.createGain(); teaBus.gain.value = 0; teaBus.connect(tune); const wet = ac.createGain(); wet.gain.value = .8; teaBus.connect(wet); wet.connect(room); }
  if (!kettle) { const s = ac.createBufferSource(), F = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; F.type = 'bandpass'; F.frequency.value = 420; F.Q.value = .8; g.gain.value = 0; g.gain.setTargetAtTime(.028, t, 1.5); s.connect(F); F.connect(g); g.connect(sfx); s.start(); kettle = { s, g }; tN = t + .5; tS = 0; }
  teaBus.gain.setTargetAtTime(1.5, t, .4); if (live) for (const k in live) live[k].g.setTargetAtTime(k === 'roarL' ? .035 : 0, t, .5); tubeSend.gain.setTargetAtTime(0, t, .3); nextCrash = t + 2;
  if (tN < t) tN = t + .1; while (tN < t + .25) { const bar = Math.floor(tS / 8) % KOTO.length, i = tS % 8, n = KOTO[bar][i]; if (n !== null) { koto(tN + rand(0, .025), yo(n), .15 * rand(.75, 1)); if (i === 0) koto(tN + .05, yo(n + 2), .06); } if (i === 0) koto(tN, yo(LOW[bar]) / 1, .13, 4.5); if (i === 4 && bar % 2) koto(tN, yo(LOW[bar] + 2), .08, 4); if (tS % 32 === 18) flute(tN, yo(bar % 2 ? 10 : 12), 4.6, .05); if (Math.random() < .05) koto(tN + BEAT / 2, yo(17 + Math.floor(rand(0, 4))), .035, 2.5); tN += BEAT; tS++; }
}
export function leaveTea() { if (!ac || !kettle) return; const t = ac.currentTime; teaBus.gain.cancelScheduledValues(t); teaBus.gain.setTargetAtTime(0, t, .25); kettle.g.gain.setTargetAtTime(0, t, .2); kettle.s.stop(t + 1.2); kettle = null; }
