// The octopus: a fight on the water. Arms rise ahead of you and come down on the beat.
// Deflect one, or be somewhere else when it lands, and it lies across the wave long enough to cut.
import { snap } from './album.js';
import * as THREE from 'three';
import { G, V, clamp, rnd } from './state.js';
import { W, surf, frame, arcLen } from './wave.js';
import { scene, parts, hero } from './world.js';
import { ink } from './actors.js';
import { points, pop, shout, heal } from './rules.js';
import { settle, impact } from './combat.js';
import { untilBeat, beat } from './rhythm.js';
import { breakUp, bladePlanes, splinter } from './destruct.js';
import { fill } from './ink.js';
import { fx } from './audio.js';

const ARMS = 6, RINGS = 22, SIDES = 9, LEN = 36, col = new THREE.Color();
const skin = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexColors: true, vertexShader: `varying vec3 n;varying vec2 q;void main(){n=normal;q=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`, fragmentShader: `varying vec3 n;varying vec2 q;void main(){float an=abs(q.y);vec3 k=vec3(.81,.27,.18);float sp=fract(q.x*17.);k=mix(k,vec3(.62,.16,.12),step(.82,sp)*step(1.5,3.14159-an));if(an<1.15){k=vec3(.95,.80,.66);vec2 c=vec2((fract(q.x*15.)-.5)*1.5,(an-.55)*1.5);float d=length(c);if(d<.62)k=vec3(.99,.95,.86);if(d<.62&&d>.44)k=vec3(.55,.14,.12);if(d<.17)k=vec3(.55,.14,.12);}vec3 m=normalize(n);if(!gl_FrontFacing)m=-m;float l=dot(m,normalize(vec3(.4,.85,.35)));gl_FragColor=vec4(mix(k*vec3(.55,.58,.75),k,smoothstep(-.12,-.06,l)),1.);}` });
const _b = V(), _t = V(), _n = V(), _u = V(), _c = V(), _d = V(), Z = V(0, 0, 1);

