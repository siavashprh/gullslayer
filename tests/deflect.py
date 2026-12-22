"""Presses deflect at set distances from the beat and prints which ones count, on the water and in the air."""
import sys; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from test import *
JS='''(where)=>{const g=game,G=g.G,out={};for(let ms=-300;ms<=240;ms+=30){let ok=0,n=0;for(let k=0;k<6;k++){g.setDaily(false);g.progress.on=0;g.begin();const S=G.S;S.stats.deflects=9;S.stats.notes=9;S.hp=S.maxHp=99;let done=false,I=0;const ride=g.makeBot(1,1,.03);G.bot=()=>{ride();G.parryQ=0;if(where==='water')G.I.jump=false,G.I.x=0;};
 for(let i=0;i<240*60&&!done&&G.mode==='play';i++){const d0=S.stats.deflects,hp=S.hp;let L=null;if(where==='water'){if(S.time<1)S.atkT=0;const t=g.threats()[0];if(t&&S.mode==='wave')L=t.left}else{S.arm=Math.max(S.arm,3);const q=S.ph&&S.ph.notes[0];if(q){q.red=true;q.dir=null;if(!q.hold)L=(q.beat-g.beat.pos)*g.beat.spb}}
  if(L!=null&&!I&&L*1000<=-ms){const b=G.bot;G.bot=()=>{G.I.jump=false;G.I.x=0;G.slashQ=0};G.parryQ=.1;I=1}else if(I)I++;g.step(1/240);G.slashQ=0;if(S.stats.deflects>d0){ok++;n++;done=true}else if(I>140||S.hp<hp){if(I){n++;done=true}}}}
 out[ms]=ok+'/'+n}return out}'''
if __name__=='__main__':
    with sync_playwright() as p:
        b,pg=open_page(p,480,270)
        for w in ['water','air']: print(w,pg.evaluate(JS,w))
        b.close()
