"""Stills of the water and the ride, from the same moments every time. look.py out.jpg"""
import sys; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from test import *
import cv2,numpy as np,base64
W,H=960,540
SET="([ph,vs,fz,th,back])=>{const g=game,S=g.G.S;g.G.bot=()=>{const I=g.G.I;I.x=0;I.y=0;I.jump=false};S.ph=null;S.mode='wave';S.atkT=99;S.runCool=99;S.hp=99;S.phi=ph;S.vs=vs;S.fz=fz;S.th=th}"
with sync_playwright() as p:
    b,pg=open_page(p,W,H); pg.evaluate("()=>{let s=4242;Math.random=()=>{s=(s*16807)%2147483647;return s/2147483647};game.progress.runs=5;game.begin();game.G.bot=game.makeBot(1,.05,.04)}")
    def cap(): 
        d=pg.evaluate("()=>{game.render();return document.getElementById('c').toDataURL('image/jpeg',.9)}"); return cv2.imdecode(np.frombuffer(base64.b64decode(d.split(',')[1]),np.uint8),1)
    out=[]
    def until(c,extra=0): r=pg.evaluate("([c,e])=>{const g=game,f=new Function('S','g','return '+c);let i=0;while(!f(g.G.S,g)&&g.G.mode==='play'&&i++<9000)g.step(1/60);for(let k=0;k<e;k++)g.step(1/60);return [i,g.G.S.mode,+g.G.S.phi.toFixed(2),g.G.S.stage]}",[c,extra]); print(c,r); out.append(cap())
    until("S.time>6&&S.mode==='wave'&&S.phi<.3"); until("S.mode==='wave'&&S.phi>.9"); until("S.mode==='air'&&S.airT>.35&&!S.small"); until("S.mode==='air'&&S.vy<0&&S.airTop>18")
    until("S.inTube"); until("S.stage===1&&S.mode==='wave'",120); until("S.stage===2&&S.mode==='wave'&&S.stageT>4"); until("S.stage===2&&S.mode==='air'&&S.vy<0")
    cv2.imwrite(sys.argv[1],np.vstack([np.hstack(out[i:i+2]) for i in range(0,8,2)])); b.close()
