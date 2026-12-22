// Entry point: one simulation step, the frame loop, and the menus.
import { T, STAGES } from './config.js';
import { G, V, clamp, damp, rnd, freshState } from './state.js';
import { W, U, surf, phiOfX } from './wave.js';
import { hero, parts, strokes, wake, birds, boss, gates, boats, post, view, resize, render, resetWaves, syncWaves, palette, cam } from './world.js';
import { readInput, clear, on } from './input.js';
import { ride, fly, speed } from './physics.js';
import { swordStep, moveBirds, threats } from './combat.js';
import { bossStep, bandUniform, startBoss, bossThreat } from './boss.js';
import { stageStep, moveProps, nextStage, bank } from './rules.js';
import { camStep, camReset } from './camera.js';
import { hud, menu, results, ui } from './hud.js';
import { makeBot } from './bot.js';
import * as snd from './audio.js';

const $ = id => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion:reduce)').matches, _s = V();

function reset() {
  G.S = freshState(); resetWaves(); palette(STAGES[0], 1); U.uStars.value = 0; const S = G.S; surf(S.phi, 0, S.pos); camReset(); wake.h.length = 0; hero.a = null;
  for (const b of birds) { b.alive = false; b.g.visible = false; b.wait = rnd(0, 1.5); } boss.g.visible = false; for (const o of [...gates, ...boats]) { o.on = false; o.g.visible = false; }
}
function tumble(dt) {
  const S = G.S; S.wipeT += dt; const fz = S.fz * (1 - Math.min(1, S.wipeT) * .55); S.z -= fz * dt; S.phi = damp(clamp(phiOfX(S.pos.x), -.9, 1.3), .1, 2, dt); surf(S.phi, S.z, _s);
  S.pos.set(_s.x, _s.y + Math.abs(Math.sin(S.wipeT * 4)) * 5 * Math.max(0, 1.2 - S.wipeT), S.z); hero.g.rotateX(dt * 9); hero.g.rotateZ(dt * 6); if (Math.random() < .7) parts.burst(S.pos, 2, 9, 1.4, .7, 0, V(0, 8, -fz * .8));
  if (S.wipeT > 1.45 && !S.over) { Object.assign(S, { mode: 'wave', fz: 40, vs: 0, th: 0, safe: 2, spin: 0, flip: 0, held: G.I.jump, small: false }); S.q.identity(); }
}

export function step(real) {
  const S = G.S; readInput(); let dt;
  if (S.stop > 0) { S.stop -= real; dt = real * .04; } else { S.ts = Math.min(1, S.ts + real * 1.6); dt = real * S.ts; }
  S.dt = dt; S.time += dt; S.safe = Math.max(0, S.safe - dt); S.stum = Math.max(0, S.stum - dt);
  // body spring: every landing, pump and g-load passes through the knees
  S.compV += (-S.comp * 190 - S.compV * 15) * dt; S.comp = clamp(S.comp + S.compV * dt, -.8, .4);
  stageStep(dt); if (S.mode === 'wave') ride(dt); else if (S.mode === 'air') fly(dt); else tumble(dt);
  swordStep(real, dt); moveBirds(dt); moveProps(dt); bossStep(dt); if (S.mode === 'air') S.pos.set(S.x, S.y, S.z);

  hero.g.position.copy(S.pos); hero.update(dt, { mode: S.mode, crouch: G.I.jump, steer: S.mode === 'wave' ? S.steer : 0, comp: S.comp, load: S.mode === 'wave' ? S.load : 0, tuck: S.tuck, vy: S.vy, tube: S.inTube, stum: S.stum > 0, tumble: S.mode === 'wipe' ? S.wipeT : 0 });
  hero.after(dt, S.pos); hero.g.visible = !(S.safe > 0 && S.time > 2 && S.mode !== 'wipe' && Math.floor(S.time * 14) % 2);
  if (Math.abs(S.wakeZ - S.z) > 1.1) { S.wakeZ = S.z; const p = S.pos.clone().addScaledVector(S.normal, .12).add(V(0, 0, 2)), w = 1.5 + Math.min(1.6, Math.abs(S.slip) * .07); wake.push(p.clone().addScaledVector(S.tan, w), p.clone().addScaledVector(S.tan, -w), S.mode === 'wave'); }
  parts.update(dt); strokes.update(real, cam);

  const climb = S.mode === 'air' || S.phi > .8 && S.vs > 0; S.open = damp(S.open, climb ? 1 : 0, climb ? 6 : 1.3, dt); W.cur.open = S.open; syncWaves(); bandUniform(); U.uPz.value = S.z; U.uT.value = S.time;
  if (S.final === 'up') U.uStars.value = Math.min(1, U.uStars.value + dt * .4);
  if (S.stage === 1 || S.stage === 3 && !S.final) { S.boltT -= dt; if (S.boltT < 0) { S.boltT = rnd(4, 9); U.uBolt.value = 1; U.uSeed.value = Math.random(); } } U.uBolt.value = Math.max(0, U.uBolt.value - real * 2.6);
  camStep(real, dt);
  const fast = clamp((speed(S) - 45) / 45, 0, 1), p = post.uniforms; p.uSpeed.value = calm ? 0 : damp(p.uSpeed.value, S.lunge ? 1 : S.mode === 'wave' ? fast * .9 : S.vy < -30 ? .6 : 0, 6, real);
  S.flash = Math.max(0, S.flash - real * 2.2); p.uFlash.value = calm ? 0 : S.flash; snd.ambience(fast, S.mode === 'air', S.inTube); if (G.mode === 'play') snd.music(STAGES[S.stage].mus);

  if (G.mode === 'play') { if (S.final === 'up' && S.vy < 6) finish('won'); else if (S.over === 'escape' && S.mode === 'wave') finish('escape'); else if (S.over === 'drown' && S.wipeT > 1.6) finish('drown'); }
}

