import sys; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from test import *
import cv2,numpy as np,base64
JS='''([name,k,air])=>{const g=game,G=g.G,h=g.hero,S=G.S;const out=[];h.a=null;h.n[name]=k-1;for(const b of g.birds)b.g.visible=false;h.g.position.set(0,120,0);h.g.quaternion.identity();S.pos.set(0,120,0);
 const st={mode:air?'air':'wave',steer:0,comp:0,load:.2,tuck:0,vy:0,crouch:false};for(let i=0;i<50;i++){h.update(1/60,st);h.after(1/60,S.pos)}
 h.play(name);const d=h.a.dur;const N=8;for(let f=0;f<N;f++){for(let q=0;q<4;q++){h.update(d/N/4,st);h.after(d/N/4,S.pos)}g.cam.position.set(3.2,124.6,7.2);g.cam.up.set(0,1,0);g.cam.lookAt(0,123,0);g.cam.fov=52;g.cam.updateProjectionMatrix();g.cam.updateMatrixWorld();g.render();out.push(document.getElementById('c').toDataURL('image/jpeg',.85))}return out}'''
with sync_playwright() as p:
    b,pg=open_page(p,320,320); pg.evaluate("()=>{game.begin();for(let i=0;i<30;i++)game.step(1/60)}"); rows=[]
    for a in [['side',0,1],['side',1,1],['up',1,1],['down',0,1]] if len(sys.argv)>1 else [['side',0,1],['side',1,1],['side',2,1],['side',3,1],['side',4,1],['up',0,1],['up',1,1],['down',0,1],['down',1,1],['flick',0,1]]:
        fr=pg.evaluate(JS,a); rows.append(np.hstack([cv2.imdecode(np.frombuffer(base64.b64decode(x.split(',')[1]),np.uint8),1) for x in fr]))
    cv2.imwrite('anim.jpg',cv2.resize(np.vstack(rows),None,fx=.7,fy=.7,interpolation=cv2.INTER_AREA)); b.close()
