// Timing markers: solid, still, and drawn above everything.
// A yellow disc is a cut, a red diamond is a deflect. The outer ring lands on the shape exactly on the beat.
import { G, V, clamp } from './state.js';
import { cam, view } from './world.js';
import { opt } from './settings.js';
import { beat } from './rhythm.js';
const cv = document.getElementById('marks'), c = cv.getContext('2d'), INK = '#101a30', PAPER = '#fff8e6', CUT = '#ffc914', HIT = '#e3271b', v = V();
const SIZE = { small: .78, normal: 1, large: 1.3 }; let w = 0, h = 0, bursts = [];
function fit() { const d = Math.min(devicePixelRatio || 1, 2); if (w === view.w && h === view.h) return; w = view.w; h = view.h; cv.width = w * d; cv.height = h * d; c.setTransform(d, 0, 0, d, 0, 0); c.lineJoin = c.lineCap = 'round'; }
const base = () => clamp(Math.min(w, h * 1.4) * .034, 22, 40) * SIZE[opt.marks];
function spot(p) { v.copy(p).project(cam); if (v.z > 1) return null; const m = base() * 1.5; return { x: clamp((v.x * .5 + .5) * w, m, w - m), y: clamp((.5 - v.y * .5) * h, Math.max(m, view.small ? 92 : 110), h - m) }; }
function shape(x, y, r, red) { c.beginPath(); if (red) { const k = r * 1.2; c.moveTo(x, y - k); c.lineTo(x + k, y); c.lineTo(x, y + k); c.lineTo(x - k, y); c.closePath(); } else c.arc(x, y, r, 0, 7); }
const line = (width, col) => { c.lineWidth = width; c.strokeStyle = col; c.stroke(); };
function glyph(x, y, r, m) { // an arrow for a direction, a blade stroke for any cut, a bar for a guard
  c.save(); c.translate(x, y); c.strokeStyle = m.red ? PAPER : INK; c.lineWidth = r * .24; c.beginPath(); const k = r * .5;
  const head = (a) => { c.save(); c.rotate(a); c.moveTo(0, k); c.lineTo(0, -k); c.moveTo(-k * .75, -k * .25); c.lineTo(0, -k); c.lineTo(k * .75, -k * .25); c.restore(); };
  if (m.red) { c.moveTo(-k, -k * .45); c.lineTo(k, -k * .45); c.moveTo(-k, k * .45); c.lineTo(k, k * .45); } else if (m.arrow === 'up') head(0); else if (m.arrow === 'down') head(Math.PI); else if (m.arrow === 'side') { c.moveTo(-k, 0); c.lineTo(k, 0); for (const s of [-1, 1]) { c.moveTo(s * k * .4, -k * .6); c.lineTo(s * k, 0); c.lineTo(s * k * .4, k * .6); } } else { c.moveTo(-k * .75, k * .75); c.lineTo(k * .75, -k * .75); }
  c.stroke(); c.restore();
}
export function burst(p, q, red) { const s = spot(p); if (s) bursts.push({ ...s, q, red, t: G.clock * 1000 }); }

