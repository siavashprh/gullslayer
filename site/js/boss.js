// The albatross: three lives. Break its guard by cutting where it is open, or break its
// posture by deflecting; either way, only a finishing cut takes a life.
import { snap } from './album.js';
import { T } from './config.js';
import { G, V, clamp, rnd } from './state.js';
import { W, surf, heightAt } from './wave.js';
import { boss, parts, curUniforms } from './world.js';
import { points, pop, shout, wipe, heal } from './rules.js';
import { impact, settle } from './combat.js';
import { untilBeat, beat } from './rhythm.js';
import { fx } from './audio.js';
import { breakUp, bladePlanes } from './destruct.js';

const _s = V();
export function startBoss() {
  const S = G.S; S.B = { life: 3, hp: T.bossGuard[3], max: T.bossGuard[3], post: 0, st: 'enter', t: 0, age: 0, next: 4, beats: 0, flinch: 0 };
  boss.alive = true; boss.p = V(0, 170, S.z - 260); boss.g.visible = true; boss.g.rotation.set(0, 0, 0); boss.helm.visible = true; fx.screech(); shout('The albatross', 'Cut where the arrow points');
}
const to = (st) => { const B = G.S.B; B.st = st; B.t = 0; };
export const bossOpen = () => { const { S } = G, B = S.B; return !!B && (B.st === 'stalk' || B.st === 'stun') && boss.p.distanceTo(S.pos) < T.bossReach; };

function breakGuard() { const S = G.S, B = S.B; to('stun'); B.post = 100; S.ts = .25; S.flash = .3; S.arm = Math.min(S.armMax, S.arm + 3); fx.breakPosture(); pop('Guard broken', 1); parts.burst(boss.p, 26, 34, 2.4, .8, 4, V(0, 4, -S.fz)); }
export function bossInk(n) { const S = G.S, B = S.B; if (!B || B.st === 'dead' || B.st === 'enter') return; B.flinch = 1; if (B.st === 'stun') return; B.hp -= n * .28; B.post = Math.min(99, B.post + n * 1.5); parts.burst(boss.p, 50, 34, 3, 1.3, 1, V(0, 5, -S.fz * .9), 4); fx.screech(); if (B.hp <= 0) { B.hp = 0; breakGuard(); } else if (B.st === 'strike' || B.st === 'gust') { S.band.on = 0; to('stalk'); B.next = 3; } }
export function bossDeflect(q) { const B = G.S.B; B.flinch = 1; B.post += T.bossPosture * [.25, .5, .75][q]; if (B.post >= 100) breakGuard(); }
export function bossCut(dir, q, blocked) {
  const S = G.S, B = S.B; if (!B || B.st === 'dead') return; const p = boss.p;
  if (B.st === 'stun') { // finishing cut
    impact(p, dir, 22); S.key = 1.6; S.stop = .16; S.ts = .16; S.shake = 1.3; S.flash = .5; B.life--; S.stats.bossLives = Math.max(S.stats.bossLives, 3 - B.life); fx.boom(); fx.screech(); S.vy = 26; points(3000 + 1500 * q, 'Finishing cut', 'finish');
    parts.burst(p, 70, 38, 3, 1.8, 1, V(0, 6, -S.fz * .9), 3); parts.burst(p, 20, 30, 5, .7, 3, V(0, 0, -S.fz)); if (B.life <= 0) return die();
    if (B.life === 2) boss.helm.visible = false; heal(); B.max = B.hp = T.bossGuard[B.life]; B.post = 0; to('recoil'); shout(B.life === 2 ? 'Two lives left' : 'One life left', B.life === 2 ? 'It strikes twice now' : 'It strikes three times now'); return;
  }
  if (!blocked && q) { impact(p, dir, 11 + 3 * q); fx.hit(S.chain, q); B.hp -= q === 2 ? 1.5 : 1; B.flinch = 1; B.post = Math.min(99, B.post + 4 * q); points(300 * q, '', ''); parts.burst(p, 26, 24, 2.1, 1.2, 1, V(0, 5, -S.fz * .9), 4); if (B.hp <= 0) breakGuard(); }
  else { impact(p, dir, 9); fx.clang(); S.arm = Math.max(0, S.arm - .6); parts.burst(p, 10, 22, 1.2, .5, 4, V(0, 4, -S.fz)); }
}
function die() { const S = G.S, B = S.B; to('dead'); S.band.on = 0; S.final = 'ready'; S.stats.won = true; snap('slain', 1, .5); points(8000, 'Albatross slain', 'boss'); shout('Gullslayer', 'One last launch'); fx.end(); breakUp(boss.g, bladePlanes('side', 3), V(0, 16, -S.fz * .9), { push: 13, life: 5, spin: 1.6, at: boss.p.clone() }); boss.g.visible = false; parts.burst(boss.p, 90, 44, 4, 2, 1, V(0, 6, -S.fz * .9), 3); parts.burst(boss.p, 24, 34, 7, .9, 2, V(0, 0, -S.fz)); }

const S0 = () => G.S;
export const bossThreat = () => { const B = G.S.B; return B && B.st === 'strike' ? { red: true, p: S0().pos.clone().add(V(B.n % 2 ? 5 : -5, 7, -2)), left: B.hitAt - B.t, big: true } : null; };

