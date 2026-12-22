// Everything drawn over the canvas.
import { T, STAGES, RANKS, GOALS, SASHES } from './config.js';
import { G, V, clamp } from './state.js';
import { heightAt } from './wave.js';
import { cam, view, boss, hero } from './world.js';
import { speed } from './physics.js';
import { rank, canTransfer } from './rules.js';
import { threats, deflectWindow } from './combat.js';
import { bossThreat } from './boss.js';
const $ = id => document.getElementById(id), shown = {}, v = V(), num = n => Math.round(n).toLocaleString('en');
const set = (id, t) => { if (shown[id] !== t) { shown[id] = t; $(id).textContent = t; } };
const show = (id, on) => { const k = id + '#'; if (shown[k] !== on) { shown[k] = on; $(id).hidden = !on; } };
const again = e => { e.className = ''; void e.offsetWidth; e.className = 'go'; };
let n = 0; const play = () => G.mode === 'play' || G.mode === 'over';
export const ui = {
  pop(t, big) { if (!t || !play()) return; const e = $('pops').children[n++ % 5]; e.textContent = t; again(e); if (big) e.classList.add('big'); },
  shout(a, b) { if (!play()) return; const e = $('shout'); e.firstElementChild.textContent = a; e.lastElementChild.textContent = b || ''; again(e); },
  hurt() { again($('ouch')); }
};
const ARROW = { up: '↑', down: '↓', side: '↔' };
function pin(e, p, scale) { v.copy(p).project(cam); if (v.z > 1) return false; e.style.transform = `translate(${(v.x * .5 + .5) * view.w}px,${(-v.y * .5 + .5) * view.h}px) scale(${scale})`; return true; }

export function hud() {
  if (G.mode !== 'play') { $('ret').className = ''; for (const e of $('rings').children) e.style.opacity = 0; return; }
  const S = G.S, B = S.B, r = rank(S), tc = document.body.classList.contains('touch'); set('score', num(S.score));
  $('combo').classList.toggle('on', r > 0); if (r) { set('rank', RANKS[r]); set('pend', num(S.pend) + ' × ' + +S.mult.toFixed(1)); $('combo').dataset.r = r; }
  const left = STAGES[S.stage].len - S.stageT; set('time', S.final ? '' : B ? num(Math.max(0, T.bossTime - B.age)) + ' s to nightfall' : left > 0 ? STAGES[S.stage].name + ', ' + Math.ceil(left) + ' s left' : 'Jump to the next wave');
  set('speed', num(speed(S) * 2.2) + ' km/h'); set('high', S.mode === 'air' && S.y > heightAt(S.z) ? num(S.y - heightAt(S.z)) + ' m up' : '');
  const pips = S.hp + '|' + S.focus; if (shown.hp !== pips) { shown.hp = pips; $('hp').innerHTML = Array.from({ length: T.hp }, (_, i) => `<i class="${i < S.hp ? 'on' : ''}"></i>`).join(''); $('hp').setAttribute('aria-label', S.hp + ' breaths left'); }
  const arm = S.mode === 'air' && !S.small ? Math.ceil(S.arm) : -1; if (shown.arm !== arm) { shown.arm = arm; $('arm').innerHTML = arm < 0 ? '' : Array.from({ length: T.arm }, (_, i) => `<i class="${i < arm ? 'on' : ''}"></i>`).join(''); }
  const c = S.mode === 'wave' ? S.prime || S.charge : 0; $('charge').style.transform = `scaleX(${c})`; $('cb').style.opacity = c > .02 ? 1 : 0;
  show('boss', !!B && B.st !== 'dead'); if (B) { $('bossbar').style.width = B.hp / B.max * 100 + '%'; $('bosspost').style.width = clamp(B.post, 0, 100) + '%'; set('bosslife', '●'.repeat(Math.max(0, B.life)) + '○'.repeat(3 - Math.max(0, B.life))); }
  // reticle
  const t = S.target, e = $('ret'); if (t && pin(e, t.p, t === boss ? 1.9 : clamp(26 / t.p.distanceTo(S.pos), .8, 1.6))) { const stun = t === boss ? B.st === 'stun' : t.st === 'stun', a = stun ? '' : t === boss ? ARROW[B.guard] : t.type === 'armor' && t.hp > 1 ? '↓' : ''; set('arrow', a); e.className = 'on' + (stun ? ' fin' : ''); } else e.className = '';
  // incoming: a ring that closes exactly when the hit lands
  const list = [...threats(), bossThreat()].filter(Boolean); [...$('rings').children].forEach((el, i) => { const h = list[i]; if (h && h.left < 1.3 && pin(el, h.p, h.big ? 1.7 : 1)) { el.style.opacity = 1; el.firstElementChild.style.transform = `scale(${1 + Math.max(0, h.left) * 2.6})`; el.className = h.left < deflectWindow(S) ? 'now' : ''; } else el.style.opacity = 0; });
  // teaching
  const D = S.seen, key = tc ? { p: 'Deflect', s: 'Slash', j: 'Jump', l: 'the stick left', u: 'the stick up' } : { p: 'K or right click', s: 'J or click', j: 'Space', l: '← or A', u: '↑ or W' }; let h = '';
  if (list.length && (S.stats.deflects < 2)) h = key.p + ' when the ring closes'; else if (S.target?.st === 'stun' && !D.counter) h = 'It is open. ' + key.s;
  else if (S.final === 'ready') h = 'One last launch. Make it a big one'; else if (canTransfer() && !D.transfer && S.mode === 'wave') h = 'A new wave on your left. Hold ' + key.u + ' as you leave the lip';
  else if (B && B.st === 'stun') h = 'Finish it'; else if (!D.land) { if (S.mode === 'wave') h = S.phi < .55 && S.th < .4 ? 'Hold ' + key.l + ' to carve up the wave' : 'Hold ' + key.j + ', let go near the top'; else if (S.mode === 'air') h = !D.slash ? key.s + ' to cut the circled gull' : S.vy < 0 && S.y < heightAt(S.z) + 14 ? 'Let go of everything to land level' : 'Add ↑ or ↓ to change the cut. Repeats tire you out'; }
  set('hint', h); $('hint').style.opacity = h ? 1 : 0;
}

