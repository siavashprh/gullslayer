"""Plays full runs without drawing. usage: play.py [runs]"""
import sys; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from test import *
JS='''([skill,slip])=>{const g=game,G=g.G;g.begin();G.bot=g.makeBot(skill,slip);let m='',t0=0,a=0,w=0,real=0,out={skill,slip,wipes:0,jumps:[],vmax:0,vmin:999,stageAt:[]},st=0;
 for(let i=0;i<60*420&&G.mode==='play';i++){const S=G.S;g.step(1/60);real+=1/60;if(!isFinite(S.pos.x+S.pos.y+S.z+S.vs))return 'NaN '+S.time+S.mode;
  if(S.mode!==m){if(S.mode==='wipe')out.wipes++;if(m==='air'&&!S.small)out.jumps.push([+(S.time-t0).toFixed(1),Math.round(S.airTop)]);m=S.mode;t0=S.time}
  if(S.stage!==st){st=S.stage;out.stageAt.push(Math.round(S.time))}
  if(m==='air')a+=S.dt;else{w+=S.dt;const v=Math.hypot(S.vs,S.fz);out.vmax=Math.max(v,out.vmax);out.vmin=Math.min(v,out.vmin)}out.S=S}
 const S=out.S;delete out.S;return {...out,mode:G.mode,over:S.over,final:S.final,time:Math.round(S.time),real:Math.round(real),airPct:Math.round(100*a/(a+w)),hp:S.hp,score:S.score,stats:S.stats,life:S.B&&S.B.life}}'''
if __name__=='__main__':
    with sync_playwright() as p:
        b,pg=open_page(p,480,270)
        for a in [[0,0]]*2+[[1,.12]]*3+[[1,.5]]: print(json.dumps(pg.evaluate(JS,a)))
        b.close()
