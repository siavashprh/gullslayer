// Score, breath, stages, and the things riding on the wave.
import { T, STAGES, SPACE } from './config.js';
import { G, V, clamp, rnd } from './state.js';
import { W, surf, arcLen, frame, heightAt } from './wave.js';
import { hero, parts, wake, strokes, birds, boss, gates, boats, crossOver, palette } from './world.js';
import { orient } from './physics.js';
import { startBoss } from './boss.js';
import { ui } from './hud.js';
import { fx } from './audio.js';
import { camShift } from './camera.js';

export const pop = (t, big) => ui.pop(t, big), shout = (a, b) => ui.shout(a, b);

// ---------- score ----------
export function points(n, label, key) {
  const S = G.S; if (key && key === S.last) n = Math.round(n * .35); else S.mult = Math.min(12, S.mult + .4);
  if (key) S.last = key; S.pend += n; if (label) pop(label);
}
export function bank(clean, heavy) {
  const S = G.S; if (S.pend > 0) {
    const got = Math.round(S.pend * S.mult * (clean ? 1.25 : 1)); S.score += got; S.stats.bank = Math.max(S.stats.bank, got);
    if (S.chain > 0 || got > 600) { pop((clean ? 'Clean landing  +' : heavy ? 'Heavy landing  +' : 'Banked  +') + got.toLocaleString('en'), 1); fx.bank(); }
  } S.pend = 0; S.mult = 1; S.last = '';
}
export const rank = S => S.mult >= 9 ? 5 : S.mult >= 6.5 ? 4 : S.mult >= 4.2 ? 3 : S.mult >= 2.4 ? 2 : S.pend > 0 ? 1 : 0;
function lose(k) { const S = G.S, l = Math.round(S.pend * S.mult * k); if (l > 100) pop('Lost ' + l.toLocaleString('en'), 1); S.pend *= 1 - k; S.mult = Math.max(1, S.mult * (1 - k)); if (k === 1) S.last = ''; }

// ---------- breath ----------
function breath() { const S = G.S; S.hp--; S.cleanRow = 0; if (S.stage < 3) S.stats.hurtBefore++; S.flash = .25; ui.hurt(); if (S.hp <= 0) { S.over = 'drown'; return true; } }
export function hurt() { // a beak got through
  const S = G.S; if (S.safe > 0 || S.mode === 'wipe' || S.final) return; fx.hurt(); S.shake = 1; S.safe = 1.7; S.stop = .09; lose(.5); parts.burst(S.pos, 12, 15, 1.6, .5, 3, V(0, 6, -S.fz)); hero.play('stumble');
  if (S.mode === 'air') { S.vy = Math.min(S.vy, -9); S.arm = 0; S.lunge = null; } else { S.stum = .7; S.vs *= .6; S.fz *= .72; }
  if (breath()) wipe('drown');
}
export function wipe(why) {
  const S = G.S; if (S.safe > 0 && why !== 'land' && why !== 'drown') return; if (S.mode === 'wipe') return;
  S.mode = 'wipe'; S.wipeT = 0; S.lunge = null; S.target = null; S.transfer = false; S.shake = 1; S.stum = 0; S.chain = 0; fx.wipe(); parts.burst(S.pos, 90, 24, 2, 1.3, 0, V(0, 14, -S.fz * .5)); lose(1); S.charge = S.prime = 0; if (why !== 'drown') breath();
  shout(S.over ? 'Drowned' : 'Wipeout', { land: 'Let go of the keys earlier to level out', boat: 'Mind the boats', gust: 'Get off the red stripe', close: 'The wave closed on you', drown: '' }[why]);
}
export function heal(n = 1) { const S = G.S; if (S.hp < T.hp) { S.hp = Math.min(T.hp, S.hp + n); pop('Second wind', 1); fx.bank(); } }

