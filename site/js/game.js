// Entry point: one simulation step, the frame loop, and the menus.
import { T, STAGES, KINDS, TIDES } from './config.js';
import { G, V, clamp, damp, rnd, freshState } from './state.js';
import { W, U, surf, skin, phiOfX, heightAt } from './wave.js';
import { hero, parts, strokes, wake, birds, boss, kois, gates, fish, whale, scene, post, view, resize, render, resetWaves, syncWaves, palette, cam, setDetail, detail, frameFor } from './world.js';
import { readInput, clear, on, rumble } from './input.js';
import { ride, fly, speed, surfaceY } from './physics.js';
import { swordStep, moveBirds, threats, spawn } from './combat.js';
import { beatStep, beatLock, phraseStep, beat, noteRings, nextNote } from './rhythm.js';
import { bossStep, bandUniform, startBoss, bossThreat } from './boss.js';
import { stageStep, moveProps, nextStage, bank, clearProps, runTarget, takeBoon } from './rules.js';
import { camStep, camReset } from './camera.js';
import { hud, hudReset, menu, results, ui, today, progress } from './hud.js';
import { openMenu, closeMenu, onAction, menuPad, padIdle, syncSettings, dressing } from './menu.js';
import { opt, saveOpt, LEVEL } from './settings.js';
import { makeBot } from './bot.js';
import { inkStep } from './ink.js';
import { takoStep, clearTako, startTako, takoThreats } from './tako.js';
import { attach, debrisStep, clearDebris, clearLensDebris } from './destruct.js';
import { roomScene, roomStep, enterRoom } from './room.js';
import { albumStep, albumClear } from './album.js';
import * as snd from './audio.js';

const $ = id => document.getElementById(id), _s = V(), HIPS = V(0, 1.75, 0);

function reset() {
  G.S = freshState(); W.t = 0; const lv = LEVEL[G.mode === 'play' ? opt.level : 'normal']; Object.assign(G.S, { spawn, hp: lv.hp, maxHp: lv.hp, gap: lv.gap, pts: lv.pts }); resetWaves(); palette(STAGES[0], 1); U.uStars.value = 0; const S = G.S; surf(S.phi, 0, S.pos); camReset(); wake.h.length = 0; hero.a = hero.mv = null;
  for (const b of birds) { b.alive = false; b.g.visible = false; b.wait = rnd(0, 1.5); } boss.g.visible = false; clearProps(); clearTako(); clearDebris(); for (const k of kois) { k.alive = false; k.st = 'gone'; k.g.visible = false; } whale.visible = false; for (const f of fish.l) { f.on = false; f.g.visible = false; }
}
function tumble(dt) {
  const S = G.S; S.wipeT += dt; const fz = S.fz * (1 - Math.min(1, S.wipeT) * .55); S.z -= fz * dt; S.phi = damp(clamp(phiOfX(S.pos.x), -.9, 1.3), .1, 2, dt); surf(S.phi, S.z, _s);
  S.pos.set(_s.x, _s.y + Math.abs(Math.sin(S.wipeT * 4)) * 5 * Math.max(0, 1.2 - S.wipeT), S.z); hero.g.rotateX(dt * 9); hero.g.rotateZ(dt * 6); if (Math.random() < .7) parts.burst(S.pos, 2, 9, 1.4, .7, 0, V(0, 8, -fz * .8));
  if (S.wipeT > 1.45 && !S.over) { Object.assign(S, { mode: 'wave', fz: 40, vs: 0, th: 0, safe: 2, spin: 0, flip: 0, held: G.I.jump, small: false }); S.q.identity(); }
}

