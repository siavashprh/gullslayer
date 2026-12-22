// All sound is synthesised: sea, wind, taiko, plucked strings, blade.
import { opt } from './settings.js';
let ac, master, tune, out, sea, seaF, wind, windF, noise, muted = false;
const SCALE = [0, 1, 5, 7, 8]; // miyako-bushi, the dark Japanese pentatonic
const note = n => 146.83 * 2 ** ((SCALE[((n % 5) + 5) % 5] + 12 * Math.floor(n / 5)) / 12);

export function start() {
  if (ac) { ac.resume(); return; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  const comp = ac.createDynamicsCompressor(); master = ac.createGain(); tune = ac.createGain(); tune.connect(master); out = master; levels(); master.connect(comp); comp.connect(ac.destination);
  noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const loop = (type, f, q) => { const s = ac.createBufferSource(); s.buffer = noise; s.loop = true; const F = ac.createBiquadFilter(); F.type = type; F.frequency.value = f; F.Q.value = q; const g = ac.createGain(); g.gain.value = 0; s.connect(F); F.connect(g); g.connect(master); s.start(); return [g, F]; };
  [sea, seaF] = loop('lowpass', 400, .5);[wind, windF] = loop('bandpass', 700, 1.2);
}
export function levels() { if (!ac) return; master.gain.setTargetAtTime(muted ? 0 : opt.volume / 100, ac.currentTime, .03); tune.gain.setTargetAtTime(opt.music / 80, ac.currentTime, .03); }
export function mute(m) { muted = m; levels(); }
export function pause(p) { if (ac) p ? ac.suspend() : ac.resume(); }
export function ambience(speed, air, tube) { if (!ac) return; const t = ac.currentTime; sea.gain.setTargetAtTime(air ? .07 : .16 + speed * .12, t, .15); seaF.frequency.setTargetAtTime(tube ? 260 : 350 + speed * 1100, t, .15); wind.gain.setTargetAtTime(air ? .1 + speed * .08 : .02, t, .2); windF.frequency.setTargetAtTime(500 + speed * 700, t, .3); }
export function silence() { if (ac) { sea.gain.setTargetAtTime(.05, ac.currentTime, .4); wind.gain.setTargetAtTime(0, ac.currentTime, .4); } }

function env(g, t, a, v, d) { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); }
function hiss(t, type, f0, f1, v, d, q = 1) { const s = ac.createBufferSource(); s.buffer = noise; const F = ac.createBiquadFilter(), g = ac.createGain(); F.type = type; F.Q.value = q; F.frequency.setValueAtTime(f0, t); F.frequency.exponentialRampToValueAtTime(f1, t + d); env(g, t, .006, v, d); s.connect(F); F.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + d + .1); }
function drum(t, f, v, d = .45) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(f * 2.1, t); o.frequency.exponentialRampToValueAtTime(f, t + .07); env(g, t, .003, v, d); o.connect(g); g.connect(out); o.start(t); o.stop(t + d + .1); hiss(t, 'lowpass', 1800, 300, v * .35, .06); }
function pluck(t, f, v, d = .9) { const o = ac.createOscillator(), o2 = ac.createOscillator(), F = ac.createBiquadFilter(), g = ac.createGain(); o.type = 'sawtooth'; o2.type = 'triangle'; o.frequency.setValueAtTime(f * 1.012, t); o.frequency.exponentialRampToValueAtTime(f, t + .05); o2.frequency.value = f * 2; F.type = 'lowpass'; F.frequency.setValueAtTime(Math.min(9000, f * 9), t); F.frequency.exponentialRampToValueAtTime(f * 1.5, t + d * .6); env(g, t, .003, v, d); o.connect(F); o2.connect(F); F.connect(g); g.connect(out); for (const x of [o, o2]) { x.start(t); x.stop(t + d + .1); } }