// ---------- stages ----------
export const canTransfer = () => { const S = G.S; return W.left.rise > .92 && S.stage < 3 || S.stage === 3 && !!S.B && W.left.rise > .92; };
export function nextStage(forced) { // called at the moment the surfer touches the next wave
  const S = G.S, was = S.stage; S.stage = Math.min(3, S.stage + 1); S.stats.stage = S.stage; S.stats.transfers++; const dx = crossOver(S.stage);
  S.x += dx; S.pos.x += dx; camShift(dx); for (const b of [...birds, boss]) if (b.p) { b.p.x += dx; if (b.home) b.home.x += dx; if (b.from) b.from.x += dx; }
  for (const d of parts.d) d.p.x += dx; for (const s of strokes.l) s.m.position.x += dx; wake.h.length = 0;
  for (const o of [...gates, ...boats]) { o.on = false; o.g.visible = false; } S.nextZ = S.z - 190; S.stageT = 0; S.energy = 1; S.band.on = 0;
  if (!forced) { points(800, 'Wave to wave', 'transfer'); fx.gate(4); }
  if (was !== S.stage) { S.atkT = STAGES[S.stage].first; if (S.stage === 3) startBoss(); else shout(STAGES[S.stage].name, STAGES[S.stage].sub); }
}
export function stageStep(dt) {
  const S = G.S, c = STAGES[S.stage]; S.stageT += dt; const L = W.left;
  // the next wave rises while this one is still good, then this one starts to die
  const up = clamp((S.stageT - (S.stage === 3 ? 8 : c.len * .45)) / 7, 0, 1); L.rise = Math.max(L.rise, .3 + .7 * up * up * (3 - 2 * up));
  if (W.right) { W.right.rise = Math.max(.25, W.right.rise - dt * .035); }
  if (S.stage < 3 && G.mode === 'play') {
    const late = S.stageT - c.len; S.energy = late > 0 ? Math.max(.62, 1 - late * .02) : 1;
    if (late > 0 && !S.warned) { S.warned = 1; shout('This wave is dying', 'Hold up at the lip to jump to the next one'); fx.warn(); }
    if (late > 24 && S.mode === 'wave') { S.safe = 0; S.warned = 0; wipe('close'); if (!S.over) { nextStage(true); } }
  } if (S.stageT < 1) S.warned = 0;
  palette(S.final === 'up' && S.airT > .8 ? SPACE : c, 1 - Math.exp(-(S.final === 'up' ? .8 : .9) * dt));
}

// ---------- gates and boats ----------
const place = (o, phi, z) => { o.on = true; o.phi = phi; o.z = z; o.hit = false; o.g.visible = true; }, _t = V(), _n = V();
export function moveProps(dt) {
  const S = G.S;
  if (S.z < S.nextZ + 520 && !S.final) {
    if (S.nextZ > S.z - 120) S.nextZ = S.z - 200; const free = gates.filter(g => !g.on);
    if (Math.random() < .58 && free.length >= 3) { const p = rnd(0, .25); for (let i = 0; i < 3; i++) place(free[i], p + i * .36, S.nextZ - i * 42); S.nextZ -= 150; }
    else { const b = boats.find(b => !b.on); if (b && !S.B) place(b, rnd(.1, .95), S.nextZ); S.nextZ -= S.stage ? 85 : 120; }
  }
  for (const o of [...gates, ...boats]) if (o.on) {
    const boat = boats.includes(o); if (boat) o.z -= 9 * dt; surf(o.phi, o.z, o.g.position); frame(o.phi, o.z, _t, _n); o.g.quaternion.copy(orient(V(0, 0, -1), _n));
    if (boat) { o.g.rotateX(Math.sin(S.time * 1.6 + o.phi * 9) * .12); o.g.scale.setScalar(1.25); }
    const ds = Math.abs(o.phi - S.phi) * arcLen(S.phi, S.z), dz = S.z - o.z;
    if (S.mode === 'wave' && !o.hit) {
      if (boat) { if (Math.abs(dz) < 7 && ds < 2.9) { o.hit = true; wipe('boat'); } else if (dz < -7 && dz > -14) { o.hit = true; if (ds < 7) { points(200, 'Close shave', 'shave'); fx.slash(); } } }
      else if (dz < 0 && dz > -9) { o.hit = true; if (ds < 5.6) { S.gateN = S.time - S.gateT < 4 ? S.gateN + 1 : 0; S.gateT = S.time; S.stats.gates++; const v = Math.hypot(S.vs, S.fz), k = Math.min(T.maxV, v + 8) / v; S.vs *= k; S.fz *= k; points(80 + S.gateN * 60, S.gateN >= 2 ? 'Gate run' : ''); fx.gate(Math.min(S.gateN, 4)); } }
    }
    if (dz < -60) { o.on = false; o.g.visible = false; }
  }
}
export { layFlock } from './combat.js';
