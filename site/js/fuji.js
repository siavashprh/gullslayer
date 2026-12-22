// Fuji-san, painted once into a texture at load so it can carry real detail.
// Every ridge follows the mountain's own slope lines: they fan out from the crater and
// run down with the concave sweep of the cone, as a woodblock carver would cut them.
// Channels: r = light and shade, g = keyline ink, b = winter snow, a = summer snow.
// A second sheet holds the country at its foot, in full colour, with cover in alpha.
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
const vec3 INK=vec3(.08,.13,.23),PAPER=vec3(.96,.92,.82);vec3 col;float cov;const float E=.00035;
void put(vec3 c,float m){col=mix(col,c,m);cov=max(cov,m);}
float in_(float d){return 1.-smoothstep(-E,E,d);}
void shape(float d,vec3 c,float w){put(INK,in_(d-w));put(c,in_(d));}
float mound(float x,float f,float k){return .55*n1(x*f+k)+.30*n1(x*f*2.3+k*3.)+.15*n1(x*f*5.1+k*7.);}
float ell(vec2 p,vec2 r){return (length(p/r)-1.)*min(r.x,r.y);}
// a wind-bent pine: a leaning trunk and flat clouds of needles, lit from above
void pine(vec2 p,float s,float r){if(abs(p.x)>s*.62||p.y<-.002||p.y>s*1.12)return;p/=s;float dir=r>.5?1.:-1.;float tx=dir*(.20*sin(p.y*2.6)-.02);
  put(vec3(.30,.20,.16),in_((max(abs(p.x-tx)-.045*(1.25-p.y),max(p.y-.95,-p.y)))*s));
  for(int i=0;i<4;i++){float k=float(i),y=.42+.18*k,x=dir*.20*sin(y*2.6)+(mod(k,2.)<.5?-1.:1.)*(.17-.04*k)*dir;vec2 q=p-vec2(x,y);float R=.31-.045*k;q.y+=.018*sin(q.x*34.+r*9.);float d=ell(q,vec2(R,.082))*s;shape(d,mix(vec3(.12,.27,.25),vec3(.33,.52,.34),smoothstep(-.03,.045,q.y+.02*sin(q.x*50.))),.00055);}}
// a cedar: tiers of a pointed crown
void cedar(vec2 p,float s,vec3 c){if(abs(p.x)>s*.4||p.y<0.||p.y>s)return;p/=s;float k=fract(p.y*3.6);float w=(1.-p.y)*.32*(.62+.55*(1.-k));put(mix(c,c*.62,step(p.x,-.02)),in_((abs(p.x)-w)*s*.7));}
// a farmhouse under thatch
void house(vec2 p,float s,float r){if(abs(p.x)>s*1.1||p.y<-.001||p.y>s*1.1)return;p/=s;float wall=max(abs(p.x)-.62,max(p.y-.42,-p.y));shape(wall*s,PAPER,.0005);put(vec3(.32,.24,.2),in_(max(abs(p.x-.2*(r-.5)*2.)-.13,max(p.y-.33,-p.y))*s));
  float roof=max(abs(p.x)-(.92-(p.y-.36)*.95),max(.34-p.y+.10*p.x*p.x,p.y-.86));vec3 th=mix(vec3(.80,.64,.36),vec3(.55,.40,.26),step(.55,fract(p.x*5.+p.y*2.))*.5+smoothstep(.75,.35,p.y)*.3);shape(roof*s,th,.0006);shape(max(abs(p.x)-.38,abs(p.y-.88)-.045)*s,vec3(.36,.27,.22),.0004);}
