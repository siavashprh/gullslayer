// Surfing and flying. The surfer is a point with a real velocity; the board only decides
// which way that velocity can easily go.
import * as THREE from 'three';
import { T } from './config.js';
import { G, V, clamp, damp, rnd, turnGap, TAU, grit } from './state.js';
import { W, surf, arcLen, frame, phiOfX, heightAt, curlAt } from './wave.js';
import { hero, parts, contact } from './world.js';
import { points, bank, pop, wipe, heal, nextStage, canTransfer, landOn } from './rules.js';
import { GRABS } from './actors.js';
import { opt } from './settings.js';
import { fx } from './audio.js';
import { snap } from './album.js';
import { startPhrase, endPhrase } from './rhythm.js';

const _a = V(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4();
export function orient(f, up) {
  const z = f.clone().negate().normalize(), x = V().crossVectors(up, z).normalize();
  return _q.setFromRotationMatrix(_m.makeBasis(x, V().crossVectors(z, x), z));
}
export const surfaceY = (x, z, w = W.cur) => surf(phiOfX(x, w), z, _a, w).y;
export const speed = S => S.mode === 'wave' ? Math.hypot(S.vs, S.fz) : S.fz;

// ---------- on the face ----------
export function ride(dt) {
  const { S, I } = G, w = W.cur, L = arcLen(S.phi, S.z);
  const slope = S.phi > 0 ? Math.atan2(heightAt(S.z) * Math.sin(S.phi), w.a * Math.cos(S.phi)) : 0;
  S.steer = damp(S.steer, S.stum > 0 ? 0 : I.x, 10, dt);

  // how hard the curve of the wave presses the surfer into the board
  const press = T.faceG * Math.cos(slope) + (S.phi > 0 ? S.vs * S.vs / L * 1.0 : 0);
  S.load = damp(S.load, clamp(press / 55, 0, 1.6), 9, dt);

  // steering turns the board; without input it swings back to where it is moving
  S.th -= S.steer * T.turn * (.8 + .3 * S.load) * dt;
  if (Math.abs(I.x) < .15) { S.th = damp(S.th, Math.atan2(S.vs, S.fz), 3.5, dt); S.th = damp(S.th, S.phi > .6 ? -.35 : 0, .9, dt); }
  S.th = clamp(S.th, -1.32, 1.4);

  // gravity pulls straight down the face. Scaled so every wave costs the same speed to climb.
  S.vs -= T.faceG * (24 / w.b) * Math.sin(slope) * dt;

  // rail: speed along the board survives, sideways speed is scrubbed off as spray
  const sn = Math.sin(S.th), cs = Math.cos(S.th);
  let along = S.vs * sn + S.fz * cs, lat = S.vs * cs - S.fz * sn;
  const crouch = I.jump && S.stum <= 0;
  const grip = T.grip * (crouch ? 1.3 : 1) * (.7 + .5 * Math.min(1, S.load)), keep = Math.exp(-grip * dt);
  along += Math.abs(lat) * (1 - keep) * .34; S.slip = lat; lat *= keep;
  const pocket = S.phi > .25 && S.phi < 1.05 ? 1.22 : 1;
  along += (T.push * pocket * (S.energy ?? 1) * (1 + .12 * S.stage) * (crouch ? 1.12 : 1) - T.drag * along * along) * dt;
  if (S.stum > 0) along -= along * .5 * dt;
  along = clamp(along, T.minV, T.maxV);
  S.vs = along * sn + lat * cs; S.fz = Math.max(9, along * cs - lat * sn);

  S.phi += S.vs / L * dt; S.z -= S.fz * dt;
  if (S.phi < -.75) { S.vs = Math.max(S.vs, damp(S.vs, 10, 7, dt)); S.th = damp(S.th, .4, 5, dt); }
  S.phi = Math.max(S.phi, -1);

  // legs: hold to compress, release to extend
  if (crouch) { S.charge = Math.min(1, S.charge + dt * (.75 + .9 * S.load)); S.held = true; }
  else if (S.held) {
    S.held = false;
    if (S.phi > .8 && S.vs > 8) { S.prime = Math.max(.35, S.charge); S.primeT = .75; pop('Perfect pop'); }
    else if (S.load > .62 && S.charge > .25) { const k = 1 + 14 * S.charge * Math.min(1, S.load) / Math.hypot(S.vs, S.fz); S.vs *= k; S.fz *= k; S.compV += 7; pop('Pump'); }
    else { hop(); return; }
    S.charge = 0;
  } else S.charge = Math.max(0, S.charge - dt * 3);
  if (S.prime && (S.primeT -= dt) < 0) S.prime = 0;

  surf(S.phi, S.z, S.pos); frame(S.phi, S.z, S.tan, S.normal);
  if (S.phi >= T.lip) {
    if (S.vs > 9) { launch(); return; }
    S.phi = T.lip; S.vs = Math.min(S.vs, 0); S.th = Math.min(S.th, .1);
  }
  faceTricks(dt);

  const f = V(0, 0, -Math.cos(S.th)).addScaledVector(S.tan, Math.sin(S.th));
  S.q.slerp(orient(f, S.normal), 1 - Math.exp(-15 * dt));
  hero.g.quaternion.copy(S.q); hero.g.rotateZ(-S.steer * .38 - clamp(S.slip * .012, -.3, .3)); hero.g.rotateX(clamp(S.comp * .25, -.2, .25));

  // spray comes off the rail that is slipping
  const hard = clamp(Math.abs(S.slip) / 16, 0, 1.6), n = (Math.random() < .5 ? 1 : 0) + Math.floor(hard * 3.2);
  for (let i = 0; i < n; i++) parts.add(S.pos, V().copy(S.normal).multiplyScalar(rnd(3, 9) + hard * 8).addScaledVector(S.tan, Math.sign(S.slip || 1) * rnd(3, 9) * (.4 + hard)).add(V(0, 0, -S.fz * rnd(.25, .7))), rnd(.25, .65) + hard * .55, rnd(.35, .8));
}

function faceTricks(dt) {
  const S = G.S, s = S.stats;
  if (curlAt(S.z) > .42 && S.phi > -.2 && S.phi < 1.1 && S.open < .5) {
    S.barrel += dt;
    if (S.barrel > .45) { s.tube += dt; grit(dt * .8); if (S.barrel > 2) snap('barrel', S.barrel); if (S.perk.tube && (S.tubeBreath += dt) > 2) { S.tubeBreath = 0; heal(); } S.fz = Math.min(T.maxV, S.fz + 7 * dt); S.pend += 150 * dt; if (!S.inTube) { S.inTube = true; pop('In the barrel'); S.mult = Math.min(12, S.mult + .5); } }
  } else { S.inTube = false; S.barrel = 0; }
  // snap: throw the board from climbing to dropping, high on the face
  if (S.phi > .75 && S.th > .45) { S.topT = .55; } S.topT -= dt;
  if (S.topT > 0 && S.th < -.3 && S.phi > .6) { S.topT = 0; points(180, 'Snap', 'snap'); grit(.5); hero.play('snap'); S.shake = .25; parts.burst(S.pos, 26, 17, 1.5, .8, 0, V(4, 12, -S.fz * .6)); fx.spray(); }
  // floater: glide along the lip
  if (S.phi > 1.18 && Math.abs(S.th) < .5) { S.lipT += dt; if (S.lipT > .7) { S.lipT = -1.5; points(220, 'Floater', 'float'); grit(.5); } } else S.lipT = Math.min(0, S.lipT + dt);
  if (S.pend > 0 && !S.inTube) { S.bankT += dt; if (S.bankT > 2.4) { bank(false); S.bankT = 0; } } else S.bankT = 0;
}

// ---------- leaving the water ----------
function toAir(vx, vy) {
  const S = G.S; S.mode = 'air'; S.x = S.pos.x + S.normal.x * .4; S.y = S.pos.y + S.normal.y * .4; S.vx = vx; S.vy = vy; S.fz = Math.max(30, S.fz);
  S.airT = S.airTop = S.spin = S.flip = S.spinV = S.flipV = S.spinN = S.flipN = 0; S.chain = 0; S.arm = S.armMax = T.arm + S.perk.arm + Math.floor(S.grit + .001) + (S.B ? 1 : 0); S.charge = 0; S.prime = 0; S.held = false; S.small = false; S.transfer = false; S.compV += 5;
}
function hop() { const S = G.S, c = S.charge; toAir(S.tan.x * S.vs + S.normal.x * 9, S.tan.y * S.vs + S.normal.y * (13 + 13 * c)); S.small = true; hero.move(c > .5 ? 'shove' : 'kickflip', S.steer < 0 ? -1 : 1, .5); fx.spray(); }
function launch() {
  const { S, I } = G, c = S.prime || S.charge * .55; let vy = (S.vs * .96 * S.tan.y + T.kick + T.pop * c) * S.perk.launch + (S.shrineAir || 0); S.shrineAir = 0;
  const over = I.y > 0 && canTransfer() && !S.final; toAir(5, vy);
  if (S.final === 'ready') { S.final = 'up'; S.vy = 125; S.fz = 60; snap('stars', 1, 4.2); pop('Goodbye, water', 1); }
  if (over) { S.transfer = true; hero.move('swan', 1, 1.5); S.vy = Math.max(S.vy, 52); S.seen.transfer = 1; }
  S.grit = 0; S.seen.launch = 1; S.shake = .5; hero.play('launch'); fx.launch(vy / 90); if (!S.final) startPhrase();
  parts.burst(S.pos, 60, 22, 1.5, 1, 0, V(5, 18, -S.fz * .75));
}

// ---------- in the air ----------
export function fly(dt) {
  const { S, I } = G; S.airT += dt;
  {
    const tuck = I.jump && S.airT > .25; S.tuck = damp(S.tuck, tuck ? 1 : 0, 10, dt);
    const g = (S.final === 'up' ? 13 : T.airG) * (1 + .3 * S.tuck) * (S.arm <= 0 && S.vy < 0 && !S.transfer && !S.ph?.notes.length ? 1.7 : 1); // with the arm spent, drop back to the wave
    S.vy -= g * dt; S.y += S.vy * dt; S.x += S.vx * dt; S.z -= S.fz * dt;
    // drift gently toward a landing on the upper face, or across to the next wave
    const w = S.transfer ? W.left : W.cur, yT = w.b * .4, t = Math.max(.25, (S.vy + Math.sqrt(S.vy * S.vy + 2 * g * Math.max(0, S.y - yT))) / g);
    const need = (w.ox - w.a * .74 - S.x) / t, acc = S.transfer ? 85 : T.airAcc; S.vx += clamp((need - S.vx) * 3, -acc, acc) * dt;
    if (!S.transfer && S.airT > .4) S.x = Math.max(S.x, W.cur.ox - W.cur.a * .97);
    // rotation has inertia; tucking spins faster, like pulling the arms in
    const rate = 1 + .55 * S.tuck; turn('spin', -I.x * T.spin * rate, Math.abs(I.x) > .3, dt); turn('flip', -I.y * (opt.invert ? -1 : 1) * T.flip * rate, Math.abs(I.y) > .3 && !(S.transfer && S.airT < .5), dt);
    countTricks();
    if (S.tuck > .8 && (S.grabT = (S.grabT || 0) + dt) > .5) { S.grabT = -9; points(140, GRABS[hero.gi].name, 'grab'); } if (!tuck) S.grabT = 0;
  }
  if (S.mode !== 'air') return;
  S.pos.set(S.x, S.y, S.z); S.airTop = Math.max(S.airTop, S.y - heightAt(S.z)); if (S.airTop > 60 && S.vy < 0 && !S.final) snap('high', Math.round(S.airTop / 8), .05); if (!S.final) S.stats.air = Math.max(S.stats.air, S.airTop);
  S.q.slerp(orient(V(clamp(S.vx, -30, 30) * .5, clamp(S.vy, -45, 45) * .5, -S.fz), V(clamp(S.vx * .012, -.4, .4), 1, 0)), 1 - Math.exp(-5 * dt));
  hero.g.quaternion.copy(S.q); hero.g.rotateY(S.spin); hero.g.rotateX(S.flip);
  if (S.vy < 0 && S.final !== 'up') {
    if (S.transfer) { const w = W.left; if (S.x < w.ox + w.a * 1.6) { if (S.y <= surfaceY(S.x, S.z, w) + .1) { nextStage(); land(); } } else if (S.y < 4) S.y = 4; }
    else if (S.y <= surfaceY(S.x, S.z) + .1) land();
  }
}
function turn(k, want, held, dt) {
  const S = G.S, v = k + 'V';
  if (held) S[v] += clamp(want - S[v], -T.spinAcc * dt, T.spinAcc * dt);
  else { // spring to the nearest full turn, carrying momentum into it
    const goal = Math.round((S[k] + S[v] * .16) / TAU) * TAU; S[v] += ((goal - S[k]) * T.level * T.level - S[v] * 2 * T.level * .9) * dt; S[v] = clamp(S[v], -11, 11);
  }
  S[k] += S[v] * dt;
}
function countTricks() {
  const S = G.S;
  if (Math.abs(S.spin - S.spinN) > 5.9) { S.spinN += Math.sign(S.spin - S.spinN) * TAU; S.spun = 1; points(150, 'Spin', 'spin'); }
  if (Math.abs(S.flip - S.flipN) > 5.9) { const b = S.flip > S.flipN; S.flipN += Math.sign(S.flip - S.flipN) * TAU; S.flipped = 1; points(250, b ? 'Backflip' : 'Front flip', b ? 'bf' : 'ff'); }
  if (S.spun && S.flipped) S.stats.both = true;
}
// ---------- coming back ----------
export function land() {
  const S = G.S; endPhrase(); S.phi = clamp(phiOfX(S.x), -.9, 1.3); surf(S.phi, S.z, S.pos); frame(S.phi, S.z, S.tan, S.normal); S.spun = S.flipped = 0;
  const off = Math.max(turnGap(S.flip, TAU), turnGap(S.spin, Math.PI)); if (off > T.tol && !S.small) return wipe('land');
  // the wave takes whatever hits it square on; the rest becomes speed. Steep landings are fast.
  const vs = S.vx * S.tan.x + S.vy * S.tan.y, hit = -(S.vx * S.normal.x + S.vy * S.normal.y);
  const clean = turnGap(S.flip, TAU) < .22 && turnGap(S.spin, TAU) < .26, heavy = hit > 47;
  S.mode = 'wave'; S.vs = vs * .9; S.fz = clamp(S.fz + (clean ? 7 : 0) - (heavy ? 10 : 0), 24, T.maxV); S.th = clamp(Math.atan2(S.vs, S.fz), -1.1, .3); S.steer = 0; S.held = G.I.jump; S.target = null; S.transfer = false; S.tuck = 0; S.compV -= clamp(hit * .22, 2, 13);
  if (S.small) { S.small = false; S.chain = 0; return; }
  S.runCool = Math.min(S.runCool, .2); landOn(); if (S.airTop > 40) points(Math.round(S.airTop) * 8, Math.round(S.airTop) + ' m air');
  S.cleanRow = clean ? S.cleanRow + 1 : 0; S.stats.cleanRow = Math.max(S.stats.cleanRow, S.cleanRow); bank(clean, heavy); if (S.chain >= 5 && clean) hero.play('flourish', .15);
  contact.ring(S.phi, S.z, heavy ? 17 : 12); contact.ring(S.phi, S.z - 4, heavy ? 10 : 7, undefined, .7); S.chain = 0; S.shake = heavy ? .8 : .45; S.seen.land = 1; fx.land(clean); for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2, k = heavy ? 24 : 17; parts.add(S.pos, V(0, 0, -S.fz * .9).addScaledVector(S.tan, Math.cos(a) * k).addScaledVector(S.normal, 9 + (i % 2) * 4).add(V(0, 0, Math.sin(a) * k)), i % 2 ? 1.5 : .8, .75); } parts.burst(S.pos, heavy ? 40 : 24, 34, heavy ? 1.6 : 1.2, .8, 0, V(4, 14, -S.fz * .9));
}
