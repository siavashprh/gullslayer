// Sword, deflects, and the gulls.
import { T, STAGES } from './config.js';
import { G, V, clamp, rnd, pick, grit } from './state.js';
import { W, arcLen, heightAt, keepDry } from './wave.js';
import { hero, parts, strokes, birds, kois } from './world.js';
import { points, pop, hurt, heal, smashNear } from './rules.js';
import { judge, notePlace, untilBeat } from './rhythm.js';
import { fx } from './audio.js';
import { breakUp, bladePlanes } from './destruct.js';
import { cutArm, takoBusy } from './tako.js';
import { opt, DEFLECT } from './settings.js';
import { burst } from './marks.js';

export const live = b => b.alive && b.st !== 'fall';

// how long a deflect stays live; more forgiving until the player has landed three
const ease = S => (S.stats.deflects < 5 ? 1.25 : 1) * S.perk.window * S.tight * DEFLECT[opt.deflect];
export const deflectWindow = S => T.window * ease(S);
const grace = S => T.late * ease(S) + Math.max(0, opt.offset / 1000);

// ---------- the sword ----------
export function swordStep(real, dt) {
  const { S, I } = G; S.cool -= real; S.parryT -= dt; S.parryAge += dt; S.parryCool -= dt;
  if (S.sp) return;
  if (G.parryQ > 0 && S.ph) { G.parryQ = 0; if (S.cool <= 0 && !judge('parry')) { hero.play('parry'); fx.guard(); S.cool = .13; } }
  if (G.parryQ > 0 && S.parryCool <= 0 && S.mode !== 'wipe' && S.stum <= 0) { // tapping again and again shrinks the window
    G.parryQ = 0; S.parryT = S.parryAge < .35 ? T.windowMash : deflectWindow(S); S.parryAge = 0; S.parryCool = .13; hero.play('parry'); fx.guard();
  }
  G.parryQ -= real;
  if (G.slashQ > 0 && S.ph) { G.slashQ = 0; if (S.cool <= 0) { const dir = aim(I); fx.slash(); if (!judge('cut', dir)) { hero.play(dir); S.cool = .16; } else if (S.cool <= 0) S.cool = .07; } }
  else if (G.slashQ > 0 && S.cool <= 0 && S.mode !== 'wipe' && S.stum <= 0 && S.final !== 'up') {
    G.slashQ = 0; const dir = aim(I); S.cool = .2; fx.slash(); hero.play(dir); if (S.mode === 'wave' && !cutArm(dir)) { const b = birds.filter(b => live(b) && b.st !== 'dive' && b.p.distanceTo(S.pos) < (b.st === 'stun' ? 19 : 9))[0]; if (b) cut(b, dir); smashNear(dir); }
  }
  G.slashQ -= real;
}
const aim = I => I.y > .3 ? 'up' : I.y < -.3 ? 'down' : 'side';
export function impact(p, dir, size) { const S = G.S; S.stop = size > 10 ? .085 : .06; S.ts = .38; S.shake = Math.max(S.shake, .35); strokes.add(p, dir, size, -S.fz); }

function cut(b, dir) { // on the water: low gulls, and counters after a deflect
  const S = G.S, p = b.p, type = b.type; S.seen.slash = 1; impact(p, dir, 8);
  if (b.st === 'stun') { kill(b, dir); S.stats.counters++; points(420, 'Counter', 'counter'); S.seen.counter = 1; if (++S.focus >= S.perk.heal) { S.focus = 0; heal(); } return; }
  kill(b, dir); points(120, 'Low cut', 'low'); grit(.5); if (type === 'bomber') blast(p); if (type === 'gold') { S.stats.gold++; heal(); }
}
export function blast(p) { const S = G.S; fx.boom(); S.shake = 1; S.flash = .5; parts.burst(p, 26, 30, 4, .7, 3, V(0, 0, -S.fz)); parts.burst(p, 20, 26, 3, .8, 2, V(0, 0, -S.fz)); const n = birds.filter(o => live(o) && o.st !== 'note' && o.p.distanceTo(p) < 27 * S.perk.blast).map(o => kill(o, 'side')).length; if (n) points(150 * n, n + ' caught in the blast', 'blast'); }
export function kill(b, dir, quiet, pitch = 0, q = 1) {
  const S = G.S; if (q && !quiet) { breakUp(b.b, bladePlanes(dir, q > 1 && S.flow >= 12 ? 2 : 1), V(rnd(-3, 3), rnd(3, 9), -S.fz * .82), { push: 6 + 4 * q, spin: 7, at: b.p.clone() }); b.g.visible = false; } b.st = 'fall'; b.t = 0; b.v = V(rnd(-8, 8), { up: 24, down: -34, side: 7 }[dir], -S.fz * .85 + rnd(-8, 8)); S.stats.gulls++; if (!quiet) fx.hit(pitch, q);
  parts.burst(b.p, 6 + 8 * q, 13 + 4 * q, 1.5, 1.1, 1, V(0, 4, -S.fz * .9), 5); parts.burst(b.p, 2 + 3 * q, 9 + 2 * q, 1.5 + .4 * q, .4, b.type === 'gold' ? 4 : 2, V(0, 0, -S.fz));
}

