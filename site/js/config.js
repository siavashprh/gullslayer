// Every number worth tuning lives here.
export const T = {
  // surfing
  push: 9.4, drag: .0040, minV: 20, maxV: 98, turn: 3.1, grip: 7.5, faceG: 17, lip: 1.46,
  // air
  airG: 26, kick: 7, pop: 25, airAcc: 20, spin: 8.6, flip: 7.4, spinAcc: 34, level: 7, tol: .75,
  // sword
  arm: 5, grit: 3, bossReach: 80, // cuts in a jump: a base, plus what riding earns
  // rhythms, as beats between gulls; one is drawn after another through a jump
  patterns: [
    [[1, 1, 1, 1], [1, 1, 2], [2, 1, 1]],
    [[1, 1, 1, 1], [1, .5, .5, 1], [1, 1, .5, .5]],
    [[1, .5, .5, 1], [.5, .5, 1], [1.5, .5, 1], [1, 1, 1, 1]],
    [[1, 1, 1, 1], [1, 1, .5, .5], [1.5, .5, 1, 1]]
  ],
  // deflects
  window: .20, windowMash: .08, tell: .95, dive: .42,
  hp: 4, countersPerHeal: 3, rest: [24, 34, 46, 60, 75],
  bossTime: 140, bossGuard: [0, 7, 6, 5], bossPosture: 36
};

const wave = (o) => o;
// Each stage is its own wave, reached by launching over the back of the last one.
export const STAGES = [
  wave({ mood: 0, sunAt: [.58, .27], name: 'Dawn swell', sub: '', a: 26, b: 23, curl: .75, len: 46, rain: 0, mus: 0, cap: 7, atk: [6.5, 9], first: 13,
    deep: '#1f3f6b', mid: '#4a7ea3', pale: '#a9c6cc', foam: '#f5ecd6', haze: '#ecdcb8', top: '#b9a981', cloud: '#e3cfa4', fuji: '#3d5b7f', sun: '#c8412b' }),
  wave({ mood: 1, sunAt: [.62, .42], name: 'Black rain', sub: 'Helmets: hold down and slash', a: 40, b: 28, curl: 1, len: 46, rain: 1, mus: 1, cap: 9, atk: [4.5, 6.5], first: 5,
    deep: '#1a2f52', mid: '#3d6486', pale: '#8fb0ba', foam: '#efe8d6', haze: '#b9b8a8', top: '#47566a', cloud: '#7d8791', fuji: '#2c3d58', sun: '#a9a898' }),
  wave({ mood: 2, sunAt: [.133, .372], name: 'The great wave', sub: 'Steeper. Higher.', a: 38, b: 47, curl: .85, len: 46, rain: 0, mus: 2, cap: 12, atk: [3.4, 5], first: 5,
    deep: '#183a66', mid: '#3f7ba0', pale: '#a6cbd0', foam: '#fbf2dc', haze: '#eec79a', top: '#2f5f8c', cloud: '#f3e6c9', fuji: '#a8432c', sun: '#d9502f' }),
  wave({ mood: 3, sunAt: [.66, .40], name: 'The albatross', sub: 'Cut on the beat, where the arrow points', a: 40, b: 38, curl: .8, len: 1e9, rain: .35, mus: 3, cap: 3, atk: [9, 13], first: 12,
    deep: '#142746', mid: '#345a80', pale: '#8fb3c2', foam: '#f3ead4', haze: '#c98f6c', top: '#1b2846', cloud: '#3c4a68', fuji: '#1d2a48', sun: '#f3e3bb' })
];
export const SPACE = { mood: 3, sunAt: [.66, .40], rain: 0, deep: '#10203f', mid: '#2c4f78', pale: '#86a9bd', foam: '#f6edd8', haze: '#34416e', top: '#070c1f', cloud: '#18234a', fuji: '#141d3a', sun: '#f3e3bb' };

export const RANKS = ['', 'Ripple', 'Swell', 'Breaker', 'Monster', 'Great wave'];

// Each win opens the next tide. Rules add up.
export const TIDES = [['First tide', 'The sea as it is'], ['Second tide', 'Faster rhythms, quicker attacks'], ['Third tide', 'Tighter timing, and breath is slower to return'], ['Fourth tide', 'One breath fewer'], ['Spring tide', 'Red diamonds everywhere']];

