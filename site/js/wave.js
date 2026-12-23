// The wave: one closed-form shape shared by the physics (JS) and the drawing (GLSL).
// Forward is -Z. The wall of water is on the surfer's left (-X).
// phi is the angle up the face: 0 = trough, PI/2 = vertical, more = overhanging lip.
import * as THREE from 'three';
import { fujiGLSL, FUJI } from './fuji.js';

// A wave is plain data. Three are alive at once: the one being ridden, the next one
// rising on the left, and the last one rolling away on the right.
export const makeWaveData = (cfg, seed, ox) => ({ a: cfg.a, b: cfg.b, curl: cfg.curl, seed, ox, open: 0, rise: 1 });
export const W = { cur: null, left: null, right: null, l2: null, l3: null, r2: null, t: 0 }; // l2, l3 and r2 are the swells beyond, already rolling
export const lipPhi = (z, w = W.cur) => 1.72 + curlAt(z, w) * w.rise * 1.2;

const sst = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export const heightAt = (z, w = W.cur) => { z += w.seed; return w.b * w.rise * (1 + 0.1 * Math.sin(z * 0.013) + 0.06 * Math.sin(z * 0.031 + 1) + 0.035 * Math.sin(z * 0.045 - W.t * 1.1) + 0.02 * Math.sin(z * 0.09 + W.t * 1.7)); };
export function curlAt(z, w = W.cur) {
  z += w.seed;
  const n = Math.sin(z * 0.011 + 1 + W.t * 0.22) + Math.sin(z * 0.0173 + 2.3) * 0.8 + Math.sin(z * 0.0047) * 0.7;
  return sst(0.1, 1.6, n) * w.curl;
}
// Past THROW the water has left the face: it carries its speed forward and falls, landing at the foot of the wave.
export const THROW = 1.72, FLOW = 15, FALL = 1.25, CAST = .4;
export function surf(phi, z, out, w = W.cur) {
  const b = heightAt(z, w);
  if (phi > THROW) { const s = phi - THROW; return out.set(w.ox + w.a * (-Math.sin(THROW) - Math.cos(THROW) * s + CAST * s * s), b * (1 - Math.cos(THROW) + Math.sin(THROW) * s - FALL * s * s), z); }
  if (phi >= 0) return out.set(w.ox - w.a * Math.sin(phi), b * (1 - Math.cos(phi)), z);
  const k = Math.max(0, -phi - 0.6);
  return out.set(w.ox - w.a * phi, b * 0.1 * k * k / (1 + 0.25 * k * k), z);
}
// the water exactly as drawn, ripples and all. Whatever touches the sea is placed with this.
export function skin(phi, z, out, w = W.cur) {
  surf(phi, z, out, w); const t = W.t;
  if (phi < 0) { out.y += Math.sin(phi * 3 + z * .02 + t * .4) * Math.min(Math.max(0, -phi - .6), 1.6) * 1.4; return out; }
  const L = lipPhi(z, w) + .06 * Math.sin(z * .21 - t * 1.4) + .05 * Math.sin(z * .47 + t * 2.3); let r = .5 + .5 * Math.sin(phi * 8.5 - t * 3.1 + z * .13 + Math.sin(z * .05) * 2); r *= .5 + .5 * Math.sin(phi * 3 - t * 1.3 - z * .06);
  const off = w.b * w.rise * .03 * r * sst(0, .3, phi) * (1 - sst(L - .35, L, phi)); out.x -= off * Math.sin(phi); out.y -= off * Math.cos(phi); return out;
}
// Seen from the wave, the sea streams toward it, climbs the face slowing as it rises, and goes over the lip.
// drift() is how far along that path a point is, in metres; every mark on the water moves FLOW metres a second along it.
export const drift = (phi, w = W.cur) => phi <= 0 ? w.a * phi : w.a * phi + w.b * w.rise * .3 * phi ** 3;
export function undrift(m, w = W.cur) { if (m <= 0) return m / w.a; const k = w.b * w.rise * .3; let p = Math.min(1.8, m / w.a); for (let i = 0; i < 4; i++) p -= (w.a * p + k * p ** 3 - m) / (w.a + 3 * k * p * p); return p; }
export const carried = (phi, t, w = W.cur) => undrift(drift(phi, w) + FLOW * t, w);
// keeps a flying thing on the air side of the wall of water
export function keepDry(p, m, k = 1, w = W.cur) {
  const b = heightAt(p.z, w), dx = p.x - w.ox; if (dx >= 0) { const y = surf(-dx / w.a, p.z, _sk, w).y + m; if (p.y < y) p.y += (y - p.y) * k; return; }
  const top = b * (1 - Math.cos(Math.min(2.6, lipPhi(p.z, w)))); if (p.y > top || dx < -w.a * 1.5) return; const u = dx / (w.a - m), v = (p.y - b) / (b - m), r = Math.hypot(u, v); if (r > 1) { p.x += (w.ox + dx / r - p.x) * k; p.y += (b + (p.y - b) / r - p.y) * k; }
}
const _sk = new THREE.Vector3();
export const arcLen = (phi, z, w = W.cur) => phi < 0 ? w.a : Math.hypot(w.a * Math.cos(phi), heightAt(z, w) * Math.sin(phi));
export const phiOfX = (x, w = W.cur) => { x -= w.ox; return x > 0 ? -x / w.a : Math.asin(Math.min(1, -x / w.a)); };
// tangent (up the face) and inner normal, in the XY plane
export function frame(phi, z, tan, nor, w = W.cur) {
  const p = Math.max(0, phi), b = heightAt(z, w);
  tan.set(-w.a * Math.cos(p), b * Math.sin(p), 0).normalize();
  nor.set(tan.y, -tan.x, 0);
}

