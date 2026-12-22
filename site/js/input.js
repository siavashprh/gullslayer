// Keyboard, mouse, gamepad and touch, all folded into G.I plus two short input buffers.
import { G, clamp } from './state.js';
export const keys = {}; const touch = { x: 0, y: 0, jump: false }, BUF = .16; let pad = {};
export const on = { pause() { }, mute() { }, again() { } };
const slash = () => G.slashQ = BUF, parry = () => G.parryQ = .1, $ = id => document.getElementById(id);
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; const c = e.code; if (G.mode === 'play' && /^(Arrow|Space)/.test(c)) e.preventDefault(); if (e.repeat) return; keys[c] = 1;
  if (c === 'KeyJ' || c === 'KeyX') slash(); if (c === 'KeyK' || c === 'KeyC' || c === 'ShiftLeft') parry();
  if ((c === 'Escape' || c === 'KeyP') && (G.mode === 'play' || G.mode === 'paused')) on.pause(); if (c === 'KeyM') on.mute(); if (c === 'KeyR' && G.mode === 'over') on.again();
});
addEventListener('keyup', e => { keys[e.code] = 0; });
export const clear = () => { for (const k in keys) keys[k] = 0; G.slashQ = G.parryQ = 0; };
addEventListener('blur', () => { clear(); if (G.mode === 'play' && !window.__TEST) on.pause(); });
$('c').addEventListener('pointerdown', e => { if (e.pointerType !== 'touch') e.button === 2 ? parry() : slash(); });
document.addEventListener('contextmenu', e => { if (e.target.closest('#stick,.pad,#c')) e.preventDefault(); });
export function readInput() {
  const I = G.I, k = keys; if (G.bot) { G.bot(); return; }
  I.x = (k.ArrowRight || k.KeyD ? 1 : 0) - (k.ArrowLeft || k.KeyA ? 1 : 0); I.y = (k.ArrowUp || k.KeyW ? 1 : 0) - (k.ArrowDown || k.KeyS ? 1 : 0); I.jump = !!k.Space || touch.jump;
  if (Math.abs(touch.x) > .25) I.x = clamp(touch.x * 1.3, -1, 1); if (Math.abs(touch.y) > .5) I.y = Math.sign(touch.y);
  const g = [...(navigator.getGamepads?.() || [])].find(Boolean); if (!g) return; const x = g.axes[0] || 0, y = g.axes[1] || 0, b = i => !!g.buttons[i]?.pressed;
  if (Math.abs(x) > .2) I.x = x; if (Math.abs(y) > .5) I.y = -Math.sign(y); if (b(14)) I.x = -1; if (b(15)) I.x = 1; if (b(12)) I.y = 1; if (b(13)) I.y = -1; I.jump ||= b(0);
  const now = { s: b(2), g: b(1) || b(4) || b(5), p: b(9) }; if (now.s && !pad.s) slash(); if (now.g && !pad.g) parry(); if (now.p && !pad.p) on.pause(); pad = now;
}
const touchy = () => document.body.classList.add('touch'); if (matchMedia('(pointer:coarse)').matches) touchy(); addEventListener('touchstart', touchy, { once: true, passive: true });
const st = $('stick'), nub = st.firstElementChild; let id = null;
const move = e => { const r = st.getBoundingClientRect(), x = clamp((e.clientX - r.left - r.width / 2) / 50, -1, 1), y = clamp((e.clientY - r.top - r.height / 2) / 50, -1, 1); touch.x = x; touch.y = -y; nub.style.transform = `translate(${x * 38}px,${y * 38}px)`; };
st.onpointerdown = e => { id = e.pointerId; st.setPointerCapture(id); move(e); }; st.onpointermove = e => { if (e.pointerId === id) move(e); }; st.onpointerup = st.onpointercancel = () => { id = null; touch.x = touch.y = 0; nub.style.transform = ''; };
const j = $('tj'); j.onpointerdown = e => { j.setPointerCapture(e.pointerId); touch.jump = true; }; j.onpointerup = j.onpointercancel = () => touch.jump = false; $('ts').onpointerdown = slash; $('tp').onpointerdown = parry;
