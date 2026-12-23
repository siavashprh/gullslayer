// The beat. In the air, gulls arrive as notes of a phrase locked to the music:
// a blue ring is a cut, a red ring is a deflect, and both are judged by timing.
import { T, STAGES } from './config.js';
import { G, V, clamp, rnd, pick } from './state.js';
import { W, heightAt } from './wave.js';
import { hero, parts, strokes, birds, boss, kois } from './world.js';
import { snap } from './album.js';
import { breakUp } from './destruct.js';
import { points, pop, hurt, heal } from './rules.js';
import { kill, blast, live } from './combat.js';
import { bossCut, bossOpen, bossDeflect } from './boss.js';
import { surfaceY } from './physics.js';
import { opt, DEFLECT } from './settings.js';
import { fx, beatNow, tempo } from './audio.js';
import { ui } from './hud.js';
import { rumble } from './input.js';
import { burst } from './marks.js';
import { fill } from './ink.js';

// ---------- the clock ----------
export const beat = { pos: 0, spb: .577 }; // position in quarter notes, as the player hears it
export function beatStep(real) {
  const S = G.S; beat.spb = 60 / tempo(STAGES[S.stage].mus); const was = Math.floor(beat.pos); beat.pos += real / beat.spb;
  if (S.ph && Math.floor(beat.pos) > was) fx.tick();
}
// once a frame, before it is simulated: line the clock up with the music. Small errors are eased out, big ones (a stutter) are jumped.
export function beatLock(raw, ahead) { const a = beatNow(); if (a == null) return; const d = a - (beat.pos + ahead / beat.spb); beat.pos += Math.abs(d) > .09 ? d : d * Math.min(1, raw * 9); }
// 1 on the beat, falling away after it: everything in the sea nods to this
export const pulse = (div = 1) => { const f = beat.pos * div; return Math.exp(-5 * (f - Math.floor(f))); };
export const nextNote = () => { const n = G.S.ph?.notes[0]; return n ? { side: n.boss ? 1 : Math.sign(n.at.x), dir: n.dir, red: n.red, left: left(n) } : null; };
export const untilBeat = min => (Math.ceil(beat.pos + min / beat.spb) - beat.pos) * beat.spb; // seconds to the first beat at least min away

