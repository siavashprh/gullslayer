// Rides on the title screen, and plays whole runs in tests.
// skill 1 plays the beat with an error of about sd seconds; skill 0 holds climb and mashes one button.
import { G, clamp } from './state.js';
import { STAGES } from './config.js';
import { boats, flotsam } from './world.js';
import { surfaceY } from './physics.js';
import { threats } from './combat.js';
import { left, beat } from './rhythm.js';
import { takoThreats, takoOpen, takoBusy } from './tako.js';
import { bossThreat } from './boss.js';
import { canTransfer, runTarget } from './rules.js';
let t = 0, n = 0, pe = 0;
export const makeBot = (skill, slip = .12, sd = .045) => () => {
  const { S, I } = G; I.x = I.y = 0; I.jump = false; n++;
  if (S.sp) { if (n % 7 === 0) G.slashQ = .05; return; } if (skill && S.ink >= 1 && (S.ph || S.B)) G.inkQ = .1;
  if (skill) for (const h of [...threats(), bossThreat(), ...takoThreats()].filter(Boolean)) if (h.left < pe && S.parryAge > .5) { pe = .02 + (Math.random() + Math.random() + Math.random() - 1.5) * sd * 2 - .02; G.parryQ = Math.random() < slip ? 0 : .1; if (!G.parryQ) S.parryAge = 0; }
  if (S.mode === 'wave') {
    t += S.dt; const up = t > (skill ? 3.2 : 1.5); let goal = up ? 1.3 : 0;
    if (skill) { if (S.band.on) goal = S.band.x > .6 ? S.band.x - .8 : S.band.x + .8; for (const b of boats) if (b.here && b.on && S.z - b.z > 0 && S.z - b.z < 20 && Math.abs(b.phi - S.phi) < .25) G.slashQ = .1; for (const b of boats) if (b.here && b.on && n % 7 > 4 && S.z - b.z > 0 && S.z - b.z < 48 && Math.abs(b.phi - S.phi) < .35) goal = b.phi + (b.phi > .4 ? -.6 : .6); if (S.target && n % 8 === 0) G.slashQ = .1; }
    const lane = skill && S.run && S.z < S.run.z0 + 70 && !S.band.on ? runTarget(20) : null; if (lane != null) { I.x = clamp(-(Math.atan2((lane - S.phi) * 26, 20) - S.th) * 4, -1, 1); if (Math.abs(I.x) < .3) I.x = 0; I.jump = S.held; t = S.run.passed >= S.run.line.length - 1 ? 9 : 2.6; return; }
    if (skill && takoBusy()) { const a = takoOpen()[0]; if (a) { goal = a.phi; if (n % 9 === 0) G.slashQ = .1; } t = Math.min(t, S.K.t % 16 > 12 ? 9 : 3); }
    const junk = skill && !S.band.on && flotsam.filter(o => o.on && o.here && S.z - o.z > 3 && S.z - o.z < 70).sort((a, b) => b.z - a.z)[0]; if (junk) { goal = junk.phi; t = Math.min(t, 3); }
    const d = goal - S.phi; if (Math.abs(d) > .08) I.x = up && d > 0 ? (S.th > 1.2 ? 0 : -1) : clamp(-d * 2.5, -1, 1); I.jump = up && (S.phi < 1.12 || !skill); if (up && S.phi > .9 && canTransfer() && (S.stageT > STAGES[S.stage].len * .8)) I.y = 1;
    if (!skill && n % 6 === 0) G.slashQ = .1;
  } else if (S.mode === 'air') {
    t = 0; if (!skill) { if (S.airT > .3 && n % 6 === 0) G.slashQ = .1; return; }
    const h = S.ph?.hold; if (h) { h.e ??= (Math.random() + Math.random() + Math.random() - 1.5) * sd * 2; G.hold = (h.end - beat.pos) * beat.spb > h.e; return; } G.hold = true;
    const q = S.ph?.notes[0]; if (!q) return; if (q.e === undefined) { q.e = (Math.random() + Math.random() + Math.random() - 1.5) * sd * 2; q.skip = Math.random() < slip; } // three dice make a human-looking error
    if (left(q) < .22 && q.dir) I.y = q.dir === 'up' ? 1 : q.dir === 'down' ? -1 : 0;
    if (!q.skip && !q.done && left(q) <= q.e + .008) { q.done = true; if (q.red) G.parryQ = .05; else G.slashQ = .05; }
  }
};
