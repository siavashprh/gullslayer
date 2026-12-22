// The wave: one closed-form shape shared by the physics (JS) and the drawing (GLSL).
// Forward is -Z. The wall of water is on the surfer's left (-X).
// phi is the angle up the face: 0 = trough, PI/2 = vertical, more = overhanging lip.
import * as THREE from 'three';

// A wave is plain data. Three are alive at once: the one being ridden, the next one
// rising on the left, and the last one rolling away on the right.
export const makeWaveData = (cfg, seed, ox) => ({ a: cfg.a, b: cfg.b, curl: cfg.curl, seed, ox, open: 0, rise: 1 });
export const W = { cur: null, left: null, right: null };

const sst = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export const heightAt = (z, w = W.cur) => { z += w.seed; return w.b * w.rise * (1 + 0.1 * Math.sin(z * 0.013) + 0.06 * Math.sin(z * 0.031 + 1)); };
export function curlAt(z, w = W.cur) {
  z += w.seed;
  const n = Math.sin(z * 0.011 + 1) + Math.sin(z * 0.0173 + 2.3) * 0.8 + Math.sin(z * 0.0047) * 0.7;
  return sst(0.1, 1.6, n) * w.curl;
}
export function surf(phi, z, out, w = W.cur) {
  const b = heightAt(z, w);
  if (phi >= 0) return out.set(w.ox - w.a * Math.sin(phi), b * (1 - Math.cos(phi)), z);
  const k = Math.max(0, -phi - 0.6);
  return out.set(w.ox - w.a * phi, b * 0.1 * k * k / (1 + 0.25 * k * k), z);
}
export const arcLen = (phi, z, w = W.cur) => phi < 0 ? w.a : Math.hypot(w.a * Math.cos(phi), heightAt(z, w) * Math.sin(phi));
export const phiOfX = (x, w = W.cur) => { x -= w.ox; return x > 0 ? -x / w.a : Math.asin(Math.min(1, -x / w.a)); };
// tangent (up the face) and inner normal, in the XY plane
export function frame(phi, z, tan, nor, w = W.cur) {
  const p = Math.max(0, phi), b = heightAt(z, w);
  tan.set(-w.a * Math.cos(p), b * Math.sin(p), 0).normalize();
  nor.set(tan.y, -tan.x, 0);
}

