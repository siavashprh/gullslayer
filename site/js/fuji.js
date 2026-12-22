// Fuji-san, painted once into a texture at load so it can carry real detail.
// Every ridge follows the mountain's own slope lines: they fan out from the crater and
// run down with the concave sweep of the cone, as a woodblock carver would cut them.
// Channels: r = light and shade, g = keyline ink, b = winter snow, a = summer snow.
// A second sheet holds the country at its foot: r = tone, g = ink, b = which range, a = cover.
import * as THREE from 'three';

export const FUJI = { az: .13, x0: -1.75, x1: 1.75, y1: .42 }; // the piece of sky the sheets cover, in radians

// shared by the painter and the sky, so the silhouette is exact at any resolution
export const fujiGLSL = /* glsl */`
const float FH=.372;
// half-width of the cone at height t (0 foot, 1 summit): a logarithmic sweep, like the real one
float fujiW(float t,float side){float w=.040+(-log(mix(.052,1.,clamp(t,0.,1.)))/2.96)*1.42;return w*(side>0.?1.05:1.);}
float fujiTop(float fx){
  float s=max(0.,abs(fx)/(fx>0.?1.05:1.)-.040)/1.42;
  float h=(exp(-s*2.96)-.052)/.948;
  // crater rim: Kengamine to the left, a dip, and lower peaks to the right
  float in_=1.-smoothstep(.030,.060,abs(fx));
  h+=in_*(.012*exp(-pow((fx+.024)/.010,2.))-.016*exp(-pow((fx-.002)/.011,2.))+.006*exp(-pow((fx-.027)/.008,2.))+.002*sin(fx*900.));
  // Hoei, the shoulder left by the 1707 eruption
  h+=.020*exp(-pow((fx-.245)/.034,2.))+.0016*sin(fx*170.)*smoothstep(.06,.2,abs(fx));
  return h*FH;}
`;

const common = /* glsl */`
precision highp float;varying vec2 v;uniform vec4 box;
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h1(i),h1(i+1.),f);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return n2(p)*.5+n2(p*2.03+7.)*.27+n2(p*4.1+3.)*.15+n2(p*8.3+1.)*.08;}
${fujiGLSL}`;

const mountain = common + /* glsl */`
// height of the ridges across the slope; u is the slope line, t the height
float rel(float u,float t){
  float down=1.-t;float w=u+(.030*n2(vec2(u*7.,t*6.))+.016*n2(vec2(u*19.,t*13.+4.))-.02)*smoothstep(0.,.3,down);
  // big buttresses near the top split into more and more spurs as they fall
  float a=abs(fract(w*4.5+.13+.2*n1(w*3.))-.5)*2.;
  float b=abs(fract(w*11.+n1(w*5.+3.)*.7)-.5)*2.;
  float c=abs(fract(w*27.+n1(w*9.+8.)*.8)-.5)*2.;
  float d=abs(fract(w*61.+n1(w*17.)*.8)-.5)*2.;
  return a*.50+b*.34*smoothstep(.02,.22,down)+c*.20*smoothstep(.12,.42,down)+d*.09*smoothstep(.3,.7,down);}
void main(){
  vec2 q=mix(box.xy,box.zw,v);float fx=q.x,t=q.y/FH,side=sign(fx);
  float u=fx/fujiW(t,side);float du=.0011/fujiW(t,side)*1.6;
  float r0=rel(u,t),rr=rel(u+du*2.,t),rl=rel(u-du*2.,t);float slope=(rr-rl)/(du*4.);
  // sun low on the right: facets that lean right are lit
  float lit=slope*-.045+.30*u+.5;lit+=(fbm(vec2(u*30.,t*22.))-.5)*.24;
  float shade=smoothstep(.40,.47,lit)*.5+smoothstep(.66,.74,lit)*.5;
  // broken hatching in the shadows, running down the slope
  float hatch=smoothstep(.55,.72,n2(vec2(u*210.,t*15.)));shade-=hatch*.20*(1.-shade)*smoothstep(.05,.3,t);
  shade+=.12*smoothstep(.62,.8,n2(vec2(u*150.+9.,t*9.)))*shade;
  // ink on the crests, thick to thin, and breaking up
  float crest=0.;float wA=abs(fract((u+.03*n2(vec2(u*7.,t*6.))-.01)*4.5+.13)-.5);
  float curv=(rr+rl-2.*r0)/(du*du*4.);float ln=smoothstep(26.,74.,-curv*.020*(1.+t))*step(.36,n2(vec2(u*60.,t*11.)));
  float gul=smoothstep(30.,86.,curv*.020*(1.+t))*step(.30,n2(vec2(u*44.+5.,t*9.)));
  float ink=max(ln*.85,gul*.65)*smoothstep(.02,.16,t)*(.5+.5*smoothstep(1.,.45,t));
  // snow: a cap that reaches down the gullies in long tapering fingers and leaves the ribs bare
  float g=1.-r0/1.05;float fing=.30*pow(clamp(g,0.,1.),1.5)+.10*(n1(u*46.)-.5)+.07*(fbm(vec2(u*36.,t*16.))-.5)+.05*n1(u*120.);
  float line=t+fing;float bare=smoothstep(.80,.97,r0)*smoothstep(1.02,.70,t);
  float snow=smoothstep(.735,.745,line-bare*.14);float summer=smoothstep(.955,.965,line-bare*.22+.05*n1(u*90.+3.))*step(t,1.2);
  float islands=smoothstep(.70,.73,n2(vec2(u*95.,t*34.)))*smoothstep(.60,.68,line)*(1.-snow);snow=max(snow,islands*.9);
  float edge=smoothstep(.720,.735,line-bare*.14)*(1.-smoothstep(.737,.750,line-bare*.14));ink=max(ink*(1.-snow*.55),edge*.55);
  gl_FragColor=vec4(clamp(shade,0.,1.),clamp(ink,0.,1.),snow,summer);
}`;

