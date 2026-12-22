// Sword, deflects, and the gulls.
import { T, STAGES } from './config.js';
import { G, V, clamp, rnd, pick } from './state.js';
import { W, arcLen, heightAt } from './wave.js';
import { hero, parts, strokes, birds, boss } from './world.js';
import { points, pop, hurt, heal } from './rules.js';
import { bossCut, bossOpen } from './boss.js';
import { fx } from './audio.js';
import { opt, DEFLECT } from './settings.js';

const NAMES = { side: ['Wheel cut', 'Reed cutter', 'Storm turn'], up: ['Rising cut', 'Heron climbs'], down: ['Falling cut', 'Waterfall'] };
const live = b => b.alive && b.st !== 'fall';

// how long a deflect stays live; more forgiving until the player has landed three
export const deflectWindow = S => (T.window + (S.stats.deflects < 3 ? .06 : 0)) * S.perk.window * DEFLECT[opt.deflect];

// ---------- the sword ----------
export function swordStep(real, dt) {
  const { S, I } = G; S.cool -= real; S.parryT -= dt; S.parryAge += dt; S.parryCool -= dt;
  if (G.parryQ > 0 && S.parryCool <= 0 && S.mode !== 'wipe' && S.stum <= 0) { // tapping again and again shrinks the window
    G.parryQ = 0; S.parryT = S.parryAge < .5 ? T.windowMash : deflectWindow(S); S.parryAge = 0; S.parryCool = .13; hero.play('parry'); fx.guard();
  }
  G.parryQ -= real;
  if (G.slashQ > 0 && S.cool <= 0 && !S.lunge && S.mode !== 'wipe' && S.stum <= 0 && S.final !== 'up') {
    G.slashQ = 0; const dir = I.y > .3 ? 'up' : I.y < -.3 ? 'down' : 'side', t = S.target; S.cool = .2; fx.slash();
    if (t && S.mode === 'air') { const kill = t === boss ? S.B.st === 'stun' : t.st === 'stun'; hero.play(kill ? 'thrust' : dir); S.lunge = { b: t, dir, t: 0, x: S.x, y: S.y, z: S.z, big: t === boss, done: () => t === boss ? bossCut(dir) : cut(t, dir) }; }
    else { hero.play(dir); if (S.mode === 'wave') { const b = birds.filter(b => live(b) && b.st !== 'dive' && b.p.distanceTo(S.pos) < (b.st === 'stun' ? 19 : 9))[0]; if (b) cut(b, dir, true); } }
  }
  G.slashQ -= real;
}
export function spend(dir) { // repeating a cut is slow and tiring
  const S = G.S, same = dir === S.lastCut, n = Math.min(T.arm + S.perk.arm - Math.ceil(S.arm), T.bounce.length - 1); S.arm = Math.max(0, S.arm - (same ? 2 : 1)); S.lastCut = dir;
  S.vy = Math.max(T.bounce[Math.max(0, n)] * (same ? .72 : 1) * (dir === 'up' ? 1.12 : dir === 'down' ? .85 : 1), Math.min(S.vy, 26 - n * 2)); S.chain++; S.stats.chain = Math.max(S.stats.chain, S.chain); if (S.arm <= 0) pop('Arms spent. Land it', 1); return same;
}
export function impact(p, dir, size) { const S = G.S; S.stop = size > 10 ? .085 : .06; S.ts = .38; S.shake = Math.max(S.shake, .35); strokes.add(p, dir, size, -S.fz); }

