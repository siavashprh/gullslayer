import sys; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from test import *
import cv2,numpy as np
def sheet(names,out,cols=2,w=800):
    im=[cv2.imread(f's_{n}.jpg') for n in names]; im=[cv2.resize(i,(w,int(i.shape[0]*w/i.shape[1])),interpolation=cv2.INTER_AREA) for i in im]
    while len(im)%cols: im.append(im[0]*0)
    cv2.imwrite(out,np.vstack([np.hstack(im[i:i+cols]) for i in range(0,len(im),cols)]))
GO="(c)=>{const g=game,f=new Function('S','g','return '+c);let i=0;while(!f(g.G.S,g)&&g.G.mode==='play'&&i++<12000)g.step(1/60);g.hud();g.render();return [g.G.mode,g.G.S.mode,+g.G.S.time.toFixed(1),i]}"
if __name__=='__main__':
  with sync_playwright() as p:
    b,pg=open_page(p,1200,675); names=[]
    def go(n,c,wait=900):
        r=pg.evaluate(GO,c); pg.wait_for_timeout(wait); pg.screenshot(path=f's_{n}.jpg',type='jpeg',quality=85); print(n,r); r[0]=='play' and names.append(n)
    pg.evaluate("()=>{const g=game;while(g.G.S.time<3.4)g.step(1/60);g.render()}"); pg.screenshot(path='s_title.jpg',type='jpeg'); names.append('title')
    pg.evaluate("()=>{game.begin();game.G.bot=game.makeBot(1,0);document.querySelector('#shout').style.visibility='hidden'}")
    names.clear()
    go('stun',"S.mode==='wave'&&S.target&&S.target.st==='stun'")
    go('next',"S.mode==='wave'&&S.stage===0&&S.stageT>27&&S.phi>.8&&S.vs>0")
    go('over',"S.transfer&&S.airT>1.1"); go('over2',"S.transfer&&S.airT>2.8&&S.vy<0||S.stage===1"); go('rain',"S.stage===1&&S.mode==='wave'&&S.stageT>3")
    go('boss',"S.B&&S.B.st==='stalk'&&S.target===g.boss"); go('bstrike',"S.B&&S.B.st==='strike'&&S.B.hitAt-S.B.t<.12"); go('bstun',"S.B&&S.B.st==='stun'&&S.B.t>.4"); go('fin',"S.B&&S.B.life<3&&S.stop>.02")
    go('space',"S.final==='up'&&S.airT>2.5"); go('space2',"S.final==='up'&&S.airT>7")
    sheet(names,'sheet.jpg'); b.close()