void main(){
  vec2 q=mix(box.xy,box.zw,v);float x=q.x,y=q.y;col=vec3(.26,.40,.38);cov=0.;float front=smoothstep(.10,.9,abs(x-.13));
  // 1. the great forest: it climbs the skirts of the mountain in tongues and thins to single trees
  {float tg=n1(x*9.+2.);float h=.062+.016*front+.052*tg*tg+.018*(n1(x*26.+5.)-.4);
   for(int r=7;r>=0;r--){float k=float(r),yy=h*(.30+.10*k)+.004*n1(x*23.+k*5.);float f=150.-k*5.;
     if(y<yy)put(mix(vec3(.17,.31,.33),vec3(.42,.55,.52),k/8.)*(.86+.28*n2(vec2(x*160.,y*420.))),in_(y-yy));
     for(int j=-1;j<=1;j++){float c=floor(x*f+k*.37)+float(j),a=h1(c*1.31+k*17.);float cx=(c+.5-k*.37+.6*(h1(c+k*9.)-.5))/f;if(a>.10+.07*k*step(5.,k))cedar(vec2(x-cx,y-yy+.0035),.011+.007*h1(c*2.7+k),mix(vec3(.15,.30,.31),vec3(.34,.48,.46),k/7.));}}}
  // 2. rounded hills, wiped from deep green to pale, with carved contour strokes and round trees
  for(int i=0;i<2;i++){float k=float(i),h=(i==0?.047:.034)+(i==0?.030:.022)*(mound(x,i==0?4.2:6.3,k*13.+3.)-.45)*(.55+.45*front);float dp=(h-y)/h;
    if(y<h+.0012){put(INK,in_(y-h-.0006));vec3 c=mix(i==0?vec3(.22,.42,.38):vec3(.32,.50,.30),i==0?vec3(.66,.76,.62):vec3(.84,.82,.58),smoothstep(.02,.75,dp));
      float st=fract((h-y)*(i==0?260.:300.)+.25*n1(x*40.));c=mix(c,INK,(1.-smoothstep(.0,.16,abs(st-.5)))*step(.46,n2(vec2(x*70.+k*9.,floor((h-y)*280.)*3.)))*.42*smoothstep(.95,.3,dp));put(c,in_(y-h));}
    for(int r=0;r<3;r++){float f=84.-float(r)*14.;for(int j=-1;j<=1;j++){float c=floor(x*f+float(r)*.4)+float(j);float cx=(c+.5-float(r)*.4+.6*(h1(c+k*31.+float(r))-.5))/f;float g=smoothstep(.42,.62,n1(cx*9.+k*4.+float(r)));if(h1(c*2.3+k+float(r)*5.)<.72*g){float s=.0042+.0024*h1(c);shape(ell(vec2(x-cx,y-h*(1.-.17*float(r))-s*.3),vec2(s,s*.86)),mix(vec3(.16,.33,.28),vec3(.36,.54,.34),smoothstep(-.3,.6,(y-h*(1.-.17*float(r)))/s)),.0005);}}}}
  // 3. rice terraces stepping down to the water
  {float h=.0215+.007*n1(x*5.+9.)+.002*n1(x*31.);if(y<h){float w=y+.0016*sin(x*37.)+.0009*sin(x*91.+1.);float row=floor(w/.0036);float cx=x*(26.+7.*h1(row))+h1(row*3.)*9.;float id=h1(floor(cx)*1.7+row*13.);
     vec3 c=id<.30?vec3(.63,.78,.82):id<.62?vec3(.56,.68,.40):id<.85?vec3(.88,.76,.45):vec3(.76,.80,.56);float fy=fract(w/.0036);if(id>.30)c=mix(c,c*.72,step(.6,fract(x*420.))*step(.35,fy)*.7);c=mix(c,INK,.72*max(1.-smoothstep(.06,.15,fy),1.-smoothstep(.012,.03,abs(fract(cx)-.5)<.5?min(fract(cx),1.-fract(cx)):1.)));put(c,in_(y-h));put(INK,in_(abs(y-h)-.0004)*.8);}}
  // 4. villages, with smoke from the evening fires, and the pagoda
  for(int j=-1;j<=1;j++){float f=52.,c=floor(x*f)+float(j),cx=(c+.5+.5*(h1(c*3.7)-.5))/f;if(n1(cx*4.3+2.)>.56){float s=.0085+.0030*h1(c),by=.0125+.0085*h1(c*5.1);house(vec2(x-cx,y-by),s,h1(c*7.));}}
  {vec2 p=(q-vec2(-.335,.026))/.046;for(int i=4;i>=0;i--){float k=float(i),yy=p.y-k*.19,w=.32-.040*k;shape(max(abs(p.x)-w*.6,max(-yy,yy-.15))*.046,vec3(.78,.30,.20),.0005);float ro=yy-.12-.13*pow(abs(p.x)/w,2.2);shape(max(abs(p.x)-w-.06,max(-ro,ro-.055))*.046,vec3(.23,.30,.36),.0006);}put(INK,in_((max(abs(p.x)-.013,max(.95-p.y,p.y-1.34)))*.046));}
  // 5. the shore: a long spit of sand under leaning pines
  {float h=.0082+.0050*n1(x*7.+4.)+.0012*n1(x*43.);if(y<h+.001){put(INK,in_(y-h-.0005)*.8);put(mix(vec3(.97,.90,.74),vec3(.88,.74,.52),smoothstep(.004,.0,y)*.6+.25*step(.62,n2(vec2(x*120.,y*900.)))),in_(y-h));}
   for(int r=0;r<2;r++){float f=r==0?34.:21.,k=float(r);for(int j=-2;j<=2;j++){float c=floor(x*f)+float(j),a=h1(c*2.9+k*7.);float cx=(c+.5+.7*(h1(c*1.3+k)-.5))/f;if(a<(r==0?.62:.50)*smoothstep(.25,.55,n1(cx*3.1+k*5.+1.)))pine(vec2(x-cx,y-.0062+.003*k),(r==0?.022:.031)*(.75+.5*h1(c*4.1)),h1(c*8.3));}}}
  gl_FragColor=vec4(clamp(col,0.,1.),cov);
}`;

export function paintFuji(R, U) {
  const cam = new THREE.Camera(), scene = new THREE.Scene(), max = Math.min(4096, R.capabilities.maxTextureSize), any = Math.min(8, R.capabilities.getMaxAnisotropy()), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; scene.add(quad);
  const paint = (frag, w, h, box) => {
    const rt = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: any });
    quad.material = new THREE.ShaderMaterial({ uniforms: { box: { value: new THREE.Vector4(...box) } }, vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`, fragmentShader: frag, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
    R.setRenderTarget(rt); R.render(scene, cam); R.setRenderTarget(null); quad.material.dispose(); return rt.texture;
  };
  const small = window.__TEST ? (window.__FULL ? 1 : .5) : 1, w = max * small, { x0, x1, y1 } = FUJI;
  U.tFuji.value = paint(mountain, w, w * .28125, [x0, 0, x1, y1]); U.tLand.value = paint(country, w, w / 8, [-1.6, 0, 1.6, .125]); U.tLand.value.wrapS = THREE.MirroredRepeatWrapping; quad.geometry.dispose();
}