export const fx = new Proxy({
  slash() { hiss(ac.currentTime, 'bandpass', 5200, 900, .5, .16, 1.4); },
  hit(n) { n = Math.min(n, 9); const t = ac.currentTime; hiss(t, 'highpass', 2500, 5000, .4, .1); drum(t, 120, .5, .16); pluck(t, note(5 + n), .32); if (n > 2) pluck(t + .03, note(8 + n), .15); },
  spray() { hiss(ac.currentTime, 'highpass', 1800, 900, .35, .35); },
  guard() { hiss(ac.currentTime, 'bandpass', 2600, 3800, .16, .07, 3); },
  tell() { const t = ac.currentTime; pluck(t, 1174, .2, .35); pluck(t + .09, 1244, .2, .5); },
  swoop() { hiss(ac.currentTime, 'bandpass', 700, 3200, .35, .4, 2); },
  parry(big) { const t = ac.currentTime; for (const [f, v, d] of [[2210, .16, .9], [3340, .13, .7], [5120, .08, .5], [1105, .1, .4]]) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(f * 1.02, t); o.frequency.exponentialRampToValueAtTime(f, t + .04); env(g, t, .001, v, d); o.connect(g); g.connect(master); o.start(t); o.stop(t + d + .1); } hiss(t, 'highpass', 5000, 7500, .5, .06); drum(t, big ? 70 : 140, .6, .2); },
  hurt() { const t = ac.currentTime; drum(t, 75, 1, .3); hiss(t, 'lowpass', 1400, 200, .6, .25); pluck(t, note(1), .3, .6); },
  breakPosture() { const t = ac.currentTime; drum(t, 46, 1, .9); for (let i = 0; i < 4; i++) pluck(t + i * .05, note(12 - i * 2), .22, .8); hiss(t, 'highpass', 3000, 6000, .4, .3); },
  clang() { const t = ac.currentTime; for (const f of [1870, 2610, 3990]) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; env(g, t, .002, .11, .5); o.connect(g); g.connect(master); o.start(t); o.stop(t + .6); } },
  boom() { const t = ac.currentTime; drum(t, 42, 1, .9); hiss(t, 'lowpass', 3000, 120, .8, .7); },
  launch(p) { const t = ac.currentTime; hiss(t, 'bandpass', 400, 2600, .4 + p * .3, .6, .7); drum(t, 65, .8, .5); },
  land(p) { const t = ac.currentTime; hiss(t, 'lowpass', 2600, 250, .7, .6); drum(t, 55, .8, .5); if (p) [5, 7, 10].forEach((n, i) => pluck(t + i * .06, note(n), .25)); },
  wipe() { const t = ac.currentTime; hiss(t, 'lowpass', 4000, 120, .9, 1.3); drum(t, 38, .9, .9); pluck(t, note(-4), .3, 1.5); },
  gate(n) { const t = ac.currentTime; pluck(t, note(8 + n), .26); pluck(t + .07, note(10 + n), .22); },
  bank() { const t = ac.currentTime;[0, 3, 5, 8].forEach((n, i) => pluck(t + i * .07, note(5 + n), .24, 1.2)); },
  warn() { const t = ac.currentTime; drum(t, 90, .7, .2); drum(t + .16, 90, .7, .2); drum(t + .32, 110, .8, .3); },
  screech() { const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(), F = ac.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.setValueAtTime(900, t); o.frequency.exponentialRampToValueAtTime(1500, t + .15); o.frequency.exponentialRampToValueAtTime(420, t + .9); F.type = 'bandpass'; F.frequency.value = 1700; F.Q.value = 1.5; env(g, t, .05, .4, .9); o.connect(F); F.connect(g); g.connect(master); o.start(t); o.stop(t + 1.1); },
  end() { const t = ac.currentTime;[0, 1, 2, 5, 7, 10].forEach((n, i) => pluck(t + i * .14, note(n), .26, 1.8)); drum(t + .9, 50, .9, 1); }
}, { get: (o, k) => (...a) => { if (ac && ac.state === 'running') try { o[k](...a); } catch { } } });

// Sequencer: taiko plus sparse strings, denser as the run escalates.
let next = 0, step = 0;
const BIG = [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0], BIG2 = [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 1, 0], RIM = [0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 1];
const MEL = [5, null, null, 7, null, 8, null, null, 7, null, 5, null, 3, null, null, null, 5, null, 8, null, 10, null, null, 8, 7, null, null, 6, 5, null, null, null];
export function music(level) {
  if (!ac || ac.state !== 'running') return; out = tune; try { bars(level); } finally { out = master; }
}
function bars(level) {
  const t = ac.currentTime; if (next < t) next = t + .05;
  while (next < t + .14) {
    const s = step % 16, v = .3 + level * .07; if ((level > 1 ? BIG2 : BIG)[s]) drum(next, 58, v + .12, .4); if (level > 0 && RIM[s]) drum(next, 190, v * .35, .08);
    if (level > 2 && s % 2) hiss(next, 'highpass', 6000, 7000, .05, .04); const m = MEL[step % 32]; if (m != null && (level > 0 || step % 64 < 32)) pluck(next, note(m - (level > 2 ? 0 : 5) + 5) / (level > 2 ? 1 : 2), .13, .8);
    next += 60 / (104 + level * 9) / 4 * 1.0; step++;
  }
}