// Three are open at a time. Finishing one brings in the next and may unlock a sash.
export const GOALS = [
  ['Deflect 5 attacks in one run', s => s.deflects >= 5], ['Cut 6 gulls in one jump', s => s.chain >= 6], ['Reach the albatross', s => s.stage >= 3],
  ['Ride a barrel for 4 seconds', s => s.tube >= 4], ['Fly 90 metres above the lip', s => s.air >= 90], ['Land 3 clean landings in a row', s => s.cleanRow >= 3],
  ['Break the albatross once', s => s.bossLives >= 1], ['Cut a golden gull', s => s.gold >= 1], ['Pass 9 gates', s => s.gates >= 9],
  ['Bank 25,000 in one landing', s => s.bank >= 25000], ['Do 3 counter cuts', s => s.counters >= 3], ['Slay the albatross', s => s.won],
  ['Cut 80 gulls in one run', s => s.gulls >= 80], ['Deflect 20 attacks in one run', s => s.deflects >= 20], ['Spin and flip in the same jump', s => s.both],
  ['Bank 60,000 in one landing', s => s.bank >= 60000], ['Slay it with 3 breaths left', s => s.won && s.hp >= 3], ['Reach the albatross unhurt', s => s.stage >= 3 && s.hurtBefore === 0],
  ['Finish a shrine run', s => s.shrines >= 1], ['Collect 60 lanterns in one run', s => s.lanterns >= 60], ['Carry 4 powers at once', s => s.boons >= 4], ['Finish 4 shrine runs in one run', s => s.shrines >= 4],
  ['Keep a flow of 15', s => s.flow >= 15], ['Spend the ink', s => s.inks >= 1], ['Make 20 cuts with one pot of ink', s => s.inkBest >= 20], ['Split 5 carp streamers in one run', s => s.koi >= 5], ['Fill 6 pages of the album', s => s.album >= 6], ['Win on the second tide', s => s.won && s.tide >= 1], ['Slice the octopus', s => s.tako], ['Smash 40 things in one run', s => s.smashed >= 40], ['Sink 5 boats in one run', s => s.boats >= 5], ['Play a perfect phrase', s => s.phrases >= 1], ['Hit 60 perfect cuts in one run', s => s.perfects >= 60]
];
export const SASHES = [['Vermilion', '#c63d28', 0], ['Indigo', '#2f6fa8', 3], ['Gold', '#d99a2b', 6], ['Paper', '#f3e8cf', 10], ['Ink', '#18243c', 15]];

// Every wave has a danger while you ride it and a power you keep for the rest of the run.
// a, b, curl scale its shape; the rest scale what comes at you.
export const KINDS = [
  { id: 'open', name: 'Open water' },
  { id: 'tower', name: 'The tower', keep: 'Launch 20% higher', twist: 'Taller and steeper', col: '#e9c46a', b: 1.22, a: .92 },
  { id: 'iron', name: 'Iron tide', keep: 'Two more notes per jump', twist: 'Helmets everywhere', col: '#8d99a6', armor: 2.6 },
  { id: 'hungry', name: 'Hungry water', keep: 'Wider timing, and deflects heal sooner', twist: 'Twice as many red diamonds', col: '#d1492e', atk: .5 },
  { id: 'gold', name: 'Golden run', keep: 'All points up by half', twist: 'Twice the boats', col: '#f0b429', gold: 3.5, boats: 2 },
  { id: 'tube', name: 'The long barrel', keep: 'Barrels give back breath', twist: 'The roof comes down low', col: '#5fb3a1', curl: 1.7 },
  { id: 'powder', name: 'Powder keg', keep: 'Double blast, and a harder bounce from bombs', twist: 'Bombers in every flock', col: '#c2562d', bomber: 3 },
  { id: 'shrine', name: 'Shrine road', keep: 'Gates and lanterns count triple', twist: 'Fewer gulls to cut', col: '#d96c6c', shrine: true, cap: .6 }
];
// Lines through the gates, as heights up the face. Tested to be ridable; the last gate sits at the lip.
export const LINES = [
  [.3, .12, .3, .68, 1.12], [.75, .5, .2, .12, .4, .8, 1.15], [.15, .4, .72, .5, .2, .45, .85, 1.15], [.2, .5, .85, 1.15]
];
// Looks. The number is how many goals open it.
export const LOOKS = {
  coat: [['Indigo', { coat: '#23406b', leg: '#f3e8cf', belt: '#c63d28' }, 0], ['Persimmon', { coat: '#cf5b2e', leg: '#f3e8cf', belt: '#18243c' }, 1], ['Pine', { coat: '#3f6b4f', leg: '#e6d3a4', belt: '#d99a2b' }, 3], ['Crow', { coat: '#1b2233', leg: '#2b3448', belt: '#c63d28' }, 5], ['Plum', { coat: '#7a3f63', leg: '#f3e8cf', belt: '#d99a2b' }, 9], ['Snow', { coat: '#f3ecdc', leg: '#c9d3d6', belt: '#2f6fa8' }, 13]],
  hat: [['Straw hat', 'kasa', 0], ['Headband', 'band', 1], ['Topknot', 'knot', 2], ['Fox mask', 'fox', 6], ['War helmet', 'kabuto', 11], ['Gull', 'gull', 17]],
  board: [['Red sun', 'sun', 0], ['Checker', 'check', 1], ['Seigaiha', 'scales', 4], ['Black lacquer', 'lacquer', 7], ['Koi', 'koi', 10], ['Old door', 'door', 14]],
  blade: [['Katana', 'katana', 0], ['Oar', 'oar', 2], ['Great sword', 'nodachi', 5], ['Umbrella', 'umbrella', 8], ['Frozen tuna', 'tuna', 12]],
  flock: [['Gulls', 'gull', 0], ['Crows', 'crow', 2], ['Ducks', 'duck', 5], ['Cranes', 'crane', 9]]
};