export const waveGLSL = /* glsl */`
uniform float uA,uB,uCurl,uOpen,uPz,uT,uOx,uSd,uOcean,uRoof;
float hz(float z){z+=uSd;return uB*(1.+.1*sin(z*.013)+.06*sin(z*.031+1.)+.035*sin(z*.045-uT*1.1)+.02*sin(z*.09+uT*1.7));}
float curlz(float z){
  float y=z+uSd;float n=sin(y*.011+1.+uT*.22)+sin(y*.0173+2.3)*.8+sin(y*.0047)*.7;
  float c=smoothstep(.1,1.6,n)*uCurl;
  float far=smoothstep(170.,420.,uPz-z);
  c=max(c,far*(.62+.3*sin(z*.02+uT*.35)));
  float d=(z-uPz+35.)/95.;
  c=min(c,uRoof+smoothstep(15.,95.,abs(z-uPz+8.))*2.); // low on the wave, the lip lands beyond him and never on the lens
  return c*(1.-uOpen*exp(-d*d));
}
float lipz(float z){return 1.72+curlz(z)*1.2+.06*sin(z*.21-uT*1.4)+.05*sin(z*.47+uT*2.3);}
vec3 ring(float p,float z,float off){float b=hz(z);
  if(p<=1.72)return vec3(uOx-(uA+off)*sin(p),b-(b+off)*cos(p),z);
  // thrown water: straight on, and down
  float s=p-1.72,sn=sin(1.72),cs=cos(1.72);vec2 q=vec2(uA*(-sn-cs*s+.4*s*s),b*(1.-cs+sn*s-1.25*s*s)),t=normalize(vec2(uA*(-cs+.8*s),b*(sn-2.5*s)));
  q+=vec2(-t.y,t.x)*off;return vec3(uOx+q.x,q.y,z);}
vec2 lipT(float p,float z){float b=hz(z),s=max(0.,p-1.72),q=min(p,1.72);return normalize(vec2(uA*(-cos(q)+.8*s),b*(sin(q)-2.5*s)));}
float driftM(float p){return p<=0.?uA*p:uA*p+uB*.3*p*p*p;}
vec3 waveP(float u,float z){
  float b=hz(z);
  if(u<1.){float k=1.-u;float p=-uOcean*pow(k,1.6);float q=max(0.,-p-.6);
    float y=b*.1*q*q/(1.+.25*q*q)+sin(p*3.+z*.02+uT*.4)*min(q,1.6)*1.4;
    return vec3(uOx-uA*p,mix(-4.,y,smoothstep(0.,.22,u)),z);}
  float L=lipz(z);
  if(u<2.){ // ripples climb the face as the wave draws water up; always outward, never through the board
    float p=(u-1.)*L;float r=.5+.5*sin(p*8.5-uT*3.1+z*.13+sin(z*.05)*2.);r*=.5+.5*sin(p*3.-uT*1.3-z*.06);
    return ring(p,z,uB*.030*r*smoothstep(0.,.3,p)*(1.-smoothstep(L-.35,L,p)));}
  float w=u-2.,pb=min(L,1.9);
  if(w<.5){float k=w*2.;return ring(mix(L,pb,k),z,uA*.2*sin(min(1.,k*1.4)*1.5708));}
  float k=(w-.5)*2.;vec3 q=ring(pb,z,uA*.2);
  float s=1.-smoothstep(0.,1.,k);
  return vec3(q.x-k*uA*4.,q.y*mix(s,exp(-k*3.),.4)-4.*k,z);
}
`;

const noiseGLSL = /* glsl */`
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
`;

export const U = {
  uShift: { value: 0 }, uStars: { value: 0 }, tFuji: { value: null }, tLand: { value: null }, uSunP: { value: new THREE.Vector2(.6, .3) }, uMood: { value: new THREE.Vector4(1, 0, 0, 0) }, uPz: { value: 0 }, uT: { value: 0 },
  uDeep: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uPale: { value: new THREE.Color() },
  uGlow: { value: new THREE.Color() }, uFast: { value: 0 }, uFoam: { value: new THREE.Color() }, uHaze: { value: new THREE.Color() }, uSkyTop: { value: new THREE.Color() },
  uCloud: { value: new THREE.Color() }, uFuji: { value: new THREE.Color() }, uSun: { value: new THREE.Color() },
  uInk: { value: new THREE.Color('#14213a') }, uBolt: { value: 0 }, uSeed: { value: 0 }
};

// Uniforms that belong to one wave; the rest are shared.
export const slotUniforms = () => ({ ...U, uA: { value: 26 }, uB: { value: 24 }, uCurl: { value: .8 }, uOpen: { value: 0 }, uRoof: { value: 9 }, uOx: { value: 0 }, uSd: { value: 0 }, uTint: { value: new THREE.Vector4(0, 0, 0, 0) }, uOcean: { value: 7 }, uBand: { value: new THREE.Vector3(0, .28, 0) } });