// each mark: { p, left (seconds), red, big, arrow, first, open }
export function drawMarks(list) {
  fit(); c.clearRect(0, 0, w, h); const R = base(), now = G.clock * 1000; if (G.mode !== 'play') { bursts = []; return; }
  const sp = G.S.sp; if (sp) { // vermilion strokes hang in the air until the sword goes home
    for (const l of sp.lines) { const e = Math.min(1, (now - l.t) / 70), L = Math.max(w, h) * .62 * l.w * e, cx = w * (.5 + l.x), cy = h * (.45 + l.y), dx = Math.cos(l.a), dy = Math.sin(l.a), k = R * .34; c.beginPath(); c.moveTo(cx - dx * L, cy - dy * L); c.quadraticCurveTo(cx - dy * k, cy + dx * k, cx + dx * L, cy + dy * L); c.quadraticCurveTo(cx + dy * k, cy - dx * k, cx - dx * L, cy - dy * L); c.fillStyle = HIT; c.fill(); }
    const f = Math.max(0, (sp.end - beat.pos) / (sp.end - sp.from)), bw = Math.min(420, w * .6), by = h * (h > w ? .56 : .74); c.fillStyle = INK; c.fillRect(w / 2 - bw / 2 - 5, by - 5, bw + 10, 22); c.fillStyle = PAPER; c.fillRect(w / 2 - bw / 2, by, bw, 12); c.fillStyle = HIT; c.fillRect(w / 2 - bw / 2, by, bw * f, 12); return;
  }
  const on = list.filter((m, i) => !view.small || !m.note || m.first || list.filter(o => o.note).indexOf(m) < 2).map(m => ({ ...m, s: spot(m.p) })).filter(m => m.s);
  bursts = bursts.filter(b => now - b.t < 230); for (const b of bursts) { const k = (now - b.t) / 230, e = 1 - (1 - k) ** 3; c.globalAlpha = 1 - k; shape(b.x, b.y, R * (1.1 + e * (.5 + b.q * .4)), b.red); line((1 - k) * (9 + b.q * 7) + 5, INK); line((1 - k) * (9 + b.q * 7), b.q === 2 ? PAPER : b.red ? HIT : CUT); if (b.q === 2) for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + .39, r0 = R * (1.5 + e * 1.3), r1 = r0 + R * .8 * (1 - k); c.beginPath(); c.moveTo(b.x + Math.cos(a) * r0, b.y + Math.sin(a) * r0); c.lineTo(b.x + Math.cos(a) * r1, b.y + Math.sin(a) * r1); line(9, INK); line(5, CUT); } c.globalAlpha = 1; }
  // the order of what is coming: a thread from one to the next
  const q = on.filter(m => m.note); for (let i = q.length - 1; i > 0; i--) { c.beginPath(); c.moveTo(q[i - 1].s.x, q[i - 1].s.y); c.lineTo(q[i].s.x, q[i].s.y); c.setLineDash([2, R * .42]); line(R * .26, INK); line(R * .14, PAPER); c.setLineDash([]); }
  for (const m of [...on].reverse()) {
    const { x, y } = m.s, col = m.red ? HIT : CUT, next = m.note && !m.first, r = R * (m.big ? 1.3 : 1) * (next ? .52 : 1), hot = !next && !m.open && Math.abs(m.left) < .07;
    shape(x, y, r + (next ? 5 : 8), m.red); c.fillStyle = PAPER; c.fill(); line(next ? 3 : 4, INK); shape(x, y, r, m.red); c.fillStyle = hot ? PAPER : col; c.fill(); line(next ? 2.5 : 4, INK);
    if (m.holding !== undefined) { c.beginPath(); c.arc(x, y, r + 20, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * m.holding); line(22, INK); line(15, CUT); c.fillStyle = INK; c.font = `800 ${r * .5}px Georgia,serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('HOLD', x, y); continue; }
    if (next) continue; if (m.hold) { c.fillStyle = INK; c.font = `800 ${r * .5}px Georgia,serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('HOLD', x, y + 1); } else glyph(x, y, r, hot ? { ...m, red: false, arrow: m.red ? 'x' : m.arrow } : m);
    if (m.open) { shape(x, y, r + 14 + Math.sin(now * .014) * 5, false); line(11, INK); line(6, CUT); continue; }
    if (m.left > 0) { const k = r + 8 + clamp(m.left, 0, 1.2) * R * (view.small ? 2.2 : 2.9); c.globalAlpha = clamp((1.3 - m.left) * 5, 0, 1); shape(x, y, k, m.red); line(13, INK); line(8.5, PAPER); shape(x, y, k, m.red); line(5, col); c.globalAlpha = 1; }
  }
}
