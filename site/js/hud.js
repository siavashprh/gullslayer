// Everything drawn over the canvas.
import { T, STAGES, GOALS, SASHES, LOOKS, KINDS, TIDES } from './config.js';
import { opt, keyName } from './settings.js';
import { rumble } from './input.js';
import { Bird } from './actors.js';
import { G, V, clamp } from './state.js';
import { heightAt, W, surf } from './wave.js';
import { hero, birds, cam, view } from './world.js';
import { canTransfer } from './rules.js';
import { dressGuest, bump } from './room.js';
import { VIEWS, albumBind, albumCount, albumHTML, printSheet, printOf } from './album.js';
import { threats } from './combat.js';
import { bossThreat } from './boss.js';
import { noteRings } from './rhythm.js';
import { drawMarks } from './marks.js';
import { takoThreats, takoOpen, armSpot } from './tako.js';
const $ = id => document.getElementById(id), shown = {} , num = n => Math.round(n).toLocaleString('en');
const set = (id, t) => { if (shown[id] !== t) { shown[id] = t; $(id).textContent = t; } };
const _w = V(), show = (id, on) => { const k = id + '#'; if (shown[k] !== on) { shown[k] = on; $(id).hidden = !on; } };
const again = e => { e.className = ''; void e.offsetWidth; e.className = 'go'; };
const play = () => G.mode === 'play' || G.mode === 'over', now = () => G.clock;
// Two places can speak: the line under the surfer, and a title when a wave or boss changes.
let held = -9, title = null;
function say(html, k) { const e = $('say'); e.innerHTML = html; e.dataset.k = k; e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); }
export const ui = {
  pop(t, big) { if (!t || !play() || !big && (G.S.ph?.notes.length || now() < held)) return; if (big) held = now() + .8; say(t, big ? 'big' : 'note'); },
  shout(a, b) { if (play()) title = { a, b: b || '', t: now() }; },
  judge(t, k) { if (!play() || k !== 'perfect' && now() < held - .4) return; const f = G.S.flow; say(t + (k !== 'bad' && f > 4 && !G.S.sp ? `<small>${f}</small>` : ''), k); },
  hurt() { if (opt.flash) again($('ouch')); rumble(260, 1); }
};
const ARROW = { up: '↑', down: '↓', side: '↔' }, _p = V(), at = { x: 0, y: 0, half: 0 }, seen = {};
const recent = (id, v, s) => { if (shown['~' + id] !== v) { shown['~' + id] = v; seen[id] = now(); } return now() - seen[id] < s; };
const screen = p => { _p.copy(p).project(cam); return { x: (_p.x * .5 + .5) * view.w, y: (.5 - _p.y * .5) * view.h, behind: _p.z > 1 }; };

