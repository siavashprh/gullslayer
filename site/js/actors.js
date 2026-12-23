// Everything that moves: surfer, gulls, albatross, boats, gates, particles, brush strokes.
import * as THREE from 'three';
import { W, surf, skin, frame, arcLen, U, mistFrag, mistBlend, carried } from './wave.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0), _lt = V(), _ln = V();

const mats = {};
export function ink(color, side = THREE.FrontSide) {
  const k = color + side;
  return mats[k] ||= new THREE.ShaderMaterial({
    side, uniforms: { c: { value: new THREE.Color(color) } },
    vertexShader: `varying vec3 n;void main(){vec4 p=vec4(position,1.);
      #ifdef USE_INSTANCING
      p=instanceMatrix*p;
      #endif
      n=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*modelViewMatrix*p;}`,
    fragmentShader: `uniform vec3 c;varying vec3 n;void main(){vec3 m=normalize(n);if(!gl_FrontFacing)m=-m;
      float l=dot(m,normalize(vec3(.4,.85,.35)));
      vec3 s=c*vec3(.60,.68,.80);gl_FragColor=vec4(mix(s,c,smoothstep(-.12,-.08,l)),1.);}`
  });
}
const C = { cream: '#f3e8cf', indigo: '#23406b', dark: '#18243c', red: '#c63d28', straw: '#d9b26a', skin: '#e3b78e', steel: '#e6ebe8', wood: '#c79a5b', ochre: '#d99a2b', grey: '#7f8d99' };
const add = (g, geo, col, x = 0, y = 0, z = 0, side) => { const m = new THREE.Mesh(geo, ink(col, side)); m.position.set(x, y, z); g.add(m); return m; };

const bone = (g, r0, r1, col) => add(g, new THREE.CylinderGeometry(r1, r0, 1, 8), col);
const _d = V();
function setBone(m, a, b) {
  _d.subVectors(b, a); const l = _d.length() || 1e-4;
  m.position.copy(a).addScaledVector(_d, .5); m.scale.set(1, l, 1); m.quaternion.setFromUnitVectors(UP, _d.divideScalar(l));
}
const _m = V(), _b = V();
function ik(up, lo, a, b, l1, l2, bend) {
  _d.subVectors(b, a); let d = Math.min(_d.length(), l1 + l2 - .01); _d.normalize();
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  _b.copy(bend).addScaledVector(_d, -bend.dot(_d)).normalize();
  _m.copy(a).addScaledVector(_d, x).addScaledVector(_b, h);
  const mid = _m.clone(); setBone(up, a, mid); setBone(lo, mid, b);
}

// Base stances. The surfer eases between these, with cuts layered on top.
const pose = (hip, chest, head, hr, hl, sw) => ({ hip: V(...hip), chest: V(...chest), head: V(...head), hr: V(...hr), hl: V(...hl), sw: V(...sw) });
const POSES = {
  ride: pose([0, .98, .08], [.12, 1.62, -.1], [.14, 2.02, -.2], [.55, 1.35, .55], [.35, 1.45, -.75], [.35, .15, 1]),
  crouch: pose([-.05, .62, .15], [.3, 1.06, -.15], [.38, 1.42, -.32], [.55, .8, .7], [.5, .55, -.6], [.3, -.02, 1]),
  barrel: pose([.05, .7, .1], [.22, 1.22, -.1], [.2, 1.6, -.26], [.6, 1.0, .5], [-.62, 1.42, -.1], [.5, .1, 1]),
  rise: pose([0, 1.02, .05], [.05, 1.7, -.05], [.05, 2.12, -.12], [.5, 2.35, .25], [.1, 2.2, -.7], [.25, 1, .1]),
  hang: pose([0, .84, .05], [.12, 1.48, 0], [.12, 1.9, -.08], [.7, 1.75, .45], [.3, 1.6, -.9], [.5, .8, .35]),
  fall: pose([.02, .72, .1], [.2, 1.3, -.08], [.24, 1.7, -.22], [.75, 1.95, .55], [.45, 1.85, -.85], [.55, .85, .5]),
  tuck: pose([.02, .5, .12], [.26, .92, 0], [.34, 1.27, -.14], [.5, 1.5, .62], [.5, .2, -.1], [.2, .8, .7]),
  stum: pose([-.12, .8, .2], [-.2, 1.4, .2], [-.28, 1.78, .22], [.5, 1.9, .75], [.35, 1.95, -.6], [.6, .8, .5])
};
// A cut is an arc for the hands, a0 behind to a1 beyond, passing the target at t = HIT.
// Everything else follows from how a body throws a blade: hips lead, shoulders unwind after them,
// the arm comes next, and the blade trails the arm, then whips past it.
const TURN = Math.PI * 2, WIND = .16, HIT = .34, X = [1, 0, 0], Y = [0, 1, 0], F = [0, 0, -1];
const arc = (axis, a0, a1, o = {}) => ({ axis: V(...axis).normalize(), a0, a1, v: V(...F), c: V(.1, 1.5, -.05), r: .82, root: [0, 0, 0], dur: .6, two: 1, lean: 0, lag: 1, sink: 1, ...o });
const CUTS = {
  side: [
    arc([.05, 1, .30], -2.3, 2.3, { lean: .25 }), // two hands, right to left, falling
    arc([.05, 1, -.38], 2.4, -2.5, { lean: -.25, two: 0, lag: 1.25 }), // backhand, one arm thrown wide behind
    arc([0, 1, .1], -1.7, 3.1, { root: [0, 1, 0], dur: .66, two: 1, lag: .7 }), // a whole turn behind it
    arc([.1, 1, .75], -2.2, 2.0, { lean: .35, sink: 1.7 }), // from the shoulder down through the hip
    arc([-.1, 1, -.8], 2.2, -2.2, { lean: -.3, two: 0, lag: 1.2, sink: .4 }) // and back up along the same line
  ],
  up: [
    arc([1, .15, .25], -2.2, 2.0, { lean: -.15, sink: -1 }), arc([1, -.35, -.2], -2.0, 2.2, { two: 0, lag: 1.25, lean: .2, sink: -1.2 }),
    arc([1, -.1, 0], -1.9, 2.3, { root: [1, 0, 0], dur: .68, lag: .7, sink: -.4 })
  ],
  down: [
    arc([1, .1, -.1], 2.5, -1.35, { sink: 2 }), arc([1, .55, -.2], 2.4, -1.6, { sink: 1.6, lean: .25 }),
    arc([1, 0, .1], 2.3, -1.9, { root: [-1, 0, 0], dur: .68, lag: .7, sink: 1.2 })
  ]
};
const _a1 = V(), _a2 = V(), _a3 = V(), _u = V(0, 1, 0), hump = x => Math.sin(Math.max(0, Math.min(1, x)) * Math.PI), glide = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const _f1 = V(), _f2 = V(), _qi = new THREE.Quaternion(), KNEE_F = V(.95, .3, -.28), KNEE_B = V(.8, .1, -.55);
const blank = () => ({ hr: V(), hl: V(), sw: V(), twist: 0, hipZ: 0, hipY: 0, chZ: 0, chX: 0, chY: 0, p: 0 });
// the body at moment t of cut a, aimed yaw to the side
function swing(a, t, yaw, o) {
  const back = t < WIND ? glide(t / WIND) : 1, go = Math.max(0, Math.min(1, (t - WIND) / (HIT - WIND))), out = Math.max(0, (t - HIT) / .5), on = Math.min(1, out), dir = Math.sign(a.a1 - a.a0);
  const thru = 1 - (1 - on) ** 2.7, ang = t < HIT ? a.a0 * (.88 + .12 * back) * (1 - go ** 2.1) : a.a1 * (thru + .05 * hump((out - .55) / .9)); // the last few degrees overshoot and settle
  const lag = t < HIT ? hump((t - .07) / (HIT - .07)) * 1.0 + .25 * back * (1 - go) : -.5 * hump((t - HIT) / .34), blade = ang - dir * a.lag * lag;
  const flat = Math.abs(a.axis.y), lead = t < WIND ? -back : t < HIT ? -1 + 1.45 * go ** 1.4 : .45 + .55 * glide(on * 1.5);
  const d = _a1.copy(a.v).applyAxisAngle(a.axis, ang).applyAxisAngle(_u, yaw), reach = t < HIT ? .60 + .30 * go ** 2 : .90 - .26 * glide(on * 1.2);
  o.sw.copy(a.v).applyAxisAngle(a.axis, blade).applyAxisAngle(_u, yaw).normalize(); o.hr.copy(a.c).addScaledVector(d, reach * a.r / .82); o.hr.x += .1;
  // the other hand holds the end of the grip, or flies out behind as a counterweight
  o.hl.copy(o.hr).addScaledVector(o.sw, -.2); if (a.two < 1) { _a2.copy(a.c).addScaledVector(d, -.62 * (.55 + .45 * go)); _a2.y += .10 + .25 * hump(on); o.hl.lerp(_a2, 1 - a.two); }
  o.twist = dir * (flat * .95 + .15) * lead + yaw * .6 * Math.max(0, go); const hit = t < HIT ? go ** 2 : 1 - glide(on);
  o.hipZ = -.20 * hit + .10 * back * (1 - go); o.hipY = -.13 * a.sink * hit - .05 * back * (1 - go) * Math.abs(a.sink); o.chZ = .20 * back * (1 - go) - .30 * hit; o.chY = o.hipY * 1.15 - .08 * (1 - flat) * hit; o.chX = a.lean * hit; o.p = t < HIT ? .5 * go ** 2 : .5 + .5 * thru; return o;
}
const KEYS = { // simple held moves: [pose offsets for right hand, left hand, blade direction, duration]
  parry: { hr: V(.32, 1.62, -.5), hl: V(.3, 1.78, -.72), sw: V(-.85, .55, -.35), dur: .3 },
  deflect: { hr: V(.55, 1.95, -.35), hl: V(.3, 1.6, -.6), sw: V(-.55, .9, -.5), dur: .36, kick: .5 },
  thrust: { hr0: V(.55, 1.45, .75), hr: V(.12, 1.62, -.88), hl: V(.3, 1.4, .4), sw: V(-.02, .04, -1), dur: .56, kick: -1.1, roll: 1 },
  snap: { hr: V(.75, 1.5, .7), hl: V(-.35, 1.0, -.85), sw: V(.8, .3, .6), dur: .45, kick: .3 },
  flick: { hr: V(.72, 1.05, .15), hl: V(.3, 1.25, -.5), sw: V(.55, -.8, -.1), dur: .55, kick: .15 }, // shaking the blade clean
  salute: { hr: V(.5, 2.45, -.1), hl: V(.3, 1.3, -.8), sw: V(.35, 1, -.2), dur: .4, kick: -.25 },
  launch: { hr: V(.55, 2.5, .1), hl: V(.1, 2.4, -.5), sw: V(.1, 1, -.1), dur: .5 },
  stumble: { hr: V(.3, 2.0, .9), hl: V(.5, 2.0, -.4), sw: V(.3, .9, .8), dur: .6, kick: -.6 }
};

