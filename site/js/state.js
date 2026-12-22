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

export const G = { S: null, mode: 'title', bot: null, I: { x: 0, y: 0, jump: false }, slashQ: 0, parryQ: 0 };

export const freshState = () => ({
  mode: 'wave', time: 0, dt: 0, stage: 0, stageT: 0, ts: 1, stop: 0,
  // on the face: phi is how far up, th the board's heading, vs / fz the velocity up the face / down the line
  phi: .15, th: .2, vs: 8, fz: 46, z: 0, steer: 0, load: 0, slip: 0, comp: 0, compV: 0, charge: 0, prime: 0, primeT: 0, held: false,
  // in the air
  x: 0, y: 0, vx: 0, vy: 0, spin: 0, spinV: 0, flip: 0, flipV: 0, spinN: 0, flipN: 0, airT: 0, airTop: 0, transfer: false, tuck: 0,
  pos: V(), tan: V(-1, 0, 0), normal: V(0, 1, 0), q: new THREE.Quaternion(),
  hp: T.hp, safe: 1.5, wipeT: 0, stum: 0, arm: T.arm, chain: 0, cool: 0, lunge: null, target: null, lastCut: '', atkT: 13, focus: 0,
  parryT: 0, parryAge: 9, parryCool: 0,
  score: 0, pend: 0, mult: 1, last: '', bankT: 0, cleanRow: 0,
  gateN: 0, gateT: -9, nextZ: -170, barrel: 0, inTube: false, lipT: 0, topTh: 0, topT: 0,
  open: 0, wakeZ: 0, shake: 0, flash: 0, band: { x: 0, on: 0, t: 0, hit: 0 }, B: null, final: '', over: false, boltT: 5,
  seen: {}, stats: { gulls: 0, chain: 0, air: 0, bank: 0, deflects: 0, counters: 0, gates: 0, tube: 0, gold: 0, stage: 0, cleanRow: 0, bossLives: 0, hurtBefore: 0, transfers: 0, both: false, won: false, hp: 0 }
});
