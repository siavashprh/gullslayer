// Score, breath, stages, and the things riding on the wave.
import { T, STAGES, SPACE, LINES } from './config.js';
import { opt } from './settings.js';
import { breakUp, bladePlanes, splinter, shiftDebris } from './destruct.js';
import { G, V, clamp, rnd, pick, grit } from './state.js';
import { W, surf, arcLen, frame, heightAt, lipPhi } from './wave.js';
import { hero, parts, wake, strokes, birds, boss, gates, boats, lanterns, fish, whale, flotsam, crossOver, raiseNext, palette } from './world.js';
import { orient } from './physics.js';
import { startBoss } from './boss.js';
import { ui } from './hud.js';
import { pulse, beat } from './rhythm.js';
import { fill } from './ink.js';
import { startTako, takoBusy } from './tako.js';
import { fx } from './audio.js';
import { snap } from './album.js';
import { camShift } from './camera.js';

export const pop = (t, big) => ui.pop(t, big), shout = (a, b) => ui.shout(a, b);

// ---------- score ----------
export function points(n, label, key) {
  const S = G.S; if (key && key === S.last) n = Math.round(n * .35); else S.mult = Math.min(12, S.mult + .4);
  if (key) S.last = key; S.pend += n; if (label && (opt.names || n >= 700)) pop(label);
}
export function bank(clean, heavy) {
  const S = G.S; if (S.pend > 0) {
    const got = Math.round(S.pend * S.mult * S.swell * S.perk.points * S.pts * (1 + .5 * S.tide) * (clean ? 1.25 : 1)); S.score += got; S.stats.bank = Math.max(S.stats.bank, got);
    if (S.chain > 0 || got > 600) { pop((clean ? 'Clean landing  +' : heavy ? 'Heavy landing  +' : 'Banked  +') + got.toLocaleString('en'), 1); fx.bank(); }
  } S.pend = 0; S.mult = 1; S.last = '';
}
export const rank = S => S.mult >= 9 ? 5 : S.mult >= 6.5 ? 4 : S.mult >= 4.2 ? 3 : S.mult >= 2.4 ? 2 : S.pend > 0 ? 1 : 0;
function lose(k) { const S = G.S, l = Math.round(S.pend * S.mult * k); if (l > 100) pop('Lost ' + l.toLocaleString('en'), 1); S.pend *= 1 - k; S.mult = Math.max(1, S.mult * (1 - k)); if (k === 1) S.last = ''; }

// ---------- breath ----------
function breath() { const S = G.S; S.hp--; S.cleanRow = 0; if (S.stage < 3) S.stats.hurtBefore++; S.flash = .25; ui.hurt(); if (S.hp <= 0) { S.over = 'drown'; return true; } }
export function hurt() { // a beak got through
  const S = G.S; if (S.safe > 0 || S.mode === 'wipe' || S.final) return; fx.hurt(); S.shake = 1; S.safe = 1.7; S.stop = .09; lose(.5); parts.burst(S.pos, 12, 15, 1.6, .5, 3, V(0, 6, -S.fz)); hero.play('stumble');
  if (S.mode === 'air') { S.vy = Math.min(S.vy, -9); S.arm = 0; } else { S.stum = .7; S.vs *= .6; S.fz *= .72; }
  if (breath()) wipe('drown');
}
export function wipe(why) {
  const S = G.S; if (S.safe > 0 && why !== 'land' && why !== 'drown') return; if (S.mode === 'wipe') return;
  S.mode = 'wipe'; S.wipeT = 0; S.target = null; S.transfer = false; S.shake = 1; S.stum = 0; S.chain = 0; fx.wipe(); parts.burst(S.pos, 90, 24, 2, 1.3, 0, V(0, 14, -S.fz * .5)); lose(1); S.charge = S.prime = 0; if (why !== 'drown') breath();
  shout(S.over ? 'Drowned' : 'Wipeout', { land: 'Let go of the keys earlier to level out', boat: 'Cut the boats before you reach them', gust: 'Get off the red stripe', close: 'The wave closed on you', drown: '' }[why]);
}
// a breath takes time to come back, longer on every tide. Slaying something big always gives one.
export function heal(n = 1, sure) { const S = G.S; if (S.hp < S.maxHp && (sure || S.time > S.healAt)) { S.healAt = S.time + T.rest[Math.min(4, S.tide)]; S.hp = Math.min(S.maxHp, S.hp + n); pop('Second wind', 1); fx.bank(); } }