// ---------- deflects ----------
// Settles one incoming hit, late seconds after its beat. Returns 'deflect', 'miss', 'hit', or 'wait' while a late press can still save it.
export function settle(from, big, late = 9) {
  const S = G.S, moved = S.mode === 'wave' && Math.abs(S.phi - from) * arcLen(S.phi, S.z) > (big ? 11 : 7.5);
  if (S.parryT > 0) {
    burst(S.pos.clone().add(V(0, 5, -2)), 2, true); S.parryT = 0; S.parryAge = 9; S.stats.deflects++; S.seen.parry = 1; S.stop = .075; S.ts = .45; S.shake = Math.max(S.shake, .45); fx.parry(big); hero.play('deflect');
    const p = S.pos.clone().add(V(0, 3.2, -2.5)); parts.burst(p, 22, 30, .8, .4, 4, V(0, 3, -S.fz)); parts.burst(p, 8, 18, .9, .35, 0, V(0, 3, -S.fz)); points(160, 'Deflect', ''); if (S.mode === 'air') { S.vy = Math.max(S.vy, 7); S.arm = Math.min(S.armMax, S.arm + 1); } else grit(1); return 'deflect';
  }
  if (moved || S.safe > 0) { if (moved) points(120, 'Slipped it', 'slip'); return 'miss'; }
  if (late < grace(S)) return 'wait'; hurt(); return 'hit';
}

