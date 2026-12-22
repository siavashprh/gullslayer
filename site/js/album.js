// The album: the game keeps the best picture of each feat, as a print you made yourself.
// A feat calls snap(); the next drawn frame after a short wait becomes the plate.
import { G } from './state.js';

export const VIEWS = {
  barrel: ['Inside the wave', 'Ride a barrel for 2 seconds'], junk: ['Kindling at sea', 'Smash 6 things in a row'], boat: ['A boat, divided', 'Cut a boat in two'], deck: ['Guest on a small boat', 'Land on a boat'],
  high: ['Wind above the lip', 'Fly 60 metres up'], phrase: ['Seven gulls, one breath', 'Cut a whole phrase without a miss'], koi: ['Two halves of a carp', 'Split a carp streamer'], gold: ['The golden gull', 'Cut a golden gull'],
  ink: ['One stroke', 'Spend the ink'], tako: ['Sashimi for a village', 'Slice the octopus'], slain: ['Fall of the albatross', 'Slay the albatross'], stars: ['Fuji from the stars', 'Leave the sea behind']
};
const ORDER = ['stars', 'slain', 'tako', 'ink', 'deck', 'koi', 'barrel', 'gold', 'phrase', 'high', 'boat', 'junk'], KEY = 'gullslayer.prints', W = 1120, H = 630;
let kept = {}; try { kept = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { }
let run = {}, due = null;
export const albumClear = () => { run = {}; due = null; };
export function snap(k, score = 1, wait = .14) { if (G.mode !== 'play' || run[k]?.score >= score || due && ORDER.indexOf(due.k) < ORDER.indexOf(k)) return; due = { k, score, at: performance.now() + wait * 1000 }; }
// called straight after drawing, while the picture is still on the canvas
export function albumStep(src) {
  if (!due || performance.now() < due.at || G.mode !== 'play' && G.mode !== 'over') return; const c = run[due.k]?.c || document.createElement('canvas'); c.width = W; c.height = H;
  const k = Math.max(W / src.width, H / src.height), w = W / k, h = H / k; c.getContext('2d').drawImage(src, (src.width - w) / 2, (src.height - h) / 2, w, h, 0, 0, W, H); run[due.k] = { c, score: due.score }; due = null;
}
const small = c => { const o = document.createElement('canvas'); o.width = 640; o.height = 360; o.getContext('2d').drawImage(c, 0, 0, 640, 360); return o.toDataURL('image/jpeg', .74); };
// at the end of a run, better pictures replace the old ones. Returns what is new, and the best of the run.
export function albumBind() {
  const fresh = []; for (const k in run) { if (!kept[k]) fresh.push(k); if (!kept[k] || run[k].score >= kept[k].score) kept[k] = { score: run[k].score, src: small(run[k].c), day: new Date().toISOString().slice(0, 10) }; }
  try { localStorage.setItem(KEY, JSON.stringify(kept)); } catch { }
  const top = ORDER.find(k => fresh.includes(k)) || ORDER.find(k => run[k]); return { fresh, top: top && { k: top, src: run[top].c.toDataURL('image/jpeg', .85) } };
}
export const albumCount = () => Object.keys(kept).filter(k => VIEWS[k]).length;
export const albumHTML = () => Object.entries(VIEWS).map(([k, [name, how]]) => kept[k] ? `<button class="pl" data-print="${k}"><img src="${kept[k].src}" alt=""><b>${name}</b></button>` : `<div class="pl no"><i></i><b>${how}</b></div>`).join('');
export const printOf = k => kept[k]?.src;

// the finished sheet: paper margin, title cartouche, red seal
export async function printSheet(k, src) {
  await document.fonts?.ready; const im = new Image(); im.src = src; await im.decode(); const m = 64, w = 1280, h = 720, c = document.createElement('canvas'); c.width = w + m * 2; c.height = h + m * 2 + 40; const x = c.getContext('2d'), INK = '#14213a';
  x.fillStyle = '#f3e8cf'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, m, m, w, h); x.strokeStyle = INK; x.lineWidth = 5; x.strokeRect(m, m, w, h);
  x.fillStyle = INK; x.font = '44px "Yuji Boku",Georgia,serif'; x.textBaseline = 'middle'; x.fillText(VIEWS[k][0], m, h + m + 54); x.font = '800 20px "Shippori Mincho",Georgia,serif'; x.textAlign = 'right'; x.fillText('Gullslayer  ' + (kept[k]?.day || ''), c.width - m - 74, h + m + 56);
  x.save(); x.translate(c.width - m - 28, h + m + 54); x.rotate(-.05); x.fillStyle = '#b93522'; x.fillRect(-27, -27, 54, 54); x.strokeStyle = '#f3e8cf'; x.lineWidth = 4; x.lineCap = 'round'; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(0, 6); x.quadraticCurveTo(s * 9, -12, s * 19, -3); x.stroke(); } x.beginPath(); x.moveTo(-17, 15); x.lineTo(17, 15); x.stroke(); x.restore();
  return new Promise(r => c.toBlob(r, 'image/png'));
}