export function bossStep(dt) {
  const S = G.S, B = S.B; if (!B) return; const p = boss.p, lip = heightAt(S.z), w = W.cur, air = S.mode === 'air' && !S.small; B.t += dt; B.age += dt; B.flinch = Math.max(0, B.flinch - dt * 4);
  let x = -w.a * .4 + Math.sin(B.age * .6) * 14, y = lip + 34 + Math.sin(B.age * .9) * 7, rz = 80, k = air ? 3 : 1.8, rear = 0, fold = 0, rate = 3.4, amp = .42, face = 0;
  if (B.st === 'dead') { p.y -= B.t * 26 * dt; p.z -= S.fz * dt * .8; boss.g.rotation.z += dt * 1.4; boss.g.rotation.x += dt * .5; if (B.t < 4 && Math.random() < .6) parts.burst(p, 3, 26, 3, 1.4, 1, V(0, 4, -S.fz * .8), 3); boss.g.position.copy(p); return; }
  if (B.st === 'enter' && B.t > 3) to('stalk');
  if (B.st === 'recoil') { y = lip + 75; rz = 130; k = 2.4; if (B.t > 2.6) to('stalk'); }
  if (B.st === 'stun') { x = -w.a * .5; y = air ? clamp(S.y + 2, lip + 10, lip + 70) : lip + 20 + Math.sin(B.t * 5) * 2; rz = air ? 17 : 34; k = 6; rear = .5; rate = 9; amp = .2; if (B.t > 10) { to('stalk'); B.hp = Math.max(B.hp, 3); B.post = 50; pop('It recovered'); } }
  if (B.st === 'stalk') {
    if (air) { y = clamp(S.y + 4, lip + 14, lip + 130); rz = S.ph?.notes[0]?.boss ? 17 : 34; k = 6; } B.post = Math.max(0, B.post - dt * 1.6); B.next -= dt * (S.mode === 'wipe' || S.safe > 1 ? 0 : 1);
    if (B.next <= 0 && !S.transfer && S.mode === 'wave') {
      { if (Math.random() < .42) { to('gust'); gust(); B.gusts = B.life === 1 ? 1 : 0; } else begin(4 - B.life, 1.15); }
    }
  }
  if (B.st === 'strike' && air) { to('stalk'); B.next = 2.5; } // launching breaks off its attack
  if (B.st === 'strike') { // rears back, then stabs on a steady beat
    const due = B.hitAt - B.t, n = clamp(1 - due / .34, 0, 1); x = S.pos.x + (B.n % 2 ? 5 : -5); y = S.pos.y + 9 - n * n * 5; rz = 30 - n * n * 17; k = 11; rear = 1 - n; fold = n * .5; rate = 7; face = Math.PI;
    if (due <= 0) { const r = settle(B.phi0, true, -due); if (r === 'wait') return; if (r === 'deflect') { B.post += T.bossPosture; B.flinch = 1; if (B.post >= 100) { breakGuard(); return; } } B.n++; if (r === 'hit' || --B.beats <= 0) { to('stalk'); B.next = rnd(4.2, 6.5) * S.gap; } else { B.hitAt = B.t + beat.spb * (B.life === 1 && B.n === 1 ? 1 : 1.5); B.phi0 = S.phi; fx.tell(); } }
  }
  if (B.st === 'gust') { const b = S.band; b.t += dt; if (b.t > 1.5) { x = 0; y = lip * .6; rz = 28; k = 6; } if (b.t > 1.75 && !b.hit) rake(); if (b.t > 2.1) { if (B.gusts-- > 0) gust(); else { b.on = 0; to('stalk'); B.next = rnd(3.5, 5.5); } } }
  k = 1 - Math.exp(-k * dt); const ox = p.x; p.z -= S.fz * dt; p.z += (S.z - rz - p.z) * k; p.x += (x - p.x) * k; p.y += (y - p.y) * k + Math.sin(B.flinch * 9) * B.flinch * .5;
  boss.pose(dt, fold, rear); boss.flap(S.time, rate, amp); boss.watch(dt, B.st === 'stun' ? null : S.pos); const r = boss.g.rotation; r.x += (-B.flinch * .5 - r.x) * k; r.y += (face - r.y) * Math.min(1, dt * 8); r.z = clamp(-(p.x - ox) / (dt || 1) * .015, -.5, .5) + (B.st === 'stun' ? Math.sin(S.time * 12) * .22 : 0); boss.g.position.copy(p);
  if (B.age > T.bossTime && B.st === 'stalk' && !S.over) S.over = 'escape';
}
function begin(n, wind) { const S = G.S, B = S.B; to('strike'); B.beats = n; B.n = 0; B.hitAt = untilBeat(wind); B.phi0 = S.phi; fx.tell(); fx.screech(); }
function gust() { const S = G.S; S.band = { x: clamp(S.phi, 0, 1.1), on: 1, t: 0, hit: 0 }; fx.warn(); }
function rake() {
  const S = G.S, b = S.band; b.hit = 1; fx.boom(); S.shake = .7; for (let i = 0; i < 50; i++) { surf(clamp(b.x + rnd(-.25, .25), -.6, 1.6), S.z - rnd(-10, 90), _s); parts.add(_s, V(rnd(3, 12), rnd(6, 20), -S.fz * .4), rnd(1, 3), 1); }
  if (S.mode === 'wave' && Math.abs(S.phi - b.x) < .3) { S.safe = 0; wipe('gust'); }
}
export function bandUniform() { const S = G.S; curUniforms.uBand.value.set(S.band.x, .28, S.band.on ? .55 + .45 * Math.sin(S.time * 22) : 0); }