// ---------- gulls ----------
export function spawn(b) {
  const S = G.S, s = S.stage, K = W.cur.kind, r = Math.random(), pa = (s ? .2 : 0) * (K.armor || 1), pb = pa + (s ? .13 : 0) * (K.bomber || 1), t = r < pa ? 'armor' : r < pb ? 'bomber' : r > 1 - (.035 + s * .008) * (K.gold || 1) ? 'gold' : 'gull', a = W.cur.a, top = heightAt(S.z);
  b.set(t); b.hp = t === 'armor' ? 2 : 1; b.alive = true; b.st = 'fly'; b.t = 0; b.g.visible = true; b.g.scale.setScalar(t === 'gold' ? 1.35 : 1.75); b.p ||= V();
  if (S.mode === 'air') { const k = rnd(.5, 1.6); b.home = { x: clamp(S.x + rnd(-11, 14), -a * 1.1, a * .5), y: Math.max(top + 6, S.y + S.vy * k - T.airG * k * k / 2 + rnd(-2, 9)), rz: rnd(15, 30) }; }
  else b.home = { x: rnd(-a * 1.1, a * .4), y: top + rnd(9, 45), rz: rnd(45, 120) };
  b.sz = t === 'gold' ? 1.35 : 1.75; b.grow = 0; b.p.set(b.home.x + rnd(-40, 40), b.home.y + rnd(20, 45), S.z - (S.mode === 'air' ? rnd(130, 190) : rnd(230, 330)));
}
export function moveKoi() { const S = G.S; for (const k of kois) if (k.alive) { if (!S.ph || k.st !== 'note') { k.alive = false; k.g.visible = false; continue; } notePlace(k, k.p); k.place(k.n.v, S.time); } }
export function moveBirds(dt) {
  moveKoi();
  const S = G.S, cap = S.final ? 0 : S.B ? 5 : Math.round(STAGES[S.stage].cap * (W.cur.kind.cap || 1)); director(dt);
  birds.forEach((b, i) => {
    if (!b.alive) { b.wait = (b.wait ?? 0) - dt; if (i < cap && b.wait <= 0) spawn(b); return; }
    b.t += dt; const p = b.p, ox = p.x, oy = p.y, top = heightAt(S.z); let rate = 9 + (i % 4), amp = .62, fold = 0, rear = 0;
    if (b.st === 'held') { b.pose(S.real, 0, .5); b.flap(performance.now() / 1000, 4, .3); b.g.rotation.set(0, Math.PI, 0); b.g.position.copy(p); return; }
    if (b.st === 'fall') { b.v.y -= 34 * dt; p.addScaledVector(b.v, dt); b.g.rotation.x += 9 * dt; b.g.rotation.z += 13 * dt; if (b.t > 1.3) { b.alive = false; b.g.visible = false; b.wait = S.mode === 'air' ? .25 : rnd(.4, 2); } b.g.position.copy(p); return; }
    if (b.st === 'fly') {
      const h = b.home, k = 1 - Math.exp(-(S.mode === 'air' ? 3.4 : 1.1) * dt), w = S.time * 1.7 + b.ph;
      p.z -= S.fz * dt; p.z += (S.z - h.rz - p.z) * k; p.x += (h.x + Math.sin(w) * 2.5 - p.x) * k; p.y += (h.y + Math.cos(w * 1.3) * 1.5 - p.y) * k;
      if (S.mode !== 'air') { h.y += (top + 10 + (i % 6) * 7 - h.y) * dt * .5; h.rz += (45 + i * 7 - h.rz) * dt * .6; }
      if (S.final) h.y += 60 * dt;
    } else if (b.st === 'note') { notePlace(b, p); const near = b.n.red ? 1 : 0; fold = near * .8; rear = near ? 0 : .15; amp = near ? .1 : .7;
    } else if (b.st === 'tell') { // rears up where it can be seen, holds, then commits
      const k = 1 - Math.exp(-6 * dt); p.z -= S.fz * dt; p.x += (S.pos.x + b.side * 9 - p.x) * k; p.y += (S.pos.y + 11 - p.y) * k; p.z += (S.z - 27 - p.z) * k; rear = Math.min(1, b.t * 3); rate = 19; amp = .8;
      if (b.t > b.dur) { b.st = 'dive'; b.t = 0; b.from = p.clone().sub(V(0, 0, S.z)); b.phi0 = S.phi; fx.swoop(); }
    } else if (b.st === 'dive') {
      const k = Math.min(1, b.t / T.dive), e = k * k; p.set(b.from.x + (S.pos.x - b.from.x) * e, b.from.y + (S.pos.y + 2.4 - b.from.y) * e + Math.sin(k * Math.PI) * 2, S.z + b.from.z * (1 - e) - 2 * e); fold = 1; amp = .06;
      if (k >= 1) { const r = settle(b.phi0, false, b.t - T.dive); if (r === 'wait') { /* hangs at the blade for a breath */ } else if (r === 'deflect') { b.st = 'stun'; b.t = 0; } else { b.st = 'fly'; b.home = { x: S.pos.x + b.side * 20, y: S.pos.y + 30, rz: 55 }; } }
    } else if (b.st === 'stun') { const k = 1 - Math.exp(-7 * dt); p.z -= S.fz * dt; p.x += (S.pos.x + b.side * 1.5 - p.x) * k; p.y += (S.pos.y + 4.5 - p.y) * k; p.z += (S.z - 12 - p.z) * k; rear = .8; rate = 26; amp = .25; if (b.t > 2.3) { b.st = 'fly'; b.home = { x: S.pos.x, y: S.pos.y + 25, rz: 50 }; } }
    b.pose(dt, fold, rear); b.flap(S.time, rate, amp, b.st === 'fly'); b.watch(dt, S.mode === 'wipe' ? null : S.pos); b.g.rotation.set(b.st === 'dive' ? -.75 : clamp((p.y - oy) / (dt || 1) * .02, -.5, .5), b.st === 'dive' || b.st === 'tell' || b.st === 'note' ? Math.PI : 0, b.st === 'stun' ? Math.sin(S.time * 17) * .5 : clamp(-(p.x - ox) / (dt || 1) * .05, -.9, .9)); if (b.st !== 'note') keepDry(p, 2.6, 1 - Math.exp(-9 * dt)); b.grow = Math.min(1, (b.grow ?? 1) + dt / (b.st === 'note' ? .3 : 1.1)); b.g.scale.setScalar(b.sz * (1 - (1 - b.grow) ** 3)); b.g.position.copy(p);
  });
  // who the sword reaches for
  S.target = S.mode === 'wave' ? birds.find(b => b.st === 'stun' && live(b)) || null : null;
}
// Decides who attacks, and when. Never crowds the player.
function director(dt) {
  const S = G.S, c = STAGES[S.stage]; if (G.mode === 'title' && S.time < 6 || S.final || S.mode === 'wipe' || S.transfer) return; S.atkT -= dt; if (S.atkT > 0 || S.safe > 0) return;
  if (takoBusy()) { S.atkT = 2; return; } const busy = birds.filter(b => b.alive && (b.st === 'tell' || b.st === 'dive')).length; if (busy || S.B && S.B.st !== 'stalk') { S.atkT = .4; return; }
  if (S.mode === 'air') { S.atkT = .5; return; } // in the air, attacks are part of the phrase
  const b = pick(birds.filter(b => live(b) && b.st === 'fly' && b.type !== 'gold')); if (!b) return; attack(b, 0); S.atkT = rnd(...c.atk) * (W.cur.kind.atk || 1) * S.gap;
  if (S.stage >= 2 && !S.B && Math.random() < .45) { const o = pick(birds.filter(o => o !== b && live(o) && o.st === 'fly' && o.type !== 'gold')); if (o) attack(o, .55); }
}
function attack(b, wait) { const S = G.S; b.st = 'tell'; b.t = 0; b.side = Math.random() < .5 ? -1 : 1; b.dur = untilBeat(T.tell - S.stage * .08 + T.dive + wait) - T.dive; fx.tell(); S.seen.attack = 1; }
export const threats = () => birds.filter(b => b.alive && (b.st === 'tell' || b.st === 'dive')).map(b => ({ red: true, p: G.S.pos.clone().add(V(b.side * 4.5, 6, -2)), left: (b.st === 'tell' ? b.dur - b.t + T.dive : T.dive - b.t) }));