// ---------- menus ----------
function begin() { snd.start(); G.bot = null; G.mode = 'play'; reset(); for (const id of ['title', 'over', 'pause']) $(id).hidden = true; $('hud').hidden = false; clear(); document.activeElement?.blur?.(); window.focus(); ui.shout(STAGES[0].name, ''); }
function finish(how) { bank(false); G.mode = 'over'; results(how); if (how !== 'won') snd.fx.end(); snd.silence(); $('hud').hidden = true; $('over').hidden = false; $('again').focus(); if (how !== 'won') { G.bot = title; reset(); } }
function togglePause() { const p = G.mode === 'play'; G.mode = p ? 'paused' : 'play'; $('pause').hidden = !p; snd.pause(p); if (p) $('resume').focus(); else { last = performance.now(); document.activeElement?.blur?.(); } }
let muted = false; const toggleMute = () => { muted = !muted; snd.mute(muted); $('mute').textContent = muted ? 'Sound off' : 'Sound on'; $('mute').setAttribute('aria-pressed', muted); };
on.pause = togglePause; on.mute = toggleMute; on.again = begin;
$('go').onclick = $('again').onclick = begin; $('resume').onclick = togglePause; $('restart').onclick = () => { snd.pause(false); begin(); }; $('mute').onclick = e => { toggleMute(); e.currentTarget.blur(); }; $('pbtn').onclick = togglePause;

// ---------- frame loop ----------
const title = makeBot(1, .1); let last = performance.now(), slow = 0;
function loop(now) {
  requestAnimationFrame(loop); const raw = (now - last) / 1000; last = now; if (G.mode === 'paused' || document.hidden) return;
  const dt = clamp(raw, .001, .05), n = Math.ceil(dt / .0125), mode = G.mode; for (let i = 0; i < n && G.mode === mode; i++) step(dt / n);
  if (G.mode !== 'play' && (G.S.stage > 1 || G.S.over) && !G.S.final) reset(); render(); hud();
  // draw fewer pixels on slow machines
  if (raw > .021 && raw < .2) slow++; else slow = Math.max(0, slow - .5); if (slow > 70 && view.dpr > .65) { view.dpr = Math.max(.65, view.dpr * .8); slow = 0; resize(); }
}
reset(); G.bot = title; $('load').hidden = true;
window.game = { G, T, W, step, render, hud, begin, reset, makeBot, threats, bossThreat, startBoss, nextStage, birds, boss, cam, hero };
if (!window.__TEST) requestAnimationFrame(loop);