// ---------- waves worth jumping to ----------
export const canTransfer = () => { const S = G.S; return !takoBusy() && W.left.rise > .92 && !W.left.sink && (S.stage < 3 || !!S.B) && !S.final; };
const BOONS = {
  tower: p => p.launch = 1.2, iron: p => p.arm = 2, hungry: p => { p.window = 1.3; p.heal = 2; }, gold: p => p.points = 1.5,
  tube: p => p.tube = true, powder: p => p.blast = 2, shrine: p => p.gate = 3
};
export function takeBoon(k) { const S = G.S; if (!k?.keep || S.boons.includes(k.id)) return; S.boons.push(k.id); BOONS[k.id](S.perk); S.stats.boons = S.boons.length; fx.boon(); }
export function nextStage(forced) { // called at the moment the surfer touches the next wave
  const S = G.S, was = S.stage, k = W.left.kind; S.stage = Math.min(3, S.stage + 1); S.stats.stage = S.stage; S.stats.transfers++;
  if (!forced) { takeBoon(k); S.swell += .5; } const dx = crossOver(S.stage, S.boons);
  S.x += dx; S.pos.x += dx; camShift(dx); for (const b of [...birds, boss]) if (b.p) { b.p.x += dx; if (b.home) b.home.x += dx; if (b.from) b.from.x += dx; }
  for (const d of parts.d) d.p.x += dx; for (const s of strokes.l) s.m.position.x += dx; wake.h.length = 0; fish.shift(dx); shiftDebris(dx); whale.position.x += dx;
  clearProps(); S.runCool = 2.5; S.stageT = 0; S.energy = 1; S.band.on = 0;
  if (!forced) points(800, 'Wave to wave', 'transfer');
  if (was !== S.stage) { S.atkT = STAGES[S.stage].first; if (S.stage === 3) startBoss(); } if (S.stage !== 3 || was === 3) shout(k.name, forced ? 'Swept here. No power gained' : 'Kept: ' + k.keep.toLowerCase());
}
export function stageStep(dt) {
  const S = G.S, c = STAGES[S.stage], L = W.left; if (!takoBusy()) S.stageT += dt; // time waits for the octopus
  if (S.stage === 2 && !S.takoDone && S.stageT > 5 && S.mode === 'wave' && !S.run && G.mode === 'play') { S.takoDone = true; clearProps(); startTako(); }
  const late = S.stage < 3 ? S.stageT - c.len : -1;
  // a new wave rises, waits a while, and rolls past if it isn't taken
  if (!takoBusy()) L.age += dt; if (S.stage === 3 && !S.B) L.age = 0; const wait = S.stage === 3 ? 9 : S.stageT < 14 ? 7 : 2.5, up = clamp((L.age - wait) / 5, 0, 1);
  if (!L.sink) L.rise = .3 + .7 * up * up * (3 - 2 * up); S.omen = up > 0 && !L.sink && !S.final; S.omenLeft = clamp((wait + 21 - L.age) / 16, 0, 1);
  if (S.omenLeft <= 0 && late < 0 && !S.transfer && G.mode === 'play') L.sink = true;
  if (L.sink) { L.rise -= dt * .28; if (L.rise < .3) raiseNext(S.stage + 1, S.boons); }
  if (W.right) W.right.rise = Math.max(.25, W.right.rise - dt * .035);
  if (S.stage < 3 && G.mode === 'play') {
    S.energy = late > 0 ? Math.max(.62, 1 - late * .02) : 1;
    if (late > 0 && !S.warned) { S.warned = 1; shout('This wave is dying', 'Hold up at the lip to jump to the next one'); fx.warn(); }
    if (late > 24 && S.mode === 'wave') { S.safe = 0; S.warned = 0; wipe('close'); if (!S.over) nextStage(true); }
  } if (S.stageT < 1) S.warned = 0;
  palette(S.final === 'up' && S.airT > .8 ? SPACE : c, 1 - Math.exp(-(S.final === 'up' ? .8 : .9) * dt));
}