function makeArm() {
  const g = new THREE.BufferGeometry(), N = RINGS * SIDES, ix = [], C = []; for (const k of ['position', 'normal', 'color']) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  for (let i = 0; i < RINGS - 1; i++) for (let j = 0; j < SIDES; j++) { const a = i * SIDES + j, b = i * SIDES + (j + 1) % SIDES; ix.push(a, a + SIDES, b, b, a + SIDES, b + SIDES); } g.setIndex(ix);
  for (let i = 0; i < RINGS; i++) for (let j = 0; j < SIDES; j++) { const under = Math.cos(j / SIDES * Math.PI * 2) < -.45; col.set(under ? (i % 2 ? '#f6e3c4' : '#e09a78') : i % 5 === 4 ? '#a92f1f' : '#cf4a30'); col.toArray(g.attributes.color.array, (i * SIDES + j) * 3); }
  const uv = new Float32Array(N * 2); for (let i = 0; i < RINGS; i++) for (let j = 0; j < SIDES; j++) { let a = j / SIDES * Math.PI * 2 - Math.PI; uv[(i * SIDES + j) * 2] = i / (RINGS - 1); uv[(i * SIDES + j) * 2 + 1] = a; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const m = new THREE.Mesh(g, skin); m.frustumCulled = false; m.visible = false; scene.add(m); return { m, st: 'gone', t: 0 };
}
const arms = Array.from({ length: 3 }, makeArm);
const head = new THREE.Group(); { const add = (geo, c, x, y, z, p = head) => { const m = new THREE.Mesh(geo, ink(c)); m.position.set(x, y, z); p.add(m); return m; };
  const dome = add(new THREE.SphereGeometry(10, 26, 20), '#cf4a30', 0, 9, -3); dome.scale.set(1, 1.28, 1.12); add(new THREE.SphereGeometry(8, 20, 14), '#cf4a30', 0, 0, 2).scale.set(1.15, .8, 1);
  const band = add(new THREE.TorusGeometry(10.1, 1.15, 8, 34), '#f3e8cf', 0, 7, -2); band.rotation.x = Math.PI / 2 - .16; for (const s of [-1, 1]) { const k = add(new THREE.ConeGeometry(1.6, 6, 4), '#f3e8cf', 9.5 + s * .5, 8 + s * 2.6, 2); k.rotation.z = -1.2 - s * .5; k.scale.z = .3; for (let i = 0; i < 3; i++) add(new THREE.SphereGeometry(.7, 8, 6), '#23406b', s * (2 + i * 2.2), 7.6, 8.3 - i * .9).scale.z = .4; }
  head.eyes = [-1, 1].map(s => { const g = new THREE.Group(); g.position.set(s * 4.6, 1.6, 8.2); head.add(g); add(new THREE.SphereGeometry(2.3, 14, 12), '#f7edd6', 0, 0, 0, g); const p = add(new THREE.SphereGeometry(1.1, 10, 8), '#14213a', 0, 0, 1.7, g); p.scale.x = 1.5; const lid = add(new THREE.SphereGeometry(2.5, 14, 8, 0, 6.3, 0, 1.35), '#a92f1f', 0, .2, 0, g); lid.rotation.x = -.15; lid.rotation.z = s * .3; g.lid = lid; return g; });
  const mouth = add(new THREE.CylinderGeometry(1.5, 2.1, 4, 12), '#e09a78', 0, -2.6, 9.6); mouth.rotation.x = 1.35; head.mouth = mouth; add(new THREE.CircleGeometry(1.2, 12), '#14213a', 0, -2.1, 11.7).rotation.x = -.2; head.visible = false; scene.add(head); }

// Lay the tube along a curve. up: 1 standing, 0 flat along the face toward the surfer. curl bends the tip.
function shape(a, up, curl, lift = 0) {
  const w = W.cur, z = G.S.z - a.rz; surf(clamp(a.phi, -.6, 1.35), z, _b); frame(a.phi, z, _t, _n); const p = a.m.geometry.attributes.position.array, q = a.m.geometry.attributes.normal.array; _c.copy(_b).addScaledVector(_n, -4 + lift);
  for (let i = 0; i < RINGS; i++) {
    const s = i / (RINGS - 1), th = (1 - up) * 1.5 + curl * s * s * 2.6 + Math.sin(G.S.time * 3 + s * 5 + a.ph) * .12 * s; _d.copy(_n).multiplyScalar(Math.cos(th)).addScaledVector(Z, Math.sin(th)).addScaledVector(_t, Math.sin(G.S.time * 2.1 + s * 4 + a.ph) * .14 * (.3 + s)).normalize();
    if (i) _c.addScaledVector(_d, LEN / RINGS * a.grow); const r = (2.5 * (1 - s) ** .8 + .22) * a.grow; _u.crossVectors(_d, _t).normalize();
    for (let j = 0; j < SIDES; j++) { const an = j / SIDES * Math.PI * 2, x = Math.sin(an), y = Math.cos(an), o = (i * SIDES + j) * 3; for (let k = 0; k < 3; k++) { const nn = _t.getComponent(k) * x - _u.getComponent(k) * y; q[o + k] = nn; p[o + k] = _c.getComponent(k) + nn * r; } }
  } a.m.geometry.attributes.position.needsUpdate = a.m.geometry.attributes.normal.needsUpdate = true;
}

export function startTako() { const S = G.S; S.K = { left: ARMS, t: 0, next: 2.2, flinch: 0, dead: 0, x: W.cur.a * 2.7 }; for (const a of arms) { a.st = 'gone'; a.m.visible = false; } head.visible = true; head.scale.setScalar(1.9); fx.tako(); shout('The octopus', 'Deflect its arms, then cut them'); }
export function clearTako() { if (G.S) G.S.K = null; head.visible = false; for (const a of arms) { a.st = 'gone'; a.m.visible = false; } }
export const takoShift = () => { };
export const takoBusy = () => !!G.S.K && !G.S.K.dead;
export const takoThreats = () => takoBusy() ? arms.filter(a => a.st === 'rise' || a.st === 'fall').map(a => ({ red: true, big: true, left: a.hit - a.t, p: G.S.pos.clone().add(V(a.off * 3.5, 6.5, -3)) })) : [];
export const takoOpen = () => takoBusy() ? arms.filter(a => a.st === 'down') : [];
export const armSpot = a => { surf(clamp(a.phi, -.6, 1.3), G.S.z - Math.max(4, a.rz - 26), _b); frame(a.phi, G.S.z, _t, _n); return _b.clone().addScaledVector(_n, 3); };

export function cutArm(dir) { // called by a swing on the water
  const S = G.S, K = S.K; if (!takoBusy()) return false; const a = takoOpen().find(a => Math.abs(a.phi - S.phi) * arcLen(S.phi, S.z) < 13); if (!a) return false;
  const at = armSpot(a); breakUp(a.m, [[V(.1, .2, 1).normalize(), -9], [V(0, -.1, 1).normalize(), 3], ...bladePlanes(dir)], V(0, 15, -S.fz * .85), { push: 9, life: 2.6, spin: 4, at }); a.m.visible = false; a.st = 'gone'; a.t = 0; K.left--; K.flinch = 1; K.next = .5;
  impact(at, dir, 16); fx.hit(6 - K.left, 2); fx.boom(); fill(.17); points(1200, 'Arm ' + (ARMS - K.left) + ' of ' + ARMS, ''); hero.play(dir, 0, .24); parts.burst(at, 24, 24, 2.4, .8, 2, V(0, 8, -S.fz)); if (K.left <= 0) die(); return true;
}
function die() {
  const S = G.S, K = S.K; K.dead = .001; S.key = 1.4; S.stop = .16; S.split = 1; S.shake = 1.4; fx.boom(); fx.tako(); breakUp(head, bladePlanes('up', 3), V(-14, 26, -S.fz * .92), { push: 17, life: 5, spin: 1.2 }); head.visible = false; for (const a of arms) { a.st = 'gone'; a.m.visible = false; }
  parts.burst(head.position, 60, 40, 7, 1.6, 2, V(0, 16, -S.fz * .9)); points(6000, 'Octopus sliced', 'tako'); fill(1); heal(1, true); shout('Sashimi for a village', 'Its ink is yours'); S.stats.tako = true; snap('tako', 1, .5); S.runCool = 2;
}
export function inkTako() { const S = G.S; if (!takoBusy()) return; for (const a of arms) if (a.st !== 'gone') { a.st = 'down'; a.t = 0; } let n = 0; while (n++ < 2 && S.K && !S.K.dead) { const a = arms.find(a => a.st === 'down'); if (!a) { S.K.left--; if (S.K.left <= 0) die(); continue; } a.phi = S.phi; cutArm('side'); } }

export function takoStep(dt) {
  const S = G.S, K = S.K; if (!K) return; K.t += dt; K.flinch = Math.max(0, K.flinch - dt * 2.5);
  if (K.dead) { K.dead += dt; if (K.dead > 3) S.K = null; return; }
  const rise = Math.min(1, K.t / 1.8), e = 1 - (1 - rise) ** 3; head.position.set(W.cur.ox + K.x + Math.sin(K.t * .7) * 6, -46 + 53 * e + Math.sin(K.t * 1.6) * 2.4 - K.flinch * 5, S.z - 96); head.rotation.set(-.08 + K.flinch * .4, -.42 + Math.sin(K.t * .8) * .1, Math.sin(K.t * 1.3) * .07 + Math.sin(K.t * 30) * K.flinch * .12); head.eyes.forEach((g, i) => { g.lid.rotation.x = K.flinch > .1 ? .9 : -.15 + Math.max(0, Math.sin(K.t * 1.9 + .2) * 12 - 11); }); head.mouth.scale.setScalar(1 + .15 * Math.sin(K.t * 5)); if (rise < 1 && Math.random() < .5) parts.burst(head.position, 3, 22, 3.4, 1, 0, V(0, 20, -S.fz));
  const calm = S.mode !== 'wave' || S.safe > .6 || S.sp; K.next -= calm ? 0 : dt; const busy = arms.filter(a => a.st !== 'gone').length;
  if (K.next <= 0 && busy < (K.left > 3 ? 1 : 2) && busy < K.left) { const a = arms.find(a => a.st === 'gone'); a.st = 'rise'; a.t = 0; a.off = Math.random() < .5 ? -1 : 1; a.phi = clamp(S.phi + rnd(-.05, .05), -.2, 1.1); a.from = S.phi; a.rz = 34; a.grow = .05; a.ph = rnd(0, 6); a.hit = untilBeat(K.left > 3 ? 1.7 : 1.45); a.m.visible = true; K.next = beat.spb * (K.left > 3 ? 6 : 4); fx.tell(); parts.burst(surf(a.phi, S.z - a.rz, _b).clone(), 30, 20, 2.6, .9, 0, V(0, 20, -S.fz)); }
  for (const a of arms) {
    if (a.st === 'gone') continue; a.t += dt; a.grow = Math.min(1, a.grow + dt * 2.6);
    if (a.st === 'rise' && S.mode !== 'wave') { a.st = 'sink'; a.t = 0; }
    if (a.st === 'rise') { const k = clamp((a.t - (a.hit - .3)) / .3, 0, 1); if (k <= 0) { a.phi += clamp(S.phi - a.phi, -.5, .5) * 2.4 * dt; a.from = S.phi; } shape(a, 1 - k * k, -.55 * (1 - k) + .1 * k); if (a.t >= a.hit) slam(a); }
    else if (a.st === 'down') { shape(a, .02 + .05 * Math.sin(a.t * 14) * Math.exp(-a.t * 3), .12, 1.5); if (a.t > 2.6) { a.st = 'sink'; a.t = 0; } }
    else if (a.st === 'sink') { shape(a, .1, .2, -a.t * 16); if (a.t > .7) { a.st = 'gone'; a.m.visible = false; K.next = Math.min(K.next, .8); } }
  }
}
function slam(a) { const S = G.S, r = settle(a.from, true, a.t - a.hit); if (r === 'wait') return; a.st = r === 'hit' ? 'sink' : 'down'; a.t = 0; S.shake = Math.max(S.shake, .7); fx.slam(); const p = armSpot(a); parts.burst(p, 20, 26, 1.5, .8, 0, V(0, 14, -S.fz * 1.15)); if (r === 'deflect') { a.phi = S.phi; fill(.02); } }
