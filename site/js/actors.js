// Everything that moves: surfer, gulls, albatross, boats, gates, particles, brush strokes.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);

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
// Cuts are described as an arc: the blade starts at v and swings a0 -> a1 about axis.
// root spins the whole surfer and board, in turns. Contact always falls at t = HIT.
const TURN = Math.PI * 2, HIT = .34, X = [1, 0, 0], Y = [0, 1, 0], F = [0, 0, -1];
const arc = (axis, a0, a1, o = {}) => ({ axis: V(...axis).normalize(), a0, a1, v: V(...F), c: V(.1, 1.5, -.05), r: .82, root: [0, 0, 0], dur: .42, two: .8, lean: 0, ...o });
const CUTS = {
  side: [arc([0, 1, .12], -2.4, 2.7, { lean: .3 }), arc([.1, 1, -.2], 2.5, -2.8, { lean: -.3, two: .3 }), arc([0, 1, 0], -1.6, 3.4, { root: [0, 1, 0], dur: .5, two: .1 })],
  up: [arc([1, .1, .15], -2, 2.2, { lean: -.2 }), arc([1, -.25, 0], -1.8, 2.6, { root: [1, 0, 0], dur: .54, two: .5 })],
  down: [arc([1, .15, -.1], 2.5, -1.5, { two: 1 }), arc([1, 0, .1], 2.4, -2.2, { root: [-1, 0, 0], dur: .54, two: 1 })]
};
const KEYS = { // simple held moves: [pose offsets for right hand, left hand, blade direction, duration]
  parry: { hr: V(.32, 1.62, -.5), hl: V(.3, 1.78, -.72), sw: V(-.85, .55, -.35), dur: .3 },
  deflect: { hr: V(.55, 1.95, -.35), hl: V(.3, 1.6, -.6), sw: V(-.55, .9, -.5), dur: .36, kick: .5 },
  thrust: { hr0: V(.55, 1.45, .75), hr: V(.12, 1.62, -.88), hl: V(.3, 1.4, .4), sw: V(-.02, .04, -1), dur: .56, kick: -1.1, roll: 1 },
  snap: { hr: V(.75, 1.5, .7), hl: V(-.35, 1.0, -.85), sw: V(.8, .3, .6), dur: .45, kick: .3 },
  launch: { hr: V(.55, 2.5, .1), hl: V(.1, 2.4, -.5), sw: V(.1, 1, -.1), dur: .5 },
  stumble: { hr: V(.3, 2.0, .9), hl: V(.5, 2.0, -.4), sw: V(.3, .9, .8), dur: .6, kick: -.6 }
};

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
    bg.computeVertexNormals(); add(s, bg, C.cream);
    const sun = add(s, new THREE.CircleGeometry(.27, 24), C.red, 0, .10, -.62); sun.rotation.x = -Math.PI / 2;
    for (const x of [-.12, .12]) { const l = add(s, new THREE.PlaneGeometry(.06, 1.5), C.indigo, x, .10, .62); l.rotation.x = -Math.PI / 2; }
    add(s, new THREE.BoxGeometry(.04, .3, .3), C.red, 0, -.14, 1.2);
    // body
    this.torso = bone(s, .23, .27, C.indigo); this.skirt = bone(s, .36, .2, C.indigo); this.belt = bone(s, .25, .25, C.red);
    this.head = new THREE.Group(); s.add(this.head);
    add(this.head, new THREE.SphereGeometry(.17, 12, 10), C.skin);
    const hat = add(this.head, new THREE.ConeGeometry(.52, .3, 18, 1, true), C.straw, 0, .2, 0, THREE.DoubleSide); hat.rotation.z = -.08;
    add(this.head, new THREE.SphereGeometry(.18, 10, 6, 0, 6.3, 0, 1.4), C.dark, 0, .02, 0);
    const limb = (a, b, c, d, e, f) => [bone(s, a, b, e), bone(s, c, d, f)];
    this.legF = limb(.15, .12, .11, .07, C.cream, C.skin); this.legB = limb(.15, .12, .11, .07, C.cream, C.skin);
    this.armR = limb(.13, .14, .08, .055, C.indigo, C.skin); this.armL = limb(.13, .14, .08, .055, C.indigo, C.skin);
    this.feet = [add(s, new THREE.BoxGeometry(.34, .1, .16), C.skin, .06, .15, -.55), add(s, new THREE.BoxGeometry(.34, .1, .16), C.skin, .06, .15, .72)];
    // katana, longer than it has any right to be
    const k = this.sword = new THREE.Group(); s.add(k);
    add(k, new THREE.CylinderGeometry(.035, .035, .36, 6), C.dark, 0, 0, 0);
    add(k, new THREE.CylinderGeometry(.1, .1, .03, 10), C.ochre, 0, .19, 0);
    const bl = new THREE.BoxGeometry(.025, 1.75, .085, 1, 10, 1); const bp = bl.attributes.position;
    for (let i = 0; i < bp.count; i++) { const t = bp.getY(i) / 1.75 + .5; bp.setZ(i, bp.getZ(i) * (1 - .55 * t) - t * t * .16); }
    bl.computeVertexNormals(); add(k, bl, C.steel, 0, 1.08, 0);
    this.tip = V(0, 1.95, -.16); this.base = V(0, .3, 0);
    this.pose = { hip: V(), chest: V(), head: V(), hr: V(), hl: V(), sw: V() };
    for (const k in this.pose) this.pose[k].copy(POSES.ride[k]); this.pv0 = V();
    this.a = null; this.t = 0; this.wait = 0; this.n = {}; this.lean = 0; this.sashC = new THREE.Color('#c63d28');
    // sash, a small rope in player space
    this.N = 11; this.rope = Array.from({ length: this.N }, (_, i) => V(0, 1.4, i * .5)); this.ropeV = this.rope.map(() => V());
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.N * 6), 3));
    const ri = []; for (let i = 0; i < this.N - 1; i++) ri.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); rg.setIndex(ri);
    this.sash = new THREE.Mesh(rg, new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: `void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, uniforms: { c: { value: this.sashC } }, fragmentShader: `uniform vec3 c;void main(){gl_FragColor=vec4(gl_FrontFacing?c:c*vec3(.74,.70,.80),1.);}` }));
    this.sash.frustumCulled = false;
    // blade trail
    this.TN = 36; this.tr = Array.from({ length: this.TN }, () => [V(), V()]);
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.TN * 6), 3));
    const uv = []; for (let i = 0; i < this.TN; i++) uv.push(i / (this.TN - 1), 0, i / (this.TN - 1), 1);
    tg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const ti = []; for (let i = 0; i < this.TN - 1; i++) ti.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); tg.setIndex(ti);
    this.trail = new THREE.Mesh(tg, brushMat()); this.trail.frustumCulled = false; this.trail.material.uniforms.k.value = 0;
  }
  // name is a cut direction, one of KEYS, or 'flourish'
  play(name, wait = 0) {
    const list = CUTS[name]; let a;
    if (list) { const n = this.n[name] = ((this.n[name] ?? -1) + 1) % list.length; a = { ...list[n], cut: true }; }
    else if (name === 'flourish') a = { ...arc([1, 0, .3], 0, 4 * Math.PI, { c: V(.55, 1.6, .1), r: .25, dur: .9, two: 0 }), soft: true };
    else a = { ...KEYS[name], key: true };
    this.a = a; this.t = 0; this.wait = wait; this.from = { hr: this.pose.hr.clone(), hl: this.pose.hl.clone(), sw: this.pose.sw.clone() };
  }
  get cutting() { return !!this.a?.cut && this.t > .1 && this.t < .74; }
  update(dt, st) {
    const tgt = st.stum ? POSES.stum : st.mode === 'air' ? (st.tuck > .5 ? POSES.tuck : st.vy > 22 ? POSES.rise : st.vy < -16 ? POSES.fall : POSES.hang) : st.crouch ? POSES.crouch : st.tube ? POSES.barrel : POSES.ride, P = this.pose, k = 1 - Math.exp(-dt * (st.mode === 'air' ? 9 : 12));
    for (const n in P) P[n].lerp(tgt[n], k);
    this.lean += (st.steer - this.lean) * (1 - Math.exp(-dt * 8)); this.clock = (this.clock || 0) + dt;
    const hip = P.hip.clone(), chest = P.chest.clone(), head = P.head.clone(), hr = P.hr.clone(), hl = P.hl.clone(), sw = P.sw.clone(), L = -this.lean, c = this.clock;
    // weight: legs give under load, arms trail the turn, nothing is ever quite still
    const sq = Math.max(-.42, Math.min(.16, st.comp - st.load * .11)); hip.y = Math.max(.4, hip.y + sq); chest.y += sq * 1.15; head.y += sq * 1.2; hr.y += sq * .6; hl.y += sq * .5; chest.x -= sq * .25; head.x -= sq * .3;
    chest.x += L * .28; head.x += L * .4; hip.x += L * .1; hl.x += L * .35; hl.y -= Math.abs(L) * .35; hr.x += L * .15; hr.y += Math.abs(L) * .15;
    hl.y += Math.sin(c * 3.1) * .05; hr.y += Math.sin(c * 2.7 + 1) * .04; head.x += Math.sin(c * 1.3) * .02;
    const root = [0, 0, 0]; let kick = 0;
    if (this.a && (this.wait -= dt) <= 0) {
      const a = this.a; this.t = Math.min(1, this.t + dt / a.dur); const t = this.t, w = Math.min(1, t / .12) * (t > .78 ? (1 - t) / .22 : 1);
      if (a.key) {
        const e = Math.min(1, t / .22), e2 = 1 - (1 - e) ** 3, h = a.hr0 ? a.hr0.clone().lerp(a.hr, t < HIT * .6 ? 0 : Math.min(1, (t - HIT * .6) / (HIT * .4))) : a.hr; hr.lerp(h, e2 * w); hl.lerp(a.hl, e2 * w); sw.lerp(a.sw, e2 * w).normalize(); kick = (a.kick || 0) * Math.sin(t * Math.PI); if (a.roll) root[2] = a.roll * TURN * (t < HIT ? .5 * (t / HIT) ** 2 : .5 + .5 * (1 - (1 - (t - HIT) / (1 - HIT)) ** 3));
      } else {
        // small wind-up, whip through the target, long follow-through
        const e = a.soft ? t * t * (3 - 2 * t) : t < .1 ? -.05 * Math.sin(t / .1 * Math.PI / 2) : t < HIT ? -.05 + .57 * ((t - .1) / (HIT - .1)) ** 2 : .52 + .48 * (1 - (1 - (t - HIT) / (1 - HIT)) ** 3);
        const d = a.v.clone().applyAxisAngle(a.axis, a.a0 + (a.a1 - a.a0) * e), at = a.c.clone().addScaledVector(d, a.r); at.x += .12; hr.lerp(at, w); hl.lerp(at.clone().add(V(0, -.12, .1)), w * a.two); sw.lerp(d, w).normalize();
        for (let i = 0; i < 3; i++) root[i] = a.root[i] * Math.PI * 2 * Math.max(0, e); const push = Math.sin(Math.min(1, t / .7) * Math.PI); chest.z -= push * .22; hip.y -= push * .1; chest.x += a.lean * push; head.x += a.lean * push * .8;
      }
      if (t >= 1) { this.a = null; root.fill(0); }
    }
    chest.z += kick * .3; head.z += kick * .42; hip.z += kick * .08;
    this.pv.rotation.set(root[0], root[1], root[2]);
    if (st.tumble) { const w = st.tumble * 9; hr.set(Math.sin(w) * .9, 1.6 + Math.cos(w * 1.3) * .5, .4); hl.set(-Math.sin(w * 1.1) * .9, 1.7 + Math.sin(w) * .5, -.4); }
    // the swordless hand never reaches further than the arm
    setBone(this.torso, hip, chest); setBone(this.skirt, hip.clone().add(V(0, -.34, .04 + (st.mode === 'air' ? .1 : 0))), hip.clone().add(V(0, .12, 0)));
    setBone(this.belt, hip.clone().add(V(0, .06, 0)), hip.clone().add(V(0, .18, 0)));
    this.head.position.copy(head); this.head.rotation.set(-.12 - kick * .4, -L * .5, L * .3);
    const bend = V(.9, .3, -.2);
    ik(this.legF[0], this.legF[1], hip.clone().add(V(0, 0, -.13)), V(0, .2, -.55), .52, .55, bend);
    ik(this.legB[0], this.legB[1], hip.clone().add(V(0, 0, .13)), V(0, .2, .72), .52, .55, bend);
    ik(this.armR[0], this.armR[1], chest.clone().add(V(.02, .02, .24)), hr, .46, .48, V(.2, -.6, .6));
    ik(this.armL[0], this.armL[1], chest.clone().add(V(.02, .02, -.24)), hl, .46, .48, V(.2, -.6, -.6));
    // blade stays in the hand even at full stretch
    const sh = chest.clone().add(V(.02, .02, .24)), reach = hr.clone().sub(sh); if (reach.length() > .93) hr.copy(sh).addScaledVector(reach.normalize(), .93);
    this.sword.position.copy(hr); this.sword.quaternion.setFromUnitVectors(UP, sw.normalize());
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
    const tip = this.sword.localToWorld(this.tip.clone()).sub(pos), base = this.sword.localToWorld(this.base.clone()).sub(pos);
    if (slashing && !this.was) for (const q of this.tr) { q[0].copy(tip); q[1].copy(base); } // a new stroke starts clean
    this.was = slashing; const t0 = this.tr[0][0].clone(), b0 = this.tr[0][1].clone(), d0 = t0.clone().sub(b0), d1 = tip.clone().sub(base), len = d1.length();
    for (let s = 1; s <= 3; s++) { // round the arc off between frames
      const last = this.tr.pop(), u = s / 3; last[1].copy(b0).lerp(base, u); last[0].copy(d0).lerp(d1, u).setLength(len).add(last[1]); this.tr.unshift(last);
    }
    const tp = this.trail.geometry.attributes.position; this.tr.forEach((q, i) => { tp.setXYZ(i * 2, q[0].x, q[0].y, q[0].z); tp.setXYZ(i * 2 + 1, q[1].x, q[1].y, q[1].z); });
    tp.needsUpdate = true; this.trail.position.copy(pos); const u = this.trail.material.uniforms.k; u.value += ((slashing ? 1 : 0) - u.value) * Math.min(1, dt * 18); this.trail.visible = u.value > .05;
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
    const s = this.l[this.i++ % 8]; s.t = 0; s.m.position.copy(pos); s.size = size; s.vz = vz; s.m.visible = true; s.m.material.uniforms.s.value = Math.random() * 9;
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

export class Bird {
  constructor(scene) {
    const g = this.g = new THREE.Group(); scene.add(g); const b = this.b = new THREE.Group(); g.add(b);
    const body = add(b, new THREE.SphereGeometry(.42, 12, 10), C.cream); body.scale.set(.85, .8, 1.9);
    this.body = body; this.head = add(b, new THREE.SphereGeometry(.27, 12, 10), C.cream, 0, .2, -.85);
    const bk = add(b, new THREE.ConeGeometry(.1, .5, 6), C.ochre, 0, .14, -1.28); bk.rotation.x = -Math.PI / 2 - .15; this.beak = bk;
    for (const x of [-.15, .15]) { const e = add(b, new THREE.SphereGeometry(.05, 6, 6), C.dark, x, .28, -1.02); (this.eyes ||= []).push(e); }
    const tail = add(b, new THREE.ConeGeometry(.34, .8, 5), C.cream, 0, 0, .95); tail.rotation.x = -Math.PI / 2; tail.scale.z = .25;
    this.w = [-1, 1].map(s => { const a = new THREE.Group(); a.position.set(s * .25, .1, -.1); b.add(a); const m1 = new THREE.Mesh(wings[s][0], ink(C.cream, THREE.DoubleSide)); a.add(m1); const o = new THREE.Group(); o.position.x = s * 1.25; a.add(o); const m2 = new THREE.Mesh(wings[s][1], ink(C.grey, THREE.DoubleSide)); o.add(m2); return { a, o, s, m1, m2 }; });
    // optional kit
    this.helm = new THREE.Group(); b.add(this.helm); this.helm.position.set(0, .3, -.85);
    add(this.helm, new THREE.SphereGeometry(.36, 12, 6, 0, 6.3, 0, 1.5), C.dark, 0, 0, 0, THREE.DoubleSide); const cr = add(this.helm, new THREE.TorusGeometry(.32, .05, 5, 12, Math.PI), C.ochre, 0, .32, -.3); cr.rotation.z = Math.PI;
    const pl = add(this.helm, new THREE.BoxGeometry(.75, .12, 1.1), C.indigo, 0, .02, .85); pl.rotation.x = .06;
    this.bomb = add(b, new THREE.SphereGeometry(.42, 12, 10), C.dark, 0, -.72, 0); this.fuse = add(b, new THREE.SphereGeometry(.14, 6, 6), C.red, 0, -.72, .5);
    this.set('gull'); this.ph = Math.random() * 9; this.alive = false; g.visible = false;
  }
  set(t) {
    this.type = t; const main = t === 'gold' ? C.ochre : t === 'bomber' ? C.red : t === 'boss' ? C.cream : C.cream, tip = t === 'gold' ? C.cream : t === 'bomber' ? C.dark : t === 'boss' ? C.dark : t === 'armor' ? C.indigo : C.grey;
    this.body.material = this.head.material = ink(main); for (const w of this.w) { w.m1.material = ink(main, THREE.DoubleSide); w.m2.material = ink(tip, THREE.DoubleSide); }
    this.helm.visible = t === 'armor' || t === 'boss'; this.bomb.visible = this.fuse.visible = t === 'bomber';
    if (t === 'boss') for (const e of this.eyes) { e.material = ink(C.red); e.scale.setScalar(1.5); }
  }
  pose(dt, fold, rear) { const k = 1 - Math.exp(-14 * dt); this.fold = (this.fold || 0) + (fold - (this.fold || 0)) * k; this.rear = (this.rear || 0) + (rear - (this.rear || 0)) * k; for (const w of this.w) { w.a.rotation.y = -w.s * this.fold * .75; w.o.rotation.y = -w.s * this.fold * .7; } this.b.rotation.x = this.rear * .8; }
  flap(t, rate, amp) { const f = Math.sin(t * rate + this.ph), f2 = Math.sin(t * rate + this.ph - .9); for (const w of this.w) { w.a.rotation.z = w.s * (f * amp + .12); w.o.rotation.z = w.s * (f2 * amp * .9 - .15); } this.b.position.y = -f * .12; }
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
  for (let i = -3; i <= 3; i++) { const r = add(g, new THREE.SphereGeometry(.42, 8, 7), C.indigo, i % 2 ? .35 : -.35, 1.05, i * 1.15); r.scale.y = 1.15; add(g, new THREE.SphereGeometry(.24, 8, 6), C.skin, i % 2 ? .35 : -.35, 1.65, i * 1.15 - .2); }
  add(g, new THREE.BoxGeometry(2.6, .12, .3), C.wood, 0, 1.05, -4.4); add(g, new THREE.BoxGeometry(2.6, .12, .3), C.wood, 0, 1.05, 4.4); return g;
}

// Spray dots, feathers and ink blots: one instanced quad cloud.
export class Particles {
  constructor(scene, n = 700) {
    this.n = n; this.i = 0; this.d = Array.from({ length: n }, () => ({ t: 1, L: 1, p: V(), v: V(), s: 1, g: 0 }));
    const q = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.attributes = { ...q.attributes };
    this.A = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.B = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); g.setAttribute('A', this.A); g.setAttribute('B', this.B); g.instanceCount = n;
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      vertexShader: `attribute vec4 A;attribute vec3 B;varying vec2 v;varying float k,r;void main(){v=position.xy*2.;k=B.x;r=B.z;float c=cos(B.y),s=sin(B.y);vec2 q=mat2(c,s,-s,c)*position.xy*A.w;vec4 p=viewMatrix*vec4(A.xyz,1.);p.xy+=q;gl_Position=projectionMatrix*p;if(A.w<=0.)gl_Position=vec4(9.);}`,
      fragmentShader: `varying vec2 v;varying float k,r;void main(){float d=length(v);vec3 c=vec3(.95,.91,.82);
        if(k<.5){if(d>1.)discard;}
        else if(k<1.5){if(abs(v.y)>.34*(1.-v.x*v.x))discard;if(abs(v.y)<.04)c=vec3(.45,.53,.6);}
        else{float a=atan(v.y,v.x);float e=.62+.2*sin(a*5.+r*9.)+.17*sin(a*11.+r*31.);if(d>e)discard;c=k<2.5?vec3(.08,.13,.23):k<3.5?vec3(.78,.24,.16):vec3(.86,.62,.2);}
        gl_FragColor=vec4(c,1.);}`
    })); this.m.frustumCulled = false; scene.add(this.m);
  }
  add(p, v, s, L, kind = 0, g = 18) { const d = this.d[this.i++ % this.n]; d.p.copy(p); d.v.copy(v); d.s = s; d.L = L; d.t = 0; d.k = kind; d.g = g; d.r = Math.random() * 6; d.w = (Math.random() - .5) * 8; }
  burst(p, n, sp, s, L, kind, bias, g) { const v = V(); for (let i = 0; i < n; i++) { v.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize().multiplyScalar(sp * (.3 + Math.random())); if (bias) v.add(bias); this.add(p, v, s * (.4 + Math.random()), L * (.6 + Math.random() * .7), kind, g); } }
  update(dt) { const A = this.A.array, B = this.B.array; this.d.forEach((d, i) => { if (d.t < 1) { d.t += dt / d.L; d.v.y -= d.g * dt; if (d.k === 1) d.v.multiplyScalar(1 - dt * 1.2); d.p.addScaledVector(d.v, dt); d.r += d.w * dt * (d.k === 1 ? 1 : 0); const f = Math.max(0, 1 - Math.max(0, d.t) ** 3); A[i * 4] = d.p.x; A[i * 4 + 1] = d.p.y; A[i * 4 + 2] = d.p.z; A[i * 4 + 3] = d.t >= 1 ? 0 : d.s * f; B[i * 3] = d.k; B[i * 3 + 1] = d.r; B[i * 3 + 2] = i % 7; } else A[i * 4 + 3] = 0; }); this.A.needsUpdate = this.B.needsUpdate = true; }
}

export class Wake { // foam ribbon left on the face
  constructor(scene, n = 90) {
    this.n = n; this.h = []; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); const uv = [], ix = [];
    for (let i = 0; i < n; i++) { uv.push(i / (n - 1), 0, i / (n - 1), 1); if (i < n - 1) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('w', new THREE.BufferAttribute(new Float32Array(n * 2), 1)); g.setIndex(ix);
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: `attribute float w;varying vec2 v;varying float W,Z;void main(){v=uv;W=w;Z=position.z;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`, fragmentShader: `varying vec2 v;varying float W,Z;void main(){float e=abs(v.y-.5)*2.;float j=.72+.16*sin(Z*1.7)+.12*sin(Z*4.1);if(W<.5||e>j)discard;float in_=.62*v.x+.1*sin(Z*2.3);if(e<in_)discard;vec3 c=vec3(.95,.91,.82);if(e>j-.14)c=vec3(.55,.70,.77);gl_FragColor=vec4(c,1.);}` })); this.m.frustumCulled = false; scene.add(this.m);
  }
  push(l, r, on) { this.h.unshift([l.clone(), r.clone(), on ? 1 : 0]); if (this.h.length > this.n) this.h.pop(); const p = this.m.geometry.attributes.position, w = this.m.geometry.attributes.w; for (let i = 0; i < this.n; i++) { const q = this.h[Math.min(i, this.h.length - 1)]; p.setXYZ(i * 2, q[0].x, q[0].y, q[0].z); p.setXYZ(i * 2 + 1, q[1].x, q[1].y, q[1].z); w.setX(i * 2, i < this.h.length ? q[2] : 0); w.setX(i * 2 + 1, i < this.h.length ? q[2] : 0); } p.needsUpdate = w.needsUpdate = true; }
}