// ---------- shrine runs: a line of gates the board can really follow, lit by lanterns ----------
const GAP = 62, STEP = 10;
// smooth curve through the gate heights; u counts gates
function lineAt(l, u) { const i = clamp(Math.floor(u), 0, l.length - 2), t = clamp(u - i, 0, 1), p = k => l[clamp(k, 0, l.length - 1)], a = p(i - 1), b = p(i), c = p(i + 1), d = p(i + 2); return b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); }
export const runTarget = (ahead = 0) => { const r = G.S.run; return r ? lineAt(r.line, (r.z0 - (G.S.z - ahead)) / GAP) : null; };
// The water always has something on it. Sets take turns, never the same one twice running.
function nextSet() {
  const S = G.S, k = W.cur.kind, odds = { shrine: k.shrine ? 9 : 1.1, junk: 1, boats: S.time < 14 || S.B ? 0 : .8 * (k.boats ? 2.5 : 1) }; if (!k.shrine) odds[S.lastSet] = 0; if (!S.lastSet && !S.stage) odds.shrine = odds.boats = 0; // the first thing in the water is always something to smash
  let x = Math.random() * (odds.shrine + odds.junk + odds.boats), set = 'shrine'; for (const o in odds) if ((x -= odds[o]) <= 0) { set = o; break; } S.lastSet = set;
  if (set === 'shrine') return startRun(); const z = S.z - 62, p0 = clamp(S.phi, .1, .7);
  if (set === 'junk') { const free = flotsam.filter(o => !o.on), n = Math.min(free.length, 8 + S.stage), amp = rnd(.10, .2), off = rnd(0, 6); for (let i = 0; i < n; i++) { free.sort(() => Math.random() - .5); const o = free.pop(); place(o, clamp(p0 + Math.sin(off + i * .55) * amp - Math.sin(off) * amp, -.1, 1.15), z - i * 15); } S.runCool = n * 15 / 55 + rnd(1.5, 3); }
  else { const free = boats.filter(b => !b.on), n = Math.min(free.length, k.boats ? 4 : 2 + Math.floor(rnd(0, 2))); for (let i = 0; i < n; i++) place(free[i], clamp(p0 + (i ? rnd(-.4, .4) : 0), .05, 1), z - 20 - i * 50); S.runCool = n * 1.1 + rnd(2, 3.5); }
}
function startRun() {
  const S = G.S; let l = pick(LINES); for (let i = 0; i < 6 && Math.abs(l[0] - S.phi) > .35; i++) l = pick(LINES);
  const z0 = S.z - 95; S.run = { line: l, z0, got: 0, passed: 0, streak: 0, end: z0 - (l.length - 1) * GAP }; gates.forEach((g, i) => { g.on = i < l.length; g.hit = false; g.phi = l[i]; g.z = z0 - i * GAP; g.g.visible = g.on; g.glow = 0; });
  lanterns.lay(Array.from({ length: Math.floor((l.length - 1) * GAP / STEP) }, (_, i) => ({ z: z0 - (i + .5) * STEP, phi: lineAt(l, (i + .5) * STEP / GAP) })).filter((_, i) => i % 5 !== 4));
  for (const b of boats) if (b.on && b.z < S.z && b.z > S.run.end - 60) { b.on = false; b.g.visible = false; }
}
function endRun() { const S = G.S; S.run = null; for (const g of gates) if (g.z > S.z) { g.on = false; g.g.visible = false; } S.runCool = W.cur.kind.shrine ? 2 : rnd(2, 4); }
export function clearProps() { const S = G.S; S.run = null; lanterns.clear(); for (const o of [...gates, ...boats, ...flotsam]) { o.on = false; o.g.visible = false; } }
function runStep(dt) {
  const S = G.S, r = S.run;
  if (!r) { if (S.mode === 'wave' && S.stum <= 0 && !S.final && !takoBusy() && !(S.B && (S.band.on || S.B.st === 'strike')) && (S.runCool -= dt) <= 0 && S.phi < .9) nextSet(); }
  else {
    if (S.mode === 'wave') { // a light current runs along the line, so holding it feels like a groove. Steering away breaks it.
      const want = runTarget(), d = want - S.phi, m = Math.abs(d) * arcLen(S.phi, S.z); if (S.z < r.z0 + 45 && m < 18 && !(G.I.x && Math.sign(-G.I.x) !== Math.sign(d) && m > 9)) { S.phi += clamp(d * 3.6, -.75, .75) * dt; S.th += clamp(Math.atan2((runTarget(8) - want) * arcLen(S.phi, S.z), 8) - S.th, -1, 1) * 2.6 * dt; }
    }
    const n = lanterns.take(S.pos, S.mode === 'wave' ? 4.6 : 0); if (n) { r.got += n; S.stats.lanterns += n; S.pend += 15 * n * S.perk.gate; S.bankT = 0; fx.lantern(r.got); parts.burst(S.pos.clone().add(V(0, 2, 0)), 3, 9, .7, .4, 4, V(0, 5, -S.fz * .9)); }
    if (S.mode === 'air' && !S.small && S.z > r.end + 20 || S.mode === 'wipe') endRun(); else if (S.z < r.end - 30) endRun();
  }
  lanterns.update(S.time, pulse());
}
function gate(o, ds) {
  const S = G.S, r = S.run; if (!r) return; if (ds > 9) { r.streak = 0; return; }
  r.passed++; r.streak++; S.stats.gates++; o.glow = 1; S.bankT = 0; const last = r.passed && o.z === r.end, v = Math.hypot(S.vs, S.fz), k = Math.min(T.maxV, v + 4.5) / v; S.vs *= k; S.fz *= k; fill(.012); grit(.6); points((90 + r.streak * 60) * S.perk.gate, r.streak > 1 ? 'Gate ' + r.streak : 'Gate', ''); fx.gate(r.streak); hero.play('salute'); S.compV += 3;
  parts.burst(S.pos.clone().add(V(0, 4, 0)), 10, 16, .9, .5, 4, V(0, 4, -S.fz));
  if (last && r.passed >= r.line.length - 1) { const all = r.passed === r.line.length; S.stats.shrines++; points((all ? 1500 : 700) * S.perk.gate, all ? 'Shrine run, perfect' : 'Shrine run', ''); S.prime = 1; S.primeT = 1.6; S.vs = Math.max(S.vs, 34); S.shrineAir = all ? 16 : 9; fx.bank(); if (all && S.hp < S.maxHp) heal(); }
}