export function step(real) {
  const S = G.S; readInput(); let dt;
  if (S.stop > 0) { S.stop -= real; dt = real * .04; } else { S.ts = Math.min(1, S.ts + real * 1.6); dt = real * S.ts; }
  G.clock += real; S.dt = dt; S.time += dt; W.t = S.time; S.safe = Math.max(0, S.safe - dt); S.stum = Math.max(0, S.stum - dt);
  // the surfer dips on every beat, deeper on the first of four
  if (S.mode === 'wave' && Math.floor(beat.pos) !== S.lastBeat) { S.lastBeat = Math.floor(beat.pos); S.compV -= S.lastBeat % 4 ? 1.1 : 1.9; }
  // body spring: every landing, pump and g-load passes through the knees
  S.compV += (-S.comp * 190 - S.compV * 15) * dt; S.comp = clamp(S.comp + S.compV * dt, -.8, .4);
  stageStep(dt); if (S.mode === 'wave') ride(dt); else if (S.mode === 'air') fly(dt); else tumble(dt);
  S.real = real; inkStep(real); beatStep(real); S.punch -= real; phraseStep(); swordStep(real, dt); moveBirds(dt); moveProps(dt); bossStep(dt); takoStep(dt); debrisStep(dt); if (S.mode === 'air') S.pos.set(S.x, S.y, S.z);

  if (S.mode === 'wave') { skin(S.phi, S.z, hero.g.position); hero.g.position.addScaledVector(S.normal, .16 + .42 * Math.sin(S.th) ** 2 * clamp(S.phi, 0, 1)); hero.rode = (hero.rode ?? 0) + (1 - (hero.rode ?? 0)) * Math.min(1, dt * 12); hero.g.position.lerpVectors(S.pos, hero.g.position.clone(), hero.rode); } else { hero.g.position.copy(S.pos); if (S.mode === 'air') hero.g.position.add(_s.copy(HIPS).applyQuaternion(S.q)).sub(_s.copy(HIPS).applyQuaternion(hero.g.quaternion)); /* spins and flips turn about the hips, not the feet */ hero.rode = 0; } hero.update(S.sp ? real : dt, { mode: S.mode, crouch: G.I.jump, steer: S.mode === 'wave' ? S.steer : 0, turn: S.mode === 'wave' && S.stum <= 0 ? G.I.x : 0, spinV: S.spinV, flipV: S.flipV, vx: S.vx, near: S.mode === 'air' && S.vy < 0 && S.final !== 'up' ? clamp(1 - (S.y - surfaceY(S.x, S.z, S.transfer ? W.left : W.cur)) / Math.max(8, -S.vy * .42), 0, 1) : 0, comp: S.comp, load: S.mode === 'wave' ? S.load : 0, tuck: S.tuck, vy: S.vy, tube: S.inTube, stum: S.stum > 0, tumble: S.mode === 'wipe' ? S.wipeT : 0, next: nextNote() });
  hero.after(dt, hero.g.position.clone()); hero.g.visible = !(S.safe > 0 && S.time > 2 && S.mode !== 'wipe' && Math.floor(S.time * 14) % 2);
  if (Math.abs(S.wakeZ - S.z) > 1.1) { S.wakeZ = S.z; wake.push(S.phi, S.z + 1.2, 1.15 + Math.min(1.5, Math.abs(S.slip) * .07), S.mode === 'wave', W.cur); } wake.update(dt);
  parts.update(dt); strokes.update(real, cam);

  const climb = S.mode === 'air' || S.phi > .8 && S.vs > 0; S.open = damp(S.open, climb ? 1 : 0, climb ? 6 : 1.3, dt); W.cur.open = S.open; const rf = S.mode === 'wave' ? .42 + .85 * clamp((S.phi - .12) / .38, 0, 1) : .42; for (const k of ['left', 'right', 'l2']) if (W[k]) W[k].roof = 9; W.cur.roof = damp(Math.min(W.cur.roof ?? rf, 1.3), rf, rf < (W.cur.roof ?? rf) ? 7 : 2.5, dt); syncWaves(); bandUniform(); U.uPz.value = S.z; U.uT.value = S.time;
  if (S.final === 'up') U.uStars.value = Math.min(1, U.uStars.value + dt * .4);
  if (S.stage === 1 || S.stage === 3 && !S.final) { S.boltT -= dt; if (S.boltT < 0) { S.boltT = rnd(4, 9); U.uBolt.value = 1; U.uSeed.value = Math.random(); } } U.uBolt.value = Math.max(0, U.uBolt.value - real * 2.6);
  camStep(real, dt);
  const fast = clamp((speed(S) - 45) / 45, 0, 1), p = post.uniforms, calm = !opt.flash; p.uSpeed.value = calm ? 0 : damp(p.uSpeed.value, S.mode === 'wave' ? fast * (view.small ? .4 : .9) : S.vy < -30 ? .6 : 0, 6, real);
  S.flash = Math.max(0, S.flash - real * 2.2); p.uFlash.value = calm || S.key > .15 ? 0 : S.flash; S.key = Math.max(0, S.key - real * 9); S.split = Math.max(0, S.split - real * 1.9); p.uSplit.value = calm ? 0 : S.split; p.uKey.value = calm || S.key < .15 ? 0 : 1; U.uFast.value = damp(U.uFast.value, S.mode === 'wave' ? clamp((speed(S) - 48) / 32, 0, 1) : 0, 3, real); snd.ambience({ speed: fast + .15, up: clamp(S.phi, 0, 1), load: S.load, slip: Math.abs(S.slip), steer: S.steer, air: S.mode === 'air', height: Math.max(0, S.pos.y - heightAt(S.z)), fall: S.vy, tube: S.inTube, quiet: G.mode !== 'play' }); if (G.mode === 'play') snd.music(STAGES[S.stage].mus);

  if (G.mode === 'play') { if (S.final === 'up' && S.vy < 6) finish('won'); else if (S.over === 'escape' && S.mode === 'wave') finish('escape'); else if (S.over === 'drown' && S.wipeT > 1.6) finish('drown'); }
}

