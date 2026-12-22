// Every number worth tuning lives here.
export const T = {
  // surfing
  push: 9.4, drag: .0040, minV: 20, maxV: 98, turn: 3.1, grip: 7.5, faceG: 17, lip: 1.46,
  // air
  airG: 26, kick: 7, pop: 25, airAcc: 20, spin: 8.6, flip: 7.4, spinAcc: 34, level: 7, tol: .75,
  // sword
  arm: 8, bounce: [23, 20, 18, 16, 14, 12, 10, 8], reach: 34, bossReach: 80, lunge: .14,
  // deflects
  window: .20, windowMash: .08, tell: .95, dive: .42,
  hp: 4, countersPerHeal: 3,
  bossTime: 140, bossGuard: [0, 7, 6, 5], bossPosture: 36
};

const wave = (o) => o;
// Each stage is its own wave, reached by launching over the back of the last one.
export const STAGES = [
  wave({ name: 'Dawn swell', sub: '', a: 26, b: 23, curl: .75, len: 34, rain: 0, mus: 0, cap: 7, atk: [6.5, 9], first: 13,
    deep: '#1f3f6b', mid: '#4a7ea3', pale: '#a9c6cc', foam: '#f5ecd6', haze: '#ecdcb8', top: '#b9a981', cloud: '#e3cfa4', fuji: '#3d5b7f', sun: '#c8412b' }),
  wave({ name: 'Black rain', sub: 'Helmets: hold down and slash', a: 40, b: 28, curl: 1, len: 38, rain: 1, mus: 1, cap: 9, atk: [4.5, 6.5], first: 5,
    deep: '#1a2f52', mid: '#3d6486', pale: '#8fb0ba', foam: '#efe8d6', haze: '#b9b8a8', top: '#47566a', cloud: '#7d8791', fuji: '#2c3d58', sun: '#a9a898' }),
  wave({ name: 'The great wave', sub: 'Steeper. Higher.', a: 38, b: 47, curl: .85, len: 38, rain: 0, mus: 2, cap: 12, atk: [3.4, 5], first: 5,
    deep: '#183a66', mid: '#3f7ba0', pale: '#a6cbd0', foam: '#fbf2dc', haze: '#eec79a', top: '#2f5f8c', cloud: '#f3e6c9', fuji: '#a8432c', sun: '#d9502f' }),
  wave({ name: 'The albatross', sub: 'Cut where the arrow points', a: 40, b: 38, curl: .8, len: 1e9, rain: .35, mus: 3, cap: 3, atk: [9, 13], first: 12,
    deep: '#142746', mid: '#345a80', pale: '#8fb3c2', foam: '#f3ead4', haze: '#c98f6c', top: '#1b2846', cloud: '#3c4a68', fuji: '#1d2a48', sun: '#f3e3bb' })
];
export const SPACE = { rain: 0, deep: '#10203f', mid: '#2c4f78', pale: '#86a9bd', foam: '#f6edd8', haze: '#34416e', top: '#070c1f', cloud: '#18234a', fuji: '#141d3a', sun: '#f3e3bb' };

export const RANKS = ['', 'Ripple', 'Swell', 'Breaker', 'Monster', 'Great wave'];

// Three are open at a time. Finishing one brings in the next and may unlock a sash.
export const GOALS = [
  ['Deflect 5 attacks in one run', s => s.deflects >= 5], ['Cut 6 gulls in one jump', s => s.chain >= 6], ['Reach the albatross', s => s.stage >= 3],
  ['Ride a barrel for 4 seconds', s => s.tube >= 4], ['Fly 90 metres above the lip', s => s.air >= 90], ['Land 3 clean landings in a row', s => s.cleanRow >= 3],
  ['Break the albatross once', s => s.bossLives >= 1], ['Cut a golden gull', s => s.gold >= 1], ['Pass 9 gates', s => s.gates >= 9],
  ['Bank 25,000 in one landing', s => s.bank >= 25000], ['Do 3 counter cuts', s => s.counters >= 3], ['Slay the albatross', s => s.won],
  ['Cut 80 gulls in one run', s => s.gulls >= 80], ['Deflect 20 attacks in one run', s => s.deflects >= 20], ['Spin and flip in the same jump', s => s.both],
  ['Bank 60,000 in one landing', s => s.bank >= 60000], ['Slay it with 3 breaths left', s => s.won && s.hp >= 3], ['Reach the albatross unhurt', s => s.stage >= 3 && s.hurtBefore === 0]
];
export const SASHES = [['Vermilion', '#c63d28', 0], ['Indigo', '#2f6fa8', 3], ['Gold', '#d99a2b', 6], ['Paper', '#f3e8cf', 10], ['Ink', '#18243c', 15]];