export function hudReset() { title = null; held = -9; at.x = 0; for (const k in seen) delete seen[k]; for (const k in shown) if (k[0] === '~') delete shown[k]; $('say').className = 'b pt'; $('shout').className = ''; }
export function hud() {
  if (G.mode !== 'play') { drawMarks([]); return; }
  const S = G.S, B = S.B && S.B.st !== 'dead' ? S.B : null, K = S.K && !S.K.dead ? S.K : null, tc = document.body.classList.contains('touch'), w = view.w, h = view.h, tall = h > w, air = S.mode === 'air';

  // ---- top centre: score, and one bar for whatever is running out
  set('num', num(S.score)); set('mult', S.pend > 0 && S.mult > 1.9 ? '× ' + +S.mult.toFixed(1) : '');
  const left = STAGES[S.stage].len - S.stageT, bar = K ? K.left / 6 : B ? B.hp / B.max : clamp(left / STAGES[S.stage].len, 0, 1); $('top').classList.toggle('boss', !!(K || B)); show('bar', !S.final && (S.stage < 3 || !!B)); $('barf').style.transform = `scaleX(${bar})`; show('post', !!B); if (B) $('postf').style.transform = `scaleX(${clamp(B.post, 0, 100) / 100})`;
  const late = B && T.bossTime - B.age < 30 ? ' ' + Math.ceil(Math.max(0, T.bossTime - B.age)) + ' s to nightfall' : '', bn = S.final ? '' : K ? 'Octopus' : B ? `Albatross <span>${'●'.repeat(Math.max(0, B.life))}${'○'.repeat(3 - Math.max(0, B.life))}</span>${late}` : left <= 0 && S.stage < 3 ? 'This wave is dying' : ''; if (shown.bn !== bn) { shown.bn = bn; $('bname').innerHTML = bn; }

  // ---- the group that follows the surfer
  const pips = S.hp + '|' + S.maxHp; if (shown.hp !== pips) { shown.hp = pips; $('hp').innerHTML = Array.from({ length: S.maxHp }, (_, i) => `<i class="${i < S.hp ? 'on' : ''}"></i>`).join(''); $('hp').setAttribute('aria-label', S.hp + ' breaths left'); $('hp').classList.toggle('low', S.hp === 1); }
  const most = T.arm + S.perk.arm + T.grit, have = air && !S.small ? Math.ceil(S.arm) : T.arm + S.perk.arm + Math.floor(S.grit + .001), ak = have + '|' + most; if (shown.arm !== ak) { if (!air && have > shown.have) again($('arm')); shown.have = have; shown.arm = ak; $('arm').innerHTML = Array.from({ length: most }, (_, i) => `<i class="${i < have ? 'on' : ''}"></i>`).join(''); }
  const c = S.mode === 'wave' ? S.prime || S.charge : 0; show('charge', c > .04); if (c > .04) $('charge').style.setProperty('--c', Math.round(c * 100) + '%');
  const ik = Math.round(S.ink * 40), full = S.ink >= 1 && !S.sp; if (shown.ink !== ik) { shown.ink = ik; $('inkbar').style.setProperty('--f', S.ink * 100 + '%'); } show('inkk', full); if (full) set('inkk', keyName(opt.keys.ink)); $('ink').classList.toggle('full', full);
  const hpOn = recent('hp', S.hp, 3) || S.hp < Math.min(3, S.maxHp), armOn = recent('arm', have, 1.8) || air && !S.small || c > .04; show('hp', hpOn); show('meter', armOn); $('gauge').classList.toggle('on', !S.final && !S.sp && (hpOn || armOn || full));

  // ---- marks on the gulls
  const list = [...threats(), bossThreat(), ...takoThreats(), ...noteRings()].filter(q => q && q.left < 1.9 && q.left > -.2); for (const a of takoOpen()) list.push({ p: armSpot(a), left: 0, open: true, big: true }); if (S.target) list.push({ p: S.target.p, left: 0, open: true }); drawMarks(list);
  const due = list.filter(q => q.left < .75 && (q.first || !q.note)).sort((a, b) => a.left - b.left)[0]; $('hud').dataset.m = air && !S.small ? 'air' : 'wave'; $('ts').classList.toggle('now', !!due && !due.red || !!S.sp); $('tp').classList.toggle('now', !!due?.red);

  // ---- the wave on offer, signed on the wave itself. Shown when it arrives and again as you climb.
  const can = !!S.omen && canTransfer() && S.mode === 'wave' && !K, k = W.left.kind, dying = S.stageT > STAGES[S.stage].len, on = can && !list.length && (recent('wave' + k.id + S.stage, 1, 3.5) || S.phi > .5 || dying); $('omen').classList.toggle('on', on);
  if (on) { const q = screen(surf(1.25, S.z - 55, _w, W.left)), bw = $('omen').offsetWidth; $('omen').style.transform = tall ? `translate(12px,${Math.round(h * .12)}px)` : `translate(${clamp(q.behind ? 0 : q.x, w * (tc ? .03 : .2), Math.max(w * .2, w * .5 - bw - 30))}px,${clamp(q.y, h * .2, h * (tc ? .42 : .55))}px)`; set('oname', k.name); set('okeep', S.boons.includes(k.id) ? 'You hold its power already' : k.keep); set('okey', !S.seen.transfer || dying ? 'Hold ' + (tc ? 'the stick up' : '↑') + ' at the lip' : ''); $('omen').style.setProperty('--k', k.col); }

  // ---- teaching, one short line, until each thing has been done
  const D = S.seen, kn = x => keyName(opt.keys[x]), key = tc ? { p: 'Deflect', s: 'Slash', j: 'Jump', l: 'the stick left', i: 'the ink pot' } : { p: kn('parry') + ' or right click', s: kn('slash') + ' or click', j: kn('jump'), l: '← or ' + kn('left'), i: kn('ink') }; let t = '';
  const nr = list.find(q => q.note && q.first), holds = nr && (nr.hold || nr.holding !== undefined);
  if (S.sp) t = key.s + ' as fast as you can'; else if (takoOpen().length) t = S.stats.tako ? '' : key.s + ' to cut the arm'; else if (full && !D.ink) t = key.i + ' stops the world'; else if (S.target?.st === 'stun' && !D.counter) t = key.s + ' while it is open';
  else if (nr) { if (holds) t = S.stats.koi < 2 ? 'Hold ' + key.s + ' until the ring fills' : ''; else if (S.stats.notes < 7) t = (nr.red ? key.p : key.s) + (nr.arrow && nr.arrow !== 'side' ? ' with ' + ARROW[nr.arrow] : '') + ' as the ring lands'; } else if (list.length && S.stats.deflects < 2) t = key.p + ' as the ring lands';
  else if (S.final === 'ready') t = 'One last launch. Make it a big one'; else if (!D.land) { if (S.mode === 'wave') t = G.rookie && S.time < 3 ? 'Ride straight through the barrels' : S.phi < .55 && S.th < .4 ? 'Hold ' + key.l + ' to climb' : 'Hold ' + key.j + ', let go near the top'; else if (air && S.vy < 0 && S.y < heightAt(S.z) + 14) t = 'Let go of everything to land level'; }
  else if (S.run && S.z < S.run.z0 + 130 && !D.shrine) { t = 'Follow the lanterns'; if (S.stats.gates > 2) D.shrine = 1; } else if (G.rookie && S.mode === 'wave' && S.stats.smashed < 5 && S.time < 60) t = 'Smash things to earn more cuts';
  if (!opt.hints) t = ''; if (shown.hintT !== t) { shown.hintT = t; if (t) { $('hint').textContent = t; } $('hint').style.opacity = t ? 1 : 0; at.half = $('near').offsetWidth / 2; }

  // ---- place the group just under the board
  const q = screen(_w.copy(S.pos).addScaledVector(cam.up, air ? -2.6 : -1.7)), nh = 96, x = clamp(q.x, at.half + 12, w - at.half - 12), low = tc ? tall ? h - 290 : h - 74 : h - 60 - nh; const y = clamp(q.y + 8, h * .36, Math.max(h * .4, low)), x2 = S.sp ? w / 2 : x, y2 = S.sp ? h * (tall ? .56 : .74) + 4 : y, e = at.x ? 1 - Math.exp(-14 * (S.real * 2 || .03)) : 1; at.x += (x2 - at.x) * e; at.y += (y2 - at.y) * e; $('near').style.transform = `translate(${at.x.toFixed(1)}px,${at.y.toFixed(1)}px) translateX(-50%)`;
  // titles wait for a gap between gulls, and give up if none comes
  if (title && (!S.ph?.notes.length || now() - title.t > 5)) { if (now() - title.t < 5) { const el = $('shout'); el.firstElementChild.textContent = title.a; el.lastElementChild.textContent = title.b; again(el); } title = null; }
}