function cut(b, dir, low) {
  const S = G.S, p = b.p, type = b.type; if (!live(b)) return; S.seen.slash = 1; impact(p, dir, 8);
  if (b.st === 'stun') { // counter after a deflect: free, and it feeds your breath
    kill(b, dir); S.stats.counters++; points(420, 'Counter', 'counter'); S.seen.counter = 1; if (++S.focus >= S.perk.heal) { S.focus = 0; heal(); }
    if (!low) { S.vy = Math.max(S.vy, 24); S.arm = Math.min(T.arm + S.perk.arm, S.arm + 2); S.chain++; S.stats.chain = Math.max(S.stats.chain, S.chain); } return;
  }
  if (type === 'armor' && dir !== 'down' && b.hp > 1) { b.hp = 1; b.helm.visible = false; fx.clang(); points(60, 'Helmet off', 'helm'); if (!low) spend(dir); parts.burst(p, 8, 16, 1.2, .6, 4, V(0, 6, -S.fz)); return; }
  kill(b, dir); if (low) points(120, 'Low cut', 'low'); else {
    const same = spend(dir), pts = { gull: 100, armor: 260, bomber: 220, gold: 900 }[type]; points(pts, type === 'gold' ? 'Golden gull' : type === 'armor' ? 'Helmet splitter' : same ? '' : pick(NAMES[dir]), type === 'gull' ? dir : type);
  }
  if (type === 'gold') { S.stats.gold++; S.arm = Math.min(T.arm + S.perk.arm, S.arm + 4); S.mult = Math.min(12, S.mult + 1.5); heal(); }
  if (type === 'bomber') { fx.boom(); if (!low) S.vy = S.perk.blast > 1 ? 42 : 30; S.shake = 1; S.flash = .5; parts.burst(p, 26, 30, 4, .7, 3, V(0, 0, -S.fz)); parts.burst(p, 20, 26, 3, .8, 2, V(0, 0, -S.fz)); const n = birds.filter(o => live(o) && o.p.distanceTo(p) < 27 * S.perk.blast).map(o => kill(o, 'side')).length; if (n) points(150 * n, n + ' caught in the blast', 'blast'); }
  if (!low) layFlock();
}
function kill(b, dir) {
  const S = G.S; b.st = 'fall'; b.t = 0; b.v = V(rnd(-8, 8), { up: 24, down: -34, side: 7 }[dir], -S.fz * .85 + rnd(-8, 8)); S.stats.gulls++; fx.hit(S.chain);
  parts.burst(b.p, 16, 17, 1.5, 1.1, 1, V(0, 4, -S.fz * .9), 5); parts.burst(b.p, 5, 11, 1.9, .4, b.type === 'gold' ? 4 : 2, V(0, 0, -S.fz));
}

// ---------- deflects ----------
// Settles one incoming hit. Returns 'deflect', 'miss' or 'hit'.
export function settle(from, big) {
  const S = G.S, moved = S.mode === 'wave' && Math.abs(S.phi - from) * arcLen(S.phi, S.z) > (big ? 11 : 7.5);
  if (S.parryT > 0) {
    S.parryT = 0; S.parryAge = 9; S.stats.deflects++; S.seen.parry = 1; S.stop = .075; S.ts = .45; S.shake = Math.max(S.shake, .45); fx.parry(big); hero.play('deflect');
    const p = S.pos.clone().add(V(0, 3.2, -2.5)); parts.burst(p, 22, 30, .8, .4, 4, V(0, 3, -S.fz)); parts.burst(p, 8, 18, .9, .35, 0, V(0, 3, -S.fz)); points(160, 'Deflect', ''); if (S.mode === 'air') { S.vy = Math.max(S.vy, 7); S.arm = Math.min(T.arm + S.perk.arm, S.arm + 1); } return 'deflect';
  }
  if (moved || S.lunge || S.safe > 0) { if (moved) points(120, 'Slipped it', 'slip'); return 'miss'; }
  hurt(); return 'hit';
}

