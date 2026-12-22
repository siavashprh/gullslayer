// One stroke. Playing well fills the ink pot. Spending it stops the world and drains it to
// black ink for four beats, in which every press is a cut. Nothing falls until the sword is sheathed.
import { G, V, rnd, pick } from './state.js';
import { beat, startPhrase, endPhrase } from './rhythm.js';
import { hero, parts, birds, boats, flotsam } from './world.js';
import { live, kill, spawn } from './combat.js';
import { points, smashBoat, smashJunk } from './rules.js';
import { bossInk } from './boss.js';
import { inkTako } from './tako.js';
import { rumble } from './input.js';
import { snap } from './album.js';
import { ui } from './hud.js';
import { fx } from './audio.js';
import { T } from './config.js';

export const fill = k => { const S = G.S; if (S.sp || S.final) return; const was = S.ink; S.ink = Math.min(1, S.ink + k); if (was < 1 && S.ink >= 1) { fx.full(); ui.judge('The ink is ready', 'good'); } };
const can = S => S.ink >= 1 && !S.sp && !S.final && (S.mode === 'wave' || S.mode === 'air' && !S.small) && S.stum <= 0;

function draw() {
  const S = G.S; S.ink = 0; const start = beat.pos; S.sp = { end: Math.ceil(start + .3) + 4, from: start, n: 0, lines: [] }; S.seen.ink = 1; endPhrase(true); S.stats.inks++; fx.draw(); hero.play('salute');
  // everything with wings is held in front of the blade
  let k = 0; for (const b of birds) { if (b.alive && b.st === 'fall') continue; if (!b.alive) spawn(b); b.st = 'held'; b.t = 0; const a = k * 2.4, r = 5 + Math.sqrt(k) * 4.6; b.at = V(Math.cos(a) * r * 1.25, 4 + Math.sin(a) * r * .55, -15 - (k % 3) * 5); if (++k >= 11) break; }
}
export function inkStep(real) {
  const S = G.S; if (G.inkQ > 0) { G.inkQ -= real; if (can(S)) { G.inkQ = 0; draw(); } } const p = S.sp; if (!p) return;
  S.ts = .1; S.safe = Math.max(S.safe, .5); S.key = 1; for (const b of birds) if (b.st === 'held') { const g = 1 - Math.exp(-7 * real); b.p.lerp(V().copy(S.pos).add(b.at), g); }
  if (G.slashQ > 0 || G.parryQ > 0) {
    G.slashQ = G.parryQ = 0; p.n++; hero.play(pick(['side', 'up', 'down']), 0, .2); fx.inkCut(p.n); S.kick = rnd(-1.2, 1.2); S.shake = Math.max(S.shake, .3); rumble(30, .5);
    const a = rnd(0, Math.PI); p.lines.push({ a, x: rnd(-.16, .16), y: rnd(-.14, .1), w: rnd(.6, 1.2), t: performance.now() }); if (p.lines.length > 26) p.lines.shift(); ui.judge(p.n + (p.n > 1 ? ' cuts' : ' cut'), 'perfect');
  }
  if (beat.pos >= p.end) sheathe();
}
function sheathe() {
  const S = G.S, n = Math.min(S.sp.n, 24); S.sp = null; S.key = 0; S.split = 1; S.stop = .16; S.shake = 1.3; S.flash = .5; S.ts = .35; hero.play('flourish'); fx.sheathe(); rumble(400, 1); let hit = 0;
  const reach = Math.ceil(n * .9); for (const b of birds) if (b.st === 'held') { if (hit < reach) { kill(b, pick(['side', 'up', 'down']), false, hit, 2); hit++; } else { b.st = 'fly'; b.home = { x: b.p.x, y: b.p.y + 15, rz: 50 }; } }
  if (n > 2) { for (const o of boats) if (o.on && S.z - o.z < 150 && S.z > o.z - 10) { smashBoat(o, 'cut', 'side'); hit++; } for (const o of flotsam) if (o.on && S.z - o.z < 150) { smashJunk(o); hit++; } bossInk(n); inkTako(); snap('ink', n, .22); }
  S.stats.inkBest = Math.max(S.stats.inkBest, n); points(140 * n + 160 * hit, n >= 18 ? 'One stroke, master' : 'One stroke', ''); S.mult = Math.min(12, S.mult + 1.5);
  if (S.mode === 'air') { S.vy = Math.max(S.vy, 24); S.arm = S.armMax; startPhrase(); } else { S.fz = Math.min(T.maxV, S.fz + 14); }
}