// ---------- menus ----------
attach(scene);
const title = makeBot(1, .1), leaveFocus = () => { document.activeElement?.blur?.(); window.focus(); clear(); padIdle(); };
// Today's wave: two powers and a tide, picked by the date, always on normal difficulty
let daily = false;
function setSail() {
  hudReset();
  const S = G.S; G.rookie = !progress.runs; albumClear(); let sub = '';
  if (daily) { let h = 7; for (const c of today()) h = (h * 31 + c.charCodeAt(0)) >>> 0; const l = KINDS.slice(1), a = l[h % l.length], b = l[(h % l.length + 1 + (h >>> 8) % (l.length - 1)) % l.length]; S.daily = true; S.tide = (h >>> 16) % 3; Object.assign(S, { hp: 4, maxHp: 4, gap: 1, pts: 1 }); takeBoon(a); takeBoon(b); sub = a.name + ' and ' + b.name.toLowerCase() + '. ' + TIDES[S.tide][0]; } else S.tide = progress.on;
  if (S.tide > 0) S.gap *= .72; if (S.tide > 1) S.tight = .82; if (S.tide > 2) S.hp = S.maxHp = Math.max(1, S.hp - 1); ui.shout(daily ? 'Today’s wave' : STAGES[0].name, sub || (S.tide ? TIDES[S.tide][0] : ''));
}
function begin() { snd.start(); G.bot = null; G.mode = 'play'; reset(); closeMenu(); snd.pause(false); $('over').hidden = true; $('hud').hidden = false; $('hud').style.visibility = ''; leaveFocus(); last = performance.now(); setSail(); }
function pause() { if (G.mode !== 'play') return; G.mode = 'paused'; snd.pause(true); $('hud').style.visibility = 'hidden'; $('plead').textContent = 'The wave will wait. ' + G.S.score.toLocaleString('en') + ' points so far.'; $('ppow').innerHTML = G.S.boons.map(b => { const k = KINDS.find(q => q.id === b); return `<li style="--k:${k.col}">${k.keep}</li>`; }).join(''); openMenu('pause'); }
function resume() { G.mode = 'play'; $('hud').style.visibility = ''; closeMenu(); snd.pause(false); leaveFocus(); last = performance.now(); }
function toMenu() { snd.pause(false); snd.silence(); G.mode = 'title'; G.bot = title; reset(); last = performance.now(); $('hud').hidden = $('over').hidden = true; menu(); openMenu('title'); }
function finish(how) { bank(false); G.mode = 'over'; results(how); if (how !== 'won') snd.fx.end(); snd.silence(); $('hud').hidden = true; $('over').hidden = false; $('again').focus(); if (how !== 'won') { G.bot = title; reset(); } }
on.pause = pause; on.again = begin; const toggle = k => { opt.mute[k] = !opt.mute[k]; saveOpt(); syncSettings(); snd.levels(); }; on.mute = () => toggle('volume');
document.addEventListener('click', e => { const b = e.target.closest('[data-mute]'); if (b) { toggle(b.dataset.mute); if (G.mode === 'play') b.blur(); } });
onAction({ play() { daily = false; begin(); }, daily() { daily = true; begin(); }, again: begin, resume, quit: toMenu, changed(k) { if (k === 'picture') setDetail(); if (k in opt.mute) { opt.mute[k] = false; opt.mute.volume = k === 'volume' ? false : opt.mute.volume; saveOpt(); syncSettings(); } if (k === 'all') setDetail(); snd.levels(); if (G.mode === 'paused') render(); } });
$('again').onclick = begin; $('tomenu').onclick = toMenu; $('pbtn').onclick = pause;
addEventListener('resize', () => { if (G.mode === 'paused') render(); });