// Footwork. Each writes into o: the board's own position and turn (bx by bz, pitch yaw roll), where the feet go
// when they leave it (lf front, lb back, with how far off they are: of, ob), the hips (hy hz), a planted left hand (h, hw) and the body's tilt.
const MOVES = {
  stomp: { dur: .46, f(o, t) { const d = hump(t / .42), u = hump((t - .30) / .70); o.by = -.34 * d + .30 * u; o.pitch = -.22 * d + .42 * u; o.hy = .14 * d - .16 * u; } }, // legs punch down, then the knees come up
  kickflip: { dur: .52, f(o, t, s) { const a = glide((t - .10) / .66), u = hump(t / .92); o.roll = -s * TURN * a; o.by = .10 * hump(t); o.pitch = .55 * hump(t / .30); o.of = hump(t / .9); o.ob = hump((t - .06) / .84); o.lf.set(.10 - .30 * s * hump((t - .1) / .4), .20 + .55 * u, -.72); o.lb.set(.05, .20 + .62 * u, .50); o.hy = .16 * u; } },
  shove: { dur: .52, f(o, t, s) { const a = glide((t - .08) / .72), u = hump(t / .94); o.yaw = s * TURN * a; o.by = -.04 * u; o.of = o.ob = Math.min(1, u * 1.6); o.lf.set(.12, .22 + .50 * u, -.36); o.lb.set(.05, .22 + .56 * u, .38); o.hy = .12 * u; } },
  step: { dur: .56, f(o, t, s) { // off the board, two running steps on whatever is there, and back on as it comes round
    const on = glide(t / .14) * (1 - glide((t - .80) / .20)), a = t * 2.1 * Math.PI; o.of = o.ob = on; o.lf.set(.18, .62 + .42 * Math.cos(a), -.42 + .46 * Math.sin(a)); o.lb.set(.12, .62 - .42 * Math.cos(a), .10 - .46 * Math.sin(a));
    o.yaw = s * TURN * glide((t - .06) / .80); o.by = -.42 * hump(t); o.bz = .30 * hump(t); o.hy = .24 * hump(t); o.tx = -.22 * hump(t); } },
  vault: { dur: .60, f(o, t, s) { // one hand planted, hips up and over to the side, board coming round behind them
    const u = hump(t), g = glide(t); o.h.set(-.10 + .1 * s, .55 + .35 * g, -.85 + 1.0 * g); o.hw = glide(t / .14) * (1 - glide((t - .52) / .24)); o.tz = s * 1.05 * hump((t - .04) / .90); o.tx = -.40 * u; o.ty = -s * .7 * hump((t - .2) / .8); o.by = .30 * u; o.hy = -.08 * u; o.pitch = -.2 * u; o.y = .55 * u; } },
  swan: { dur: 1.1, f(o, t) { const u = hump(t); o.wide = u; o.tx = .50 * u; o.pitch = -.30 * u; o.hy = .12 * u; } } // laid out flat between two waves
};
const foot = () => ({ bx: 0, by: 0, bz: 0, pitch: 0, yaw: 0, roll: 0, of: 0, ob: 0, lf: V(), lb: V(), hy: 0, hz: 0, h: V(), hw: 0, tx: 0, ty: 0, tz: 0, y: 0, wide: 0 }), zero = o => { for (const k in o) if (typeof o[k] === 'number') o[k] = 0; return o; };
// Grabs, always with the free hand: where it takes the board (board space), how the board is pulled to it, and where the body goes
export const GRABS = [
  { name: 'Melon', at: V(-.45, .12, -.12), roll: -.42, yaw: .30, pitch: .12, chest: V(-.16, .02, -.06), hr: V(.62, 1.75, .75), sw: V(.35, .75, .6) },
  { name: 'Mute', at: V(.45, .12, -.36), roll: .38, yaw: -.28, pitch: .10, chest: V(.10, -.04, -.12), hr: V(.35, 1.70, .95), sw: V(.1, .6, .85) },
  { name: 'Nose grab', at: V(0, .30, -1.42), roll: 0, yaw: .12, pitch: .62, chest: V(.02, -.02, -.26), hr: V(.45, 1.75, .90), sw: V(.2, .7, .75) },
  { name: 'Method', at: V(-.46, .12, -.30), roll: -1.05, yaw: -.35, pitch: -.05, chest: V(-.10, .16, -.05), hr: V(.55, 2.05, .45), sw: V(.4, .95, .2) }
];

