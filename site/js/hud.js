// Everything drawn over the canvas.
import { T, STAGES, RANKS, GOALS, SASHES, LOOKS, KINDS, TIDES } from './config.js';
import { opt, keyName } from './settings.js';
import { rumble } from './input.js';
import { Bird } from './actors.js';
import { G, clamp } from './state.js';
import { heightAt, W } from './wave.js';
import { hero, birds } from './world.js';
import { speed } from './physics.js';
import { rank, canTransfer } from './rules.js';
import { VIEWS, albumBind, albumCount, albumHTML, printSheet, printOf } from './album.js';
import { threats } from './combat.js';
import { bossThreat } from './boss.js';
import { noteRings } from './rhythm.js';
import { drawMarks } from './marks.js';
import { takoThreats, takoOpen, armSpot, takoBusy } from './tako.js';
const $ = id => document.getElementById(id), shown = {} , num = n => Math.round(n).toLocaleString('en');
const set = (id, t) => { if (shown[id] !== t) { shown[id] = t; $(id).textContent = t; } };
const show = (id, on) => { const k = id + '#'; if (shown[k] !== on) { shown[k] = on; $(id).hidden = !on; } };
const again = e => { e.className = ''; void e.offsetWidth; e.className = 'go'; };
let n = 0; const play = () => G.mode === 'play' || G.mode === 'over';
export const ui = {
  pop(t, big) { if (!t || !play()) return; const e = $('pops').children[n++ % 5]; e.textContent = t; again(e); if (big) e.classList.add('big'); },
  shout(a, b) { if (!play()) return; const e = $('shout'); e.firstElementChild.textContent = a; e.lastElementChild.textContent = b || ''; again(e); },
  judge(t, k) { if (!play()) return; const e = $('judge'); e.textContent = t; again(e); e.dataset.k = k; },
  hurt() { if (opt.flash) again($('ouch')); rumble(260, 1); }
};
const ARROW = { up: '↑', down: '↓', side: '↔' };