export function makeWave(uniforms, rows = 300) {
  const cols = [];
  for (let i = 0; i < 36; i++) cols.push(i / 36);
  for (let i = 0; i < 72; i++) cols.push(1 + i / 72);
  for (let i = 0; i <= 36; i++) cols.push(2 + i / 36);
  const pos = [], idx = [], n = cols.length;
  // rows get longer with distance ahead; 80 m behind, about 1100 m ahead
  for (let r = 0; r <= rows; r++) {
    const t = r / rows, d = -80 + 330 * t + 850 * t * t * t;
    for (const c of cols) pos.push(c, d, 0);
  }
  for (let r = 0; r < rows; r++) for (let c = 0; c < n - 1; c++) {
    const i = r * n + c; idx.push(i, i + 1, i + n, i + 1, i + n + 1, i + n);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms, side: THREE.DoubleSide,
    vertexShader: waveGLSL + /* glsl */`
    varying vec3 vP;varying float vU,vPhi,vLip,vD,vC;
    void main(){
      float z=uPz-position.y;vC=curlz(z);vU=position.x;vLip=lipz(z);
      vPhi=vU<1.?-uOcean*pow(1.-vU,1.6):(vU-1.)*vLip;
      vec3 p=waveP(vU,z);vP=p;vP.x-=uOx;vD=position.y;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
    fragmentShader: noiseGLSL + /* glsl */`
    uniform vec3 uDeep,uMid,uPale,uFoam,uHaze,uInk,uBand,uGlow;uniform float uA,uB,uT,uStars,uFast;float driftM(float p){return p<=0.?uA*p:uA*p+uB*.3*p*p*p;}uniform vec4 uTint;
    varying vec3 vP;varying float vU,vPhi,vLip,vD,vC;
    float band(float q,float w){float f=max(fwidth(q),.0001);float d=abs(fract(q)-.5);
      return mix(1.-smoothstep(w-f,w+f,d),w*2.,smoothstep(.35,.9,f));}
    float line(float n,float w){float f=max(fwidth(n),.0001);return (1.-smoothstep(w,w+f*1.3,abs(n-.5)))*(1.-smoothstep(.10,.30,f));} // a drawn line that thins out instead of shimmering
    void main(){
      float z=vP.z;vec3 col;
      // Everything drawn on the water is carried by it: m is metres along the flow, so all marks travel together.
      float ph=max(vPhi,0.),m=driftM(vPhi)-15.*uT,near=1.-smoothstep(150.,420.,vD);
      // the body of the wave: one hand-wiped gradation, dark at the foot
      col=mix(uDeep*.80,mix(uDeep,uMid,.42),smoothstep(.0,1.45,ph));
      // stripes are paths of rising water. They start as nothing and gather toward the crest.
      float up=smoothstep(.42,1.30,ph),q=z*.062+ph*ph*.42+(vn(vec2(z*.021,m*.022))-.5)*1.5,tw=vn(vec2(floor(q+.5)*3.7,2.));
      float w1=(.05+.15*tw)*up;
      float a=band(q,w1);col=mix(col,uMid,a*.9);
      col=mix(col,uPale,band(q+.05,w1*.30)*step(.35,tw)*smoothstep(.75,1.25,ph));
      col=mix(col,uMid,band(q*3.+.4,.05*up)*.55*(1.-a)*(1.-uFast*.9));
      // light through the thin top of the wave, in flat steps with a wandering edge
      float lip=vLip-vPhi,edge=(vn(vec2(z*.05,m*.030))-.5)*.34+(vn(vec2(z*.45,m*.05))-.5)*.14*(1.-uFast);
      float thin=smoothstep(.55,.95,ph)*(.45+.55*smoothstep(.1,.8,vC)),g=1.05-lip*.92+edge,gf=max(fwidth(g),.004);
      col=mix(col,uGlow,smoothstep(.02-gf,.02+gf,g)*thin*.70);
      col=mix(col,mix(uGlow,uFoam,.38),smoothstep(.42-gf,.42+gf,g)*thin*.85);
      // the hollow under a thrown lip stands in its own shadow
      col=mix(col,uDeep*.50,smoothstep(.30,.95,vC)*smoothstep(-.42,.10,vPhi)*(1.-smoothstep(.45,1.0,vPhi))*.72);
      col=mix(col,uTint.rgb,uTint.a*(.30*a+.10+.18*up));
      // foam lace, stretched as it is drawn up the face
      float lw=vn(vec2(z*.17,m*.075))*.66+vn(vec2(z*.42+7.,m*.17))*.34,pt=vn(vec2(z*.020+3.,m*.013));
      float lace=line(lw,.020+.030*smoothstep(.55,.8,pt))*smoothstep(.50,.62,pt)*near;
      col=mix(col,mix(uPale,uFoam,.6),lace*(1.-.6*uFast)*smoothstep(26.,60.,vD)*.9);
      // the open sea: flat colour, a few long contours, and foam all sliding toward the wave
      if(vPhi<.35){
        float r=m*.030+(vn(vec2(z*.016,m*.012))-.5)*3.2,k=vn(vec2(z*.011+5.,m*.02));
        vec3 s=mix(uDeep,uMid,.10);
        s=mix(s,uMid,band(r,.015+.10*k)*.75*smoothstep(.30,.55,k));s=mix(s,uPale,band(r+.02,.035*smoothstep(.55,.8,k))*.8);
        float sl=vn(vec2(z*.13,m*.16))*.62+vn(vec2(z*.33,m*.36))*.38,sp=vn(vec2(z*.017+9.,m*.021));
        s=mix(s,mix(uPale,uFoam,.6),line(sl,.030)*smoothstep(.60,.72,sp)*near*(1.-.7*uFast));
        // white water boiling where the lip comes down, dragged back up into the wave
        float wf=vn(vec2(z*.16,m*.20))*.65+vn(vec2(z*.45,m*.55))*.35,ww=fwidth(wf),wk=smoothstep(.62,1.1,vC)*(1.-smoothstep(.05,.62,abs(vPhi+.12)));
        s=mix(s,uPale,smoothstep(.93-.80*wk-ww,.93-.80*wk+ww,wf)*step(.01,wk));s=mix(s,uFoam,smoothstep(1.02-.80*wk-ww,1.02-.80*wk+ww,wf)*step(.01,wk));
        col=mix(s,col,smoothstep(-.05,.32,vPhi));
      }
      // foam that drips down from the lip in pointed fingers
      float e=(vLip-vPhi)*uA;
      if(vU>=1.){
        float f1=abs(fract(z*.105+vn(vec2(z*.06,1.))*1.5)-.5)*2.;
        float f2=abs(fract(z*.29+.3)-.5)*2.;
        float d=uA*(.055+.30*pow(f1,3.5)*(.4+.9*vn(vec2(z*.045,7.)))+.07*pow(f2,2.)*(1.-uFast))+sin(uT*1.5+z*.3)*.25;
        if(vU>2.){e=-1.;d=vU>2.5?uA*.4*(1.-smoothstep(2.5,2.56+.10*f1,vU))-2.:4.;}
        float w=max(fwidth(e)*1.2,.12);
        float foam=1.-smoothstep(d-w,d+w,e);
        float rim=1.-smoothstep(d+.75-w,d+.75+w,e);
        col=mix(col,uInk,rim*.85);
        vec3 fc=uFoam;
        float curls=vn(vec2(z*.55,m*.22));
        fc=mix(fc,uPale,smoothstep(.60,.66,curls)*.75*(1.-uFast*.7));
        fc=mix(fc,uMid,(1.-smoothstep(.0,.06,abs(curls-.44)))*.28);
        if(vU>2.5){float bq=z*.045+vU*3.+vn(vec2(z*.03,vU*9.))*1.6;
          col=mix(uDeep,uMid,.12);col=mix(col,uMid,band(bq,.07)*.8);col=mix(col,uPale,band(bq+.03,.015));}
        col=mix(col,fc,foam);
      }
      // warning band painted on the face by the boss
      if(uBand.z>0.&&vPhi>-.7&&vU<2.){
        float bd=abs(vPhi-uBand.x);
        float hatch=step(.45,fract((z+vPhi*uA)*.16+uT*1.5));
        float on=step(bd,uBand.y)*max(hatch*.85,step(uBand.y-.035,bd));
        on*=step(vD,260.);
        col=mix(col,vec3(.80,.22,.14),on*uBand.z);
      }
      col=mix(col,uHaze,smoothstep(420.+uStars*900.,1050.+uStars*1700.,vD)*.96);
      gl_FragColor=vec4(col,1.);
    }`
  }));
  m.frustumCulled = false;
  return m;
}

// Open sea out to the horizon, seen from the air.
export function makeSea() {
  const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: U, side: THREE.DoubleSide,
    vertexShader: `uniform float uPz,uShift;varying vec3 vP;varying float vD;void main(){vec3 p=vec3(position.x*5600.,-3.6,uPz+position.z*5600.);vP=p;vP.x+=uShift;vec4 q=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*q;}`,
    fragmentShader: noiseGLSL + `uniform vec3 uDeep,uMid,uPale,uFoam,uHaze;uniform float uPz,uShift,uStars,uT;varying vec3 vP;
    float band(float q,float w){float f=max(fwidth(q),.0001);float d=abs(fract(q)-.5);return mix(1.-smoothstep(w-f,w+f,d),w*2.,smoothstep(.35,.9,f));}
    void main(){float z=vP.z,m=-vP.x-15.*uT;float r=m*.030+(vn(vec2(z*.016,m*.012))-.5)*3.2,k=vn(vec2(z*.011+5.,m*.02));
      vec3 c=mix(uDeep,uMid,.10);c=mix(c,uMid,band(r,.015+.10*k)*.75*smoothstep(.30,.55,k));c=mix(c,uPale,band(r+.02,.035*smoothstep(.55,.8,k))*.8);
      float d=length(vec2(vP.x-uShift,z-uPz));vec3 far=mix(uHaze,mix(uMid,uPale,.55),.72*(1.-uStars));gl_FragColor=vec4(mix(c,far,smoothstep(380.+uStars*900.,1300.+uStars*1500.,d)),1.);}`
  }));
  m.frustumCulled = false; return m;
}

// Hooked foam claws riding on the lip, as in the print.
export function makeClaws(uniforms) {
  const P = [], N = [], I = [];
  const hook = (ox, oy, oz, ang, len, rad, yaw, bend) => {
    const seg = 9, sides = 6, base = P.length / 3;
    let x = ox, y = oy, zz = oz, a = ang;
    for (let s = 0; s <= seg; s++) {
      const t = s / seg, r = rad * Math.pow(1 - t, .75) + .002;
      for (let k = 0; k < sides; k++) {
        const th = k / sides * Math.PI * 2, c = Math.cos(th), sn = Math.sin(th);
        // cross-section spanned by the in-plane normal and z
        const nx = -Math.sin(a) * c, ny = Math.cos(a) * c, nz = sn;
        P.push(x + nx * r, y + ny * r, zz + nz * r); N.push(nx, ny, nz);
      }
      const st = len / seg; x += Math.cos(a) * st; y += Math.sin(a) * st; zz += yaw * st; a += bend / seg;
    }
    for (let s = 0; s < seg; s++) for (let k = 0; k < sides; k++) {
      const i = base + s * sides + k, j = base + s * sides + (k + 1) % sides;
      I.push(i, j, i + sides, j, j + sides, i + sides);
    }
  };
  hook(-.15, 0, 0, .1, 1.25, .2, 0, 3.4);
  hook(.1, .05, .22, .5, .8, .13, .35, 3.6);
  hook(.1, .05, -.24, .4, .85, .13, -.4, 3.4);
  hook(-.1, .1, .5, .7, .6, .11, .3, 3.8);
  hook(-.1, .1, -.52, .6, .55, .11, -.3, 3.8);
  hook(.3, .1, .05, 1.0, .55, .09, .12, 3.6);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setIndex(I); g.instanceCount = 230;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms, side: THREE.DoubleSide,
    vertexShader: waveGLSL + /* glsl */`
    varying vec3 vN;varying float vX,vD;
    void main(){
      float id=float(gl_InstanceID),sp=3.4;
      float zi=(floor(uPz/sp)-id+18.)*sp;float key=floor(zi/sp+.5);
      float r=fract(sin(key*12.9898)*43758.5453),r2=fract(r*57.31);
      float z=zi+(r-.5)*2.;float L=lipz(z);
      float sc=uA*(.10+.13*r*r+.07*curlz(z));
      vec2 t=lipT(L,z),n=vec2(t.y,-t.x);
      float gr=sin(uT*1.5+key*1.7);float ro=(r2-.5)*.7+gr*.16;sc*=1.+.13*sin(uT*1.1+key*2.3);
      sc*=smoothstep(9.,30.,distance(ring(L,z,0.),cameraPosition)); // foam never fills the lens
      float bn=gr*.22*max(0.,position.x);vec2 pq=vec2(position.x,position.y-bn*position.x);
      vec2 q=vec2(pq.x*cos(ro)-pq.y*sin(ro),pq.x*sin(ro)+pq.y*cos(ro));
      vec3 b=ring(L,z,0.);
      vec3 p=b+vec3(t*q.x*sc+n*q.y*sc,position.z*sc*1.3);
      vN=vec3(t*normal.x+n*normal.y,normal.z);vX=position.x;vD=uPz-z;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
    fragmentShader: /* glsl */`
    uniform vec3 uFoam,uPale,uHaze;uniform float uStars;varying vec3 vN;varying float vX,vD;
    void main(){vec3 n=normalize(vN);float l=dot(n,normalize(vec3(.35,.8,.3)));
      vec3 c=mix(uPale,uFoam,step(-.25,l));
      gl_FragColor=vec4(mix(c,uHaze,smoothstep(420.+uStars*900.,1050.+uStars*1700.,vD)*.96),1.);}`
  }));
  m.frustumCulled = false;
  return m;
}