// ---------- the phrase ----------
const windows = () => { const S = G.S, k = DEFLECT[opt.deflect] * S.perk.window * S.tight * (S.stats.notes < 5 ? 1.35 : 1); return { perfect: .055 * k, good: .11 * k, clip: Math.min(.2, .165 * k) }; };
const LIFT = [6, 5, 3, 1, -1, -3, -4, -6]; // the first cuts throw you up, the last ones let you down
export function startPhrase() { const S = G.S; S.ph = { notes: [], next: Math.ceil(beat.pos + .7 / beat.spb), pat: [], hits: 0, perfect: 0, miss: 0 }; for (const b of birds) if (b.alive && (b.st === 'tell' || b.st === 'dive')) { b.st = 'fly'; b.home = { x: b.p.x, y: b.p.y + 12, rz: 40 }; } feed(); }
export function endPhrase(quiet) {
  const S = G.S, p = S.ph; if (!p) return; if (p.hold) letGo(p, true); S.ph = null; for (const n of p.notes) release(n); if (!quiet && p.hits >= 4 && S.mode === 'air') hero.play('flick', .32);
  if (!quiet && p.hits >= 5 && !p.miss) { snap('phrase', p.hits, 0); const all = p.perfect === p.hits; points(all ? 2500 : 900, all ? 'Perfect phrase' : 'Full phrase', ''); if (all) { S.stats.phrases++; heal(); } }
}
function release(n) { const b = n.b; if (n.hold) { b.alive = false; b.st = 'gone'; b.g.visible = false; return; } if (!n.boss && b.st === 'note') { b.st = 'fly'; b.t = 0; b.home = { x: b.p.x + rnd(-15, 15), y: b.p.y + 14, rz: 50 }; } }
function feed() {
  const S = G.S, p = S.ph, s = S.stage;
  while (p.notes.length < Math.min(3, Math.ceil(S.arm))) {
    const big = bossOpen(), stun = big && S.B.st === 'stun'; let b = boss;
    // now and then a carp streamer: a long note, held
    const koi = !big && s >= 1 && p.hits + p.notes.length > 1 && Math.random() < .13 && Math.ceil(S.arm) - p.notes.length > 1 && kois.find(k => !k.alive);
    if (koi) { b = koi; b.alive = true; b.st = 'note'; b.g.visible = true; b.grow = 0; b.p.copy(S.pos).add(V(rnd(-20, 20), 34, -170)); } else if (!big) { b = birds.filter(b => live(b) && b.st === 'fly').sort((a, b) => a.p.distanceToSquared(S.pos) - b.p.distanceToSquared(S.pos))[0] || birds.find(b => !b.alive); if (!b) return; if (!b.alive) S.spawn(b); b.st = 'note'; b.t = 0; if (b.type === 'bomber' && s < 1) b.set('gull'); }
    p.side = -(p.side || pick([-1, 1])); const at = V(p.side * rnd(5.2, 7.6), rnd(3.4, 7.2), -3), first = !p.hits && !p.notes.length;
    const redOdds = first || stun ? 0 : big ? [0, .34, .24, .14][S.B.life] : (s ? .1 + .05 * s : S.stats.notes > 10 ? .1 : 0) * (W.cur.kind.atk ? 2.2 : 1) * (S.tide > 3 ? 1.8 : 1), red = !koi && b.type !== 'gold' && b.type !== 'bomber' && Math.random() < redOdds;
    const dir = red || stun || koi ? null : big ? pick(['side', 'up', 'down']) : b.type === 'armor' ? 'down' : s && Math.random() < .3 ? pick(['up', 'down']) : null;
    const n = { beat: p.next, hold: koi ? pick([1.5, 2]) : 0, b, boss: big, red, dir, at, v: koi ? V(p.side * .95, .22, -.55).normalize() : V(p.side * rnd(.1, .4), rnd(.05, .3), -1).normalize() }; if (!big) { b.n = n; b.from = b.p.clone().sub(S.pos); b.born = left(n); } p.notes.push(n);
    if (koi) p.next += n.hold; if (!p.pat.length) p.pat = G.rookie && S.stats.notes < 4 ? [2, 2, 2] : [...pick(T.patterns[Math.min(s + (S.tide > 0 ? 1 : 0), 3)])]; p.next += p.pat.shift();
  }
}
export const left = n => (n.beat - beat.pos) * beat.spb;
// where a gull sits: it closes on the surfer as its beat comes, whatever else is going on
export function notePlace(b, out) {
  const S = G.S, r = left(b.n), d = b.n.hold && r < 0 ? Math.max(-15, r / (b.n.hold * beat.spb) * 14) : Math.max(-3, r * 21), lead = clamp((b.born - r) / .45, 0, 1), e = lead * lead * (3 - 2 * lead); out.copy(S.pos).add(b.n.at).addScaledVector(b.n.v, d); _p.copy(S.pos).add(b.from); return out.lerpVectors(_p, _o.copy(out), e);
}
const _p = V(), _o = V();
// every hit is also a foothold: he pushes off it, and a clean one earns the harder move
let mvN = 0; const FOOT = ['kickflip', 'step', 'vault', 'shove'];
function foothold(q, side, gap, boss) { const whole = hero.a?.root?.some(x => x); let name = q === 2 && !boss ? FOOT[mvN++ % FOOT.length] : 'stomp'; if (whole && name !== 'kickflip') name = 'stomp'; if (gap < .33 && name !== 'stomp') name = 'kickflip'; hero.move(name, side || 1, clamp(gap * .92, .28, .60)); }
export function phraseStep() {
  const S = G.S, p = S.ph; if (!p) return; if (S.mode !== 'air' || S.final === 'up') return endPhrase();
  if (p.hold) holdStep(p); if (!S.ph) return;
  for (const n of [...p.notes]) if (n.boss && !bossOpen() || !n.boss && n.b.st !== 'note') { p.notes.splice(p.notes.indexOf(n), 1); }
  while (p.notes[0] && left(p.notes[0]) < -(p.notes[0].red ? Math.min(.21, windows().clip * 1.3) : windows().clip)) missed(p.notes.shift()); if (!S.ph) return;
  if (p.hold) return; if (S.arm > 0) { if (p.next < beat.pos + .3 / beat.spb) p.next = Math.ceil(beat.pos + .45 / beat.spb); feed(); } else if (!p.notes.length) return endPhrase();
  // stop calling once the water is too close to answer
  const n = p.notes[0]; if (n) { const t = Math.max(0, left(n)), y = S.y + S.vy * t - T.airG * t * t / 2, x = S.transfer ? W.left : W.cur; if (y < (S.transfer ? x.b * .6 : surfaceY(S.x, S.z)) + 9 && S.vy < 4) endPhrase(); }
}