// ---------- breaking things ----------
export function smashJunk(o) {
  const S = G.S; fill(.008); grit(.34); o.on = false; S.smash = S.time - S.smashT < 1.6 ? S.smash + 1 : 1; S.smashT = S.time; S.stats.smashed++; if (S.smash > 5) snap('junk', S.smash, .08); S.bankT = 0;
  breakUp(o.g, splinter(.5), V(rnd(-3, 3), rnd(9, 15), -S.fz * .92), { push: 8, flesh: o.kind === 'melon' ? 'fish' : 'wood', life: 1.7, spin: 9, at: o.g.position.clone() }); o.g.visible = false;
  points(60 * Math.min(S.smash, 8), S.smash > 2 ? 'Smash × ' + S.smash : '', ''); fx.wood(S.smash); S.shake = Math.max(S.shake, .3); S.compV -= 3; const v = Math.hypot(S.vs, S.fz), k = Math.min(T.maxV, v + 1.6) / v; S.vs *= k; S.fz *= k; parts.burst(o.g.position, 6, 12, .8, .5, 0, V(0, 9, -S.fz * .8));
}
export function smashBoat(o, how, dir = 'side') {
  const S = G.S; o.on = false; S.stats.boats++; grit(1.2); snap(how === 'land' ? 'deck' : 'boat', 1, .25); S.bankT = 0; const at = o.g.position.clone(), carry = V(0, 0, -S.fz * .75);
  for (const c of o.g.userData.crew) { breakUp(c.r, [], V(rnd(-12, 12), rnd(16, 28), -S.fz * rnd(.7, 1.05)), { flesh: 'fish', life: 2.4, spin: 9 }); c.r.visible = false; }
  breakUp(o.g, how === 'cut' ? [...bladePlanes(dir, 2), [V(.1, 0, 1).normalize(), rnd(-2, 2)]] : splinter(2), carry.clone().add(V(0, 13, 0)), { push: 11, flesh: 'wood', life: 2.8, spin: 3.5, at }); for (const c of o.g.userData.crew) c.r.visible = true; o.g.visible = false;
  points(how === 'land' ? 1200 : 600, how === 'land' ? 'Landed on a boat' : 'Boat cleaver', 'boat'); fx.wreck(); S.shake = .9; S.stop = .07; S.ts = Math.min(S.ts, .55); parts.burst(at, 40, 22, 2, 1, 0, V(0, 14, -S.fz * .8));
}
// a swing on the water breaks whatever is just ahead
export function smashNear(dir) { const S = G.S, reach = (o, r) => { const dz = S.z - o.z; return dz > -5 && dz < 24 && Math.abs(o.phi - S.phi) * arcLen(S.phi, S.z) < r; }; for (const o of boats) if (o.on && reach(o, 7.5)) smashBoat(o, 'cut', dir); for (const o of flotsam) if (o.on && reach(o, 6) && S.z - o.z < 12) smashJunk(o); }
export function landOn() { const S = G.S; for (const o of boats) if (o.on && Math.abs(S.z - o.z) < 12 && Math.abs(o.phi - S.phi) * arcLen(S.phi, S.z) < 7) { smashBoat(o, 'land'); S.fz = Math.min(T.maxV, S.fz + 8); } }

