// The wardrobe: a warm room, a kotatsu, tea, and Fuji in the snow. The game does not run while you are here.
import * as THREE from 'three';
import { makeSky } from './wave.js';
import { cam, palette, post, view } from './world.js';
import { Surfer, Bird, ink } from './actors.js';
import { V, clamp } from './state.js';

export const roomScene = new THREE.Scene();
const WOOD = '#a8743f', DARK = '#5a3a24', PAPER = '#f7edd4', RED = '#c63d28', INDIGO = '#23406b', TEA = '#7d9a55', ORANGE = '#e58a2b', LEAF = '#4f7a45';
const DAY = { mood: 0, sunAt: [.80, .30], rain: 0, deep: '#2b4668', mid: '#6d8fa8', pale: '#c4d4d6', foam: '#f7f0df', haze: '#efd3b4', top: '#7f9ab0', cloud: '#f3ead8', fuji: '#4a6488', sun: '#d9502f' };
for (const k in DAY) if (typeof DAY[k] === 'string') DAY[k] = new THREE.Color(DAY[k]);
const put = (geo, col, x, y, z, g = roomScene) => { const m = new THREE.Mesh(geo, typeof col === 'string' ? ink(col, THREE.DoubleSide) : col); m.position.set(x, y, z); g.add(m); return m; };
const box = (w, h, d, col, x, y, z, g) => put(new THREE.BoxGeometry(w, h, d), col, x, y, z, g);
const cyl = (a, b, h, col, x, y, z, g) => put(new THREE.CylinderGeometry(a, b, h, 18), col, x, y, z, g);
const paint = (body, extra = '') => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec3 p,n;varying vec2 q;void main(){p=position;q=uv;n=normalize(normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 p,n;varying vec2 q;uniform float t;${extra}void main(){vec3 c;${body}gl_FragColor=vec4(c,1.);}` });

roomScene.add(makeSky(2.2));
// ---------- floor, walls, the open screens ----------
const tatami = put(new THREE.PlaneGeometry(30, 18), paint(`vec2 g=p.xy/vec2(6.,3.);g.x+=.5*mod(floor(g.y),2.);vec2 f=fract(g);c=mix(vec3(.80,.76,.50),vec3(.74,.71,.46),step(.5,fract(p.y*5.)));if(f.y<.055||f.y>.945)c=vec3(.20,.27,.22);if(f.x<.006||f.x>.994)c=vec3(.45,.42,.28);`), 0, 0, 2.6); tatami.rotation.x = -Math.PI / 2;
for (let i = 0; i < 4; i++) box(30, .16, .78, i % 2 ? WOOD : '#b27d47', 0, -.2, -6.9 - i * .8);
box(30, .4, .3, DARK, 0, -.12, -6.35); box(30, .42, .5, DARK, 0, 8.5, -6.4); box(30, 5, .3, '#e2cfa3', 0, 11.2, -6.4);
function screen(x, w) { const g = new THREE.Group(); g.position.set(x, 0, -6.3); g.scale.y = 1.17; roomScene.add(g); box(w, 7.1, .04, PAPER, 0, 3.55, 0, g); for (const s of [-1, 1]) box(.22, 7.1, .2, DARK, s * w / 2, 3.55, .02, g); for (const y of [.12, 1.9, 7]) box(w, .2, .2, DARK, 0, y, .02, g); box(w - .2, 1.6, .1, WOOD, 0, 1, .02, g); for (let i = 1; i < 4; i++) box(.07, 5, .1, DARK, -w / 2 + w * i / 4, 4.45, .05, g); for (let i = 1; i < 5; i++) box(w, .07, .1, DARK, 0, 1.9 + i * 1.02, .05, g); }
screen(-8.6, 4.4); screen(8.9, 4.4); screen(-12.6, 4.2); screen(12.9, 4.2);
// ---------- snow, falling past the veranda ----------
const SN = 170, sp = new Float32Array(SN * 3), snow = new THREE.Points(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ vertexShader: 'void main(){vec4 q=modelViewMatrix*vec4(position,1.);gl_PointSize=clamp(150./-q.z,2.,9.)*' + (Math.min(devicePixelRatio || 1, 2)).toFixed(1) + ';gl_Position=projectionMatrix*q;}', fragmentShader: 'void main(){if(length(gl_PointCoord-.5)>.5)discard;gl_FragColor=vec4(1.,.98,.93,1.);}' }));
for (let i = 0; i < SN; i++) { sp[i * 3] = Math.random() * 44 - 22; sp[i * 3 + 1] = Math.random() * 16 - 1; sp[i * 3 + 2] = -11 - Math.random() * 22; } snow.geometry.setAttribute('position', new THREE.BufferAttribute(sp, 3)); snow.frustumCulled = false; roomScene.add(snow);
const drift = put(new THREE.PlaneGeometry(70, 40, 40, 1), '#f7f0df', 0, -1.5, -30); drift.rotation.x = -Math.PI / 2;
function pine(x, z, s) { const g = new THREE.Group(); g.position.set(x, -1.5, z); g.scale.setScalar(s); roomScene.add(g); const tr = cyl(.16, .3, 3.2, DARK, 0, 1.6, 0, g); tr.rotation.z = .12; for (const [a, b, r] of [[-.7, 2.5, 1.25], [.8, 3.1, 1.1], [0, 3.9, .95]]) { const l = put(new THREE.SphereGeometry(r, 14, 8), '#41604c', a, b, 0, g); l.scale.y = .32; const c = put(new THREE.SphereGeometry(r * .92, 14, 8), '#f7f0df', a, b + .14, 0, g); c.scale.y = .28; } }
pine(-5.4, -13, 1.15); pine(6.6, -17, 1.4);

// ---------- the kotatsu ----------
const table = new THREE.Group(); table.scale.set(.8, 1, .8); roomScene.add(table);
{
  const n = 64, g = new THREE.PlaneGeometry(9.6, 9.6, n, n); g.rotateX(-Math.PI / 2); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = (Math.abs(x) ** 5 + Math.abs(z) ** 5) ** .2, k = clamp((r - 2.35) / 1.5, 0, 1), a = Math.atan2(z, x), e = k * k * (3 - 2 * k); p.setY(i, 1.36 * (1 - e) + .07 + e * (.05 + .05 * Math.sin(a * 9)) + (1 - e) * e * .5 * Math.sin(a * 14)); if (r > 4.25) { const s = (4.25 + .1 * Math.sin(a * 11)) / r; p.setX(i, x * s); p.setZ(i, z * s); } }
  g.computeVertexNormals();
  put(g, paint(`vec2 g=p.xz*.95;float s=0.;vec3 I=vec3(.16,.27,.45),C=vec3(.95,.90,.79),R=vec3(.74,.23,.16);c=R;for(int j=0;j<4;j++){float ro=floor(g.y*2.)+2.-float(j);vec2 ce=vec2(0.,ro/2.);float o=mod(ro,2.)*.5;ce.x=floor(g.x-o)+.5+o;float d=length(g-ce);if(d<.5&&g.y<ce.y+.02){c=fract(d*6.)<.42?C:R;break;}}float r=pow(pow(abs(p.x),5.)+pow(abs(p.z),5.),.2);if(r>3.86)c=I;if(abs(r-3.86)<.05)c=C;vec3 m=normalize(n);if(m.y<0.)m=-m;c*=mix(vec3(.66,.70,.82),vec3(1.),smoothstep(.0,.06,dot(m,normalize(vec3(.4,.85,.35)))-.32));`), 0, 0, 0, table);
}
box(5.2, .2, 5.2, WOOD, 0, 1.6, 0, table); box(4.9, .02, 4.9, '#b98550', 0, 1.71, 0, table);
// tea things
const cupG = () => { const g = new THREE.Group(); roomScene.add(g); cyl(.2, .15, .34, '#e9e1cd', 0, 0, 0, g); cyl(.205, .205, .06, INDIGO, 0, .07, 0, g); cyl(.17, .17, .02, TEA, 0, .165, 0, g); return g; };
const cup = cupG(), cup2 = cupG(); cup2.position.set(1.5, 1.89, .5);
{ const g = new THREE.Group(); g.position.set(-1.35, 2.02, .55); g.rotation.y = .5; roomScene.add(g); const b = put(new THREE.SphereGeometry(.44, 18, 12), '#33475f', 0, 0, 0, g); b.scale.y = .72; cyl(.2, .24, .08, '#26384d', 0, .31, 0, g); put(new THREE.SphereGeometry(.07, 8, 6), RED, 0, .4, 0, g); const s = cyl(.05, .1, .42, '#33475f', .5, .08, 0, g); s.rotation.z = -.9; const h = put(new THREE.TorusGeometry(.36, .035, 6, 18, Math.PI), DARK, 0, .16, 0, g); h.rotation.y = 0; }
{ const g = new THREE.Group(); g.position.set(.25, 1.74, 1.05); roomScene.add(g); cyl(.62, .4, .2, DARK, 0, .1, 0, g); for (const [x, y, z] of [[-.24, .3, 0], [.24, .3, .08], [0, .3, -.24], [.02, .3, .27], [0, .58, .02]]) { const o = put(new THREE.SphereGeometry(.21, 12, 9), ORANGE, x, y, z, g); o.scale.y = .84; put(new THREE.SphereGeometry(.035, 5, 4), LEAF, x, y + .18, z, g); } }
// steam, as two brush lines
const steamM = paint(`float x=q.x-.5+.22*sin(q.y*7.-t*1.6)*q.y,w=.07*sin(q.y*3.14)+.01;if(abs(x)>w)discard;if(q.y>.92)discard;c=vec3(.99,.96,.88);`), steam = [0, 1].map(i => { const m = put(new THREE.PlaneGeometry(.5, .8), steamM, 0, 0, 0); m.rotation.y = i * .5; return m; });

// ---------- lantern, stand, cushion ----------
{ const g = new THREE.Group(); g.position.set(-6, 0, -4.2); roomScene.add(g); box(1.3, 2.4, 1.3, new THREE.MeshBasicMaterial({ color: '#ffdf97' }), 0, 1.75, 0, g); for (const x of [-.68, .68]) for (const z of [-.68, .68]) box(.13, 3.3, .13, DARK, x, 1.65, z, g); for (const y of [.5, 1.75, 3]) for (const s of [-1, 1]) { box(1.4, .09, .09, DARK, 0, y, s * .68, g); box(.09, .09, 1.4, DARK, s * .68, y, 0, g); } }
const rack = new THREE.Group(); rack.position.set(4.3, 0, -4.1); rack.rotation.y = -.35; roomScene.add(rack); box(3, .18, .8, DARK, 0, .1, 0, rack); for (const x of [-1.1, 1.1]) { box(.16, 1.7, .22, DARK, x, .95, 0, rack); box(.16, .34, .5, DARK, x, 1.72, .12, rack); }
const pad = (x, z, r) => { const m = box(2.3, .3, 2.3, INDIGO, x, .15, z); m.rotation.y = r; return m; }; pad(0, -2.75, 0); pad(3.55, .75, .3);

// ---------- the surfer, off duty ----------
const me = new Surfer(), s = me.s, home = V(0, .1, -2.72); me.g.position.copy(home); me.g.scale.setScalar(1.22); me.g.rotation.y = -Math.PI / 2; roomScene.add(me.g);
for (const m of [...me.legF, ...me.legB, ...me.feet]) m.visible = false; s.children.find(m => m.geometry?.type === 'BoxGeometry' && Math.abs(m.position.z - 1.2) < .01).visible = false;
const board = new THREE.Group(); board.position.set(8.1, 3.85, -5.5); board.rotation.set(Math.PI / 2 - .1, 0, -.1, 'ZXY'); board.scale.setScalar(1.85); roomScene.add(board); board.add(me.deck && s.children.find(m => m.material === me.deck));
const blade = new THREE.Group(); blade.position.set(-1.7, 1.98, .16); blade.rotation.z = -Math.PI / 2; blade.scale.setScalar(1.5); rack.add(blade); blade.add(me.sword); me.sword.position.set(0, 0, 0); me.sword.quaternion.identity();
// a face, since for once we see it: eyes shut, perfectly content
const face = new THREE.Group(); me.head.add(face); for (const x of [-.066, .066]) { const e = put(new THREE.TorusGeometry(.032, .008, 5, 10, Math.PI), '#18243c', x, .005, -.166, face); e.rotation.set(0, x * 2.4, Math.PI); const b = box(.06, .012, .01, '#18243c', x, .07, -.163, face); b.rotation.z = -x * 2.2; } const mouth = put(new THREE.TorusGeometry(.022, .007, 5, 8, Math.PI), '#8f4634', 0, -.075, -.158, face); mouth.rotation.z = Math.PI; for (const x of [-.105, .105]) { const c = put(new THREE.SphereGeometry(.026, 8, 6), '#e08f73', x, -.035, -.137, face); c.scale.z = .3; }
// the sash becomes a scarf indoors
const scarfM = me.sash.material, scarf = new THREE.Group(); s.add(scarf); const ring = put(new THREE.TorusGeometry(.145, .042, 8, 20), scarfM, 0, 0, 0, scarf); ring.rotation.x = Math.PI / 2; for (const [z, l, r] of [[.11, .46, .1], [.0, .32, -.05]]) { const t = box(.04, l, .085, scarfM, .262, -l / 2, z, scarf); t.rotation.x = r; t.rotation.z = .1; }

const gull = new Bird(roomScene); gull.set('gull'); gull.g.visible = true; gull.g.scale.setScalar(.95); gull.g.scale.setScalar(1.15); gull.g.position.set(3.5, .78, .75); gull.g.rotation.y = Math.PI * .5 - .5; for (const l of gull.legs) l.visible = false;

const bumps = {}; let time = 0, look = 0;
const PARTS = { coat: () => me.pv, hat: () => me.head, board: () => board, blade: () => rack, sash: () => scarf, flock: () => gull.b };
export function dressGuest(l, sash) { me.setLook(l); me.sashC.set(sash); gull.set('gull'); }
export const bump = k => { bumps[k] = 0; if (k === 'board') look = 1; else if (k === 'blade' || k === 'flock') look = 1; };
export function enterRoom() { palette(DAY, 1); post.uniforms.uSpeed.value = post.uniforms.uFlash.value = post.uniforms.uSplit.value = post.uniforms.uKey.value = 0; time = 0; }
const mix = (a, b, k) => a + (b - a) * k, soft = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
const hr = V(), hl = V(), w = V();
export function roomStep(dt) {
  time += dt; post.uniforms.uT.value += dt;
  // rest, lift the cup, drink, set it down, sigh
  const c = time % 13, up = soft((c - 4) / 1.7) - soft((c - 8.2) / 1.8), sip = soft((c - 5.6) / .6) - soft((c - 7.6) / .7), sigh = soft((c - 10) / .8) - soft((c - 11.6) / 1.2), br = Math.sin(time * 1.5) * .012; look = Math.max(0, look - dt * .4);
  const hip = V(-.05, .3, 0), chest = V(.03 + up * -.03 - sigh * .02, .96 + br - sigh * .035, 0), head = V(.08 - sip * .05, 1.25 + br * 1.4 - sigh * .05, 0);
  const cx = mix(.60, .30, up), cy = mix(.93, 1.135, up); hr.set(cx, cy, .1); hl.set(cx, cy, -.1); me.sit(hip, chest, head, hr, hl);
  me.head.rotation.set(-.02 + sip * .24 - sigh * .16 - look * 0, -Math.PI / 2 + soft(look * 2) * .5, 0); mouth.scale.set(1, sip > .5 ? .3 : 1, 1); scarf.position.copy(chest).lerp(head, .30);
  me.g.updateMatrixWorld(true); w.set(cx + .05, cy + .02, 0); s.localToWorld(w); cup.position.copy(w); cup.rotation.x = -sip * .75; const st = 1 - up; steam[0].position.set(w.x, w.y + .6, w.z); steam[1].position.set(cup2.position.x, cup2.position.y + .62, cup2.position.z); steam[0].scale.setScalar(Math.max(.001, st)); steamM.uniforms.t.value = time;
  gull.pose(dt, 1.15, .12); gull.flap(time, 1.4, .02, false); gull.b.position.y = Math.sin(time * 1.2) * .03; gull.hg.rotation.x = soft((time % 7 - 5) / .4) * .5 - soft((time % 7 - 6) / .4) * .5; gull.hg.rotation.y = Math.sin(time * .5) * .35; for (const o of gull.w) { o.a.rotation.set(.1, -o.s * 1.42, o.s * -.5); o.o.rotation.set(0, -o.s * .08, 0); }
  for (const k in PARTS) { const o = PARTS[k](); if (bumps[k] === undefined) continue; bumps[k] += dt; const b = bumps[k], e = Math.exp(-b * 6) * Math.sin(b * 22) * .14; const base = k === 'board' ? 1.85 : 1; o.scale.set(base * (1 - e), base * (1 + e), base * (1 - e)); if (b > 1) { o.scale.setScalar(base); delete bumps[k]; } }
  for (let i = 0; i < SN; i++) { sp[i * 3 + 1] -= dt * (.9 + (i % 5) * .16); sp[i * 3] += Math.sin(time * .7 + i) * dt * .5; if (sp[i * 3 + 1] < -1.6) sp[i * 3 + 1] = 15; } snow.geometry.attributes.position.needsUpdate = true;
  const tall = view.w < view.h, f = tall ? 50 : 38; cam.up.set(0, 1, 0); cam.position.set(1.1 + Math.sin(time * .16) * 1.1, 3.75 + Math.sin(time * .11) * .15, tall ? 12.5 : 10.8); cam.lookAt(tall ? .5 : 1.35, 2.95, -2.4); if (cam.fov !== f) { cam.fov = f; cam.updateProjectionMatrix(); }
}