export const waveGLSL = /* glsl */`
uniform float uA,uB,uCurl,uOpen,uPz,uT,uOx,uSd,uOcean;
float hz(float z){z+=uSd;return uB*(1.+.1*sin(z*.013)+.06*sin(z*.031+1.));}
float curlz(float z){
  float y=z+uSd;float n=sin(y*.011+1.)+sin(y*.0173+2.3)*.8+sin(y*.0047)*.7;
  float c=smoothstep(.1,1.6,n)*uCurl;
  float far=smoothstep(170.,420.,uPz-z);
  c=max(c,far*(.62+.3*sin(z*.02)));
  float d=(z-uPz+35.)/95.;
  return c*(1.-uOpen*exp(-d*d));
}
float lipz(float z){return 1.72+curlz(z)*1.2+.05*sin(z*.21)+.04*sin(z*.47+uT);}
vec3 ring(float p,float z,float off){float b=hz(z);
  return vec3(uOx-(uA+off)*sin(p),b-(b+off)*cos(p),z);}
vec3 waveP(float u,float z){
  float b=hz(z);
  if(u<1.){float k=1.-u;float p=-uOcean*pow(k,1.6);float q=max(0.,-p-.6);
    float y=b*.1*q*q/(1.+.25*q*q)+sin(p*3.+z*.02+uT*.4)*min(q,1.6)*1.4;
    return vec3(uOx-uA*p,mix(-4.,y,smoothstep(0.,.22,u)),z);}
  float L=lipz(z);
  if(u<2.)return ring((u-1.)*L,z,0.);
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
  uShift: { value: 0 }, uStars: { value: 0 }, uPz: { value: 0 }, uT: { value: 0 },
  uDeep: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uPale: { value: new THREE.Color() },
  uFoam: { value: new THREE.Color() }, uHaze: { value: new THREE.Color() }, uSkyTop: { value: new THREE.Color() },
  uCloud: { value: new THREE.Color() }, uFuji: { value: new THREE.Color() }, uSun: { value: new THREE.Color() },
  uInk: { value: new THREE.Color('#14213a') }, uBolt: { value: 0 }, uSeed: { value: 0 }
};

// Uniforms that belong to one wave; the rest are shared.
export const slotUniforms = () => ({ ...U, uA: { value: 26 }, uB: { value: 24 }, uCurl: { value: .8 }, uOpen: { value: 0 }, uOx: { value: 0 }, uSd: { value: 0 }, uOcean: { value: 7 }, uBand: { value: new THREE.Vector3(0, .28, 0) } });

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
    varying vec3 vP;varying float vU,vPhi,vLip,vD;
    void main(){
      float z=uPz-position.y;vU=position.x;vLip=lipz(z);
      vPhi=vU<1.?-uOcean*pow(1.-vU,1.6):(vU-1.)*vLip;
      vec3 p=waveP(vU,z);vP=p;vP.x-=uOx;vD=position.y;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
    fragmentShader: noiseGLSL + /* glsl */`
    uniform vec3 uDeep,uMid,uPale,uFoam,uHaze,uInk,uBand;uniform float uA,uT,uStars;
    varying vec3 vP;varying float vU,vPhi,vLip,vD;
    float band(float q,float w){float f=max(fwidth(q),.0001);float d=abs(fract(q)-.5);
      return mix(1.-smoothstep(w-f,w+f,d),w*2.,smoothstep(.35,.9,f));}
    void main(){
      float z=vP.z;vec3 col;
      // face: long tapering stripes that climb from trough to lip
      float ph=max(vPhi,0.);
      float q=z*.075+ph*ph*.55+sin(ph*2.6+z*.03)*.3+vn(vec2(z*.05,ph*2.))*.7;
      float tw=.5+.5*sin(q*1.7+ph*2.2);
      col=uDeep;
      float a=band(q,.10+.19*tw);
      col=mix(col,uMid,a);
      col=mix(col,uPale,band(q+.03,(.10+.19*tw)*.42));
      col=mix(col,uPale,band(q*3.+.4,.045)*.75*(1.-a));
      col=mix(col,uDeep*.82,(1.-smoothstep(.0,.5,ph))*.35);
      // open sea: contour lines like combed water
      if(vPhi<.35){
        float r=vP.x*.085+sin(z*.03+vP.x*.02)*1.1+vn(vec2(vP.x*.05,z*.035))*2.4;
        vec3 s=uDeep;float k=.5+.5*sin(z*.05+vP.x*.07);
        s=mix(s,uMid,band(r,.12+.2*k));s=mix(s,uPale,band(r+.02,.03+.07*k));
        float fl=vn(vec2(vP.x*.22,z*.12));float ff=fwidth(fl);
        s=mix(s,uFoam,smoothstep(.8-ff,.8+ff,fl)*.9);
        col=mix(s,col,smoothstep(-.05,.32,vPhi));
      }
      // foam that drips down from the lip in pointed fingers
      float e=(vLip-vPhi)*uA;
      if(vU>=1.){
        float f1=abs(fract(z*.105+vn(vec2(z*.06,1.))*1.5)-.5)*2.;
        float f2=abs(fract(z*.29+.3)-.5)*2.;
        float d=uA*(.055+.30*pow(f1,3.5)*(.4+.9*vn(vec2(z*.045,7.)))+.07*pow(f2,2.))+sin(uT*1.5+z*.3)*.25;
        if(vU>2.){e=-1.;d=vU>2.5?uA*.4*(1.-smoothstep(2.5,2.56+.10*f1,vU))-2.:4.;}
        float w=max(fwidth(e)*1.2,.12);
        float foam=1.-smoothstep(d-w,d+w,e);
        float rim=1.-smoothstep(d+.75-w,d+.75+w,e);
        col=mix(col,uInk,rim*.85);
        vec3 fc=uFoam;
        float curls=vn(vec2(z*.55,vPhi*uA*.5+uT*.6));
        fc=mix(fc,uPale,smoothstep(.60,.66,curls)*.75);
        fc=mix(fc,uMid,(1.-smoothstep(.0,.06,abs(curls-.44)))*.28);
        if(vU>2.5){float bq=z*.045+vU*3.+vn(vec2(z*.03,vU*9.))*1.6;
          col=mix(uDeep,uMid,band(bq,.2));col=mix(col,uPale,band(bq+.03,.06));}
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
    fragmentShader: noiseGLSL + `uniform vec3 uDeep,uMid,uPale,uFoam,uHaze;uniform float uPz,uShift,uStars;varying vec3 vP;
    float band(float q,float w){float f=max(fwidth(q),.0001);float d=abs(fract(q)-.5);return mix(1.-smoothstep(w-f,w+f,d),w*2.,smoothstep(.35,.9,f));}
    void main(){float z=vP.z;float r=vP.x*.06+sin(z*.02+vP.x*.012)*1.1+vn(vec2(vP.x*.03,z*.022))*2.4;float k=.5+.5*sin(z*.03+vP.x*.04);
      vec3 c=mix(uDeep,uMid,band(r,.12+.2*k));c=mix(c,uPale,band(r+.02,.03+.07*k));
      float d=length(vec2(vP.x-uShift,z-uPz));gl_FragColor=vec4(mix(c,uHaze,smoothstep(380.+uStars*900.,1300.+uStars*1500.,d)),1.);}`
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
      vec2 t=vec2(-cos(L),sin(L)),n=vec2(sin(L),cos(L));
      float ro=(r2-.5)*.7+sin(uT*2.+key)*.08;
      vec2 q=vec2(position.x*cos(ro)-position.y*sin(ro),position.x*sin(ro)+position.y*cos(ro));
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

export function makeSky() {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, depthWrite: false, depthTest: false,
    vertexShader: `varying vec3 vR;void main(){vR=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position*100.,1.);gl_Position=p.xyww;}`,
    fragmentShader: noiseGLSL + /* glsl */`
    uniform vec3 uHaze,uSkyTop,uCloud,uFuji,uSun,uInk,uFoam;uniform float uT,uBolt,uSeed,uStars;varying vec3 vR;
    float fb(vec2 p){return vn(p)*.55+vn(p*2.1+3.)*.3+vn(p*4.3+9.)*.15;}
    void main(){
      vec3 d=normalize(vR);float az=atan(d.x,-d.z),el=asin(d.y);
      // bokashi: hand-wiped gradation, darkest at the very top
      float g=smoothstep(.12,1.15,el);
      vec3 c=mix(uHaze,uSkyTop,g*g*.9+.1*g);
      // sun
      vec2 sp=vec2(az-.42,el-.36);float sr=length(sp);float w=fwidth(sr);
      c=mix(uSun,c,smoothstep(.135-w,.135+w,sr));
      // flat clouds with an ink edge, long and horizontal
      vec2 cp=vec2(az*2.2+uT*.006,el*7.);
      float n=fb(cp)-.12*smoothstep(.5,1.2,el)-.18*(1.-smoothstep(.05,.22,el))-uStars*.14;
      float fw=max(fwidth(n),.002);
      float cl=smoothstep(.56-fw,.56+fw,n),ed=smoothstep(.545-fw,.545+fw,n);
      vec3 cc=mix(uCloud,uFoam,smoothstep(.66-fw,.66+fw,n)*.8);
      c=mix(c,mix(c,uInk,.55),ed);c=mix(c,cc,cl);
      // Fuji, straight ahead and a little to the right
      float fx=az-.17;float s=abs(fx);
      float h=.235*exp(-s*3.9)+.012; h=min(h,.205+.004*sin(fx*160.));
      float fe=max(fwidth(el-h),.0015);
      float body=1.-smoothstep(h-fe,h+fe,el);
      float ln=1.-smoothstep(h+.0035-fe,h+.0035+fe,el);
      c=mix(c,uInk,ln*.8);
      float cap=.135+.03*abs(fract(fx*17.+.2)-.5)*2.+.018*abs(fract(fx*41.)-.5)*2.;
      vec3 fc=mix(uFuji,uFoam,smoothstep(cap-fe,cap+fe,el));
      fc=mix(fc,uHaze,(1.-smoothstep(.0,.09,el))*.75);
      c=mix(c,fc,body);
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
        c=mix(c,uFoam,uStars*(1.-smoothstep(sr2-.02,sr2+.02,sd))*step(.35,hs)*(1.-body));
        vec2 cm=vec2(az+.55,el-.75);cm=vec2(cm.x*.9+cm.y*.43,-cm.x*.43+cm.y*.9);
        float tail=step(0.,cm.x)*step(cm.x,.5)*step(abs(cm.y),.022*(1.-cm.x*2.)*(.6+.4*vn(vec2(cm.x*9.,cm.y*160.))));
        c=mix(c,uFoam,uStars*max(tail,1.-step(.028,length(cm))));
      }
      if(el<.0)c=uHaze;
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
    uRain: { value: 0 }, uSpeed: { value: 0 }, uFlash: { value: 0 }, uNF: { value: new THREE.Vector2(.5, 3000) }, uK: { value: 1 }
  };
  const mat = new THREE.ShaderMaterial({
    uniforms, depthTest: false, depthWrite: false,
    vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: noiseGLSL + /* glsl */`
    uniform sampler2D tC,tD;uniform vec2 uPx,uNF;uniform vec3 uInk,uFoam;uniform float uT,uRain,uSpeed,uFlash,uK;varying vec2 v;
    float iz(vec2 p){float d=texture2D(tD,p).x;return mix(1./uNF.x,1./uNF.y,d);}
    void main(){
      vec2 o=uPx*uK;
      float c0=iz(v),l=iz(v-vec2(o.x,0)),r=iz(v+vec2(o.x,0)),u=iz(v+vec2(0,o.y)),d=iz(v-vec2(0,o.y));
      float lap=max(abs(l+r-2.*c0),abs(u+d-2.*c0))/max(max(max(l,r),max(u,d)),c0);
      float dist=1./max(max(l,r),max(u,d));
      float ink=smoothstep(.05,.14,lap)*(1.-smoothstep(260.,620.,dist));
      vec3 c=texture2D(tC,v).rgb;
      c.r=mix(c.r,texture2D(tC,v+uPx*1.1).r,.7);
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
      if(uSpeed>0.){float s=vn(vec2(an*38.,floor(uT*18.)*3.7));
        c=mix(c,uFoam,step(.80,s)*smoothstep(.42,.85,ra)*uSpeed*.7);}
      // wood grain + paper fibre
      float gr=vn(vec2(q.x*.018+vn(q*.006)*3.,q.y*.33));
      float fi=h21(floor(q*.75))*.5+vn(q*.35)*.5;
      c*=.955+.05*gr+.045*fi;
      c*=1.-.22*smoothstep(.55,1.1,ra);
      c=mix(c,vec3(.95,.90,.79),uFlash);
      gl_FragColor=vec4(c,1.);
    }`
  });
  const scene = new THREE.Scene(), cam = new THREE.Camera();
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); q.frustumCulled = false; scene.add(q);
  return { scene, cam, uniforms };
}
