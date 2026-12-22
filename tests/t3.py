import test
from test import *
with sync_playwright() as p:
    b,pg=open_page(p,390,780,has_touch=True,is_mobile=True)
    pg.evaluate("()=>{const g=game;while(g.S.time<3.2)g.step(1/60);g.render()}"); pg.screenshot(path='s_m1.jpg',type='jpeg')
    pg.evaluate("()=>{game.begin();document.body.classList.add('touch')}")
    # human-style input driven through key state, no bot: hold left + space, release near lip, slash on target, let go to land
    r=pg.evaluate('''()=>{const g=game,k=(t,c)=>dispatchEvent(new KeyboardEvent(t,{code:c}));let a=0,w=0,wp=0,j=0,m='',L=0;const hold={};const set=(c,on)=>{if(!!hold[c]!==on){hold[c]=on;k(on?'keydown':'keyup',c)}};
      let shot=0;for(let i=0;i<60*400&&g.mode==='play';i++){const S=g.S;L+=1/60;if(S.mode==='wave'){const up=L>4;set('ArrowLeft',up);set('Space',up&&S.phi<1.15);set('KeyJ',false)}else{set('ArrowLeft',false);set('Space',false);set('KeyJ',i%20<4&&!!S.target)}
      g.step(1/60);if(S.mode!==m){if(S.mode==='air')j++;if(S.mode==='wipe')wp++;m=S.mode;L=0}if(m==='air')a+=S.dt;else w+=S.dt}
      const S=g.S;return {mode:g.mode,t:S.time,air:a,wave:w,jumps:j,wipes:wp,score:S.score,stats:S.stats,hp:S.bossHP}}'''); print(r)
    pg.evaluate("()=>{game.begin();game.bot=true;const g=game;while(!(g.S.time>14&&g.S.mode==='air'&&g.S.target))g.step(1/60);g.hud();g.render()}"); pg.wait_for_timeout(300); pg.screenshot(path='s_m2.jpg',type='jpeg'); b.close()
    # live loop
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']); pg=b.new_page(viewport={'width':320,'height':200})
    pg.on('pageerror',lambda e:print('ERR',e)); pg.route('**/npm/three@**',cdn); pg.route('**/fonts.g*/**',lambda r:r.abort()); pg.goto(f'http://127.0.0.1:{port}/'); pg.wait_for_function('window.game')
    pg.evaluate("document.querySelector('#go').click()"); pg.keyboard.down('ArrowLeft'); pg.keyboard.down('Space'); pg.wait_for_timeout(9000)
    print('live',pg.evaluate('[game.mode,game.S.time,game.S.mode,game.S.done]')); pg.keyboard.press('Escape'); print(pg.evaluate('game.mode')); pg.click('#resume'); print(pg.evaluate('game.mode')); b.close()
