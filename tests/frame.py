import sys; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from test import *
with sync_playwright() as p:
    for w,h in [(390,780),(1200,675)]:
        b,pg=open_page(p,w,h); print(w,h,pg.evaluate('''()=>{const g=game;g.begin();g.G.bot=g.makeBot(1,.1);let off=0,n=0,mx=0,back=1e9;for(let i=0;i<60*230&&g.G.mode==='play';i++){g.step(1/60);g.cam.updateMatrixWorld();const v=g.G.S.pos.clone();v.y+=2;back=Math.min(back,g.cam.position.z-g.G.S.pos.z);v.project(g.cam);const m=Math.max(Math.abs(v.x),Math.abs(v.y));mx=Math.max(mx,m);n++;if(m>.92)off++}return {offscreenPct:+(100*off/n).toFixed(2),worst:+mx.toFixed(2),minBehind:+back.toFixed(1),how:g.G.S.final||g.G.S.over}}''')); b.close()
