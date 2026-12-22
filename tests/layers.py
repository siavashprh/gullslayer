"""Counts how many sounds are going at once through a minute of play."""
import sys; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from test import *
import test as T
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required']); pg=b.new_page(viewport={'width':120,'height':80}); pg.on('pageerror',lambda e:print('ERR',e))
    pg.add_init_script("""window.__NODRAW=1;window.V=[];window.F={};let s=777;Math.random=()=>{s=(s*16807)%2147483647;return s/2147483647};for(const C of [OscillatorNode,AudioBufferSourceNode]){const a=C.prototype.start,z=C.prototype.stop;C.prototype.start=function(t,...r){const v={t:Math.max(t||0,this.context.currentTime),e:1e9,n:C===AudioBufferSourceNode,loop:this.loop};if(this.buffer&&!this.loop)v.e=v.t+this.buffer.duration;this.__v=v;V.push(v);return a.call(this,t,...r)};C.prototype.stop=function(t){if(this.__v)this.__v.e=Math.min(this.__v.e,t||0);return z.call(this,t)}}""")
    pg.route('**/npm/three@**',T.cdn); pg.route('**/fonts.g*/**',lambda r:r.abort()); pg.goto(f'http://127.0.0.1:{T.port}/'); pg.wait_for_function('window.game'); pg.wait_for_timeout(3500); pg.click('#go')
    r=pg.evaluate("""()=>new Promise(d=>{game.G.bot=game.makeBot(1,.05,.03);const t0=performance.now();const id=setInterval(()=>{if(game.G.mode!=='play'){game.begin();game.G.bot=game.makeBot(1,.05,.03)}if(performance.now()-t0>60000){clearInterval(id);d(V.map(v=>[v.t,v.e,v.n?1:0,v.loop?1:0]))}},100)})"""); b.close()
one=[v for v in r if v[1]<1e8]; t0=min(v[0] for v in one); c=[];n=[]
for i in range(20,560): t=t0+i*.1; c.append(sum(v[0]<=t<v[1] for v in one)); n.append(sum(v[0]<=t<v[1] and v[2] for v in one))
c.sort(); n.sort(); starts=sorted(v[0] for v in one); burst=max(sum(1 for x in starts[i:i+60] if x-s<.1) for i,s in enumerate(starts))
print('voices started per second %.1f | at once: median %d, busiest 5%% %d, max %d | hissing at once: median %d, max %d | most started within 0.1 s: %d | endless loops: %d'%(len(one)/60,c[len(c)//2],c[int(len(c)*.95)],c[-1],n[len(n)//2],n[-1],burst,sum(1 for v in r if v[3] and v[1]>1e8)))
