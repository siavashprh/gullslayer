// The menu strip: main menu, pause, and the pages inside both.
// Works by mouse, touch, keyboard (arrows, Enter, Esc) and gamepad.
import { G } from './state.js';
import { opt, saveOpt, resetOpt, keyName, DEFAULTS } from './settings.js';
import { on, clear } from './input.js';
import { stepLook, undress } from './hud.js';
import * as snd from './audio.js';
const $ = id => document.getElementById(id), root = $('menu');
const PARENT = { sound: 'settings', game: 'settings', picture: 'settings', controls: 'settings', tap: 'game' };
const acts = {}, from = {}; let ctx = 'title', page = 'home', armed = 0;
export const dressing = () => page === 'wardrobe' && !root.hidden && ctx === 'title';

export function onAction(map) { Object.assign(acts, map); }
export function openMenu(c) { ctx = c; root.dataset.ctx = c; root.hidden = false; $('mhead').textContent = c === 'title' ? 'Gullslayer' : 'Paused'; go('home'); }
export function closeMenu() { root.hidden = true; }
function go(p) {
  const returning = from[p]; if (page === 'wardrobe') undress(); page = p; disarm(); stopBinding(); tapping(p === 'tap'); for (const s of root.querySelectorAll('[data-page]')) s.hidden = s.dataset.page !== p; root.classList.toggle('sub', p !== 'home');
  $('back').hidden = p === 'home'; root.scrollTop = 0; (returning?.offsetParent ? returning : items()[0])?.focus({ preventScroll: true }); delete from[p];
}
const back = () => page !== 'home' ? go(PARENT[page] || 'home') : ctx === 'pause' && acts.resume();
function disarm() { clearTimeout(armed); armed = 0; $('quit').textContent = 'Main menu'; }

root.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return;
  if (b.dataset.go) { from[page] = b; go(b.dataset.go); } else if (b.id === 'back') back();
  else if (b.dataset.act === 'quit' && !armed) { b.textContent = 'Leave this run?'; armed = setTimeout(disarm, 3000); } // second press confirms
  else if (b.dataset.bind) startBinding(b); else if (b.id === 'defaults') { resetOpt(); sync(); acts.changed('all'); } else if (b.id === 'full') document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => { b.textContent = 'Your browser blocked full screen'; });
  else if (b.dataset.act) { disarm(); acts[b.dataset.act](); }
});

// ---------- settings page ----------
function sync() {
  for (const el of root.querySelectorAll('[data-opt]')) { const k = el.dataset.opt; if (el.type === 'range') { el.value = opt[k]; $(el.id + 'v').textContent = k === 'fov' ? opt[k] + '°' : k === 'offset' ? (opt[k] > 0 ? '+' : '') + opt[k] + ' ms' : opt.mute[k] ? 'Muted' : opt[k] + '%'; } else if (el.type === 'checkbox') el.checked = opt[k]; else el.checked = opt[k] === el.value; }
  for (const b of document.querySelectorAll('[data-mute]')) { const off = opt.mute[b.dataset.mute]; b.setAttribute('aria-pressed', off); b.setAttribute('aria-label', (off ? 'Unmute ' : 'Mute ') + b.dataset.what); b.title = b.getAttribute('aria-label'); }
  for (const b of root.querySelectorAll('[data-bind]')) b.querySelector('b').textContent = keyName(opt.keys[b.dataset.bind]);
}
root.addEventListener('input', e => { const el = e.target, k = el.dataset.opt; if (!k) return; opt[k] = el.type === 'range' ? +el.value : el.type === 'checkbox' ? el.checked : el.value; saveOpt(); sync(); acts.changed(k); });
// ---------- setting the beat offset by tapping along ----------
let taps = null, tapTimer = 0;
function tapping(onPage) {
  clearInterval(tapTimer); if (taps && !onPage) { taps = null; if (ctx === 'pause') snd.pause(true); return; } if (!onPage) return;
  snd.start(); taps = { t0: 0, n: 0, l: [] }; $('tapmsg').textContent = ''; tapTimer = setInterval(() => { const t = snd.now(); if (!t) return; taps.t0 ||= t + .5; while (taps.t0 + taps.n * .6 < t + .25) snd.click(taps.t0 + taps.n++ * .6); }, 60);
}
$('tapper').addEventListener('pointerdown', tap); $('tapper').addEventListener('keydown', e => { if (!e.repeat && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); tap(); } });
function tap() {
  if (!taps?.t0) return; const d = (snd.now() - taps.t0) / .6; taps.l.push((d - Math.round(d)) * 600); const left = 10 - taps.l.length; if (left > 0) { $('tapmsg').textContent = left + ' more'; return; }
  const l = taps.l.slice(2).sort((a, b) => a - b), mid = (l[3] + l[4]) / 2; opt.offset = Math.round(Math.max(-150, Math.min(250, mid)) / 5) * 5; saveOpt(); sync(); $('tapmsg').textContent = 'Set to ' + (opt.offset > 0 ? '+' : '') + opt.offset + ' ms. Keep tapping to try again.'; taps.l = [];
}
let bindEl = null; // waiting for a key
function startBinding(b) { stopBinding(); bindEl = b; on.binding = true; b.querySelector('b').textContent = 'Press a key'; b.classList.add('wait'); }
function stopBinding() { if (!bindEl) return; bindEl.classList.remove('wait'); bindEl = null; setTimeout(() => on.binding = false); sync(); }
addEventListener('keydown', e => {
  if (!bindEl) return; e.preventDefault(); e.stopImmediatePropagation(); const k = bindEl.dataset.bind, c = e.code; if (c === 'Escape' || /^(Arrow|Meta|F\d)/.test(c)) return stopBinding();
  const clash = Object.keys(opt.keys).find(o => o !== k && opt.keys[o] === c); if (clash) opt.keys[clash] = opt.keys[k]; opt.keys[k] = c; saveOpt(); clear(); stopBinding(); // a taken key swaps places
}, true);
$('full').hidden = !document.fullscreenEnabled; addEventListener('fullscreenchange', () => $('full').textContent = document.fullscreenElement ? 'Leave full screen' : 'Full screen');
queueMicrotask(sync); export { sync as syncSettings };