// ---------- gates, boats, and life in the water ----------
const place = (o, phi, z) => { o.on = true; o.phi = phi; o.z = z; o.hit = false; o.g.visible = true; }, _t = V(), _n = V();
export function moveProps(dt) {
  const S = G.S; runStep(dt);
  for (const o of [...gates, ...boats]) if (o.on) {
    const boat = boats.includes(o); if (boat) o.z -= 9 * dt; surf(o.phi, o.z, o.g.position); frame(o.phi, o.z, _t, _n); o.g.quaternion.copy(orient(V(0, 0, -1), _n));
    if (boat) { o.g.rotateX(Math.sin(S.time * 1.6 + o.phi * 9) * .12); o.g.rotateZ(Math.sin(S.time * 1.1 + o.phi * 5) * .09); o.g.scale.setScalar(1.25); o.g.userData.row(beat.pos * Math.PI + o.phi); }
    else { o.glow = Math.max(0, (o.glow || 0) - dt * 2.2); o.g.scale.setScalar(1.45 * (1 + .05 * pulse() + .12 * Math.sin(o.glow * Math.PI))); o.g.rotateZ(Math.sin(S.time * 1.3 + o.z) * .025); }
    const ds = Math.abs(o.phi - S.phi) * arcLen(S.phi, S.z), dz = S.z - o.z;
    if (S.mode === 'wave' && !o.hit) {
      if (boat) { if (Math.abs(dz) < 7 && ds < 2.9) { o.hit = true; wipe('boat'); } else if (dz < -7 && dz > -14) { o.hit = true; if (ds < 7) { points(200, 'Close shave', 'shave'); fx.slash(); } } }
      else if (dz < 0 && dz > -12) { o.hit = true; gate(o, ds); }
    }
    if (dz < -60) { o.on = false; o.g.visible = false; }
  }
  // the same gentle current that runs through the gates also runs through flotsam
  if (S.mode === 'wave' && !S.run) { let j = null; for (const o of flotsam) if (o.on && S.z - o.z > 2 && S.z - o.z < 40 && (!j || o.z > j.z)) j = o; if (j) { const d = j.phi - S.phi, m = Math.abs(d) * arcLen(S.phi, S.z); if (m < 13 && !(G.I.x && Math.sign(-G.I.x) !== Math.sign(d) && m > 6)) { S.phi += clamp(d * 3, -.6, .6) * dt; S.th += clamp(Math.atan2(d * arcLen(S.phi, S.z), 26) - S.th, -1, 1) * 1.8 * dt; } } }
  for (const o of flotsam) if (o.on) {
    surf(o.phi, o.z, o.g.position); frame(o.phi, o.z, _t, _n); o.g.quaternion.copy(orient(V(0, 0, -1), _n)); o.g.rotateX(Math.sin(S.time * 2 + o.z) * .2); o.g.rotateZ(Math.sin(S.time * 1.7 + o.z * 2) * .2); const dz = S.z - o.z; if (S.mode === 'wave' && dz > 0 && dz < 34) o.phi += clamp((S.phi - o.phi) * 1.6, -.22, .22) * dt; // the wake draws things in
    if (S.mode === 'wave' && Math.abs(dz) < 3.4 && Math.abs(o.phi - S.phi) * arcLen(S.phi, S.z) < 5.2) smashJunk(o); else if (dz < -50) { o.on = false; o.g.visible = false; }
  }
  // fish leap off the face ahead; now and then something much larger does
  if ((S.fishT -= dt) < 0) { S.fishT = rnd(5, 10); fish.leap(S.z - rnd(55, 90), rnd(.35, .8), S.fz); fx.dive(); } fish.update(dt, (p) => { parts.burst(p, 5, 8, .8, .5, 0, V(0, 6, -20)); });
  if ((S.whaleT -= dt) < 0 && !S.final && !S.B) { S.whaleT = rnd(26, 40); whale.userData.t = 0; whale.userData.z = S.z - 165; whale.visible = true; }
  if (whale.visible) { const u = whale.userData, was = u.t; u.t += dt; const T0 = 4.6, q = u.t / T0; u.z -= S.fz * .8 * dt; whale.position.set(W.cur.ox + W.cur.a * 2.1 + q * 14, -38 + 84 * Math.sin(Math.min(1, q) * Math.PI), u.z); whale.rotation.set(.95 - q * 2.1, .5, q * 1.1); u.tail.rotation.x = Math.sin(u.t * 3) * .35;
    if (was < .75 && u.t >= .75 || was < 3.7 && u.t >= 3.7) { fx.whale(); const p = whale.position.clone(); p.y = 1; parts.burst(p, 70, 30, 6, 1.7, 0, V(0, 24, -S.fz * .8)); } if (q > 1) whale.visible = false; }
  // the lip sheds water all the time
  if ((S.lipSpray -= dt) < 0) { S.lipSpray = .035; const z = S.z - rnd(14, 190), p = lipPhi(z), w = W.cur, b = heightAt(z); _t.set(w.ox - w.a * Math.sin(p), b * (1 - Math.cos(p)), z); parts.add(_t, V(rnd(2, 11), rnd(-2, 7), -S.fz * .15), rnd(.4, 1.7), rnd(.9, 1.7), 0, 22); }
}