const country = common + /* glsl */`
// one cedar: tiers of a pointed crown on a stem
float cedar(vec2 p,float s){p/=s;if(p.y<0.||p.y>1.)return 0.;float k=fract(p.y*3.2);float w=(1.-p.y)*.36*(.72+.45*(1.-k));return 1.-smoothstep(w-.05,w+.05,abs(p.x));}
void main(){
  vec2 q=mix(box.xy,box.zw,v);float x=q.x,y=q.y;float tone=0.,ink=0.,rank=0.,a=0.;
  for(int i=0;i<5;i++){ // ranges from far to near, each darker, lower and more finely treed
    float k=float(i);float amp=mix(.050,.016,k/4.),base=mix(.050,.004,k/4.);
    float open_=mix(1.,smoothstep(.10,.75,abs(x))*.75+.25,1.-k*.18);
    float h=base+amp*open_*(fbm(vec2(x*mix(3.4,6.5,k/4.)+k*13.7,k*3.1))*1.7-.35);
    // saw edge of trees along the skyline
    float fr=mix(130.,64.,k/4.),ts=mix(.0045,.014,k/4.);float tr=0.;
    for(int j=-1;j<=1;j++){float c=floor(x*fr)+float(j);float cx=(c+.5+.6*(h1(c+k*31.)-.5))/fr;float s=ts*(.55+.75*h1(c*1.7+k));tr=max(tr,cedar(vec2(x-cx,y-(h-ts*.18)),s));}
    float e=.0009;float on=max(1.-smoothstep(h-e,h+e,y),tr);if(on<=0.)continue;
    float depth=clamp((h-y)/max(h,.004),0.,1.);
    // rows of trees on the flanks, thinning into mist toward the foot
    float rows=0.;for(int r=0;r<4;r++){float ry=h-(.18+.20*float(r))*h-.004;for(int j=-1;j<=1;j++){float c=floor(x*fr*.8+float(r)*.37)+float(j);float cx=(c+.5-float(r)*.37+.7*(h1(c+float(r)*17.+k*5.)-.5))/(fr*.8);if(h1(c*3.1+float(r)*7.+k)>.34)rows=max(rows,cedar(vec2(x-cx,y-ry),ts*(.6+.5*h1(c+9.))));}}
    float T=.30+.16*k+.10*smoothstep(.5,.62,fbm(vec2(x*22.+k,y*60.)))-.18*depth-rows*.24;
    float I=(1.-smoothstep(h+.0004,h+.0022,y))*smoothstep(h-.0022,h-.0004,y)*(1.-tr)*.4;
    tone=mix(tone,T,on);ink=mix(ink,I,on);rank=mix(rank,(k+1.)/5.,on);a=max(a,on);
  }
  // a five-storey pagoda and a small torii on the near hill
  {vec2 p=(q-vec2(-.335,.030))/.034;float d=0.;for(int i=0;i<5;i++){float k=float(i);float yy=p.y-k*.21;float w=.36-.045*k;d=max(d,step(abs(p.x),w*.55)*step(0.,yy)*step(yy,.14));float ro=yy-.13-.10*pow(abs(p.x)/w,2.);d=max(d,step(abs(p.x),w+.05)*step(0.,ro)*step(ro,.075));}d=max(d,step(abs(p.x),.018)*step(1.,p.y)*step(p.y,1.42));if(d>0.){tone=.95;ink=1.;rank=1.;a=1.;}}
  gl_FragColor=vec4(clamp(tone,0.,1.),ink,rank,a);
}`;

export function paintFuji(R, U) {
  const cam = new THREE.Camera(), scene = new THREE.Scene(), max = Math.min(4096, R.capabilities.maxTextureSize), any = Math.min(8, R.capabilities.getMaxAnisotropy()), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; scene.add(quad);
  const paint = (frag, w, h, box) => {
    const rt = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: any });
    quad.material = new THREE.ShaderMaterial({ uniforms: { box: { value: new THREE.Vector4(...box) } }, vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`, fragmentShader: frag, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
    R.setRenderTarget(rt); R.render(scene, cam); R.setRenderTarget(null); quad.material.dispose(); return rt.texture;
  };
  const small = window.__TEST ? (window.__FULL ? 1 : .5) : 1, w = max * small, { x0, x1, y1 } = FUJI;
  U.tFuji.value = paint(mountain, w, w * .28125, [x0, 0, x1, y1]); U.tLand.value = paint(country, w, w / 8, [x0 * 1.8, 0, x1 * 1.8, .125]); quad.geometry.dispose();
}