// ---------- gulls ----------
export function layFlock() { // string gulls along the arc about to be flown
  const S = G.S; let t = .5, i = 0; const vy = Math.max(S.vy, 12), w = S.transfer ? W.left : W.cur;
  for (const b of birds.filter(b => live(b) && b.st === 'fly').sort((a, b) => a.p.distanceToSquared(S.pos) - b.p.distanceToSquared(S.pos))) {
    const x = S.x + (S.transfer ? S.vx * t * .5 : 0); b.home = { x: clamp(x + rnd(-9, 12), w.ox - w.a * 1.1, W.cur.ox + W.cur.a * .5), y: Math.max(heightAt(S.z) + 7, S.y + vy * t - T.airG * t * t / 2 + rnd(-2, 7)), rz: rnd(13, 23) + i * 2.5 }; t += .42; i++;
  }
}
function spawn(b) {
  const S = G.S, s = S.stage, K = W.cur.kind, r = Math.random(), pa = (s ? .2 : 0) * (K.armor || 1), pb = pa + (s ? .13 : 0) * (K.bomber || 1), t = r < pa ? 'armor' : r < pb ? 'bomber' : r > 1 - (.035 + s * .008) * (K.gold || 1) ? 'gold' : 'gull', a = W.cur.a, top = heightAt(S.z);
  b.set(t); b.hp = t === 'armor' ? 2 : 1; b.alive = true; b.st = 'fly'; b.t = 0; b.g.visible = true; b.g.scale.setScalar(t === 'gold' ? 1.35 : 1.75); b.p ||= V();
  if (S.mode === 'air') { const k = rnd(.5, 1.6); b.home = { x: clamp(S.x + rnd(-11, 14), -a * 1.1, a * .5), y: Math.max(top + 6, S.y + S.vy * k - T.airG * k * k / 2 + rnd(-2, 9)), rz: rnd(15, 30) }; }
  else b.home = { x: rnd(-a * 1.1, a * .4), y: top + rnd(9, 45), rz: rnd(45, 120) };
  b.p.set(b.home.x + rnd(-40, 40), b.home.y + rnd(20, 45), S.z - rnd(110, 190));
}
export function moveBirds(dt) {
  const S = G.S, cap = S.final ? 0 : S.B ? 5 : Math.round(STAGES[S.stage].cap * (W.cur.kind.cap || 1)); director(dt);
  birds.forEach((b, i) => {
    if (!b.alive) { b.wait = (b.wait ?? 0) - dt; if (i < cap && b.wait <= 0) spawn(b); return; }
    b.t += dt; const p = b.p, ox = p.x, oy = p.y, top = heightAt(S.z); let rate = 9 + (i % 4), amp = .62, fold = 0, rear = 0;
    if (b.st === 'fall') { b.v.y -= 34 * dt; p.addScaledVector(b.v, dt); b.g.rotation.x += 9 * dt; b.g.rotation.z += 13 * dt; if (b.t > 1.3) { b.alive = false; b.g.visible = false; b.wait = S.mode === 'air' ? .25 : rnd(.4, 2); } b.g.position.copy(p); return; }
    if (b.st === 'fly') {
      const h = b.home, k = 1 - Math.exp(-(S.mode === 'air' ? 3.4 : 1.1) * dt), w = S.time * 1.7 + b.ph;
      p.z -= S.fz * dt; p.z += (S.z - h.rz - p.z) * k; p.x += (h.x + Math.sin(w) * 2.5 - p.x) * k; p.y += (h.y + Math.cos(w * 1.3) * 1.5 - p.y) * k;
      if (S.mode !== 'air') { h.y += (top + 10 + (i % 6) * 7 - h.y) * dt * .5; h.rz += (45 + i * 7 - h.rz) * dt * .6; }
      if (S.final) h.y += 60 * dt;
    } else if (b.st === 'tell') { // rears up where it can be seen, holds, then commits
      const k = 1 - Math.exp(-6 * dt); p.z -= S.fz * dt; p.x += (S.pos.x + b.side * 9 - p.x) * k; p.y += (S.pos.y + 11 - p.y) * k; p.z += (S.z - 27 - p.z) * k; rear = Math.min(1, b.t * 3); rate = 19; amp = .8;
      if (b.t > b.dur) { b.st = 'dive'; b.t = 0; b.from = p.clone().sub(V(0, 0, S.z)); b.phi0 = S.phi; fx.swoop(); }
    } else if (b.st === 'dive') {
      const k = Math.min(1, b.t / T.dive), e = k * k; p.set(b.from.x + (S.pos.x - b.from.x) * e, b.from.y + (S.pos.y + 2.4 - b.from.y) * e + Math.sin(k * Math.PI) * 2, S.z + b.from.z * (1 - e) - 2 * e); fold = 1; amp = .06;
      if (k >= 1) { const r = settle(b.phi0); if (r === 'deflect') { b.st = 'stun'; b.t = 0; } else { b.st = 'fly'; b.home = { x: S.pos.x + b.side * 20, y: S.pos.y + 30, rz: 55 }; } }
    } else if (b.st === 'stun') { const k = 1 - Math.exp(-7 * dt); p.z -= S.fz * dt; p.x += (S.pos.x + b.side * 1.5 - p.x) * k; p.y += (S.pos.y + 4.5 - p.y) * k; p.z += (S.z - 12 - p.z) * k; rear = .8; rate = 26; amp = .25; if (b.t > 2.3) { b.st = 'fly'; b.home = { x: S.pos.x, y: S.pos.y + 25, rz: 50 }; } }
    b.pose(dt, fold, rear); b.flap(S.time, rate, amp, b.st === 'fly'); b.watch(dt, S.mode === 'wipe' ? null : S.pos); b.g.rotation.set(b.st === 'dive' ? -.75 : clamp((p.y - oy) / (dt || 1) * .02, -.5, .5), b.st === 'dive' || b.st === 'tell' ? Math.PI : 0, b.st === 'stun' ? Math.sin(S.time * 17) * .5 : clamp(-(p.x - ox) / (dt || 1) * .05, -.9, .9)); b.g.position.copy(p);
  });
  // who the sword reaches for
  S.target = null; const ready = S.mode === 'air' && !S.lunge && !S.small && S.final !== 'up';
  if (S.mode === 'wave') S.target = birds.find(b => b.st === 'stun' && live(b)) || null;
  else if (ready) {
    let best = T.reach; for (const b of birds) if (live(b) && b.st !== 'dive' && b.p.z < S.z + 5) { const d = b.p.distanceTo(S.pos) * (b.st === 'stun' ? .3 : 1); if (d < best && (S.arm > 0 || b.st === 'stun')) { best = d; S.target = b; } }
    if (bossOpen() && (S.arm > 0 || S.B.st === 'stun')) S.target = boss;
  }
}
// Decides who attacks, and when. Never crowds the player.
function director(dt) {
  const S = G.S, c = STAGES[S.stage]; if (G.mode === 'title' && S.time < 6 || S.final || S.mode === 'wipe' || S.transfer) return; S.atkT -= dt; if (S.atkT > 0 || S.safe > 0) return;
  const busy = birds.filter(b => b.alive && (b.st === 'tell' || b.st === 'dive')).length; if (busy || S.B && S.B.st !== 'stalk') { S.atkT = .4; return; }
  if (S.mode === 'air' && (S.small || S.airT < .5 || S.vy < -22)) return;
  const b = pick(birds.filter(b => live(b) && b.st === 'fly' && b.type !== 'gold')); if (!b) return; attack(b, 0); S.atkT = rnd(...c.atk) * (W.cur.kind.atk || 1) * S.gap;
  if (S.stage >= 2 && !S.B && Math.random() < .45) { const o = pick(birds.filter(o => o !== b && live(o) && o.st === 'fly' && o.type !== 'gold')); if (o) attack(o, .55); }
}
function attack(b, wait) { const S = G.S; b.st = 'tell'; b.t = 0; b.side = Math.random() < .5 ? -1 : 1; b.dur = T.tell - S.stage * .08 + wait; fx.tell(); S.seen.attack = 1; }
export const threats = () => birds.filter(b => b.alive && (b.st === 'tell' || b.st === 'dive')).map(b => ({ p: b.p, left: (b.st === 'tell' ? b.dur - b.t + T.dive : T.dive - b.t) }));
