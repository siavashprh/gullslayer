from test import *
with sync_playwright() as p:
    b,pg=open_page(p,1280,720)
    pg.evaluate("()=>{const g=game;while(g.S.time<3.2)g.step(1/60);g.render()}"); pg.screenshot(path='s_title.jpg',type='jpeg')
    pg.evaluate("()=>{game.begin();game.bot=true;document.querySelector('#shout').style.visibility='hidden'}")
    def go(n,c):
        r=pg.evaluate("(c)=>{const g=game,f=new Function('S','return '+c);let i=0;while(!f(g.S)&&g.mode==='play'&&i++<9000)g.step(1/60);g.hud();g.render();return [g.S.mode,g.S.time]}",c); pg.wait_for_timeout(1200); pg.screenshot(path=f's_{n}.jpg',type='jpeg'); print(n,r)
    go('a',"S.mode==='air'&&S.time>9&&S.airTop>40&&S.vy<0"); go('b',"S.time>12&&S.stop>0&&S.mode==='air'"); go('c',"S.time>50&&S.mode==='wave'&&S.phi>.9&&S.th>.5"); go('d',"S.time>88&&S.mode==='wave'&&S.inTube")
    go('e',"S.bossOn&&S.mode==='air'&&S.bossT>3"); go('f',"S.bossOn&&S.stop>0&&S.bossHP<20"); go('g',"S.band.z>0&&S.band.t>.7"); go('h',"S.bossDead>.6"); go('over',"S.over")
    b.close()