// Board art, drawn by the shader so it wraps the outline cleanly.
const DECKS = { sun: 0, check: 1, scales: 2, lacquer: 3, koi: 4, door: 5 };
const deckMat = () => new THREE.ShaderMaterial({
  uniforms: { k: { value: 0 } }, vertexShader: `varying vec3 n,p;void main(){p=position;n=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `uniform float k;varying vec3 n,p;const vec3 C=vec3(.953,.91,.81),I=vec3(.137,.25,.42),R=vec3(.776,.24,.157),D=vec3(.08,.12,.2),O=vec3(.85,.60,.17);
    float h(vec2 q){return fract(sin(dot(q,vec2(12.98,78.23)))*43758.5);}
    float vn(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    void main(){vec2 q=p.xz;vec3 c=C;
      if(k<.5){if(length(q-vec2(0,-.62))<.27)c=R;if(q.y>-.12&&abs(abs(q.x)-.12)<.035)c=I;}
      else if(k<1.5){vec2 g=floor(q/.23);c=mod(g.x+g.y,2.)<.5?I:C;}
      else if(k<2.5){vec2 g=q*2.6;c=C;for(int j=0;j<4;j++){float ro=floor(g.y*4.)+2.-float(j);vec2 ce=vec2(0.,ro/4.);float o=mod(ro,2.)*.5;ce.x=floor(g.x-o)+.5+o;float d=length(g-ce);if(d<.5&&g.y<ce.y+.02){c=fract(d*6.)<.5?I:C;break;}}}
      else if(k<3.5){c=D;float d=length(q-vec2(0,-.7));if(d<.25&&length(q-vec2(.09,-.76))>.21)c=O;if(abs(q.x)<.02&&q.y>-.2)c=O;if(vn(q*26.)>.86)c=O;}
      else if(k<4.5){float a=vn(q*vec2(4.5,2.6)+3.),b=vn(q*vec2(5.5,3.4)+17.);if(a>.55)c=R;if(b>.70)c=D;}
      else{c=vec3(.62,.42,.24);float pl=fract(q.x*4.4);c*=.88+.2*vn(vec2(q.x*30.,q.y*2.));if(pl<.07)c=vec3(.28,.17,.1);if(abs(q.y+.9)<.05||abs(q.y-.9)<.05)c=vec3(.40,.26,.15);if(length(q-vec2(.26,.1))<.06)c=O;}
      vec3 m=normalize(n);if(!gl_FrontFacing)m=-m;float l=dot(m,normalize(vec3(.4,.85,.35)));gl_FragColor=vec4(mix(c*vec3(.6,.68,.8),c,smoothstep(-.12,-.08,l)),1.);}` });

export class Surfer {
  constructor() {
    const g = this.g = new THREE.Group(); const s = this.s = new THREE.Group(); g.add(s); s.scale.setScalar(1.85);
    // pivot at the hips, so cuts that turn the whole body turn about its middle
    const pv = this.pv = new THREE.Group(); g.remove(s); g.add(pv); pv.position.y = 1.75; pv.add(s); s.position.y = -1.75;
    // board
    const sh = new THREE.Shape(); sh.moveTo(0, 2.1);
    sh.bezierCurveTo(.42, 1.5, .5, .4, .46, -.5); sh.bezierCurveTo(.42, -1.2, .3, -1.55, .16, -1.7); sh.lineTo(0, -1.5); sh.lineTo(-.16, -1.7);
    sh.bezierCurveTo(-.3, -1.55, -.42, -1.2, -.46, -.5); sh.bezierCurveTo(-.5, .4, -.42, 1.5, 0, 2.1);
    const bg = new THREE.ExtrudeGeometry(sh, { depth: .09, bevelEnabled: false, curveSegments: 10 }); bg.rotateX(-Math.PI / 2);
    const p = bg.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i); if (z < -.9) p.setY(i, p.getY(i) + (z + .9) ** 2 * .22); }
    bg.computeVertexNormals(); const board = this.bd = new THREE.Group(); s.add(board); const deck = new THREE.Mesh(bg, this.deck = deckMat()); board.add(deck);
    add(board, new THREE.BoxGeometry(.04, .3, .3), C.red, 0, -.14, 1.2);
    // body
    this.torso = bone(s, .23, .27, C.indigo); this.skirt = bone(s, .36, .2, C.indigo); this.belt = bone(s, .25, .25, C.red); this.nape = bone(s, .1, .08, C.skin);
    this.head = new THREE.Group(); s.add(this.head);
    add(this.head, new THREE.SphereGeometry(.17, 12, 10), C.skin);
    const hair = add(this.head, new THREE.SphereGeometry(.18, 10, 6, 0, 6.3, 0, 1.4), C.dark, 0, .02, 0), H = this.hats = {}, hatG = k => { const q = H[k] = new THREE.Group(); this.head.add(q); return q; }; let q;
    q = hatG('kasa'); add(q, new THREE.ConeGeometry(.52, .3, 18, 1, true), C.straw, 0, .2, 0, THREE.DoubleSide).rotation.z = -.08;
    q = hatG('band'); const bd = add(q, new THREE.TorusGeometry(.18, .035, 6, 16), C.red, 0, .05, 0); bd.rotation.x = Math.PI / 2; for (const x of [-.05, .05]) { const t = add(q, new THREE.BoxGeometry(.05, .03, .34), C.red, x, .02, .32); t.rotation.set(.3, x * 5, 0); } add(q, new THREE.SphereGeometry(.09, 8, 6), C.dark, 0, .2, .06);
    q = hatG('knot'); add(q, new THREE.SphereGeometry(.12, 8, 7), C.dark, 0, .24, .05); add(q, new THREE.CylinderGeometry(.05, .05, .1, 6), C.red, 0, .17, .04); add(q, new THREE.CylinderGeometry(.015, .015, .42, 4), C.ochre, 0, .25, .05).rotation.z = 1.4;
    q = hatG('fox'); add(q, new THREE.SphereGeometry(.215, 12, 10), C.cream, 0, .02, -.02); const sn = add(q, new THREE.ConeGeometry(.1, .26, 8), C.cream, 0, -.05, -.26); sn.rotation.x = -Math.PI / 2; add(q, new THREE.SphereGeometry(.035, 6, 5), C.dark, 0, -.05, -.39); for (const x of [-.12, .12]) { const e = add(q, new THREE.ConeGeometry(.075, .24, 4), C.cream, x, .25, 0); e.rotation.z = -x * 1.6; add(q, new THREE.ConeGeometry(.045, .15, 4), C.red, x, .235, -.035).rotation.z = -x * 1.6; } const rb = add(q, new THREE.TorusGeometry(.215, .022, 5, 16), C.red, 0, .05, 0); rb.rotation.x = Math.PI / 2;
    q = hatG('kabuto'); add(q, new THREE.SphereGeometry(.24, 12, 7, 0, 6.3, 0, 1.6), C.dark, 0, .02, 0, THREE.DoubleSide); for (let n = 0; n < 3; n++) add(q, new THREE.CylinderGeometry(.25 + n * .045, .3 + n * .045, .07, 14, 1, true, -2.2, 4.4), n % 2 ? C.dark : C.red, 0, -.03 - n * .06, 0, THREE.DoubleSide); const cr = add(q, new THREE.TorusGeometry(.24, .028, 5, 16, 2.6), C.ochre, 0, .36, -.16); cr.rotation.z = Math.PI + .27;
    q = hatG('gull'); const gb = add(q, new THREE.SphereGeometry(.17, 10, 8), C.cream, 0, .27, .04); gb.scale.set(.9, .8, 1.35); add(q, new THREE.SphereGeometry(.1, 8, 7), C.cream, 0, .43, -.12); const gk = add(q, new THREE.ConeGeometry(.035, .15, 5), C.ochre, 0, .42, -.26); gk.rotation.x = -Math.PI / 2; for (const x of [-.15, .15]) add(q, new THREE.SphereGeometry(.12, 8, 6), C.grey, x, .28, .07).scale.set(.3, .7, 1.4); for (const x of [-.05, .05]) add(q, new THREE.SphereGeometry(.018, 5, 4), C.dark, x, .46, -.2);
    const limb = (a, b, c, d, e, f) => [bone(s, a, b, e), bone(s, c, d, f)];
    this.legF = limb(.15, .12, .11, .07, C.cream, C.skin); this.legB = limb(.15, .12, .11, .07, C.cream, C.skin);
    this.armR = limb(.13, .14, .08, .055, C.indigo, C.skin); this.armL = limb(.13, .14, .08, .055, C.indigo, C.skin);
    this.feet = [add(s, new THREE.BoxGeometry(.34, .1, .16), C.skin, .06, .15, -.55), add(s, new THREE.BoxGeometry(.34, .1, .16), C.skin, .06, .15, .72)];
    // katana, longer than it has any right to be
    const k = this.sword = new THREE.Group(); s.add(k);
    const B = this.blades = {}, bladeG = n => { const q = B[n] = new THREE.Group(); k.add(q); return q; }, steel = (g, len, w) => { add(g, new THREE.CylinderGeometry(.035, .035, .36, 6), C.dark); add(g, new THREE.CylinderGeometry(.1, .1, .03, 10), C.ochre, 0, .19, 0); const b = new THREE.BoxGeometry(.025, len, w, 1, 10, 1), p = b.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getY(i) / len + .5; p.setZ(i, p.getZ(i) * (1 - .55 * t) - t * t * .09 * len); } b.computeVertexNormals(); add(g, b, C.steel, 0, .2 + len / 2, 0); };
    steel(bladeG('katana'), 1.75, .085); steel(bladeG('nodachi'), 2.35, .15);
    q = bladeG('oar'); add(q, new THREE.CylinderGeometry(.035, .04, 1.7, 7), C.wood, 0, .6, 0); const pd = add(q, new THREE.SphereGeometry(.2, 10, 8), C.wood, 0, 1.75, 0); pd.scale.set(.18, 2.3, .95); add(q, new THREE.CylinderGeometry(.05, .05, .16, 7), C.red, 0, 1.24, 0);
    q = bladeG('umbrella'); add(q, new THREE.CylinderGeometry(.025, .025, 2.1, 6), C.wood, 0, .75, 0); const um = add(q, new THREE.ConeGeometry(.17, 1.35, 9), C.red, 0, 1.15, 0); um.rotation.x = Math.PI; add(q, new THREE.CylinderGeometry(.18, .15, .07, 9), C.cream, 0, 1.78, 0); add(q, new THREE.ConeGeometry(.05, .16, 6), C.dark, 0, 1.9, 0); add(q, new THREE.TorusGeometry(.07, .022, 5, 10, 3.4), C.dark, 0, -.3, .06).rotation.y = Math.PI / 2;
    q = bladeG('tuna'); const tb = add(q, new THREE.SphereGeometry(.24, 12, 10), '#3f6a8a', 0, 1.05, 0); tb.scale.set(.62, 3.4, 1.05); const bl2 = add(q, new THREE.SphereGeometry(.22, 12, 10), C.steel, 0, 1.05, -.05); bl2.scale.set(.6, 3.3, 1.02); add(q, new THREE.ConeGeometry(.3, .32, 3), '#3f6a8a', 0, .16, 0).scale.x = .12; for (const z of [.27, -.28]) { const f = add(q, new THREE.ConeGeometry(.1, .4, 3), C.ochre, 0, 1.0, z); f.scale.x = .2; f.rotation.x = Math.sign(z) * 2.2; } for (const x of [-.12, .12]) add(q, new THREE.SphereGeometry(.035, 6, 5), C.dark, x, 1.62, -.04);
    this.tip = V(0, 1.95, -.16); this.base = V(0, .3, 0);
    this.pose = { hip: V(), chest: V(), head: V(), hr: V(), hl: V(), sw: V() };
    for (const k in this.pose) this.pose[k].copy(POSES.ride[k]); this.pv0 = V();
    this.setLook({ coat: { coat: C.indigo, leg: C.cream, belt: C.red }, hat: 'kasa', board: 'sun', blade: 'katana' });
    this.a = null; this.t = 0; this.wait = 0; this.n = {}; this.live = blank(); this.live.sw.set(0, 1, 0); this.o = blank(); this.o2 = blank(); this.lean = 0; this.mv = null; this.gr = 0; this.gi = 0; this.sp = {}; this.sashC = new THREE.Color('#c63d28');
    // sash, a small rope in player space
    this.N = 11; this.rope = Array.from({ length: this.N }, (_, i) => V(0, 1.4, i * .5)); this.ropeV = this.rope.map(() => V());
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.N * 6), 3));
    const ri = []; for (let i = 0; i < this.N - 1; i++) ri.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); rg.setIndex(ri);
    this.sash = new THREE.Mesh(rg, new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: `void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, uniforms: { c: { value: this.sashC } }, fragmentShader: `uniform vec3 c;void main(){gl_FragColor=vec4(gl_FrontFacing?c:c*vec3(.74,.70,.80),1.);}` }));
    this.sash.frustumCulled = false;
    // blade trail
    this.TN = 50; this.tr = Array.from({ length: this.TN }, () => [V(), V()]);
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.TN * 6), 3));
    const uv = []; for (let i = 0; i < this.TN; i++) uv.push(i / (this.TN - 1), 0, i / (this.TN - 1), 1);
    tg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const ti = []; for (let i = 0; i < this.TN - 1; i++) ti.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); tg.setIndex(ti);
    this.trail = new THREE.Mesh(tg, brushMat()); this.trail.frustumCulled = false; this.trail.material.uniforms.k.value = 0;
  }
  // name is a cut direction, one of KEYS, or 'flourish'
  play(name, wait = 0, from = 0, side = 0) {
    const list = CUTS[name]; let a;
    if (list) { const n = this.n[name] = ((this.n[name] ?? -1) + 1) % list.length; a = { ...list[n], cut: true, yaw: -side * .5 }; }
    else if (name === 'flourish') a = { axis: V(1, 0, .3).normalize(), a0: 0, a1: 4 * Math.PI, v: V(...F), c: V(.55, 1.6, .1), r: .25, dur: .9, two: 0, root: [0, 0, 0], lean: 0, soft: true };
    else a = { ...KEYS[name], key: true };
    this.a = a; this.t = from; this.wait = wait; const L = this.live; this.from = { t: from, hr: L.hr.clone(), hl: L.hl.clone(), sw: L.sw.clone(), twist: L.twist }; // each move grows out of the last
  }
  // a spring that overshoots a little, for anything with weight
  spring(k, goal, w, z, dt) { const q = this.sp[k] ||= [goal, 0]; const n = Math.max(1, Math.ceil(dt / .01)), h = dt / n; for (let i = 0; i < n; i++) { q[1] += ((goal - q[0]) * w * w - 2 * z * w * q[1]) * h; q[0] += q[1] * h; } return q[0]; }
  // footwork for the lower body, played alongside whatever the sword is doing
  move(name, side = 1, dur) { this.mv = { name, t: 0, side: side || 1, dur: dur || MOVES[name].dur, f: MOVES[name].f }; }
  // a different grab each time
  nextGrab() { this.gi = (this.gi + 1) % GRABS.length; return GRABS[this.gi].name; }
  setLook({ coat, hat, board, blade }) {
    for (const m of [this.torso, this.skirt, this.armR[0], this.armL[0]]) m.material = ink(coat.coat); this.belt.material = ink(coat.belt); for (const m of [this.legF[0], this.legB[0]]) m.material = ink(coat.leg);
    for (const k in this.hats) this.hats[k].visible = k === hat; for (const k in this.blades) this.blades[k].visible = k === blade; this.deck.uniforms.k.value = DECKS[board]; this.tip.y = blade === 'nodachi' ? 2.5 : 1.95;
  }
  get cutting() { return !!this.a?.cut && this.t > .19 && this.t < .7; }
  update(dt, st) {
    const air = st.mode === 'air', fast = Math.min(1, Math.abs(st.spinV || 0) / 7), over = Math.min(1, Math.abs(st.flipV || 0) / 6);
    this.gr += ((air && st.tuck > .5 && !this.mv ? 1 : 0) - this.gr) * (1 - Math.exp(-dt * 13)); if (this.gr < .02 && !(st.tuck > .5)) this.fresh = true; else if (this.fresh && st.tuck > .5) { this.fresh = false; this.nextGrab(); }
    const tgt = st.stum ? POSES.stum : air ? (st.tuck > .5 || over > .6 ? POSES.tuck : st.vy > 22 ? POSES.rise : st.vy < -16 ? POSES.fall : POSES.hang) : st.crouch ? POSES.crouch : st.tube ? POSES.barrel : POSES.ride, P = this.pose, k = 1 - Math.exp(-dt * (air ? 9 : 12));
    for (const n in P) P[n].lerp(tgt[n], k);
    // A turn starts at the eyes and runs down: head, shoulders, hips, and the board last.
    const turn = st.turn ?? st.steer, look = this.spring('look', turn, 17, .8, dt), sh = this.spring('sh', turn, 12, .62, dt), hp = this.spring('hp', st.steer, 9.5, .7, dt); this.lean = hp; this.clock = (this.clock || 0) + dt;
    const hip = P.hip.clone(), chest = P.chest.clone(), head = P.head.clone(), hr = P.hr.clone(), hl = P.hl.clone(), sw = P.sw.clone(), L = -hp, c = this.clock, o = zero(this.fo ||= foot());
    // weight: legs give under load, arms trail the turn, nothing is ever quite still
    const sq = Math.max(-.42, Math.min(.16, st.comp - st.load * .11)), bob = this.spring('bob', st.comp, 11, .42, dt); hip.y = Math.max(.4, hip.y + sq); chest.y += sq * 1.15; head.y += sq * 1.2; hr.y += sq * .6 - bob * .5; hl.y += sq * .5 - bob * .7; chest.x -= sq * .25; head.x -= sq * .3;
    // toe side: hips over the rail, chest low, leading hand reaching for the water. Heel side: sat back against it, arms out in front.
    const toe = Math.max(0, hp), heel = Math.max(0, -hp), dig = air ? 0 : 1, press = Math.min(1.2, st.load || 0) * dig;
    hip.x += (toe * .13 - heel * .26) * dig; hip.y -= (toe * .13 + heel * .20) * (.5 + .6 * press) * dig; chest.x += (toe * .20 + heel * .04) * dig + L * .06; chest.y -= (toe * .22 + heel * .22) * (.5 + .6 * press) * dig; head.x += (toe * .20 + heel * .10) * dig; head.y -= (toe * .20 + heel * .20) * (.5 + .6 * press) * dig;
    hl.x += toe * .42 + heel * .22; hl.y -= toe * (.45 + .45 * press) - heel * .05; hl.z += toe * .10; hr.x += heel * .15 - toe * .05; hr.y += toe * .35 + heel * .22; hr.z += toe * .15;
    chest.z += (sh - hp) * .10; hl.y += Math.sin(c * 3.1) * .05; hr.y += Math.sin(c * 2.7 + 1) * .04; head.x += Math.sin(c * 1.3) * .02;
    // shoulders open ahead of the turn, then the hips catch up
    let twist = this.spring('tw', (air ? Math.sign(st.spinV || 0) * fast * .85 : -(sh * .55 + (sh - hp) * .9)), 13, .5, dt);
    if (air) { // turning in the air: arms in to go faster, out to stop; on the way down the legs reach for the water
      const inn = this.spring('inn', Math.max(fast, over * .8), 14, .55, dt), dn = this.spring('dn', st.near || 0, 11, .6, dt), dz = Math.sign(st.flipV || 0) * over;
      hr.lerp(_a1.set(.42, chest.y - .18, .30), inn * .75 * (1 - this.gr)); hl.lerp(_a1.set(.36, chest.y - .12, -.30), inn * .85 * (1 - this.gr)); sw.lerp(_a1.set(.15, .55, .85), inn * .7).normalize();
      chest.z += dz * .22; head.z += dz * .34; o.pitch += Math.max(-.32, Math.min(.38, st.vy * .009)) * (1 - over); o.yaw += Math.max(-.4, Math.min(.4, (st.vx || 0) * .012)); o.by += .16 * (1 - dn) * (1 - inn * .3); o.hy += .10 * dn; hr.y += dn * .28; hl.y += dn * .34; hr.z += dn * .15; hl.z -= dn * .15;
    }
    // coil for the next cut: the wind-up tells you what is coming and when
    const nx = st.next; this.rdy = (this.rdy || 0) + (((nx && !this.a) ? Math.max(0, 1 - nx.left / .5) : 0) - (this.rdy || 0)) * (1 - Math.exp(-dt * 20));
    if (this.rdy > .01 && nx) {
      const w = this.rdy * this.rdy * (3 - 2 * this.rdy), sd = nx.side; twist *= 1 - w;
      if (nx.red) { hr.lerp(KEYS.parry.hr, w); hl.lerp(KEYS.parry.hl, w); sw.lerp(KEYS.parry.sw, w).normalize(); hip.y -= .1 * w; }
      else { const name = nx.dir || 'side', l = CUTS[name], c = swing(l[((this.n[name] ?? -1) + 1) % l.length], WIND, -sd * .5, this.o2); hr.lerp(c.hr, w); hl.lerp(c.hl, w); sw.lerp(c.sw, w).normalize(); twist += c.twist * w; hip.z += c.hipZ * w; hip.y += c.hipY * w - .05 * w; chest.z += c.chZ * w; chest.y += c.chY * w; }
      head.x += sd * .1 * w;
    }
    const root = [0, 0, 0]; let kick = 0;
    if (this.a && (this.wait -= dt) <= 0) {
      const a = this.a; this.t = Math.min(1, this.t + dt / a.dur); const t = this.t, w = Math.min(1, t / .12) * (t > .78 ? (1 - t) / .22 : 1);
      if (a.key) {
        const e = Math.min(1, t / .22), e2 = 1 - (1 - e) ** 3, h = a.hr0 ? a.hr0.clone().lerp(a.hr, t < HIT * .6 ? 0 : Math.min(1, (t - HIT * .6) / (HIT * .4))) : a.hr; hr.lerp(h, e2 * w); hl.lerp(a.hl, e2 * w); sw.lerp(a.sw, e2 * w).normalize(); kick = (a.kick || 0) * Math.sin(t * Math.PI); if (a.roll) root[2] = a.roll * TURN * (t < HIT ? .5 * (t / HIT) ** 2 : .5 + .5 * (1 - (1 - (t - HIT) / (1 - HIT)) ** 3));
      } else {
        if (a.soft) { const e = t * t * (3 - 2 * t), d = a.v.clone().applyAxisAngle(a.axis, a.a0 + (a.a1 - a.a0) * e), at = a.c.clone().addScaledVector(d, a.r); hr.lerp(at, w); sw.lerp(d, w).normalize(); }
        else {
          const o = swing(a, t, a.yaw || 0, this.o), q = 1 - glide((t - .70) / .30); hr.lerp(o.hr, q); hl.lerp(o.hl, q); sw.lerp(o.sw, q).normalize(); twist = twist * (1 - q) + o.twist * q; hip.z += o.hipZ; hip.y += o.hipY; chest.z += o.chZ; chest.y += o.chY; chest.x += o.chX; head.z += o.chZ * .7; head.y += o.chY; head.x += o.chX * .6;
          for (let i = 0; i < 3; i++) root[i] = a.root[i] * TURN * o.p;
        }
      }
      if (t >= 1) { this.a = null; root.fill(0); }
    }
    // no jumps: the first instants of a move are drawn out of wherever the body really was
    if (this.a && this.from) { const b = glide((this.t - this.from.t) / .09); if (b < 1) { hr.lerpVectors(this.from.hr, hr, b); hl.lerpVectors(this.from.hl, hl, b); sw.lerpVectors(this.from.sw, sw, b).normalize(); twist = this.from.twist + (twist - this.from.twist) * b; } }
    this.live.hr.copy(hr); this.live.hl.copy(hl); this.live.sw.copy(sw); this.live.twist = twist;
    chest.z += kick * .3; head.z += kick * .42; hip.z += kick * .08;
    if (this.mv) { const m = this.mv; m.t += dt / m.dur; if (m.t >= 1) this.mv = null; else { const b = { pitch: o.pitch, yaw: o.yaw, by: o.by, hy: o.hy }, e = glide(m.t / .12) * (1 - glide((m.t - .85) / .15)); m.f(o, m.t, m.side); for (const k in b) o[k] += b[k] * (o[k] === b[k] ? 0 : 1 - e); } }
    // grabbing: the knees bring the board up and the free hand takes hold of it
    const g = this.gr, G_ = GRABS[this.gi];
    if (g > .01) { o.roll += G_.roll * g; o.yaw += G_.yaw * g; o.pitch += (G_.pitch - o.pitch * .8) * g; o.by += .10 * g; chest.addScaledVector(G_.chest, g); head.addScaledVector(G_.chest, g * 1.2); if (!this.a) { hr.lerp(G_.hr, g); sw.lerp(G_.sw, g).normalize(); } }
    if (o.wide) { hr.lerp(_a1.set(.55, 1.75, 1.0), o.wide); hl.lerp(_a1.set(.35, 1.75, -1.15), o.wide); hip.y += .1 * o.wide; chest.y += .12 * o.wide; }
    hip.y += o.hy; chest.y += o.hy * .8; head.y += o.hy * .8; hip.z += o.hz;
    // thrown off: the board goes its own way
    const lost = this.spring('lost', st.tumble ? 1 : 0, st.tumble ? 7 : 30, 1, dt); if (st.tumble) { o.by += lost * (.5 + .5 * Math.sin(st.tumble * 5)); o.bx += lost * 1.5; o.bz += lost * .9; o.roll += st.tumble * 6; o.yaw += st.tumble * 4; const w = st.tumble * 11; o.of = o.ob = Math.min(1, lost * 2); o.lf.set(.35 * Math.sin(w), .35 + .25 * Math.cos(w), -.4); o.lb.set(-.35 * Math.sin(w * 1.1), .35 - .25 * Math.cos(w), .45); }
    const bd = this.bd; bd.position.set(o.bx, o.by, o.bz); bd.rotation.set(o.pitch, o.yaw, o.roll, 'YXZ'); bd.updateMatrix();
    const fF = _f1.set(.06, .15, -.55).applyMatrix4(bd.matrix), fB = _f2.set(.06, .15, .72).applyMatrix4(bd.matrix); fF.lerp(o.lf, o.of); fB.lerp(o.lb, o.ob);
    for (const [f, q, w] of [[fF, this.feet[0], o.of], [fB, this.feet[1], o.ob]]) { q.position.copy(f); q.quaternion.copy(bd.quaternion).slerp(_qi, w); }
    // no leg is longer than it is: the hips come down to the feet if they must
    for (let i = 0; i < 3; i++) for (const f of [fF, fB]) { _a3.subVectors(hip, f); const l = _a3.length(); if (l > 1.02) { _a3.multiplyScalar((1.02 - l) / l * .7); hip.add(_a3); chest.addScaledVector(_a3, .8); head.addScaledVector(_a3, .8); } }
    if (g > .01) { _a3.copy(G_.at).applyMatrix4(bd.matrix); hl.lerp(_a3, g); /* fold down until the hand really reaches */ const sx = chest.x - hl.x, sy = chest.y + .02 - hl.y, sz = chest.z - .25 - hl.z, l = Math.hypot(sx, sy, sz); if (l > .92) { const q = (.92 - l) / l * g; chest.x += sx * q; chest.y += sy * q; chest.z += sz * q; head.x += sx * q; head.y += sy * q; head.z += sz * q; } twist *= 1 - g * .8; }
    if (o.hw) hl.lerp(o.h, o.hw);
    this.pv.rotation.set(root[0] + o.tx, root[1] + o.ty, root[2] + o.tz); this.pv.position.y = 1.75 + o.y;
    if (st.tumble) { const w = st.tumble * 9; hr.set(Math.sin(w) * .9, 1.6 + Math.cos(w * 1.3) * .5, .4); hl.set(-Math.sin(w * 1.1) * .9, 1.7 + Math.sin(w) * .5, -.4); }
    // the swordless hand never reaches further than the arm
    setBone(this.torso, hip, chest); setBone(this.skirt, hip.clone().add(V(0, -.34, .04 + (st.mode === 'air' ? .1 : 0))), hip.clone().add(V(0, .12, 0)));
    setBone(this.belt, hip.clone().add(V(0, .06, 0)), hip.clone().add(V(0, .18, 0)));
    setBone(this.nape, chest.clone().lerp(head, -.12), head); this.head.position.copy(head); this.gaze = (this.gaze || 0) + (((nx ? -nx.side * .7 : this.a?.yaw ? this.a.yaw * 1.3 : air ? Math.sign(st.spinV || 0) * fast * 1.15 : -look * .75)) - (this.gaze || 0)) * (1 - Math.exp(-dt * 14)); /* spinning, the head goes first to find the landing */ this.head.rotation.set(-.12 - kick * .4 + (air ? Math.sign(st.flipV || 0) * over * .55 - (st.near || 0) * .25 : 0), this.gaze, L * .3);
    
    ik(this.legF[0], this.legF[1], hip.clone().add(V(0, 0, -.13)), fF.clone().add(V(-.06, .05, 0)), .52, .55, KNEE_F);
    ik(this.legB[0], this.legB[1], hip.clone().add(V(0, 0, .13)), fB.clone().add(V(-.06, .05, 0)), .52, .55, KNEE_B); // the back knee drops in, as a surfer's does
    // shoulders turn with the cut; both hands stay on whatever they hold
    const ct = Math.cos(twist), st_ = Math.sin(twist), shR = chest.clone().add(V(.02 * ct + .25 * st_, .02, .25 * ct - .02 * st_)), shL = chest.clone().add(V(.02 * ct - .25 * st_, .02, -.25 * ct - .02 * st_)), arm = (sh, h) => { const q = h.clone().sub(sh); if (q.length() > .93) h.copy(sh).addScaledVector(q.normalize(), .93); };
    arm(shR, hr); arm(shL, hl); ik(this.armR[0], this.armR[1], shR, hr, .46, .48, V(.2, -.6, .6)); ik(this.armL[0], this.armL[1], shL, hl, .46, .48, V(.2, -.6, -.6));
    this.sword.position.copy(hr); this.sword.quaternion.setFromUnitVectors(UP, sw.normalize());
  }
  // seated, facing +x, both hands on a cup
  sit(hip, chest, head, hr, hl) {
    setBone(this.torso, hip, chest); setBone(this.skirt, hip.clone().add(V(0, -.3, 0)), hip.clone().add(V(0, .14, 0))); setBone(this.belt, hip.clone().add(V(0, .1, 0)), hip.clone().add(V(0, .22, 0))); setBone(this.nape, chest.clone().lerp(head, -.12), head); this.head.position.copy(head);
    ik(this.armR[0], this.armR[1], chest.clone().add(V(.02, .02, .24)), hr, .46, .48, V(-.1, -1, .35)); ik(this.armL[0], this.armL[1], chest.clone().add(V(.02, .02, -.24)), hl, .46, .48, V(-.1, -1, -.35));
  }
  // rope and trail live in world-aligned space that travels with the surfer
  after(dt, pos) {
    const slashing = this.cutting;
    this.g.updateMatrixWorld(true);
    const a = this.s.localToWorld(V(0, 1.3, .1)).sub(pos);
    this.rope[0].copy(a);
    const n = Math.min(4, Math.ceil(dt / .012)), h = Math.min(dt, .05) / n;
    for (let q = 0; q < n; q++) for (let i = 1; i < this.N; i++) {
      const v = this.ropeV[i], r = this.rope[i]; const t = performance.now() * .006 + i * .7;
      v.x += (Math.sin(t) * 14 - v.x * 3) * h; v.y += (Math.cos(t * 1.3) * 13 - 3 - v.y * 3) * h; v.z += (46 - v.z * 3) * h;
      const old = r.clone(); r.addScaledVector(v, h); _d.subVectors(r, this.rope[i - 1]); const l = _d.length() || 1; r.copy(this.rope[i - 1]).addScaledVector(_d, .52 / l);
      v.subVectors(r, old).divideScalar(h || 1).clampLength(0, 30);
    }
    const p = this.sash.geometry.attributes.position; for (let i = 0; i < this.N; i++) { const r = this.rope[i], w = .2 * (1 - i / this.N * .5); p.setXYZ(i * 2, r.x, r.y + w, r.z); p.setXYZ(i * 2 + 1, r.x + w * .4, r.y - w, r.z); }
    p.needsUpdate = true; this.sash.position.copy(pos);
    // the blade's path, traced round the hand in small steps so a fast cut still leaves a clean curve
    const hand = this.sword.localToWorld(V()).sub(pos), dir = this.sword.localToWorld(this.tip.clone()).sub(pos).sub(hand), len = dir.length(), put = (q, h, d) => { q[0].copy(h).addScaledVector(d, len); q[1].copy(h).addScaledVector(d, len * .56); }; dir.divideScalar(len || 1);
    if (slashing) {
      if (!this.was) { for (const q of this.tr) put(q, hand, dir); this.h0 = hand.clone(); this.d0 = dir.clone(); }
      const N = 6, turn = Math.acos(Math.max(-1, Math.min(1, this.d0.dot(dir)))), ax = this.d0.clone().cross(dir); if (ax.lengthSq() < 1e-6) ax.set(0, 1, 0); ax.normalize();
      for (let s = 1; s <= N; s++) { const last = this.tr.pop(); put(last, this.h0.clone().lerp(hand, s / N), this.d0.clone().applyAxisAngle(ax, turn * s / N)); this.tr.unshift(last); } this.h0.copy(hand); this.d0.copy(dir);
    }
    this.was = slashing;
    const tp = this.trail.geometry.attributes.position; this.tr.forEach((q, i) => { tp.setXYZ(i * 2, q[0].x, q[0].y, q[0].z); tp.setXYZ(i * 2 + 1, q[1].x, q[1].y, q[1].z); });
    tp.needsUpdate = true; this.trail.position.copy(pos); const u = this.trail.material.uniforms.k; u.value += ((slashing ? 1 : 0) - u.value) * Math.min(1, dt * (slashing ? 40 : 14)); this.trail.visible = u.value > .05;
  }
}

