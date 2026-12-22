// Rides on the title screen, and plays whole runs in tests.
// skill 1 deflects, reads guards and mixes cuts; skill 0 holds climb and mashes one button.
import { G, clamp } from './state.js';
import { T, STAGES } from './config.js';
import { boats, boss } from './world.js';
import { surfaceY } from './physics.js';
import { threats, layFlock } from './combat.js';
import { bossThreat } from './boss.js';
import { canTransfer, runTarget } from './rules.js';
let t = 0, n = 0, react = {};
export const makeBot = (skill, slip = .12) => () => {
  const { S, I } = G; I.x = I.y = 0; I.jump = false; n++;
  if (skill) for (const h of [...threats(), bossThreat()].filter(Boolean)) if (h.left < .11 && S.parryAge > .5) { G.parryQ = Math.random() < slip ? 0 : .1; if (!G.parryQ) S.parryAge = 0; }
  if (S.mode === 'wave') {
    t += S.dt; const up = t > (skill ? 3.2 : 1.5); let goal = up ? 1.3 : 0;
    if (skill) { if (S.band.on) goal = S.band.x > .6 ? S.band.x - .8 : S.band.x + .8; for (const b of boats) if (b.on && S.z - b.z > 0 && S.z - b.z < 48 && Math.abs(b.phi - S.phi) < .35) goal = b.phi + (b.phi > .4 ? -.6 : .6); if (S.target && n % 8 === 0) G.slashQ = .1; }
    const lane = skill && S.run && !S.band.on ? runTarget(20) : null; if (lane != null) { I.x = clamp(-(Math.atan2((lane - S.phi) * 26, 20) - S.th) * 4, -1, 1); if (Math.abs(I.x) < .3) I.x = 0; I.jump = S.phi > .8; t = S.run.passed >= S.run.line.length - 1 ? 9 : 2.6; return; }
    const d = goal - S.phi; if (Math.abs(d) > .08) I.x = up && d > 0 ? (S.th > 1.2 ? 0 : -1) : clamp(-d * 2.5, -1, 1); I.jump = up && (S.phi < 1.12 || !skill); if (up && S.phi > .9 && canTransfer() && (S.stageT > STAGES[S.stage].len * .8)) I.y = 1;
    if (!skill && n % 6 === 0) G.slashQ = .1;
  } else if (S.mode === 'air') {
    t = 0; const low = S.vy < 0 && S.y - surfaceY(S.x, S.z) < 26; if (low || S.airT < .3 || S.transfer && S.airT < .6) return;
    if (!skill) { if (n % 6 === 0) G.slashQ = .1; return; }
    const b = S.target; if (b && S.cool <= 0 && !S.lunge && n % 9 === 0) { const d = b === boss && S.B.st !== 'stun' ? S.B.guard : b.type === 'armor' && b.hp > 1 ? 'down' : ['side', 'up', 'down'][(S.chain + 1) % 3]; I.y = d === 'up' ? 1 : d === 'down' ? -1 : 0; G.slashQ = .02; }
    else if (!b && S.airT < 1.6) I.x = 1;
  }
};