// Spray torn off the lip by the wind, and the cloud thrown up where it lands. Soft and unoutlined, like colour wiped on by hand.
export const mistFrag = noiseGLSL + `uniform vec3 uFoam,uPale;varying vec2 v;varying float a,s,vD;void main(){float d=length(v);if(d>1.||a<.004)discard;float n=vn(v*1.7+s*9.)*.6+vn(v*3.9+s*17.)*.4;float e=smoothstep(1.,.30,d+(n-.5)*.75);float k=(smoothstep(.04,.40,e)*.55+smoothstep(.45,.62,e)*.45)*a;
  vec3 c=mix(uPale,uFoam,smoothstep(.10,.62,k)*smoothstep(-.7,.3,v.y+(n-.5)));gl_FragColor=vec4(c,k);}`;
export const mistBlend = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor }; // what mist covers loses its ink line too
export function makeMist(uniforms, n = 150) {
  const q = new THREE.PlaneGeometry(2, 2), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); g.instanceCount = n;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms, ...mistBlend, vertexShader: waveGLSL + `uniform float uFast;varying vec2 v;varying float a,s,vD;void main(){v=position.xy;float id=float(gl_InstanceID),kind=mod(id,3.),sp=11.,row=floor(id/3.);float key=floor(uPz/sp)-row+1.;s=fract(sin(key*12.9898+kind*4.1)*43758.5453);float z=(key+s)*sp;
    float life=mix(2.1,1.5,step(1.5,kind)),t=fract(uT/life+s*7.+kind*.37),c=curlz(z),L=lipz(z),b=hz(z);vec3 p;float w;
    if(kind<1.5){p=ring(L,z,0.);p.xy+=vec2(-uA*.62*t,b*(.34*t-.22*t*t));w=b*(.07+.22*t)*(.7+.6*s);a=.60*smoothstep(0.,.12,t)*(1.-t)*(.35+.65*smoothstep(.1,.7,c));}
    else{float k=smoothstep(.62,1.05,c);p=vec3(uOx+uA*(.10+.30*s*t),b*(.02+.55*t-.42*t*t),z);w=b*(.13+.26*t)*(.8+.5*s);a=.80*k*smoothstep(0.,.10,t)*(1.-t);}
    vD=uPz-z;float dc=distance(p,cameraPosition);a*=smoothstep(16.,46.,dc)*(1.-smoothstep(330.,560.,vD));vec4 e=viewMatrix*vec4(p,1.);float th=s*6.+t*.5;e.xy+=mat2(cos(th),sin(th),-sin(th),cos(th))*(v*vec2(1.25,.85))*w;gl_Position=projectionMatrix*e;if(a<.005)gl_Position=vec4(9.);}`, fragmentShader: mistFrag })); m.frustumCulled = false; m.renderOrder = 7; return m;
}