// ---------- judging ----------
// kind is 'cut' or 'parry'. Returns false if there was nothing to answer.
export function judge(kind, dir) {
  const S = G.S, p = S.ph, n = p?.notes[0]; if (p?.hold) return true; if (!n) return false; const w = windows(), err = -left(n) - opt.offset / 1000, a = Math.abs(err); if (n.red) { w.perfect *= 1.35; w.good *= 1.4; w.clip = Math.min(.21, w.clip * 1.3); }
  if (err < -w.clip) { if (left(n) > beat.spb * 1.4) return false; early(); return true; }
  if (a > w.clip) return false; p.notes.shift(); S.stats.notes++; const q = a <= w.perfect ? 2 : a <= w.good ? 1 : 0;
  if (n.red !== (kind === 'parry')) { if (n.red) { fx.clang(); ui.judge('Deflect the red ones', 'bad'); stumble(n, true, true); } else missed(n); return true; }
  if (n.hold) { p.hold = Object.assign(n, { q, end: n.beat + n.hold }); hero.play('thrust', 0, .2); fx.hit(S.chain, q); ui.judge('Hold', 'good'); burst(strikeAt(n), 1, false); return true; }
  const wrong = n.dir && kind === 'cut' && dir !== n.dir; answer(n, dir, wrong ? 0 : q, wrong ? (n.boss ? 'Blocked' : 'Wrong cut') : ['Clipped', 'Good', 'Perfect'][q], q || wrong ? '' : err < 0 ? 'early' : 'late'); return true;
}
// a held cut: ride along the streamer, and let go as the ring runs out
function holdStep(p) {
  const S = G.S, n = p.hold, togo = (n.end - beat.pos) * beat.spb, w = windows(); S.vy = Math.max(S.vy, T.airG * .02 + 1.5); S.punch = .05; G.slashQ = 0;
  const at = strikeAt(n); if (Math.random() < .7) { parts.burst(at, 2, 16, 1.3, .5, Math.random() < .5 ? 3 : 0, V(0, 5, -S.fz)); fx.rip(); } hero.g.position.y += Math.sin(performance.now() * .06) * .06;
  if (!G.hold) letGo(p, false, togo + opt.offset / 1000); else if (togo < -w.good) letGo(p, false, 0, true);
}
function letGo(p, cancel, togo = 0, late) {
  const S = G.S, n = p.hold, w = windows(), a = Math.abs(togo); p.hold = null; if (cancel) return release(n); const q = late ? 1 : a <= w.perfect * 1.3 ? n.q : a <= w.clip * 1.3 ? Math.min(n.q, 1) : 0;
  if (q) { breakUp(n.b.g, [[V(.08, 1, 0).applyQuaternion(n.b.g.quaternion).normalize(), 0]], V(0, 10, -S.fz * .8), { push: 9, flesh: 'paper', life: 2.6, spin: 2.2, at: n.b.p.clone() }); S.stats.koi++; snap('koi', q); } points(q ? 500 : 100, q ? 'Streamer split' : '', '');
  n.dir = null; n.hold = 0; n.koi = true; n.b.alive = false; n.b.st = 'gone'; n.b.g.visible = false; answer(n, 'up', q, q ? ['', 'Good', 'Perfect'][q] : 'Let go too soon', '');
}
function early() { const S = G.S; S.cool = .27; S.flow = 0; S.ph.miss++; S.arm = Math.max(.01, S.arm - .5); ui.judge('Too early', 'bad'); fx.dull(); }
function missed(n) { ui.judge('Missed', 'bad'); fx.dull(); stumble(n, n.red); }
function stumble(n, hit, slashed) { const S = G.S; S.flow = 0; if (S.ph) S.ph.miss++; release(n); S.arm = Math.max(0, S.arm - 1); if (hit) { if (S.tide < 2 && S.ph && !S.ph.let && !slashed && S.ph.miss < 3) { S.ph.let = true; S.vy = Math.max(S.vy, 9); S.shake = .7; ui.judge('Clipped you', 'bad'); hero.play('stumble'); return; } hurt(); endPhrase(); } } // the first one in a jump only shakes you, on the first two tides

