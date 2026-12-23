"""Filmstrips of the body: each move, grab, turn and spin from start to finish, with the feet checked against the board."""
import sys; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from test import *
import cv2,numpy as np,base64
JS='''([kind,arg,secs])=>{const g=game,h=g.hero,S=g.G.S,out=[];h.a=h.mv=null;h.sp={};h.gr=0;h.fresh=true;for(const b of g.birds)b.g.visible=false;S.pos.set(0,160,0);const air=kind!=='turn'&&kind!=='pump';
 const st={mode:air?'air':'wave',steer:0,turn:0,comp:0,load:.3,tuck:0,vy:0,vx:0,spinV:0,flipV:0,near:0,crouch:false};let spin=0,flip=0;h.g.quaternion.identity();h.g.position.set(0,160,0);for(let i=0;i<40;i++){h.update(1/60,st);h.after(1/60,S.pos)}
 if(kind==='move')h.move(arg,1);if(kind==='grab'){h.gi=(arg+3)%4;st.tuck=1}let bad=0;
 const N=9,T=N*4;for(let f=0;f<T;f++){const u=f/T,dt=secs/T;if(kind==='turn'){st.turn=arg*(u<.55?1:-1);st.steer+=(st.turn-st.steer)*(1-Math.exp(-dt*10));st.load=.3+.9*Math.abs(st.steer)}
  if(kind==='spin'){st.spinV+=((u<.62?8:0)-st.spinV)*(1-Math.exp(-dt*9));spin+=st.spinV*dt;st.near=u>.75?1:0;st.vy=20-50*u}if(kind==='flip'){st.flipV+=((u<.62?7:0)-st.flipV)*(1-Math.exp(-dt*9));flip+=st.flipV*dt;st.vy=20-50*u;st.near=u>.75?1:0}
  h.g.quaternion.identity();h.g.rotateZ(-st.steer*.38);h.g.rotateY(spin);h.g.rotateX(flip);h.update(dt,st);h.after(dt,S.pos);
  const m=h.bd.matrix,V3=h.feet[0].position.constructor;if(!h.mv)for(const [k,z] of [[0,-.55],[1,.72]])bad=Math.max(bad,new V3(.06,.15,z).applyMatrix4(m).distanceTo(h.feet[k].position));
  if(f%4===3){const c=g.cam;c.position.set(3.4,162.6,7.4);c.up.set(0,1,0);c.lookAt(0,161.9,0);c.fov=46;c.updateProjectionMatrix();c.updateMatrixWorld();g.render();out.push(document.getElementById('c').toDataURL('image/jpeg',.88))}}return [out,bad]}'''
ROWS=[('turn',1,1.1),('turn',-1,1.1),('spin',0,1.3),('flip',0,1.4),('move','stomp',.46),('move','kickflip',.52),('move','shove',.52),('move','step',.56),('move','vault',.6),('grab',0,.8),('grab',1,.8),('grab',2,.8),('grab',3,.8)]
if __name__=='__main__':
  with sync_playwright() as p:
    b,pg=open_page(p,300,300); pg.evaluate("()=>{game.begin();for(let i=0;i<30;i++)game.step(1/60)}"); rows=[]
    for a in ROWS:
        fr,bad=pg.evaluate(JS,list(a)); im=np.hstack([cv2.imdecode(np.frombuffer(base64.b64decode(x.split(',')[1]),np.uint8),1) for x in fr]); cv2.putText(im,f'{a[0]} {a[1]}',(6,20),0,.6,(20,20,160),2); rows.append(im); print(a,'foot off board %.3f'%bad)
    for k in range(2): cv2.imwrite(f'body{k+1}.jpg',cv2.resize(np.vstack(rows[k*7:k*7+7]),None,fx=.7,fy=.7,interpolation=cv2.INTER_AREA))
    b.close()