// ---------- frame loop ----------
let last = performance.now();
let fN = 0, fT = 0; const fps = raw => { $('fps').hidden = !opt.fps; fN++; fT += raw; if (fT > .5) { $('fps').textContent = Math.round(fN / fT) + ' fps'; fN = fT = 0; } };
// the wardrobe is its own quiet place: nothing of the game runs behind it
// nothing alive gets to fill the screen either
const clearLens = () => { for (const l of [birds, kois]) for (const b of l) if (b.alive) b.g.visible = b.p.distanceTo(cam.position) > (l === kois ? 13 : 6); for (const o of gates) if (o.on) o.g.visible = o.z < cam.position.z - 9; clearLensDebris(cam.position); };
let inRoom = false;
// Auto detail: fewer pixels while the machine is struggling, and the full picture back once it isn't.
let win = [], calmT = 0, raised = -1e6, wait = 5, best = 0;
function sharpness(raw, now) {
  if (opt.picture !== 'auto' || raw > .2) return; win.push(raw); if (win.length < 90) return; win.sort((a, b) => a - b); const mid = win[45], bad = win[72]; win = []; best = Math.max(best, detail());
  if (mid > .0215 && view.dpr > .75) { if (now - raised < 12000) wait = Math.min(90, wait * 2.5); view.dpr = Math.max(.75, view.dpr * .85); resize(); calmT = now; }
  else if (mid < .0178 && bad < .026 && view.dpr < best - .01 && now - calmT > wait * 1000) { view.dpr = Math.min(best, view.dpr / .85); resize(); calmT = raised = now; }
}
function tea(dt) { if (!inRoom) { inRoom = true; reset(); enterRoom(); snd.start(); } roomStep(dt); snd.tea(); frameFor(true, true); if (!window.__NODRAW) render(roomScene); hud(); }
function loop(now) {
  requestAnimationFrame(loop); const raw = (now - last) / 1000; last = now; if (G.mode !== 'play') menuPad(); if (G.mode === 'paused' || document.hidden) return;
  fps(raw); if (dressing()) return tea(clamp(raw, .001, .05)); if (inRoom) { inRoom = false; snd.leaveTea(); reset(); }
  const dt = clamp(raw, .001, .05) * (G.mode === 'play' ? opt.speed / 100 : 1), n = Math.ceil(dt / .0125), mode = G.mode; if (mode === 'play') beatLock(raw, dt); for (let i = 0; i < n && G.mode === mode; i++) step(dt / n);
  if (G.mode !== 'play' && (G.S.stage > 1 || G.S.over) && !G.S.final) reset(); frameFor(G.mode === 'title'); clearLens(); if (!window.__NODRAW) { render(); albumStep($('c')); } hud();
  sharpness(raw, now);
}
reset(); G.bot = title; $('load').hidden = true; openMenu('title'); setTimeout(snd.prepare, 400);
window.game = { tea, albumStep, album: () => import('./album.js'), progress, setDaily: v => daily = v, startTako, takoThreats, pal: i => palette(STAGES[i], 1), rings: noteRings, G, T, W, step, render, hud, begin, reset, makeBot, threats, bossThreat, startBoss, nextStage, runTarget, beat, beatNow: snd.beatNow, whale, birds, boss, cam, hero };
if (!window.__TEST) requestAnimationFrame(loop);
