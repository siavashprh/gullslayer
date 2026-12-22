from test import *
# full bot run (logic only), then stills at chosen moments
with sync_playwright() as p:
    b,pg=open_page(p)
    r=pg.evaluate('''()=>{const g=game;g.begin();g.bot=true;let out=[],m='',t0=0,air=0,wave=0,wipes=0,jumps=[],real=0;
      for(let i=0;i<60*330&&g.mode==='play';i++){g.step(1/60);real+=1/60;const S=g.S;if(S.mode!==m){if(S.mode==='wipe'){wipes++;out.push('wipe@'+S.time.toFixed(0)+(S.band.z?'gust':''))}if(m==='air')jumps.push([+(S.time-t0).toFixed(1),Math.round(S.airTop)]);t0=S.time;m=S.mode}
        if(m==='air')air+=S.dt;else wave+=S.dt;if(!isFinite(S.pos.x+S.pos.y+S.v))return 'NaN@'+S.time}
      const S=g.S;return {mode:g.mode,time:S.time,real,air,wave,wipes,out,jumps,score:S.score,stats:S.stats,bossHP:S.bossHP}}''')
    print(json.dumps(r))
    pg.evaluate('()=>{document.querySelector("#over").hidden=true;game.begin();game.bot=true}')
    want=sys.argv[1:] or ['2','4.5','6','8','60','64','100','104']
    for w in want:
        pg.evaluate('''(t)=>{const g=game;while(g.S.time<t&&g.mode==='play')g.step(1/60);g.hud();g.render()}''',float(w))
        pg.screenshot(path=f'/home/claude/surf/s_{w}.jpg',type='jpeg',quality=80); print(w,pg.evaluate('game.S.mode+" phi"+game.S.phi.toFixed(2)+" y"+game.S.pos.y.toFixed(0)'))
    b.close()
