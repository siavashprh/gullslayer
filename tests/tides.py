"""Whole runs on every tide, then a long soak with per-step timing."""
import sys; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from test import *
JS='''([tide,slip,sd])=>{const g=game,G=g.G;g.progress.tide=4;g.progress.on=tide;g.setDaily(false);g.begin();g.progress.runs=9;G.bot=g.makeBot(1,slip,sd);let hurts=0,h=G.S.hp,S,ms=[],a=0;
 for(let i=0;i<60*420&&G.mode==='play';i++){S=G.S;const t=performance.now();g.step(1/60);ms.push(performance.now()-t);if(S.hp<h)hurts++;h=S.hp;if(S.mode==='air')a++;if(!isFinite(S.pos.x+S.pos.y+S.z+S.vs))return 'NaN'}
 ms.sort((x,y)=>x-y);return [S.final==='up'?'won':S.over||'?','stage '+S.stage,Math.round(S.time)+'s','hp '+S.hp+'/'+S.maxHp,'hurts '+hurts,'air '+Math.round(100*a/ms.length)+'%','step ms p50 '+ms[ms.length>>1].toFixed(2)+' p99 '+ms[Math.floor(ms.length*.99)].toFixed(2)+' max '+ms[ms.length-1].toFixed(1)]}'''
if __name__=='__main__':
    with sync_playwright() as p:
        b,pg=open_page(p,480,270)
        for who,sl,sd in [('average',.08,.05),('loose',.2,.08)]:
            for t in range(5):
                for _ in range(2): print(who,'tide',t+1,pg.evaluate(JS,[t,sl,sd]))
        print(pg.evaluate("()=>{const i=game.scene?0:0;return [performance.memory&&Math.round(performance.memory.usedJSHeapSize/1e6)+' MB']}"))
        b.close()