// ---------- goals and sashes, kept in this browser only ----------
let save = { best: 0, done: [], sash: 0 }; try { save = { ...save, ...JSON.parse(localStorage.getItem('gullslayer.v2') || '{}') }; save.best ||= +localStorage.getItem('gullslayer.best') || 0; } catch { }
const keep = () => { try { localStorage.setItem('gullslayer.v2', JSON.stringify(save)); } catch { } };
const open = () => GOALS.map((g, i) => i).filter(i => !save.done.includes(i)).slice(0, 3);
export function menu() {
  $('best').textContent = save.best ? 'Best ' + num(save.best) : ''; $('goals').innerHTML = open().map(i => `<li>${GOALS[i][0]}</li>`).join('') + save.done.slice().reverse().map(i => `<li class="ok">${GOALS[i][0]}</li>`).join(''); $('gcount').textContent = save.done.length === GOALS.length ? 'Every goal done. The sea is yours.' : save.done.length + ' of ' + GOALS.length + ' done. Three are open at a time.';
  const nx = SASHES.find(s => s[2] > save.done.length); $('snext').textContent = nx ? nx[0] + ' unlocks at ' + nx[2] + ' goals.' : '';
  $('sashes').innerHTML = SASHES.map(([name, col, need], i) => { const ok = save.done.length >= need; return `<button data-i="${i}" ${ok ? '' : 'disabled'} aria-pressed="${save.sash === i}" aria-label="${name} sash${ok ? '' : ', unlocks at ' + need + ' goals'}" title="${name}${ok ? '' : ': ' + need + ' goals'}" style="--c:${col}"></button>`; }).join(''); hero.sashC.set(SASHES[save.sash][1]);
}
$('sashes').onclick = e => { const b = e.target.closest('button'); if (b && !b.disabled) { save.sash = +b.dataset.i; keep(); menu(); $('sashes').children[save.sash].focus(); } };
export function results(how) {
  const S = G.S, s = S.stats; s.hp = S.hp; const was = open(), fresh = was.filter(i => GOALS[i][1](s)); save.done.push(...fresh); const rec = S.score > save.best; if (rec) save.best = S.score; keep(); menu();
  $('ovh').textContent = { won: 'Gone to the stars', drown: 'Lost to the sea', escape: 'The albatross got away' }[how]; $('ovs').textContent = num(S.score); $('ovb').textContent = rec ? 'New best' : 'Best ' + num(save.best);
  $('ovl').innerHTML = [['Gulls cut', s.gulls], ['Deflects', s.deflects], ['Longest chain', s.chain], ['Highest air', num(s.air) + ' m'], ['Biggest landing', num(s.bank)], ['Waves ridden', s.transfers + 1]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
  $('ovg').innerHTML = was.map(i => `<li class="${fresh.includes(i) ? 'ok' : ''}">${GOALS[i][0]}</li>`).join('');
}
menu();