function answer(n, dir, q, word, note) {
  const S = G.S, p = S.ph, b = n.b, at = b.p.clone(), k = S.chain; p.hits++; if (q === 2) p.perfect++; if (q) S.flow++; else { S.flow = 0; p.miss++; } S.stats.flow = Math.max(S.stats.flow, S.flow); S.stats.perfects += q === 2 ? 1 : 0; S.seen.slash = 1; S.chain++; S.stats.chain = Math.max(S.stats.chain, S.chain);
  burst(strikeAt(n), q, n.red); ui.judge(word + (note ? ', ' + note : ''), ['bad', 'good', 'perfect'][q]); const worth = [.4, 1, 1.8][q] * (1 + Math.min(S.flow, 20) * .05); S.mult = Math.min(12, S.mult + [0, .3, .6][q]); rumble(q === 2 ? 70 : 35, .3 + .3 * q);
  // height: enough to reach the next beat, plus a little less lift each time
  const gap = Math.min(1.6, p.notes[0] ? left(p.notes[0]) : .55), // never plan a leap further than this
     spent = clamp(Math.round((S.armMax - Math.ceil(S.arm)) / S.armMax * 8), 0, 7); S.arm = Math.max(0, S.arm - [1.8, 1.25, 1][q]); const vy = T.airG * gap / 2 + LIFT[Math.max(0, spent)] + [-6, -1, 1][q]; S.vy = Math.max(vy, Math.min(S.vy, 30 - spent * 4));
  fill([0, .02, .042][q] + (n.red && q ? .015 : 0)); S.kick = (n.boss ? 1 : Math.sign(n.at.x)) * [.4, .8, 1.3][q]; if (q && S.flow % 10 === 0) { S.key = 1; fx.roll(); pop('Flow ' + S.flow, 1); }
  S.stop = [.015, .03, .055][q]; S.ts = Math.min(S.ts, [1, .9, .78][q]); S.shake = Math.max(S.shake, [.1, .22, .38][q]); S.punch = .16; if (q === 2) { S.flash = Math.max(S.flash, .1); fx.perfect(S.flow); }
  if (n.red) {
    S.stats.deflects++; S.seen.parry = 1; fx.parry(n.boss); hero.play('deflect'); parts.burst(at, 20, 28, .8, .4, 4, V(0, 3, -S.fz)); points(200 * worth, '', ''); if (n.boss) bossDeflect(q); else { kill(b, 'up', true); if (q === 2 && ++S.focus >= S.perk.heal) { S.focus = 0; heal(); } }
  } else if (n.boss) { hero.play(S.B.st === 'stun' ? 'thrust' : dir, 0, .24); S.x += (at.x - S.x) * .2; bossCut(dir, q, word === 'Blocked'); foothold(q, 1, gap, true); }
  else {
    hero.play(dir, 0, .24, Math.sign(n.at.x)); foothold(q, Math.sign(n.at.x), gap); S.x += (at.x - S.x) * .4; S.y += (at.y - 3 - S.y) * .3; strokes.add(at, dir, [5, 7, 10.5][q], -S.fz);
    if (n.koi) { fx.hit(k, q); fx.sheathe && q === 2 && fx.perfect(S.flow); }
    else if (!q && b.type === 'armor' && b.hp > 1) { b.hp = 1; b.helm.visible = false; fx.clang(); release(n); points(40, '', ''); }
    else { const type = b.type; kill(b, dir, false, k, q); points({ gull: 100, armor: 260, bomber: 220, gold: 900 }[type] * worth, type === 'gold' ? 'Golden gull' : type === 'armor' && q ? 'Helmet splitter' : '', ''); if (type === 'gold') { S.stats.gold++; snap('gold'); S.arm = Math.min(S.armMax, S.arm + 2); heal(); } if (type === 'bomber') { S.vy = S.perk.blast > 1 ? 34 : 24; blast(at); } }
  }
  if (S.chain >= 13) S.arm = 0; // every phrase ends
  if (S.arm <= 0) pop('Arms spent. Land it', 1);
}
// where the marker stands. The boss is its own marker.
const strikeAt = n => n.boss ? n.b.p.clone().add(V(0, 0, 0)) : G.S.pos.clone().add(n.at);
export const noteRings = () => G.S.ph?.hold ? [{ p: strikeAt(G.S.ph.hold), left: (G.S.ph.hold.end - beat.pos) * beat.spb, note: true, first: true, holding: clamp((beat.pos - G.S.ph.hold.beat) / G.S.ph.hold.hold, 0, 1) }, ...later()] : later();
const later = () => (G.S.ph?.notes || []).map((n, i) => ({ p: strikeAt(n), left: left(n) + opt.offset / 1000, note: true, hold: n.hold, red: n.red, big: n.boss, arrow: n.dir, first: !i && !G.S.ph.hold }));
