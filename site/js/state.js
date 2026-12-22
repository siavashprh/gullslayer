// The one mutable game state, plus small shared helpers.
import * as THREE from 'three';
import { T } from './config.js';
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const rnd = (a, b) => a + Math.random() * (b - a);
export const pick = l => l[Math.floor(Math.random() * l.length)];
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const turnGap = (a, p) => { const r = ((a % p) + p) % p; return Math.min(r, p - r); };
export const TAU = Math.PI * 2;

export const G = { S: null, mode: 'title', clock: 0, bot: null, I: { x: 0, y: 0, jump: false }, slashQ: 0, parryQ: 0, inkQ: 0, hold: false };

// riding well fills the sword arm for the next jump
export const grit = k => { const S = G.S; if (S.mode === 'wave') S.grit = Math.min(T.grit, S.grit + k); };

export const freshState = () => ({
  boons: [], swell: 1, perk: { launch: 1, arm: 0, window: 1, heal: T.countersPerHeal, points: 1, tube: false, blast: 1, gate: 1 }, tubeBreath: 0, omenT: 0, run: null, runCool: .2, front: undefined, lastSet: '', smash: 0, smashT: -9, lipSpray: 0, fishT: 4, whaleT: 14,
  mode: 'wave', time: 0, dt: 0, stage: 0, stageT: 0, ts: 1, stop: 0,
  // on the face: phi is how far up, th the board's heading, vs / fz the velocity up the face / down the line
  phi: .15, th: .2, vs: 8, fz: 46, z: 0, steer: 0, load: 0, slip: 0, comp: 0, compV: 0, charge: 0, prime: 0, primeT: 0, held: false,
  // in the air
  x: 0, y: 0, vx: 0, vy: 0, spin: 0, spinV: 0, flip: 0, flipV: 0, spinN: 0, flipN: 0, airT: 0, airTop: 0, transfer: false, tuck: 0,
  pos: V(), tan: V(-1, 0, 0), normal: V(0, 1, 0), q: new THREE.Quaternion(),
  hp: T.hp, maxHp: T.hp, gap: 1, pts: 1, safe: 1.5, wipeT: 0, stum: 0, arm: T.arm, armMax: T.arm, grit: 1, tide: 0, tight: 1, daily: false, chain: 0, cool: 0, punch: 0, kick: 0, key: 0, ink: 0, sp: null, split: 0, K: null, takoDone: false, omen: false, ph: null, flow: 0, target: null, atkT: 13, focus: 0,
  healAt: 0, parryT: 0, parryAge: 9, parryCool: 0,
  score: 0, pend: 0, mult: 1, last: '', bankT: 0, cleanRow: 0,
  gateN: 0, gateT: -9, barrel: 0, inTube: false, lipT: 0, topTh: 0, topT: 0,
  open: 0, wakeZ: 0, shake: 0, flash: 0, band: { x: 0, on: 0, t: 0, hit: 0 }, B: null, final: '', over: false, boltT: 5,
  seen: {}, stats: { gulls: 0, tide: 0, album: 0, chain: 0, air: 0, bank: 0, deflects: 0, counters: 0, shrines: 0, inks: 0, inkBest: 0, tako: false, koi: 0, smashed: 0, boats: 0, notes: 0, perfects: 0, flow: 0, phrases: 0, lanterns: 0, boons: 0, gates: 0, tube: 0, gold: 0, stage: 0, cleanRow: 0, bossLives: 0, hurtBefore: 0, transfers: 0, both: false, won: false, hp: 0 }
});
