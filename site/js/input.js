// Keyboard, mouse, gamepad and touch, all folded into G.I plus two short input buffers.
import { G, clamp } from './state.js';
import { opt } from './settings.js';
export const keys = {}; let mouse = false; const touch = { x: 0, y: 0, jump: false, slash: false }, BUF = .16; let pad = {};
export const on = { pause() { }, mute() { }, again() { }, binding: false };
const slash = () => G.slashQ = BUF, parry = () => G.parryQ = .1, ink = () => G.inkQ = .5, $ = id => document.getElementById(id);
// Arrows and the mouse always work; every other key can be changed in settings.
const is = (c, k) => opt.keys[k] === c, held = k => !!keys[opt.keys[k]];
addEventListener('keydown', e => {
  if (e.metaKey || e.altKey && G.mode !== 'play') return; const c = e.code, play = G.mode === 'play'; if (play && (/^(Arrow|Space|Tab)/.test(c) || Object.values(opt.keys).includes(c)) && !e.ctrlKey) e.preventDefault(); if (e.repeat) return; keys[c] = 1;
  if (play) { if (is(c, 'slash')) slash(); if (is(c, 'ink')) ink(); if (is(c, 'parry') || c === 'ShiftLeft' && !Object.values(opt.keys).includes(c)) parry(); if (c === 'Escape' || is(c, 'pause')) on.pause(); }
  if (is(c, 'mute') && !on.binding) on.mute(); if (c === 'KeyR' && G.mode === 'over') on.again();
});
addEventListener('keyup', e => { keys[e.code] = 0; });
export const clear = () => { for (const k in keys) keys[k] = 0; mouse = touch.slash = false; G.slashQ = G.parryQ = G.inkQ = 0; };
addEventListener('blur', () => { clear(); if (G.mode === 'play' && !window.__TEST) on.pause(); });
$('c').addEventListener('pointerdown', e => { if (e.pointerType !== 'touch') { if (e.button === 2) parry(); else { slash(); mouse = true; } } }); addEventListener('pointerup', e => { if (e.pointerType !== 'touch') mouse = false; });
document.addEventListener('contextmenu', e => { if (e.target.closest('#stick,.pad,#c')) e.preventDefault(); });
export function readInput() {
  const I = G.I, k = keys; if (G.bot) { G.bot(); return; }
  I.x = (k.ArrowRight || held('right') ? 1 : 0) - (k.ArrowLeft || held('left') ? 1 : 0); I.y = (k.ArrowUp || held('up') ? 1 : 0) - (k.ArrowDown || held('down') ? 1 : 0); I.jump = held('jump') || touch.jump; G.hold = held('slash') || mouse || touch.slash;
  if (Math.abs(touch.x) > .25) I.x = clamp(touch.x * 1.3, -1, 1); if (Math.abs(touch.y) > .5) I.y = Math.sign(touch.y);
  const g = [...(navigator.getGamepads?.() || [])].find(Boolean); if (!g) return; const x = g.axes[0] || 0, y = g.axes[1] || 0, b = i => !!g.buttons[i]?.pressed;
  if (Math.abs(x) > .2) I.x = x; if (Math.abs(y) > .5) I.y = -Math.sign(y); if (b(14)) I.x = -1; if (b(15)) I.x = 1; if (b(12)) I.y = 1; if (b(13)) I.y = -1; I.jump ||= b(0); G.hold ||= b(2);
  const now = { s: b(2), g: b(1) || b(4) || b(5), p: b(9), i: b(3) }; if (now.s && !pad.s) slash(); if (now.i && !pad.i) ink(); if (now.g && !pad.g) parry(); if (now.p && !pad.p) on.pause(); pad = now;
}
const touchy = () => document.body.classList.add('touch'); if (matchMedia('(pointer:coarse)').matches) touchy(); addEventListener('touchstart', touchy, { once: true, passive: true });
const st = $('stick'), nub = st.firstElementChild; let id = null;
const move = e => { const r = st.getBoundingClientRect(), x = clamp((e.clientX - r.left - r.width / 2) / 50, -1, 1), y = clamp((e.clientY - r.top - r.height / 2) / 50, -1, 1); touch.x = x; touch.y = -y; nub.style.transform = `translate(${x * 38}px,${y * 38}px)`; };
st.onpointerdown = e => { id = e.pointerId; st.setPointerCapture(id); move(e); }; st.onpointermove = e => { if (e.pointerId === id) move(e); }; st.onpointerup = st.onpointercancel = () => { id = null; touch.x = touch.y = 0; nub.style.transform = ''; };
const j = $('tj'); j.onpointerdown = e => { j.setPointerCapture(e.pointerId); touch.jump = true; }; j.onpointerup = j.onpointercancel = () => touch.jump = false; $('ts').onpointerdown = e => { $('ts').setPointerCapture(e.pointerId); touch.slash = true; slash(); }; $('ts').onpointerup = $('ts').onpointercancel = () => touch.slash = false; $('tp').onpointerdown = parry; $('ink').onpointerdown = e => { e.preventDefault(); ink(); };

// a thump in the hands, where the hardware has one
export function rumble(ms, strong) { if (!opt.rumble) return; try { const g = [...(navigator.getGamepads?.() || [])].find(Boolean); g?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: strong * .6 })?.catch?.(() => { }); if (document.body.classList.contains('touch')) navigator.vibrate?.(ms * .4); } catch { } }
