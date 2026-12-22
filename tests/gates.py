"""How ridable are shrine runs? A follower with human-ish reaction lag steers by the lanterns; another just rides."""
import sys; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from test import *
JS='''([lag,follow])=>{const g=game,G=g.G,r={runs:0,full:0,shrine:0,gates:0,of:0,lan:0};let seen=null;const q=[];
 for(let t=0;t<6;t++){g.begin();G.bot=()=>{const S=G.S,I=G.I;I.x=I.y=0;I.jump=false;S.safe=1;S.atkT=9;let goal=follow?g.runTarget(18):null;if(goal==null)goal=.4+.4*Math.sin(S.time*1.3);const e=(goal-S.phi)*26;const want=Math.atan2(e,20);const d=want-S.th;q.push(Math.abs(d)<.12?0:d>0?-1:1);I.x=q.length>lag?q.shift():0};
  for(let i=0;i<60*40&&G.mode==='play';i++){const S=G.S,b=S.run;g.step(1/60);if(b&&!S.run){r.runs++;r.gates+=b.passed;r.of+=b.line.length;r.lan+=b.got;if(b.passed===b.line.length)r.full++;if(b.passed>=b.line.length-1)r.shrine++}}}
 return r}'''
if __name__=='__main__':
  with sync_playwright() as p:
    b,pg=open_page(p,300,200)
    for lag,f in [(8,True),(14,True),(20,True),(12,False)]: r=pg.evaluate(JS,[lag,f]); print('lag %3d ms'%(lag*1000/60),'follows' if f else 'ignores',r,'gates hit %d%%'%(100*r['gates']/max(1,r['of'])))
    b.close()
