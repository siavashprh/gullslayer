// Cutting things up. Any model can be split along up to three planes at once: its meshes are
// baked into one, then drawn once per piece with the rest clipped away. The inside of the shell
// is painted flat, so a cut looks solid.
import * as THREE from 'three';
import { G, V, rnd } from './state.js';
import { W, surf, phiOfX } from './wave.js';
import { parts, cam, contact } from './world.js';
const _c = new THREE.Vector3();
import { fx } from './audio.js';

const FLESH = { fish: 0, wood: 1, paper: 2 };
const mat = (planes, signs, flesh) => new THREE.ShaderMaterial({
  side: THREE.DoubleSide, vertexColors: true, uniforms: { P: { value: planes }, S: { value: new THREE.Vector3(...signs) }, flesh: { value: flesh } },
  vertexShader: `varying vec3 q,n,k;void main(){q=position;k=color;n=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `uniform vec4 P[3];uniform vec3 S;uniform float flesh;varying vec3 q,n,k;
    void main(){for(int i=0;i<3;i++){if((dot(q,P[i].xyz)-P[i].w)*S[i]<0.)discard;}
      if(!gl_FrontFacing){vec3 c;if(flesh<.5){float s=abs(fract((q.x+q.y*.6+sin(q.z*2.)*.12)*2.2)-.5);c=s<.1?vec3(.98,.88,.76):vec3(.93,.45,.30);}
        else if(flesh<1.5){float s=fract(length(q.xy)*3.);c=s<.2?vec3(.66,.44,.24):vec3(.88,.70,.44);}else c=vec3(.97,.92,.80);gl_FragColor=vec4(c,1.);return;}
      float l=dot(normalize(n),normalize(vec3(.4,.85,.35)));gl_FragColor=vec4(mix(k*vec3(.60,.68,.80),k,smoothstep(-.12,-.08,l)),1.);}`
});

const _p = V(), _n = V(), _m3 = new THREE.Matrix3(), _white = new THREE.Color('#f3e8cf');
function bake(root, origin) { // world-space copy, centred on origin
  const P = [], N = [], C = [], I = []; root.updateWorldMatrix(true, true);
  root.traverseVisible(m => {
    if (!m.isMesh) return; const g = m.geometry, p = g.attributes.position, n = g.attributes.normal, base = P.length / 3, c = m.material.uniforms?.c?.value || _white, vc = m.material.vertexColors && g.attributes.color; _m3.getNormalMatrix(m.matrixWorld); const flip = m.matrixWorld.determinant() < 0;
    for (let i = 0; i < p.count; i++) { _p.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).sub(origin); P.push(_p.x, _p.y, _p.z); _n.fromBufferAttribute(n, i).applyMatrix3(_m3).normalize(); N.push(_n.x, _n.y, _n.z); vc ? C.push(vc.getX(i), vc.getY(i), vc.getZ(i)) : C.push(c.r, c.g, c.b); }
    const ix = g.index, k = ix ? ix.count : p.count; for (let i = 0; i < k; i += 3) { const a = ix ? ix.getX(i) : i, b = ix ? ix.getX(i + 1) : i + 1, d = ix ? ix.getX(i + 2) : i + 2; flip ? I.push(base + a, base + d, base + b) : I.push(base + a, base + b, base + d); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return g;
}

const MAX = 64; let scene, live = [];
export const attach = s => { scene = s; };
function drop(d) { scene.remove(d.m); d.m.material.dispose(); if (--d.g.users === 0) d.g.geo.dispose(); }
export function clearDebris() { for (const d of live) drop(d); live = []; }
export const clearLensDebris = c => { for (const d of live) d.m.visible = d.m.position.distanceTo(c) > 9; };
export const shiftDebris = dx => { for (const d of live) d.m.position.x += dx; };

// planes: list of [normal, offset]. push: how hard pieces fly apart along them.
export function breakUp(root, planes, vel, { push = 10, flesh = 'fish', life = 2.6, spin = 5, at } = {}) {
  const o = at || root.getWorldPosition(V()), g = { geo: bake(root, o), users: 0 }, P = [0, 1, 2].map(i => planes[i] ? new THREE.Vector4(...planes[i][0].toArray(), planes[i][1] || 0) : new THREE.Vector4(0, 0, 0, -1)), n = 1 << planes.length;
  for (let i = 0; i < n; i++) {
    const s = [0, 1, 2].map(k => k < planes.length ? (i >> k & 1 ? 1 : -1) : 1), m = new THREE.Mesh(g.geo, mat(P, s, FLESH[flesh])); m.position.copy(o); m.frustumCulled = false; scene.add(m); g.users++;
    const v = vel.clone(); planes.forEach((q, k) => v.addScaledVector(q[0], s[k] * push * rnd(.7, 1.3))); live.push({ m, g, v, w: V(rnd(-spin, spin), rnd(-spin, spin) * .6, rnd(-spin, spin)), t: 0, life, wet: false });
  }
  while (live.length > MAX) drop(live.shift());
}
export function debrisStep(dt) {
  for (const d of live) {
    d.t += dt; d.v.y -= 30 * dt; const p = d.m.position; p.addScaledVector(d.v, dt); d.m.rotation.x += d.w.x * dt; d.m.rotation.y += d.w.y * dt; d.m.rotation.z += d.w.z * dt;
    if (d.v.y < 0 && p.x > W.cur.ox - W.cur.a) { const y = surf(phiOfX(p.x), p.z, _p).y; if (p.y < y) { if (!d.wet) { d.wet = true; if (Math.abs(p.z - G.S.z) < 70) { parts.burst(p, 7, 9, 1.1, .7, 0, V(0, 10, d.v.z * .4)); contact.ring(phiOfX(p.x), p.z, 4.5); } } p.y = y; d.v.y = 0; d.v.multiplyScalar(Math.exp(-3 * dt)); d.w.multiplyScalar(Math.exp(-4 * dt)); d.t += dt; } }
    { const g = d.m.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); _c.copy(g.boundingSphere.center); d.m.localToWorld(_c); d.m.visible = _c.distanceTo(cam.position) > 7 + g.boundingSphere.radius * d.m.scale.x * 1.15; } // measured from its middle, so long pieces never cross the lens d.m.scale.setScalar(Math.min(1, (d.life - d.t) * 3.5));
  }
  live = live.filter(d => d.t < d.life || (drop(d), false));
}

// the plane a blade leaves, seen from behind the surfer
export function bladePlanes(dir, n = 1) {
  const a = (dir === 'side' ? Math.PI / 2 : 0) + rnd(-.45, .45), l = [[V(Math.cos(a), Math.sin(a), rnd(-.12, .12)).normalize(), rnd(-.1, .1)]];
  if (n > 1) l.push([V(-Math.sin(a), Math.cos(a), rnd(-.2, .2)).normalize(), 0]); if (n > 2) l.push([V(.15, .1, 1).normalize(), 0]); return l;
}
export const splinter = (spread = 1) => [[V(1, rnd(-.4, .4), 0).normalize(), rnd(-.5, .5) * spread], [V(rnd(-.4, .4), 1, 0).normalize(), rnd(.2, .8) * spread], [V(rnd(-.4, .4), 0, 1).normalize(), rnd(-1.2, 1.2) * spread]];
