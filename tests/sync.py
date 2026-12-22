"""Runs the live loop with real audio and measures how far the judged beat strays from the heard one."""
import sys; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from test import *
if __name__=='__main__':
  with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required']); pg=b.new_page(viewport={'width':120,'height':80}); pg.on('pageerror',lambda e:print('ERR',e))
    pg.route('**/npm/three@**',cdn); pg.route('**/fonts.g*/**',lambda r:r.abort()); pg.add_init_script('window.__NODRAW=1'); pg.goto(f'http://127.0.0.1:{port}/'); pg.wait_for_function('window.game'); pg.wait_for_timeout(3500); pg.click('#go')
    print(pg.evaluate('''()=>new Promise(d=>{const o=[],f=[];game.G.bot=game.makeBot(1,0,.02);let n=0,l=0;const t=now=>{const a=game.beatNow();if(l)f.push(now-l);l=now;if(n++>15&&a!=null)o.push((game.beat.pos-a)*game.beat.spb*1000);if(n<900)return requestAnimationFrame(t);const q=(v,k)=>Math.round(v.sort((a,b)=>a-b)[Math.floor(v.length*k)]);d({frames:o.length,frame_ms:q(f,.5),median_ms:q(o,.5),p5:q(o,.05),p95:q(o,.95),notes:game.G.S.stats.notes,perfect:game.G.S.stats.perfects})};requestAnimationFrame(t)})''')); b.close()
