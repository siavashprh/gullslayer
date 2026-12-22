"""Renders the sea offline through a short ride and measures it. Writes a spectrogram."""
import sys; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from test import *
import numpy as np, base64, cv2
JS='''async()=>{const A=await import('./js/audio.js');const T=16,c=new OfflineAudioContext(2,T*32000,32000);await A.start(c);const t0=performance.now();
 const base={speed:.4,up:0,load:.3,slip:1,steer:0,air:false,height:0,fall:0,tube:false,offline:true};
 for(let i=1;i<T*10;i++){const t=i/10;c.suspend(t).then(()=>{const a={...base};if(t>3&&t<4.5){a.slip=14;a.steer=-1;a.up=1}if(t>=4.5&&t<8.5){a.air=true;a.height=80*Math.sin((t-4.5)/4*Math.PI);a.fall=45-(t-4.5)*24}if(t>10&&t<13){a.tube=true;a.speed=.9}A.ambience(a);
  if(i===45)A.fx.launch(.8);if(i===85)A.fx.land(false);if(i===92)A.fx.spray();if(i===135)A.fx.wipe();c.resume()})}
 const b=await c.startRendering();const o=new Int16Array(b.length*2);for(let ch=0;ch<2;ch++){const d=b.getChannelData(ch);for(let i=0;i<d.length;i++)o[i*2+ch]=Math.max(-1,Math.min(1,d[i]))*32767}
 let s='';const u=new Uint8Array(o.buffer);for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)}'''
if __name__=='__main__':
  with sync_playwright() as p:
    b,pg=open_page(p,300,200); pg.evaluate("()=>{const f=BaseAudioContext.prototype;}")
    x=np.frombuffer(base64.b64decode(pg.evaluate(JS)),np.int16).reshape(-1,2)/32768; b.close()
  print('peak',round(float(abs(x).max()),3))
  for n,a,e in [('ride',.5,3),('carve',3,4.5),('air top',6,7),('land',8.5,9.3),('ride2',9.3,10),('barrel',10.5,13),('wipeout',13.5,15)]:
    s=x[int(a*32000):int(e*32000)]; m=s.mean(1); F=abs(np.fft.rfft(m*np.hanning(len(m))))**2; f=np.fft.rfftfreq(len(m),1/32000); tot=F[f>20].sum()
    print(f"{n:8} rms {20*np.log10(s.std()+1e-9):6.1f} dB  <200 {F[(f>20)&(f<200)].sum()/tot:.2f}  200-1k {F[(f>=200)&(f<1000)].sum()/tot:.2f}  1-4k {F[(f>=1000)&(f<4000)].sum()/tot:.2f}  >4k {F[f>=4000].sum()/tot:.2f}  L/R {20*np.log10(s[:,0].std()/s[:,1].std()):+.1f} dB")
  m=x.mean(1); N=1024; S=np.array([abs(np.fft.rfft(m[i:i+N]*np.hanning(N))) for i in range(0,len(m)-N,512)]).T; S=20*np.log10(S+1e-4); S=np.clip((S+45)/80*255,0,255).astype(np.uint8)[::-1]
  cv2.imwrite('sound.jpg',cv2.resize(cv2.applyColorMap(S,cv2.COLORMAP_INFERNO),(1300,420)))