export function hud() {
  if (G.mode !== 'play') { drawMarks([]); return; }
  const S = G.S, B = S.B, r = rank(S), tc = document.body.classList.contains('touch'); set('score', num(S.score));
  $('combo').classList.toggle('on', r > 0); if (r) { set('rank', RANKS[r]); set('pend', num(S.pend) + ' × ' + +S.mult.toFixed(1)); $('combo').dataset.r = r; }
  const K = S.K && !S.K.dead ? S.K : null; 
  const left = STAGES[S.stage].len - S.stageT; set('time', S.final || K ? '' : B ? num(Math.max(0, T.bossTime - B.age)) + ' s to nightfall' : left > 0 ? STAGES[S.stage].name + ', ' + Math.ceil(left) + ' s left' : 'Jump to the next wave');
  set('speed', num(speed(S) * 2.2) + ' km/h'); set('high', S.mode === 'air' && S.y > heightAt(S.z) ? num(S.y - heightAt(S.z)) + ' m up' : '');
  const pips = S.hp + '|' + S.focus; if (shown.hp !== pips) { shown.hp = pips; $('hp').innerHTML = Array.from({ length: S.maxHp }, (_, i) => `<i class="${i < S.hp ? 'on' : ''}"></i>`).join(''); $('hp').setAttribute('aria-label', S.hp + ' breaths left'); }
  // cuts in the arm: spent in the air, earned back by riding
  const most = T.arm + S.perk.arm + T.grit, have = S.mode === 'air' && !S.small ? Math.ceil(S.arm) : T.arm + S.perk.arm + Math.floor(S.grit + .001), ak = S.final ? '' : have + '|' + most + (S.mode === 'wave' ? 'w' : ''); if (shown.arm !== ak) { if (S.mode === 'wave' && have > shown.have && shown.have) again($('arm')); shown.have = have; shown.arm = ak; $('arm').innerHTML = ak ? Array.from({ length: most }, (_, i) => `<i class="${i < have ? 'on' : ''}"></i>`).join('') : ''; }
  const c = S.mode === 'wave' ? S.prime || S.charge : 0; $('charge').style.transform = `scaleX(${c})`; $('cb').style.opacity = c > .02 ? 1 : 0;
  show('boss', !!K || !!B && B.st !== 'dead'); if (K) { set('bossname', 'Octopus'); $('bossbar').style.width = K.left / 6 * 100 + '%'; $('bosspost').style.width = 0; set('bosslife', ''); } else if (B) { set('bossname', 'Albatross'); $('bossbar').style.width = B.hp / B.max * 100 + '%'; $('bosspost').style.width = clamp(B.post, 0, 100) + '%'; set('bosslife', '●'.repeat(Math.max(0, B.life)) + '○'.repeat(3 - Math.max(0, B.life))); }
  // the wave on offer
  const om = !!S.omen, k = W.left.kind; show('omen', om); if (om) { set('oname', k.name); set('okeep', S.boons.includes(k.id) ? 'You hold its power already' : k.keep); set('otwist', k.twist); $('obar').style.width = S.omenLeft * 100 + '%'; $('omen').style.setProperty('--k', k.col); $('omen').classList.toggle('ready', canTransfer() && !S.ph); set('okey', S.stageT > STAGES[S.stage].len ? 'Jump now' : (tc ? 'Stick up' : '↑') + ' at the lip to take it'); }
  const bs = S.boons.join() + S.swell; if (shown.boons !== bs) { shown.boons = bs; $('boons').innerHTML = (S.swell > 1 ? `<b>Swell × ${S.swell}</b>` : '') + S.boons.map(b => { const q = KINDS.find(k => k.id === b); return `<span style="--k:${q.col}" title="${q.keep}">${q.name.replace(/^The (.)/, (_, c) => c.toUpperCase())}</span>`; }).join(''); }
  const ru = S.run; show('run', !!ru); if (ru) { const l = ru.line.length + '|' + ru.passed; if (shown.run !== l) { shown.run = l; $('run').innerHTML = ru.line.map((_, i) => `<i class="${i < ru.passed ? 'on' : ''}"></i>`).join(''); } }
  // reticle
  const list = [...threats(), bossThreat(), ...takoThreats(), ...noteRings()].filter(h => h && h.left < 1.9 && h.left > -.2); for (const a of takoOpen()) list.push({ p: armSpot(a), left: 0, open: true, big: true }); if (S.target) list.push({ p: S.target.p, left: 0, open: true }); drawMarks(list);
  const ik = Math.round(S.ink * 50); if (shown.ink !== ik) { shown.ink = ik; $('ink').style.setProperty('--f', S.ink * 100 + '%'); $('ink').classList.toggle('full', S.ink >= 1); } set('inkk', tc ? 'Ink' : keyName(opt.keys.ink));
  set('flow', S.flow > 2 ? 'Flow ' + S.flow : '');
  // teaching
  const D = S.seen, kn = keyName, key = tc ? { p: 'Deflect', s: 'Slash', j: 'Jump', l: 'the stick left', u: 'the stick up' } : { p: kn(opt.keys.parry) + ' or right click', s: kn(opt.keys.slash) + ' or click', j: kn(opt.keys.jump), l: '← or ' + kn(opt.keys.left), u: '↑ or ' + kn(opt.keys.up) }; let h = '';
  if (takoOpen().length && !S.sp) h = 'Its arm is down. ' + key.s + (Math.abs(takoOpen()[0].phi - S.phi) > .4 ? ' once you reach it' : ''); else if (S.sp) h = 'Cut! Press ' + key.s + ' as fast as you can'; else if (S.ink >= 1 && !D.ink) h = 'The ink is ready. ' + (tc ? 'Tap the ink pot' : keyName(opt.keys.ink)) + ' to stop the world'; else {
  const nr = list.find(h => h.note && h.first); if (nr && (S.stats.notes < 9 || (nr.hold || nr.holding !== undefined) && S.stats.koi < 2)) h = (nr.hold || nr.holding !== undefined ? 'Hold ' + key.s + ', let go as the ring fills' : nr.red ? 'Red diamond: ' + key.p : 'Yellow disc: ' + key.s) + (nr.hold || nr.holding !== undefined ? '' : ' as the ring lands') + (nr.arrow && nr.arrow !== 'side' ? ', holding ' + ARROW[nr.arrow] : ''); else if (list.length && !nr && (S.stats.deflects < 2)) h = key.p + ' as the ring lands'; else if (S.target?.st === 'stun' && !D.counter) h = 'It is open. ' + key.s;
  else if (S.final === 'ready') h = 'One last launch. Make it a big one'; else if (canTransfer() && !D.transfer && S.mode === 'wave') h = 'Hold ' + key.u + ' as you leave the lip to jump to the wave on your left';
  else if (B && B.st === 'stun') h = 'Finish it'; else if (!D.land) { if (S.mode === 'wave') h = G.rookie && S.time < 4 ? 'Ride straight through the barrels' : S.phi < .55 && S.th < .4 ? 'Hold ' + key.l + ' to carve up the wave' : 'Hold ' + key.j + ', let go near the top'; else if (S.mode === 'air' && S.vy < 0 && S.y < heightAt(S.z) + 14) h = 'Let go of everything to land level'; }
  else if (S.mode === 'wave' && G.rookie && S.stats.smashed < 4 && !S.run && S.time < 60) h = 'Smash things and ride gates. Each one gives your sword more cuts'; else if (S.run && !D.shrine) { h = 'Follow the lanterns through the gates'; if (S.stats.gates > 2) D.shrine = 1; }
  }
  if (!opt.hints) h = ''; set('hint', h); $('hint').style.opacity = h ? 1 : 0;
}