// ---------- moving around without a mouse ----------
const scope = () => !root.hidden ? root : !$('over').hidden ? $('over') : null;
const items = () => [...(scope()?.querySelectorAll('button,input') || [])].filter(b => !b.disabled && b.offsetParent && !b.closest('.mutes') && !(b.type === 'radio' && !b.checked));
function move(d) { const l = items(), i = l.indexOf(document.activeElement); l[(i < 0 ? 0 : i + d + l.length) % l.length]?.focus(); }
function nudge(d) { // left and right change a setting, or step along the sashes
  const el = document.activeElement; if (el?.id === 'tide') return el.querySelector(`[data-d="${d}"]`).click(); if (el?.classList.contains('step')) return stepLook(el.dataset.k, d); if (!el?.dataset?.opt) return move(d);
  if (el.type === 'range') { el.value = +el.value + d * 10; el.dispatchEvent(new Event('input', { bubbles: true })); }
  else if (el.type === 'checkbox') el.click(); else { const g = [...root.querySelectorAll(`[name="${el.name}"]`)], n = g[(g.indexOf(el) + d + g.length) % g.length]; n.focus(); n.click(); }
}
addEventListener('keydown', e => {
  if (G.mode === 'play' || !scope() || e.ctrlKey || e.metaKey || e.altKey) return; const c = e.code;
  if (c === 'ArrowDown' || c === 'KeyS') move(1); else if (c === 'ArrowUp' || c === 'KeyW') move(-1);
  else if ((c === 'ArrowLeft' || c === 'ArrowRight') && document.activeElement?.type !== 'range') nudge(c === 'ArrowRight' ? 1 : -1);
  else if (c === 'Escape') { if (e.repeat) return; if (G.mode === 'over') acts.quit(); else back(); } else if (c === 'KeyP' && ctx === 'pause' && !e.repeat) acts.resume(); else return;
  e.preventDefault(); e.stopImmediatePropagation();
}, true);
let was = {};
export function menuPad() {
  const g = [...(navigator.getGamepads?.() || [])].find(Boolean); if (!g) return; const y = g.axes[1] || 0, x = g.axes[0] || 0, b = i => !!g.buttons[i]?.pressed;
  const now = { u: b(12) || y < -.6, d: b(13) || y > .6, l: b(14) || x < -.6, r: b(15) || x > .6, a: b(0), b: b(1), s: b(9) }, hit = k => now[k] && was[k] === false;
  if (hit('u')) move(-1); if (hit('d')) move(1); if (hit('l')) nudge(-1); if (hit('r')) nudge(1); if (hit('a')) (document.activeElement?.matches?.('button,input') ? document.activeElement : items()[0])?.click(); if (hit('b')) G.mode === 'over' ? acts.quit() : back(); if (hit('s') && ctx === 'pause' && !root.hidden) acts.resume(); was = now;
}
export const padIdle = () => { was = {}; };