// zoom above 1 sets Fuji further off, straight ahead
export function makeSky(zoom = 0) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, depthWrite: false, depthTest: false,
    vertexShader: `varying vec3 vR;void main(){vR=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position*100.,1.);gl_Position=p.xyww;}`,
    fragmentShader: noiseGLSL + fujiGLSL + /* glsl */`
    uniform vec3 uHaze,uSkyTop,uCloud,uFuji,uSun,uInk,uFoam,uMid,uPale;uniform float uT,uBolt,uSeed,uStars;uniform vec4 uMood;uniform sampler2D tFuji,tLand;uniform vec2 uSunP;uniform vec3 uDeep;varying vec3 vR;
    float fb(vec2 p){return vn(p)*.55+vn(p*2.1+3.)*.3+vn(p*4.3+9.)*.15;}
    vec3 col;float E; // running colour, and how wide an ink line is here
    void lay(float d,vec3 c,float a){float w=max(fwidth(d),.0008);col=mix(col,uInk,(1.-smoothstep(E-w,E+w,d))*a*.75);col=mix(col,c,(1.-smoothstep(-w,w,d))*a);}
    float pill(vec2 p,vec2 c,float hl,float r){p-=c;p.x=max(abs(p.x)-hl,0.);return length(p)-r;}
    // suyari-gasumi: long mist bands with rounded ends, stacked and overlapping
    void mist(float az,float el,float a,vec3 c){for(int i=0;i<7;i++){float k=float(i),s=h21(vec2(k,3.));float y=.09+.105*k+.02*s;float x=mod(s*6.+uT*(.004+.004*s)+k*1.9,5.)-2.5;
      vec2 q=vec2(az*cos(el),el);float d=pill(q,vec2(x,y),.55+.5*s,.022+.012*s);d=min(d,pill(q,vec2(x+.42,y+.036),.36+.3*s,.018));d=min(d,pill(q,vec2(x-.5,y-.03),.3,.015));
      lay(d,mix(c,uFoam,smoothstep(y-.03,y+.05,el)),a);}}
    // iwashi-gumo: rows of small fish-scale clouds, getting bigger overhead
    void scales(float az,float el,float a){float v=log(max(el,.03))*5.2;float row=floor(v);float sc=5.5+mod(row,3.);vec2 g=vec2(az*sc+row*.37+uT*.012,v);vec2 id=floor(g);vec2 f=fract(g)-.5;f.x+=(h21(id+5.)-.5)*.16;
      float m=fb(vec2(az*1.4+uT*.004,el*3.2+4.));float r=mix(.05,.42,smoothstep(.42,.68,m));f.y+=f.x*f.x*.7;float d=(length(f*vec2(.92,1.9))-r)*.09;if(el>.07&&r>.08)lay(d,uFoam,a*smoothstep(.07,.13,el));}
    // storm ceiling: heavy scalloped rolls hanging one behind another
    void rolls(float az,float el,float a){for(int i=0;i<4;i++){float k=float(i);float n=3.2-k*.45;float x=az*n+k*.37+uT*(.02+.012*k);float cell=floor(x);float s=h21(vec2(cell,k+9.));float u=(fract(x)-.5)*2.;
      float base=.98-.14*k-.05*s+.03*sin(az*2.+k);float bulge=(.13+.05*s)*sqrt(max(0.,1.-u*u*.92));float d=base-bulge-el;d*=.55;
      vec3 c=mix(uCloud,uSkyTop,.75-.22*k);lay(-(-d)*1.,c,a);
      vec2 q=vec2(u*.5,(el-(base-bulge*.25))*3.2);float r=length(q),an=atan(q.y,q.x);float sp=abs(fract(r*5.5-an/6.2832-uT*.05)-.5);if(d<-.004)col=mix(col,uInk,step(sp,.05)*step(r,.30)*a*.5);}}
    float ridge(float az,float k){return .5*vn(vec2(az*3.1+k*7.,k))+.3*vn(vec2(az*7.3,k+4.))+.2*vn(vec2(az*17.,k+8.));}
    void main(){
      vec3 d=normalize(vR);float az=atan(d.x,-d.z),el=asin(d.y);${zoom ? `az=az*${zoom.toFixed(2)}+${FUJI.az.toFixed(3)};el*=${zoom.toFixed(2)};` : ''}
      // bokashi: hand-wiped gradation, darkest at the very top
      float g=smoothstep(.12,1.15,el);
      vec3 c=mix(uHaze,uSkyTop,g*g*.9+.1*g);
      // sun
      vec2 sp=vec2(az,el)-uSunP;float sr=length(sp);float w=fwidth(sr);
      c=mix(uSun,c,smoothstep(.135-w,.135+w,sr));
      E=.0035;col=c;float seam=1.-smoothstep(2.6,3.05,abs(az)); // hide where the angle wraps, behind the player
      float calmA=1.-uStars*.75;
      if(uMood.x>.02)mist(az,el,uMood.x*seam*calmA,uCloud);
      if(uMood.z>.02)scales(az,el,uMood.z*seam*calmA);
      if(uMood.w>.02){float ha=length(sp);for(int i=0;i<3;i++){float R=.19+.07*float(i);col=mix(col,uSun,(1.-smoothstep(.0025,.005,abs(ha-R)))*uMood.w*(.5-.13*float(i)));}mist(az+1.3,el*1.25,uMood.w*seam*calmA*.92,uCloud);}
      if(uMood.y>.02)rolls(az,el,uMood.y*seam*calmA);
      // ---------- Fuji-san ----------
      float fx=az-${FUJI.az.toFixed(3)},top_=fujiTop(fx),t=clamp(el/FH,0.,1.);
      float fw=max(fwidth(el-top_),.0009);float body=(1.-smoothstep(top_-fw,top_+fw,el))*step(abs(fx),1.74);
      // light behind the shoulders, so the cone stands clear of the sky
      col=mix(col,uFoam,exp(-max(0.,el-top_)*26.)*.42*(1.-body)*step(abs(fx),1.7)*(1.-uStars*.6)*(1.-uMood.y*.6)*smoothstep(1.7,.7,abs(fx)));
      if(body>0.){
        vec4 m=texture2D(tFuji,vec2((fx-(${FUJI.x0.toFixed(3)}))/${(FUJI.x1 - FUJI.x0).toFixed(3)},el/${FUJI.y1.toFixed(3)}));
        // hand-wiped gradation: deep at the crown, full colour on the shoulders, dissolving toward the plain
        vec3 dark=mix(uFuji,uInk,.62),mid=mix(uFuji,uInk,.14),light=mix(uFuji,uHaze,.34);
        vec3 rock=mix(mix(dark,mid,smoothstep(.98,.50,t)),mix(mid,light,.35+.65*smoothstep(.95,.35,t)),m.r);
        rock=mix(rock,mix(uFuji,uDeep,.5),smoothstep(.36,.10,t)*.55*(1.-m.r*.5));
        float sn=mix(m.b,m.a,uMood.z);
        vec3 snow=mix(mix(uFoam,uFuji,.36),uFoam,smoothstep(.15,.6,m.r));snow=mix(snow,uSun,.16*m.r*(1.-uMood.y));
        vec3 f=mix(rock,snow,sn);f=mix(f,uInk,m.g*.72);
        f=mix(f,uHaze,smoothstep(.34,.0,t)*.42);
        float rim=(1.-smoothstep(fw,fw*2.+.0026,top_-el))*smoothstep(1.1,.3,abs(fx));f=mix(f,uInk,rim*.85);
        // the sun catches the crest it sits behind
        f=mix(f,uSun,exp(-length(vec2(az,el)-uSunP)*9.)*.55*(1.-uMood.y));
        col=mix(col,f,body);
      }
      // cap cloud: stacked lenses that sit on the summit in a wind
      {float a=(uMood.x*.9+uMood.w*.95)*(1.-uStars*.6);if(a>.02){vec2 q=vec2(fx-.02,el-FH);float dr=sin(uT*.07)*.02;
        for(int i=0;i<3;i++){float k=float(i);vec2 c=q-vec2(.05*k-.03+dr*(1.+k),.020+.021*k);c.y+=c.x*c.x*1.1;float L=.17-.036*k;float xx=c.x/L;float d=abs(c.y)-.0135*sqrt(max(0.,1.-xx*xx))*(1.-.25*xx);if(abs(xx)<1.){E=.0022;lay(d,mix(mix(uCloud,uFoam,.35),uFoam,smoothstep(-.012,.008,c.y)),a);E=.0035;}}}}
      // the country at its foot: forest, hills, terraces, villages and a shore of pines
      if(el<.125&&abs(az)<3.1){vec4 l=texture2D(tLand,vec2((az+1.6)/3.2,max(el,0.)/.125));vec3 g=l.rgb;float gy=dot(g,vec3(.3,.55,.15));
        g=mix(g,mix(uInk,uFoam,gy),uMood.y*.55);g*=mix(vec3(1.),vec3(1.03,.90,.80),uMood.z);g=mix(g,g*mix(uFuji,uHaze,.45)*1.5,uMood.w*.72);g=mix(g,mix(uHaze,uFuji,.22),smoothstep(.030,.105,el)*.46);g*=1.-uStars*.55;col=mix(col,g,l.a);}
      // mist: slow ribbons that cross the slopes and pool on the plain
      {float a=1.-uStars*.7;for(int i=0;i<6;i++){float k=float(i);float s=h21(vec2(k,41.));float y=.078+.027*k+.012*s;float x=mod(s*3.+uT*(.006+.003*s)*(mod(k,2.)<.5?1.:-1.)+9.,2.6)-1.3+.12;float L=.30-.034*k,rr=.0125-.0012*k;vec2 q=vec2(az,el);
        float d=pill(q,vec2(x,y),L,rr);d=min(d,pill(q,vec2(x+L*.55,y+rr*1.5),L*.55,rr*.85));d=min(d,pill(q,vec2(x-L*.7,y-rr*1.4),L*.5,rr*.8));
        E=.0022;lay(d,mix(mix(uHaze,uFoam,.25),uFoam,smoothstep(y-rr*1.6,y+rr*2.,el)),a*(.96-.05*k));E=.0035;}}
      // fishing boats under square sails, a long way off
      E=.0011;for(int i=0;i<6;i++){float k=float(i);float x=mod(h21(vec2(k,21.))*3.+uT*.0016*(1.+k*.3),3.)-1.5;float z=.010+.012*h21(vec2(k,5.));if(abs(az-x)<z*2.&&el<.07){vec2 q=vec2((az-x)/z,el/z);
        float hull=max(abs(q.y-.32-.16*q.x*q.x)-.13,abs(q.x)-1.15);lay(hull*z*.7,uInk,1.-uStars);
        float sail=max(abs(q.x-.10+.05*(q.y-1.)*(q.y-1.))-.50+.05*q.y,max(q.y-2.05,.62-q.y));float pn=abs(fract(q.x*2.4)-.5);lay(sail*z*.7,mix(uFoam,mix(uFoam,uFuji,.35),step(pn,.07)),1.-uStars);}}E=.0035;
      c=col;
      // bolt
      if(uBolt>0.){
        float bx=az+.35-uSeed*.9;float y=el*9.+uSeed*20.;
        bx+=(abs(fract(y)-.5)-.25)*.10+(abs(fract(y*2.7)-.5)-.25)*.03;
        float bw=.006*(1.+el);
        c=mix(c,vec3(.86,.35,.18),step(abs(bx),bw)*step(.1,el)*step(el,.9));
        c=mix(c,uFoam,.22*uBolt);
      }
      // stars: flat paper dots, a few big ones, and one brushed comet
      if(uStars>0.&&el>0.){
        vec2 q=vec2(az*15.*cos(el),el*15.);vec2 id=floor(q);vec2 f=fract(q)-.5;float hs=h21(id);
        vec2 off=(vec2(h21(id+3.),h21(id+7.))-.5)*.6;float sr2=hs>.95?.12:.03+.04*hs;float sd=length(f-off);
        c=mix(c,uFoam,uStars*(1.-smoothstep(sr2-.02,sr2+.02,sd))*step(.35,hs)*(1.-body)*(.75+.25*sin(uT*3.+hs*40.)));
        vec2 cm=vec2(az+.55,el-.75);cm=vec2(cm.x*.9+cm.y*.43,-cm.x*.43+cm.y*.9);
        float tail=step(0.,cm.x)*step(cm.x,.5)*step(abs(cm.y),.022*(1.-cm.x*2.)*(.6+.4*vn(vec2(cm.x*9.,cm.y*160.))));
        c=mix(c,uFoam,uStars*max(tail,1.-step(.028,length(cm))));
      }
      // the bay: deep along the shore, paling into the open sea, with the land's broken reflection
      if(el<.0){float w=smoothstep(-.034,-.001,el);float rip=step(.55,vn(vec2(az*60.,el*1500.)));c=mix(mix(uHaze,mix(uMid,uPale,.55),.72*(1.-uStars)),mix(uMid,uPale,.35+.4*rip),w*(.85-.6*uStars));c=mix(c,uFoam,step(-.0022,el)*.8);}
      gl_FragColor=vec4(c,1.);
    }`
  }));
  m.frustumCulled = false; m.renderOrder = -10;
  return m;
}