// ---------- goals and sashes, kept in this browser only ----------
let save = { runs: 0, tide: 0, on: 0, day: '', dayBest: 0, best: 0, done: [], sash: 0, look: {} }; try { save = { ...save, ...JSON.parse(localStorage.getItem('gullslayer.v2') || '{}') }; save.best ||= +localStorage.getItem('gullslayer.best') || 0; } catch { }
save.look = { coat: 0, hat: 0, board: 0, blade: 0, flock: 0, ...save.look, sash: save.sash };
const keep = () => { try { localStorage.setItem('gullslayer.v2', JSON.stringify(save)); } catch { } };
const open = () => GOALS.map((g, i) => i).filter(i => !save.done.includes(i)).slice(0, 3);
const WARDROBE = { ...LOOKS, sash: SASHES.map(([n, c, need]) => [n, c, need]) }, trying = { ...save.look };
function wear(l) { hero.setLook({ coat: LOOKS.coat[l.coat][1], hat: LOOKS.hat[l.hat][1], board: LOOKS.board[l.board][1], blade: LOOKS.blade[l.blade][1] }); hero.sashC.set(SASHES[l.sash][1]); const f = LOOKS.flock[l.flock][1]; if (Bird.flock !== f) { Bird.flock = f; for (const b of birds) b.set(b.type); } }
const steps = [...document.querySelectorAll('.step[data-k]')];
function dress() { for (const b of steps) { const [name, , need] = WARDROBE[b.dataset.k][trying[b.dataset.k]], locked = need > save.done.length; b.querySelector('b').textContent = name; b.querySelector('small').textContent = locked ? 'Opens at ' + need + ' goals' : ''; b.classList.toggle('locked', locked); } wear(trying); }
export function stepLook(k, d) { const l = WARDROBE[k]; trying[k] = (trying[k] + d + l.length) % l.length; if (l[trying[k]][2] <= save.done.length) { save.look[k] = trying[k]; if (k === 'sash') save.sash = trying[k]; keep(); } dress(); if (k === 'blade') hero.play('flourish'); else if (k === 'hat') hero.play('salute'); }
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