// Dry-brush ink: u along the stroke, v across it.
export function brushMat(color = '#14213a') {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { k: { value: 1 }, c: { value: new THREE.Color(color) }, s: { value: 0 } },
    vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform float k,s;uniform vec3 c;varying vec2 v;
    float h(float n){return fract(sin(n*91.7+s)*4375.5);}
    void main(){float r=v.y*26.;float b=mix(h(floor(r)),h(floor(r)+1.),fract(r));
      if(v.x>k*(.55+.45*b))discard;if(b<.25+v.x*.5&&v.x>.2)discard;
      gl_FragColor=vec4(v.y<.12?vec3(.95,.9,.8):c,1.);}`
  });
}

export class Strokes { // crescent brush strokes left in the air by a hit
  constructor(scene) {
    const g = new THREE.BufferGeometry(), p = [], uv = [], ix = [], n = 40;
    for (let i = 0; i <= n; i++) { const t = i / n, a = -2.1 + t * 3.6, w = Math.sin(Math.min(1, t * 1.15 + .02) * Math.PI) * .26 + .01; for (const q of [0, 1]) { const r = 1 + w * (q ? -1 : .35); p.push(Math.cos(a) * r, Math.sin(a) * r * .55, 0); uv.push(1 - t, q); } if (i < n) { const b = i * 2; ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
    this.l = Array.from({ length: 8 }, (_, i) => { const m = new THREE.Mesh(g, brushMat(i % 2 ? '#14213a' : '#c63d28')); m.visible = false; m.frustumCulled = false; scene.add(m); return { m, t: 1, z: 0 }; }); this.i = 0;
  }
  add(pos, dir, size, vz) {
    const s = this.l[this.i++ % 8]; s.t = 0; s.m.position.copy(pos); s.size = size * (this.k || 1); s.vz = vz; s.m.visible = true; s.m.material.uniforms.s.value = Math.random() * 9;
    s.rot = { side: (Math.random() - .5) * .6 + (this.i % 2 ? 0 : Math.PI), up: 1.2, down: -1.7 }[dir];
  }
  update(dt, cam) { for (const s of this.l) if (s.t < 1) { s.t += dt / .42; s.m.position.z += s.vz * dt * .92; s.m.quaternion.copy(cam.quaternion); s.m.rotateZ(s.rot); s.m.scale.setScalar(s.size * (.8 + .35 * (1 - (1 - Math.min(1, s.t)) ** 3))); s.m.material.uniforms.k.value = s.t < .3 ? s.t / .3 * 1.2 : 1.2 * (1 - (s.t - .3) / .7); if (s.t >= 1) s.m.visible = false; } }
}

function wingGeo(l, w0, w1, sweep, side) {
  const s = new THREE.Shape(); s.moveTo(0, -w0 / 2); s.lineTo(0, w0 / 2);
  if (w1 > .2) { s.lineTo(l, w1 / 2 + sweep); s.lineTo(l, -w1 / 2 + sweep); }
  else { for (let i = 1; i <= 5; i++) { const t = i / 5; s.lineTo(l * (t - .08), w0 / 2 * (1 - t) + sweep * t + .1); s.lineTo(l * (t - .1), w0 / 2 * (1 - t) * .5 + sweep * t); } s.lineTo(l, sweep); }
  const g = new THREE.ExtrudeGeometry(s, { depth: .05, bevelEnabled: false }); g.rotateX(Math.PI / 2); if (side < 0) g.scale(-1, 1, 1);
  if (side < 0) { const ix = g.index; if (ix) for (let i = 0; i < ix.count; i += 3) { const t = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, t); } }
  g.computeVertexNormals(); return g;
}
const wings = {}; for (const s of [-1, 1]) wings[s] = [wingGeo(1.25, .85, .7, -.12, s), wingGeo(1.7, .7, 0, .55, s)];

// Plumage for the flock.
const FLOCKS = { gull: { main: '#f3e8cf', tip: '#7f8d99', beak: '#d99a2b' }, crow: { main: '#222b40', tip: '#141b2d', beak: '#4a5568' }, duck: { main: '#b98d5a', tip: '#5b6f86', head: '#2f6b52', beak: '#e0912b', wide: 1.9, wing: .85 }, crane: { main: '#f6efdf', tip: '#1b2233', beak: '#6d7680', crown: true, neck: true, leg: 1.9, wing: 1.12 } };
const _na = V();
export class Bird {
  static flock = 'gull';
  constructor(scene) {
    const g = this.g = new THREE.Group(); scene.add(g); const b = this.b = new THREE.Group(); g.add(b);
    const body = add(b, new THREE.SphereGeometry(.42, 12, 10), C.cream); body.scale.set(.85, .8, 1.9);
    this.body = body; const hg = this.hg = new THREE.Group(); hg.position.set(0, .2, -.85); b.add(hg); this.head = add(hg, new THREE.SphereGeometry(.27, 12, 10), C.cream);
    const bk = this.beak = add(hg, new THREE.ConeGeometry(.1, .5, 6), C.ochre, 0, -.06, -.43); bk.rotation.x = -Math.PI / 2 - .15; this.crown = add(hg, new THREE.SphereGeometry(.2, 8, 5, 0, 6.3, 0, 1.2), C.red, 0, .12, -.02);
    this.eyes = [-.15, .15].map(x => add(hg, new THREE.SphereGeometry(.05, 6, 6), C.dark, x, .08, -.17)); this.neck = bone(b, .13, .1, C.cream);
    const tail = this.tail = add(b, new THREE.ConeGeometry(.34, .8, 5), C.cream, 0, 0, .95); tail.rotation.x = -Math.PI / 2; tail.scale.z = .25;
    this.legs = [-1, 1].map(s => { const l = new THREE.Group(); l.position.set(s * .16, -.24, .35); b.add(l); add(l, new THREE.CylinderGeometry(.025, .03, .55, 5), C.ochre, 0, -.27, 0); add(l, new THREE.BoxGeometry(.2, .03, .24), C.ochre, 0, -.55, -.07); return l; });
    this.w = [-1, 1].map(s => { const a = new THREE.Group(); a.position.set(s * .25, .1, -.1); b.add(a); const m1 = new THREE.Mesh(wings[s][0], ink(C.cream, THREE.DoubleSide)); a.add(m1); const o = new THREE.Group(); o.position.x = s * 1.25; a.add(o); const m2 = new THREE.Mesh(wings[s][1], ink(C.grey, THREE.DoubleSide)); o.add(m2); return { a, o, s, m1, m2 }; });
    // optional kit
    this.helm = new THREE.Group(); hg.add(this.helm); this.helm.position.set(0, .1, 0);
    add(this.helm, new THREE.SphereGeometry(.36, 12, 6, 0, 6.3, 0, 1.5), C.dark, 0, 0, 0, THREE.DoubleSide); const cr = add(this.helm, new THREE.TorusGeometry(.32, .05, 5, 12, Math.PI), C.ochre, 0, .32, -.3); cr.rotation.z = Math.PI;
    const pl = add(this.helm, new THREE.BoxGeometry(.75, .12, 1.1), C.indigo, 0, .02, .85); pl.rotation.x = .06;
    this.bomb = add(b, new THREE.SphereGeometry(.42, 12, 10), C.dark, 0, -.72, 0); this.fuse = add(b, new THREE.SphereGeometry(.14, 6, 6), C.red, 0, -.72, .5);
    this.set('gull'); this.ph = Math.random() * 9; this.fold = this.rear = 0; this.alive = false; g.visible = false;
  }
  set(t) {
    this.type = t; const f = t === 'boss' ? FLOCKS.gull : FLOCKS[Bird.flock], main = t === 'gold' ? C.ochre : t === 'bomber' ? C.red : f.main, tip = t === 'gold' ? C.cream : t === 'bomber' || t === 'boss' ? C.dark : t === 'armor' ? C.indigo : f.tip;
    this.body.material = this.tail.material = this.neck.material = ink(main); this.head.material = ink(t === 'gold' || t === 'bomber' ? main : f.head || main); this.beak.material = ink(f.beak); this.beak.scale.set(f.wide || 1, 1, 1); this.crown.visible = !!f.crown && t !== 'boss'; for (const w of this.w) { w.m1.material = ink(main, THREE.DoubleSide); w.m2.material = ink(tip, THREE.DoubleSide); w.a.scale.setScalar(f.wing || 1); }
    this.hy = f.neck ? .75 : .2; this.hz = f.neck ? -1.55 : -.85; this.legLen = f.leg || 1; this.neck.visible = !!f.neck; for (const l of this.legs) l.scale.y = this.legLen;
    this.helm.visible = t === 'armor' || t === 'boss'; this.bomb.visible = this.fuse.visible = t === 'bomber'; for (const e of this.eyes) { e.material = ink(t === 'boss' ? C.red : Bird.flock === 'crow' ? C.ochre : C.dark); e.scale.setScalar(t === 'boss' ? 1.5 : 1); }
  }
  // look at a point in the world, as far as a neck allows
  watch(dt, target) { let y = 0, x = 0; if (target) { _d.copy(target); this.b.updateWorldMatrix(true, false); this.b.worldToLocal(_d).sub(this.hg.position); const flat = Math.hypot(_d.x, _d.z); y = Math.max(-1.3, Math.min(1.3, Math.atan2(-_d.x, -_d.z))); x = Math.max(-.7, Math.min(.7, Math.atan2(_d.y, flat))); } const k = 1 - Math.exp(-6 * dt), r = this.hg.rotation; r.y += (y - r.y) * k; r.x += (x - r.x) * k; }
  pose(dt, fold, rear) { const k = 1 - Math.exp(-14 * dt); this.fold = (this.fold || 0) + (fold - (this.fold || 0)) * k; this.rear = (this.rear || 0) + (rear - (this.rear || 0)) * k; for (const w of this.w) { w.a.rotation.y = -w.s * this.fold * .75; w.o.rotation.y = -w.s * this.fold * .7; } this.b.rotation.x = this.rear * .8; }
  flap(t, rate, amp, glide) {
    // beat for a while, then hold the wings and ride the wind
    const cyc = glide ? Math.max(0, Math.min(1, Math.sin(t * .8 + this.ph * 3) * 2.2 + .9)) : 1, up = Math.sin(t * rate + this.ph), f = Math.sin(t * rate + this.ph + .45 * up), f2 = Math.sin(t * rate + this.ph - 1.05), a = amp * cyc, soar = (1 - cyc) * .2;
    for (const w of this.w) { w.a.rotation.z = w.s * (f * a + .12 + soar); w.o.rotation.z = w.s * (f2 * a * 1.05 - .15 - soar * 1.4); w.a.rotation.x = -Math.cos(t * rate + this.ph) * a * .32; w.o.rotation.x = -Math.cos(t * rate + this.ph - .9) * a * .45; }
    this.b.position.y = -f * .3 * a; const bob = Math.sin(t * rate + this.ph + 1.2) * .1 * a; this.hg.position.set(0, this.hy + bob, this.hz); if (this.neck.visible) setBone(this.neck, _na.set(0, .1, -.6), this.hg.position); this.tail.rotation.z = Math.sin(t * 1.3 + this.ph) * .3; this.tail.position.y = -f2 * .06 * a;
    const dangle = .25 + this.rear * 1.1; this.legs.forEach((l, i) => l.rotation.x = 1.45 - dangle + Math.sin(t * 6 + i * 2 + this.ph) * .12 * this.rear);
  }
}

export function makeTorii() {
  const g = new THREE.Group();
  for (const s of [-1, 1]) { const p = add(g, new THREE.CylinderGeometry(.36, .44, 9.5, 10), C.red, s * 4.4, 3.2, 0); p.rotation.z = s * .045; add(g, new THREE.CylinderGeometry(.52, .52, .9, 10), C.dark, s * 4.62, -.9, 0); }
  add(g, new THREE.BoxGeometry(10.6, .5, .5), C.red, 0, 5.9, 0);
  const lin = new THREE.BoxGeometry(13, .75, .9, 12, 1, 1), p = lin.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + (p.getX(i) / 6.5) ** 2 * .8); lin.computeVertexNormals();
  add(g, lin, C.red, 0, 7.9, 0); const top = add(g, lin.clone(), C.dark, 0, 8.5, 0); top.scale.set(1.05, .55, 1.2);
  add(g, new THREE.BoxGeometry(.9, 1.3, .3), C.ochre, 0, 6.9, 0); return g;
}
export function makeBoat() {
  const g = new THREE.Group(), n = 14, P = [], I = [];
  for (let i = 0; i <= n; i++) { const t = i / n * 2 - 1, w = 1.35 * Math.sqrt(Math.max(0, 1 - Math.abs(t) ** 3)) + .03, y = Math.abs(t) ** 3 * 2.1, z = t * 7; P.push(-w, 1 + y, z, -w * .6, .1 + y * .85, z, 0, -.25 + y * .85, z, w * .6, .1 + y * .85, z, w, 1 + y, z); }
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const a = i * 5 + k; I.push(a, a + 5, a + 1, a + 1, a + 5, a + 6); }
  let h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); h.setIndex(I); h = h.toNonIndexed(); h.computeVertexNormals(); add(g, h, C.straw, 0, 0, 0, THREE.DoubleSide);
  const crew = []; for (let i = -3; i <= 3; i++) { const side = i % 2 ? 1 : -1, r = new THREE.Group(); r.position.set(side * .35, .8, i * 1.15); g.add(r); const b = add(r, new THREE.SphereGeometry(.42, 8, 7), C.indigo, 0, .3, 0); b.scale.y = 1.15; add(r, new THREE.SphereGeometry(.24, 8, 6), C.skin, 0, .9, -.15); add(r, new THREE.SphereGeometry(.25, 8, 4, 0, 6.3, 0, 1.2), i % 3 ? C.cream : C.red, 0, .94, -.15); const o = new THREE.Group(); o.position.set(side * 1.25, 1.05, i * 1.15); g.add(o); const s = add(o, new THREE.CylinderGeometry(.05, .05, 4.4, 5), C.wood, side * 1.1, -.3, 0); s.rotation.z = side * 1.25; add(o, new THREE.BoxGeometry(.9, .08, .3), C.wood, side * 3, -.95, 0).rotation.z = -side * .3; crew.push({ r, o, side }); }
  g.userData.crew = crew; g.userData.row = t => { for (const c of crew) { c.r.rotation.x = Math.sin(t) * .38; c.o.rotation.y = c.side * Math.cos(t) * .42; c.o.rotation.z = c.side * Math.max(0, Math.sin(t)) * .28; } };
  add(g, new THREE.BoxGeometry(2.6, .12, .3), C.wood, 0, 1.05, -4.4); add(g, new THREE.BoxGeometry(2.6, .12, .3), C.wood, 0, 1.05, 4.4); return g;
}

// Clouds of spray: thrown out fast, stopped by the air, then swelling and thinning.
export class Puffs {
  constructor(scene, n = 130) {
    this.n = n; this.i = 0; this.d = Array.from({ length: n }, () => ({ t: 1, L: 1, s: 1, r: 0, p: V(), v: V() })); const q = new THREE.PlaneGeometry(2, 2), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); this.A = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.B = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2); g.setAttribute('A', this.A); g.setAttribute('B', this.B); g.instanceCount = n;
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, ...mistBlend, vertexShader: 'attribute vec4 A;attribute vec2 B;varying vec2 v;varying float a,s,vD;void main(){v=position.xy;s=B.y;vec4 e=viewMatrix*vec4(A.xyz,1.);a=B.x*smoothstep(3.,13.,-e.z);float c=cos(s*6.),n=sin(s*6.);e.xy+=mat2(c,n,-n,c)*(v*vec2(1.2,.85))*A.w;vD=0.;gl_Position=projectionMatrix*e;if(a<.005)gl_Position=vec4(9.);}', fragmentShader: mistFrag })); this.m.frustumCulled = false; this.m.renderOrder = 8; scene.add(this.m);
  }
  add(p, v, s, L) { const d = this.d[this.i++ % this.n]; d.p.copy(p); d.v.copy(v); d.s = Math.min(3.2, s); d.L = L * 1.25; d.t = 0; d.r = Math.random(); }
  update(dt) { const A = this.A.array, B = this.B.array, k = Math.exp(-dt * 2.4); this.d.forEach((d, i) => { if (d.t >= 1) { B[i * 2] = 0; return; } d.t += dt / d.L; d.v.x *= k; d.v.y = d.v.y * k - 5 * dt; d.p.addScaledVector(d.v, dt); A[i * 4] = d.p.x; A[i * 4 + 1] = d.p.y + d.s * .7; A[i * 4 + 2] = d.p.z; A[i * 4 + 3] = d.s * (.8 + 1.7 * Math.sqrt(Math.max(0, d.t))); B[i * 2] = .62 * Math.min(1, d.t * 9) * Math.max(0, 1 - d.t) ** 1.2; B[i * 2 + 1] = d.r; }); this.A.needsUpdate = this.B.needsUpdate = true; }
}

// Spray dots, feathers and ink blots: one instanced quad cloud.
export class Particles {
  constructor(scene, n = 700) {
    this.n = n; this.i = 0; this.d = Array.from({ length: n }, () => ({ t: 1, L: 1, p: V(), v: V(), s: 1, g: 0 }));
    const q = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.attributes = { ...q.attributes };
    this.A = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.B = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); g.setAttribute('A', this.A); g.setAttribute('B', this.B); g.instanceCount = n;
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      vertexShader: `attribute vec4 A;attribute vec3 B;varying vec2 v;varying float k,r,big;void main(){v=position.xy*2.;k=B.x;r=B.z;float c=cos(B.y),s=sin(B.y);vec4 p=viewMatrix*vec4(A.xyz,1.);float w=A.w;big=0.;if(k<.5)w=min(w*.55,-p.z*.012);vec2 q=mat2(c,s,-s,c)*position.xy*w;p.xy+=q;gl_Position=projectionMatrix*p;if(A.w<=0.)gl_Position=vec4(9.);}`,
      fragmentShader: `varying vec2 v;varying float k,r,big;void main(){float d=length(v);vec3 c=vec3(.95,.91,.82);
        if(k<.5){if(d>1.)discard;gl_FragColor=vec4(c,0.);return;} // alpha 0: the ink line leaves water alone
        else if(k<1.5){if(abs(v.y)>.34*(1.-v.x*v.x))discard;if(abs(v.y)<.04)c=vec3(.45,.53,.6);}
        else{float a=atan(v.y,v.x);float e=.62+.2*sin(a*5.+r*9.)+.17*sin(a*11.+r*31.);if(d>e)discard;c=k<2.5?vec3(.08,.13,.23):k<3.5?vec3(.78,.24,.16):vec3(.86,.62,.2);}
        gl_FragColor=vec4(c,1.);}`
    })); this.m.frustumCulled = false; scene.add(this.m); this.puffs = new Puffs(scene);
  }
  add(p, v, s, L, kind = 0, g = 18) { if (!kind && s > .85) { if (Math.random() < .42) this.puffs.add(p, v, s, L); s *= .5; } const d = this.d[this.i++ % this.n]; d.p.copy(p); d.v.copy(v); d.s = s; d.L = L; d.t = 0; d.k = kind; d.g = g; d.r = Math.random() * 6; d.w = (Math.random() - .5) * 8; }
  burst(p, n, sp, s, L, kind, bias, g) { const v = V(); n = Math.ceil(n * (this.k || 1)); for (let i = 0; i < n; i++) { v.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize().multiplyScalar(sp * (.3 + Math.random())); if (bias) v.add(bias); this.add(p, v, s * (.4 + Math.random()), L * (.6 + Math.random() * .7), kind, g); } }
  update(dt) { this.puffs.update(dt); const A = this.A.array, B = this.B.array; this.d.forEach((d, i) => { if (d.t < 1) { d.t += dt / d.L; d.v.y -= d.g * dt; if (d.k === 1) d.v.multiplyScalar(1 - dt * 1.2); d.p.addScaledVector(d.v, dt); d.r += d.w * dt * (d.k === 1 ? 1 : 0); const f = Math.max(0, 1 - Math.max(0, d.t) ** 3); A[i * 4] = d.p.x; A[i * 4 + 1] = d.p.y; A[i * 4 + 2] = d.p.z; A[i * 4 + 3] = d.t >= 1 ? 0 : d.s * f; B[i * 3] = d.k || Math.min(.48, Math.max(0, d.t) * .48); B[i * 3 + 1] = d.r; B[i * 3 + 2] = i % 7; } else A[i * 4 + 3] = 0; }); this.A.needsUpdate = this.B.needsUpdate = true; }
}

// The track of the board: white where it cuts, then two lines spreading apart with lace between.
// It lies on moving water, so it is carried up the face like everything else.
const _w1 = V(), _w2 = V(), _wt = V(), _wn = V();
export class Wake {
  constructor(scene, n = 64) {
    this.n = n; this.h = []; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); const uv = [], ix = [];
    for (let i = 0; i < n; i++) { uv.push(i / (n - 1), 0, i / (n - 1), 1); if (i < n - 1) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('w', new THREE.BufferAttribute(new Float32Array(n * 4), 2)); g.setIndex(ix);
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -60, vertexShader: `attribute vec2 w;varying vec2 v;varying float W,Z;void main(){v=uv;W=w.x;Z=w.y;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 v;varying float W,Z;float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){if(W<.5)discard;float e=abs(v.y-.5)*2.,n=vn(vec2(Z*.75,v.y*4.)),n2=vn(vec2(Z*.42,v.y*7.+3.));float tail=1.-smoothstep(.45,1.,v.x);
        float core=step(e,(.58-.62*smoothstep(.0,.13,v.x))*(.6+.8*n));            // solid under the tail
        float arm=step(abs(e-.80+.22*(n-.5)),(.015+.11*smoothstep(.25,.75,n2))*tail);                       // the two spreading lines
        float lace=step(abs(n2-.5),.055*tail)*step(e,.78);                             // what is left between them
        float k=max(core,max(arm,lace));if(k<.5)discard;vec3 c=vec3(.95,.91,.82);if(core<.5&&n>.52)c=vec3(.66,.79,.83);gl_FragColor=vec4(c,0.);}` })); this.m.frustumCulled = false; scene.add(this.m);
  }
  push(phi, z, half, on, w) { this.h.unshift({ phi, z, half, on, w, t: 0 }); if (this.h.length > this.n) this.h.pop(); }
  update(dt) {
    const p = this.m.geometry.attributes.position, a = this.m.geometry.attributes.w, H = this.h;
    for (const q of H) q.t += dt;
    for (let i = 0; i < this.n; i++) {
      const q = H[Math.min(i, H.length - 1)]; if (!q) { a.setXY(i * 2, 0, 0); a.setXY(i * 2 + 1, 0, 0); continue; } const on = q.on && i < H.length ? 1 : 0;
      if (on) { const f = Math.min(1.5, carried(q.phi, q.t, q.w)), k = q.half * (.75 + 2.2 * Math.sqrt(q.t)) / Math.max(8, arcLen(f, q.z, q.w)); for (const [o, d] of [[_w1, k], [_w2, -k]]) { skin(f + d, q.z, o, q.w); frame(f + d, q.z, _wt, _wn, q.w); o.addScaledVector(_wn, .34); } }
      p.setXYZ(i * 2, _w1.x, _w1.y, _w1.z); p.setXYZ(i * 2 + 1, _w2.x, _w2.y, _w2.z); a.setXY(i * 2, on, q.z); a.setXY(i * 2 + 1, on, q.z);
    }
    p.needsUpdate = a.needsUpdate = true;
  }
}

// ---------- shrine lanterns: one instanced paper lamp ----------
export class Lanterns {
  constructor(scene, n = 40) {
    const g = new THREE.SphereGeometry(.62, 10, 8); g.scale(1, 1.25, 1); this.m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ vertexShader: `varying vec3 n;varying float y;void main(){y=position.y;n=normalize(mat3(viewMatrix)*mat3(instanceMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}`, fragmentShader: `varying vec3 n;varying float y;void main(){vec3 c=mix(vec3(.93,.62,.22),vec3(1.,.90,.62),smoothstep(.35,.9,n.z));if(abs(y)>.60)c=vec3(.09,.14,.24);else if(abs(fract(y*3.2)-.5)<.07)c*=.8;gl_FragColor=vec4(c,1.);}` }), n);
    this.m.frustumCulled = false; this.l = []; this.n = n; this.o = new THREE.Object3D(); scene.add(this.m); this.clear();
  }
  lay(l, w, time) { this.l = l.slice(0, this.n).map(q => ({ ...q, w, born: time, p: V(), t: 0 })); }
  clear() { this.l = []; this.update(0); }
  at(q) { skin(q.phi, q.z, q.p, q.w); frame(q.phi, q.z, _lt, _ln, q.w); q.p.addScaledVector(_ln, 2.1); }
  take(p, r) { let n = 0; if (r) for (const q of this.l) if (!q.t && q.w === W.cur && Math.abs(q.z - p.z) < 3.5 && q.p.distanceTo(p) < r + 1.5) { q.t = 1; n++; } return n; }
  update(time, beat = 0) { const o = this.o; for (let i = 0; i < this.n; i++) { const q = this.l[i]; if (!q || q.t) o.scale.setScalar(0); else { this.at(q); o.position.copy(q.p); o.position.y += Math.sin(time * 3 + i) * .15; o.scale.setScalar((1.1 + .3 * beat) * Math.max(0, Math.min(1, (time - q.born) * 1.2 - (i % 12) * .06))); o.rotation.z = Math.sin(time * 2 + i) * .15; } o.updateMatrix(); this.m.setMatrixAt(i, o.matrix); } this.m.instanceMatrix.needsUpdate = true; }
}

// ---------- a school of flying fish ----------
export class Fish {
  constructor(scene, n = 9) {
    this.l = Array.from({ length: n }, (_, i) => { const g = new THREE.Group(), b = add(g, new THREE.SphereGeometry(.34, 8, 6), i % 3 ? C.indigo : C.red); b.scale.set(.6, .8, 2.3); const bl = add(g, new THREE.SphereGeometry(.3, 8, 6), C.cream, 0, -.09, -.05); bl.scale.set(.58, .7, 2.2); const w = [-1, 1].map(s => { const f = add(g, new THREE.ConeGeometry(.3, 1.3, 3), C.cream, s * .6, .1, -.1); f.scale.z = .15; f.rotation.z = -s * 1.35; return f; }); const t = add(g, new THREE.ConeGeometry(.34, .7, 3), C.indigo, 0, 0, .95); t.scale.x = .15; t.rotation.x = -Math.PI / 2; g.scale.setScalar(1.7); g.visible = false; scene.add(g); return { g, w, t, a: -1, p: V(), v: V() }; });
  }
  leap(z, phi, fz) { this.l.forEach((f, i) => { f.a = -i * .13 - Math.random() * .1; f.z = z - i * 3.2; f.phi = phi + (Math.random() - .5) * .2; f.fz = fz; f.on = true; f.out = false; }); }
  shift(dx) { for (const f of this.l) f.p.x += dx; }
  update(dt, splash) {
    for (const f of this.l) { if (!f.on) continue; f.a += dt; if (f.a < 0) { f.z -= f.fz * .55 * dt; continue; } if (!f.out) { f.out = true; surf(f.phi, f.z, f.p); f.v.set(9 + Math.random() * 5, 13 + Math.random() * 5, -f.fz * .75); splash(f.p); }
      f.v.y -= 22 * dt; f.p.addScaledVector(f.v, dt); f.g.position.copy(f.p); f.g.rotation.set(Math.atan2(f.v.y, 40), -.25, 0); f.t.rotation.y = Math.sin(f.a * 40) * .5; f.w.forEach((w, i) => w.rotation.y = Math.sin(f.a * 34) * .35 * (i ? 1 : -1)); f.g.visible = true; if (f.p.y < .4 && f.v.y < 0) { splash(f.p); f.on = false; f.g.visible = false; } }
  }
}

export function makeWhale() {
  const g = new THREE.Group(), P = [], I = [], n = 22, m = 16; // body turned on a lathe of radii, belly pale
  const r = t => 5.6 * Math.sin(Math.min(1, t * 1.9 + .12) * Math.PI / 2) * (1 - Math.max(0, t - .35) / .65) ** .8 + .25;
  for (let i = 0; i <= n; i++) for (let k = 0; k < m; k++) { const t = i / n, a = k / m * Math.PI * 2, R = r(t); P.push(Math.cos(a) * R, Math.sin(a) * R * .9, -16 + t * 32); }
  for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const a = i * m + k, b = i * m + (k + 1) % m; I.push(a, a + m, b, b, a + m, b + m); }
  const top = new THREE.BufferGeometry(); top.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); top.setIndex(I); top.computeVertexNormals(); add(g, top, C.dark, 0, 0, 0, THREE.DoubleSide);
  for (let i = -4; i <= 4; i++) { const b = add(g, new THREE.CapsuleGeometry(.42, 13 - Math.abs(i) * 1.1, 3, 6), C.cream, i * .95, -4.55 + Math.abs(i) ** 2 * .13, -7); b.rotation.x = Math.PI / 2; }
  for (const s of [-1, 1]) { const f = add(g, new THREE.ConeGeometry(1.5, 10, 4), C.dark, s * 7.5, -2, -4); f.scale.z = .22; f.rotation.set(.3, 0, -s * 2.1); add(g, new THREE.SphereGeometry(.35, 8, 6), C.cream, s * 4.7, -1.2, -11); }
  const tail = new THREE.Group(); tail.position.z = 15; g.add(tail); for (const s of [-1, 1]) { const f = add(tail, new THREE.ConeGeometry(2.2, 8, 4), C.dark, s * 3.4, 0, 2.4); f.scale.z = .2; f.rotation.set(Math.PI / 2, 0, -s * 1.05, 'YXZ'); f.rotation.set(1.57, 0, -s * 1.15); } g.userData = { t: 9, z: 0, tail }; g.scale.setScalar(1.6); return g;
}

// ---------- flotsam: things that exist to be ridden through ----------
export function makeFlotsam(kind) {
  const g = new THREE.Group();
  if (kind === 'barrel') { const b = new THREE.CylinderGeometry(1, 1, 2.3, 14, 6), p = b.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + .2 * (1 - (p.getY(i) / 1.15) ** 2); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } b.computeVertexNormals(); add(g, b, C.straw, 0, .7, 0); for (const y of [-.6, .6]) { const r = add(g, new THREE.TorusGeometry(1.17, .09, 5, 18), C.dark, 0, .7 + y, 0); r.rotation.x = Math.PI / 2; } add(g, new THREE.CircleGeometry(.62, 16), C.red, 0, 1.87, 0).rotation.x = -Math.PI / 2; }
  else if (kind === 'crate') { add(g, new THREE.BoxGeometry(2.1, 2.1, 2.1), C.wood, 0, .7, 0); for (const s of [-1, 1]) for (const q of [-.8, .8]) { add(g, new THREE.BoxGeometry(2.3, .28, .12), C.straw, 0, .7 + q, s * 1.08); add(g, new THREE.BoxGeometry(.12, .28, 2.3), C.straw, s * 1.08, .7 + q, 0); } }
  else { add(g, new THREE.SphereGeometry(1.15, 16, 12), '#3f7a4c', 0, .6, 0); for (let i = 0; i < 6; i++) { const r = add(g, new THREE.TorusGeometry(1.16, .06, 4, 20), '#24482f', 0, .6, 0); r.rotation.y = i * Math.PI / 6; } }
  g.scale.setScalar(1.25); return g;
}

// ---------- koinobori: a carp streamer, sliced lengthwise with a held blade ----------
export class Koi {
  constructor(scene) {
    this.g = this.b = new THREE.Group(); scene.add(this.g); const n = 14, m = 12, P = [], I = [], r = t => .25 + .95 * Math.sin(Math.min(1, t * 2.2 + .25) * Math.PI / 2) * (1 - t * .55);
    this.mats = [ink(C.red, THREE.DoubleSide), ink(C.cream, THREE.DoubleSide), ink(C.indigo, THREE.DoubleSide)]; const L = this.L = 13;
    for (let i = 0; i < n; i++) { const p = [], q = []; for (const k of [i, i + 1]) for (let j = 0; j < m; j++) { const a = j / m * Math.PI * 2, R = r(k / n); p.push(Math.cos(a) * R, Math.sin(a) * R * 1.15, k / n * L); } for (let j = 0; j < m; j++) { const a = j, b = (j + 1) % m; q.push(a, b, a + m, b, b + m, a + m); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(q); g.computeVertexNormals(); const k = new THREE.Mesh(g, this.mats[i < 2 ? 1 : i % 3 === 1 ? 1 : i > 10 ? 2 : 0]); this.g.add(k); }
    for (const s of [-1, 1]) { add(this.g, new THREE.SphereGeometry(.42, 10, 8), C.cream, s * .8, .35, 1.3).scale.x = .4; add(this.g, new THREE.SphereGeometry(.2, 8, 6), C.dark, s * .95, .35, 1.25).scale.x = .4; const f = add(this.g, new THREE.ConeGeometry(.7, 2.2, 3), C.indigo, s * 1.35, -.5, 4.2); f.scale.x = .15; f.rotation.set(1.9, 0, s * .5); }
    const mouth = add(this.g, new THREE.TorusGeometry(.55, .13, 6, 14), C.dark, 0, 0, 0); mouth.scale.y = 1.15; for (const s of [-1, 1]) { const t = add(this.g, new THREE.ConeGeometry(1.2, 3.2, 3), C.indigo, 0, s * .9, L + .8); t.scale.x = .12; t.rotation.x = -Math.PI / 2 + s * .5; }
    this.type = 'koi'; this.p = V(); this.alive = false; this.hp = 1; this.g.visible = false; this.st = 'gone'; this.ph = Math.random() * 6;
  }
  place(dir, t) { this.g.position.copy(this.p); _d.copy(this.p).add(dir); this.g.lookAt(_d); this.g.rotateZ(Math.sin(t * 5 + this.ph) * .14); this.g.rotateY(Math.sin(t * 7 + this.ph) * .06); this.grow = Math.min(1, (this.grow ?? 1) + .04); this.g.scale.setScalar(1.25 * this.grow); }
}

// Where things meet the sea: broken white water hugging whatever floats, and rings running out from a splash.
const _cp = V(), _ct = V(), _cn = V(), _cf = V(), _cs = V();
export class Contact {
  constructor(scene, n = 110) {
    this.n = n; this.i = 0; this.r = []; const q = new THREE.PlaneGeometry(2, 2, 6, 6), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); this.a = ['A', 'B', 'C'].map(k => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute(k, a); return a; });
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -40,
      vertexShader: 'attribute vec4 A,B,C;varying vec2 v;varying float s,a;void main(){v=position.xy;s=B.w;a=C.w;vec3 n=normalize(cross(C.xyz,B.xyz));vec3 p=A.xyz+B.xyz*v.x+C.xyz*v.y+n*0.;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);if(A.w<=0.)gl_Position=vec4(9.);}',
      fragmentShader: `varying vec2 v;varying float s,a;void main(){float d=length(v),t=atan(v.y,v.x),w=.10*sin(t*5.+s*7.)+.07*sin(t*9.-s*13.)+.05*sin(t*17.+s*3.);vec3 c=vec3(.95,.91,.82);
        if(a<0.){float o=.86+w,i=.50+.8*w;if(d>o)discard;if(d<i&&sin(v.x*9.+s*5.)*sin(v.y*8.-s*3.)<.35)discard;if(d>o-.07)c=vec3(.55,.70,.78);} // clinging foam
        else{float R=.25+.7*a,h=.16*(1.-a)*(1.-a)+.012;float e=abs(d-R-w*.5*(1.-a));if(e>h)discard;if(step(.55-.5*a,.5+.5*sin(t*13.+s*9.))<.5&&a>.35)discard;if(e>h*.6)c=vec3(.55,.70,.78);} // a ring, breaking up as it spreads
        gl_FragColor=vec4(c,1.);}` })); this.m.frustumCulled = false; this.m.renderOrder = 6; scene.add(this.m);
  }
  begin() { this.i = 0; }
  put(phi, z, w, along, across, seed, age = -1, turn = 0) {
    if (this.i >= this.n) return; const i = this.i++ * 4, [A, B, C] = this.a.map(a => a.array); skin(phi, z, _cp, w); frame(phi, z, _ct, _cn, w); if (phi < 0) { _ct.set(-1, 0, 0); _cn.set(0, 1, 0); } _cp.addScaledVector(_cn, .30); _cf.set(0, 0, -1); if (turn) { _cs.copy(_ct); _ct.multiplyScalar(Math.cos(turn)).addScaledVector(_cf, -Math.sin(turn)); _cf.multiplyScalar(Math.cos(turn)).addScaledVector(_cs, Math.sin(turn)); }
    A.set([_cp.x, _cp.y, _cp.z, 1], i); B.set([_ct.x * across, _ct.y * across, _ct.z * across, seed], i); C.set([_cf.x * along, _cf.y * along, _cf.z * along, age], i);
  }
  ring(phi, z, size, w = W.cur, L = 1.1) { this.r.push({ phi, z, size, w, L, t: 0, s: Math.random() * 6 }); if (this.r.length > 24) this.r.shift(); }
  end(dt) { this.r = this.r.filter(r => (r.t += dt / r.L) < 1); for (const r of this.r) this.put(Math.min(1.45, carried(r.phi, r.t * r.L, r.w)), r.z, r.w, r.size, r.size, r.s, 1 - (1 - r.t) ** 2); for (let k = this.i; k < this.n; k++) this.a[0].array[k * 4 + 3] = 0; for (const a of this.a) a.needsUpdate = true; }
}