// ---------- goals and sashes, kept in this browser only ----------
let save = { runs: 0, tide: 0, on: 0, day: '', dayBest: 0, best: 0, done: [], sash: 0, look: {} }; try { save = { ...save, ...JSON.parse(localStorage.getItem('gullslayer.v2') || '{}') }; save.best ||= +localStorage.getItem('gullslayer.best') || 0; } catch { }
save.look = { coat: 0, hat: 0, board: 0, blade: 0, flock: 0, ...save.look, sash: save.sash };
const keep = () => { try { localStorage.setItem('gullslayer.v2', JSON.stringify(save)); } catch { } };
const open = () => GOALS.map((g, i) => i).filter(i => !save.done.includes(i)).slice(0, 3);
const WARDROBE = { ...LOOKS, sash: SASHES.map(([n, c, need]) => [n, c, need]) }, trying = { ...save.look };
function wear(l) { hero.setLook({ coat: LOOKS.coat[l.coat][1], hat: LOOKS.hat[l.hat][1], board: LOOKS.board[l.board][1], blade: LOOKS.blade[l.blade][1] }); hero.sashC.set(SASHES[l.sash][1]); dressGuest({ coat: LOOKS.coat[l.coat][1], hat: LOOKS.hat[l.hat][1], board: LOOKS.board[l.board][1], blade: LOOKS.blade[l.blade][1] }, SASHES[l.sash][1]); const f = LOOKS.flock[l.flock][1]; if (Bird.flock !== f) { Bird.flock = f; for (const b of birds) b.set(b.type); dressGuest({ coat: LOOKS.coat[l.coat][1], hat: LOOKS.hat[l.hat][1], board: LOOKS.board[l.board][1], blade: LOOKS.blade[l.blade][1] }, SASHES[l.sash][1]); } }
const steps = [...document.querySelectorAll('.step[data-k]')];
function dress() { for (const b of steps) { const [name, , need] = WARDROBE[b.dataset.k][trying[b.dataset.k]], locked = need > save.done.length; b.querySelector('b').textContent = name; b.querySelector('small').textContent = locked ? 'Opens at ' + need + ' goals' : ''; b.classList.toggle('locked', locked); } wear(trying); }
export function stepLook(k, d) { const l = WARDROBE[k]; trying[k] = (trying[k] + d + l.length) % l.length; if (l[trying[k]][2] <= save.done.length) { save.look[k] = trying[k]; if (k === 'sash') save.sash = trying[k]; keep(); } dress(); bump(k); }
for (const b of steps) b.onclick = e => stepLook(b.dataset.k, e.target.closest('[data-d]')?.dataset.d === '-1' ? -1 : 1);
export function undress() { Object.assign(trying, save.look); dress(); } // locked pieces can be tried on, not worn out
export function menu() {
  $('tide').hidden = !save.tide; $('tide').querySelector('b').textContent = TIDES[save.on][0]; $('tide').querySelector('small').textContent = TIDES[save.on][1]; $('daily').lastElementChild.textContent = save.day === today() ? 'Best today ' + num(save.dayBest) : 'The same sea for everyone, new each day'; $('album').innerHTML = albumHTML(); $('acount').textContent = albumCount() + ' of ' + Object.keys(VIEWS).length + ' prints. The game keeps your best picture of each.';
  $('best').textContent = save.best ? 'Best ' + num(save.best) : ''; $('goals').innerHTML = open().map(i => `<li>${GOALS[i][0]}</li>`).join('') + save.done.slice().reverse().map(i => `<li class="ok">${GOALS[i][0]}</li>`).join(''); $('gcount').textContent = save.done.length === GOALS.length ? 'Every goal done. The sea is yours.' : save.done.length + ' of ' + GOALS.length + ' done. Each one opens something in the wardrobe.'; undress();
}
export const today = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].join('-'); };
export const progress = save;
$('tide').onclick = e => { save.on = (save.on + (e.target.closest('[data-d]')?.dataset.d === '-1' ? save.tide : 1)) % (save.tide + 1); keep(); menu(); };
let sheet = null; // the print on the results card
async function savePrint(k, src, b) { const was = b.textContent; try { const f = await printSheet(k, src), name = VIEWS[k][0].toLowerCase().replace(/[^a-z]+/g, '-') + '.png', dl = await Promise.race([Promise.resolve(window.claude?.use?.('downloads')).catch(() => null), new Promise(r => setTimeout(r, 1500, null))]); if (dl) { await dl.save({ filename: name, data: f }); return; } const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); } catch { b.textContent = 'Not saved'; setTimeout(() => b.textContent = was, 2500); } }
$('psave').onclick = e => sheet && savePrint(sheet.k, sheet.src, e.currentTarget);
$('album').addEventListener('click', e => { const b = e.target.closest('[data-print]'); if (!b) return; const k = b.dataset.print; $('pbig').src = printOf(k); $('pname').textContent = VIEWS[k][0]; $('pview').hidden = false; $('menu').scrollTop = 0; $('pget').onclick = ev => savePrint(k, printOf(k), ev.currentTarget); });
export function results(how) {
  const S = G.S, s = S.stats; s.hp = S.hp; s.tide = S.tide; save.runs++; const pr = albumBind(); s.album = albumCount(); sheet = pr.top; $('ovp').hidden = !sheet; if (sheet) { $('ovimg').src = sheet.src; $('ovpt').textContent = VIEWS[sheet.k][0] + (pr.fresh.includes(sheet.k) ? ', new in your album' : ''); }
  let opened = ''; if (how === 'won' && !S.daily && S.tide === save.tide && save.tide < TIDES.length - 1) { save.tide++; save.on = save.tide; opened = TIDES[save.tide][0] + ' is open. ' + TIDES[save.tide][1] + '. '; } if (S.daily) { if (save.day !== today()) { save.day = today(); save.dayBest = 0; } save.dayBest = Math.max(save.dayBest, S.score); }
  const had = save.done.length, was = open(), fresh = was.filter(i => GOALS[i][1](s)); save.done.push(...fresh); const rec = S.score > save.best; if (rec) save.best = S.score; keep(); menu();
  $('ovh').textContent = { won: 'Gone to the stars', drown: 'Lost to the sea', escape: 'The albatross got away' }[how]; $('ovs').textContent = num(S.score); $('ovb').textContent = (S.daily ? 'Today’s wave, best ' + num(save.dayBest) + '. ' : S.tide ? TIDES[S.tide][0] + '. ' : '') + (rec ? 'New best' : 'Best ' + num(save.best));
  $('ovl').innerHTML = [['Gulls cut', s.gulls], ['Deflects', s.deflects], ['Best flow', s.flow], ['Highest air', num(s.air) + ' m'], ['Biggest landing', num(s.bank)], ['Perfect cuts', s.perfects]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
  const news = Object.values(WARDROBE).flat().filter(l => l[2] > had && l[2] <= save.done.length).map(l => l[0]); $('ovn').textContent = opened + (news.length ? 'New in the wardrobe: ' + news.join(', ') : '');
  $('ovg').innerHTML = was.map(i => `<li class="${fresh.includes(i) ? 'ok' : ''}">${GOALS[i][0]}</li>`).join('');
}
menu();