// Final pass: ink keylines from depth, paper fibre, ink misregistration, rain, speed streaks.
export function makePost() {
  const uniforms = {
    tC: { value: null }, tD: { value: null }, uPx: { value: new THREE.Vector2() }, uT: U.uT, uInk: U.uInk, uFoam: U.uFoam,
    uRain: { value: 0 }, uSpeed: { value: 0 }, uFlash: { value: 0 }, uKey: { value: 0 }, uSplit: { value: 0 }, uNF: { value: new THREE.Vector2(.5, 3000) }, uK: { value: 1 }
  };
  const mat = new THREE.ShaderMaterial({
    uniforms, depthTest: false, depthWrite: false,
    vertexShader: `varying vec2 vv;void main(){vv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: noiseGLSL + /* glsl */`
    uniform sampler2D tC,tD;uniform vec2 uPx,uNF;uniform vec3 uInk,uFoam;uniform float uT,uRain,uSpeed,uFlash,uK,uKey,uSplit;varying vec2 vv;
    float iz(vec2 p){float d=texture2D(tD,p).x;return mix(1./uNF.x,1./uNF.y,d);}
    void main(){
      // the whole print is cut across and slides apart
      vec2 v=vv;float gap=0.;if(uSplit>0.){float as=uPx.y/uPx.x;vec2 d=normalize(vec2(1.,.42)),nn=vec2(-d.y,d.x),p=(v-.5)*vec2(as,1.);float sd=dot(p,nn);float e=uSplit*uSplit*(3.-2.*uSplit);v+=sign(sd)*(d*.05+nn*-.012)*e/vec2(as,1.);gap=1.-smoothstep(.010*e,.014*e+.0005,abs(sd));}
      vec2 o=uPx*uK;
      float c0=iz(v),l=iz(v-vec2(o.x,0)),r=iz(v+vec2(o.x,0)),u=iz(v+vec2(0,o.y)),d=iz(v-vec2(0,o.y));
      float lap=max(abs(l+r-2.*c0),abs(u+d-2.*c0))/max(max(max(l,r),max(u,d)),c0);
      float dist=1./max(max(l,r),max(u,d));
      float ink=smoothstep(.05,.14,lap)*(1.-smoothstep(260.,620.,dist));ink*=smoothstep(.15,.95,min(texture2D(tC,v).a,min(min(texture2D(tC,v-vec2(o.x,0)).a,texture2D(tC,v+vec2(o.x,0)).a),min(texture2D(tC,v+vec2(0,o.y)).a,texture2D(tC,v-vec2(0,o.y)).a))));
      vec3 c=texture2D(tC,v).rgb;
      c.r=mix(c.r,texture2D(tC,v+uPx*.7*uK).r,.4);
      ink*=.72+.28*vn(v/uPx*.09);
      c=mix(c,uInk,ink*.92);
      vec2 q=v/uPx;
      if(uRain>0.){
        for(int i=0;i<2;i++){float k=float(i);vec2 p=vec2(q.x+q.y*(.22+.05*k),q.y)*(k<.5?1.:.6);
          float cx=floor(p.x/9.);float h=h21(vec2(cx,k));
          float ln=step(fract(p.x/9.),.14)*step(.62,h)*step(fract(p.y/(260.+200.*h)+uT*(2.6+h)+h*7.),.42);
          c=mix(c,uInk,ln*uRain*.42);}
      }
      vec2 m=v-vec2(.5,.52);m.x*=uPx.y/uPx.x;float ra=length(m),an=atan(m.y,m.x);
      if(uSpeed>0.){float s=vn(vec2(an*30.,floor(uT*6.)*3.7));
        c=mix(c,uFoam,smoothstep(.82,.86,s)*smoothstep(.62,1.,ra)*uSpeed*.38);}
      // the key-block proof: for an instant only the ink block has been printed
      if(uKey>0.){float lu=dot(c,vec3(.35,.5,.15));float ha=step(.5,fract((q.x+q.y)*.16));vec3 kb=mix(uInk,uFoam,smoothstep(.40,.43,lu));kb=mix(kb,mix(uInk,uFoam,ha),smoothstep(.28,.31,lu)*(1.-smoothstep(.40,.43,lu)));c=mix(c,kb,uKey);}
      // wood grain + paper fibre
      float gr=vn(vec2(q.x*.018+vn(q*.006)*3.,q.y*.33));
      float fi=h21(floor(q*.75))*.5+vn(q*.35)*.5;
      c*=.962+.05*gr+.022*fi;
      c*=1.-.22*smoothstep(.55,1.1,ra);
      c=mix(c,vec3(.95,.90,.79),min(uFlash,.32));
      c=mix(c,vec3(.99,.95,.86),gap);
      gl_FragColor=vec4(c,1.);
    }`
  });
  const scene = new THREE.Scene(), cam = new THREE.Camera();
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); q.frustumCulled = false; scene.add(q);
  return { scene, cam, uniforms };
}

// Last pass: smooths the staircase out of carved lines, so they stop crawling when things move.
export function makeSmooth() {
  const uniforms = { t: { value: null }, uPx: { value: new THREE.Vector2() } }, scene = new THREE.Scene(), cam = new THREE.Camera();
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `uniform sampler2D t;uniform vec2 uPx;varying vec2 v;float L(vec3 c){return dot(c,vec3(.299,.587,.114));}
    void main(){vec3 m=texture2D(t,v).rgb;float M=L(m),a=L(texture2D(t,v+vec2(-1,-1)*uPx).rgb),b=L(texture2D(t,v+vec2(1,-1)*uPx).rgb),c=L(texture2D(t,v+vec2(-1,1)*uPx).rgb),d=L(texture2D(t,v+vec2(1,1)*uPx).rgb);
      float lo=min(M,min(min(a,b),min(c,d))),hi=max(M,max(max(a,b),max(c,d)));if(hi-lo<max(.05,hi*.11)){gl_FragColor=vec4(m,1.);return;}
      vec2 g=vec2(-((a+b)-(c+d)),(a+c)-(b+d));float r=max((a+b+c+d)*.03125,.0078),k=1./(min(abs(g.x),abs(g.y))+r);g=clamp(g*k,-8.,8.)*uPx;
      vec3 A=.5*(texture2D(t,v+g*(-1./6.)).rgb+texture2D(t,v+g/6.).rgb),B=A*.5+.25*(texture2D(t,v-g*.5).rgb+texture2D(t,v+g*.5).rgb);float l=L(B);gl_FragColor=vec4(l<lo||l>hi?A:B,1.);}` })); m.frustumCulled = false; scene.add(m); return { scene, cam, uniforms };
}
