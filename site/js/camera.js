// Always behind the surfer. Springs give it weight: it falls behind when you accelerate,
// dips when you land, and swings wide in a carve.
import { G, V, clamp, damp, rnd } from './state.js';
import { W, heightAt } from './wave.js';
import { cam, view, boss, birds } from './world.js';
import { surfaceY, speed } from './physics.js';
import { opt, CAM } from './settings.js';
const c = { x: 0, y: 12, vx: 0, vy: 0, back: 16, seenV: 46, up: 0, look: 0, fov: 62, dip: 0, dipV: 0, lx: 0 }, L = V();
export function camReset() { const S = G.S; Object.assign(c, { x: S.pos.x + 2, y: S.pos.y + 6, vx: 0, vy: 0, back: 16, seenV: 46, up: 0, look: 0, dip: 0, dipV: 0, lx: S.pos.x }); }
export const camShift = dx => { c.x += dx; c.lx += dx; };
function spring(k, goal, w, z, dt) { const v = 'v' + k; c[v] += ((goal - c[k]) * w * w - 2 * z * w * c[v]) * dt; c[k] += c[v] * dt; }
// the wardrobe: a slow walk around the surfer, still riding
export function camDress(real) {
  const S = G.S; c.ang = (c.ang ?? 0) + real * .35; const a = -.55 + Math.sin(c.ang) * 1.1, n = S.normal; cam.up.set(n.x * .5, 1, 0).normalize(); cam.position.copy(S.pos).addScaledVector(n, 4.6).add(V(Math.sin(a) * 8 + 1.5, .6, Math.cos(a) * 8)); cam.position.y = Math.max(cam.position.y, surfaceY(clamp(cam.position.x, W.cur.ox - W.cur.a * .95, W.cur.ox + 99), cam.position.z) + 1);
  L.copy(S.pos).addScaledVector(n, 2.3); cam.lookAt(L);
  const b = birds[0], r = V().crossVectors(L.clone().sub(cam.position), cam.up).normalize(); b.alive = b.g.visible = true; b.st = 'fly'; b.home ||= { x: 0, y: 0, rz: 30 }; b.p ||= V(); if (b.type !== 'gull') b.set('gull');
  b.p.copy(L).addScaledVector(r, 3.4).addScaledVector(cam.up, 1.5 + Math.sin(S.time * 2) * .3); b.g.position.copy(b.p); b.g.rotation.set(0, Math.sin(S.time * .7) * .3, 0); b.g.scale.setScalar(.85);
}
export function camStep(real, dt) {
  const calm = !opt.shake, S = G.S, air = S.mode === 'air', h = air ? Math.max(0, S.y - heightAt(S.z)) : 0, v = speed(S);
  c.seenV = damp(c.seenV, v, 1.6, dt); const rush = clamp((v - c.seenV) * .16, -3.5, 5);
  const back = (air ? 15 + Math.min(10, h * .08) + (S.ph?.notes[0]?.boss || S.B?.st === 'stun' ? 6 : 0) + (S.transfer ? 4 : 0) : 14 + v * .03) + rush; c.back = damp(c.back, back * CAM[opt.cam], S.punch > 0 ? 8 : 4.5, dt);
  const nk = air ? 0 : 3.6, tx = S.pos.x + S.normal.x * nk + (air ? 2 : 0) - (air ? 0 : S.steer * 1.6), ty = S.pos.y + (air ? 5 : 3.2) + S.normal.y * nk * .6, n = Math.max(1, Math.ceil(dt / .009));
  for (let i = 0; i < n; i++) { spring('x', tx, air ? 6 : 8, .85, dt / n); spring('y', ty, air ? 8.5 : 9, .85, dt / n); }
  c.y = clamp(c.y, ty - 14, ty + 14); const lag = view.w < view.h ? 2.6 : S.transfer ? 16 : 9; c.x = clamp(c.x, tx - lag, tx + lag);
  S.shake = Math.max(0, S.shake - real * 1.9); const sh = calm ? 0 : S.shake * S.shake * .8, t = S.time * 37;
  cam.position.set(c.x + Math.sin(t) * sh, c.y + Math.sin(t * 1.31 + 2) * sh + S.comp * (calm ? 0 : .9), S.z + c.back);
  if (!air) cam.position.y = Math.max(cam.position.y, surfaceY(clamp(cam.position.x, W.cur.ox - W.cur.a * .95, W.cur.ox + 99), cam.position.z) + 1.6); else cam.position.y = Math.max(cam.position.y, 3);
  c.look = damp(c.look, air ? clamp(S.vy * .06, -4, 2.5) : 1.2, 3, dt); c.lx = damp(c.lx, S.pos.x * .88 + c.x * .12 + (air ? 0 : S.steer * 1.5), 12, dt);
  L.set(c.lx, S.pos.y + 1.8 + c.look - (air && S.final !== 'up' ? Math.min(7, h * .06) : S.final === 'up' ? -6 : 0), S.z - 14);
  c.rollV = (c.rollV || 0) + S.kick * (calm ? 0 : 1.7); S.kick = 0; c.rollV += (-(c.roll || 0) * 120 - c.rollV * 13) * real; c.roll = (c.roll || 0) + c.rollV * real;
  c.up = damp(c.up, air ? clamp(-S.vx * .004, -.2, .2) : S.normal.x * .24 + S.steer * .07, 5, dt); cam.up.set(c.up + c.roll, 1, 0).normalize(); cam.lookAt(L);
  const f = (opt.fov + (view.w < view.h ? 16 : 0)) + clamp((v - 42) / 50, 0, 1) * 15 + (S.punch > 0 ? -4 : 0); c.fov = damp(c.fov, f, 5, real); if (Math.abs(cam.fov - c.fov) > .05) { cam.fov = c.fov; cam.updateProjectionMatrix(); }
}
