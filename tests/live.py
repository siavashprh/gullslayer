import sys; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from test import *
with sync_playwright() as p:
    b,pg=open_page(p,390,780,has_touch=True,is_mobile=True); pg.evaluate("()=>{const g=game;while(g.G.S.time<3)g.step(1/60);g.render()}"); pg.screenshot(path='s_m1.jpg',type='jpeg')
    pg.evaluate("()=>{game.begin();document.body.classList.add('touch');game.G.bot=game.makeBot(1,0);const g=game;while(!(g.threats().some(h=>h.left<.6)&&g.G.S.mode==='wave'))g.step(1/60);g.hud();g.render()}"); pg.wait_for_timeout(2600); pg.screenshot(path='s_m2.jpg',type='jpeg'); b.close()
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']); pg=b.new_page(viewport={'width':300,'height':180})
    pg.on('pageerror',lambda e:print('ERR',e)); pg.route('**/npm/three@**',cdn); pg.route('**/fonts.g*/**',lambda r:r.abort()); pg.goto(f'http://127.0.0.1:{port}/'); pg.wait_for_function('window.game')
    pg.evaluate("document.querySelector('#go').click()"); pg.keyboard.down('ArrowLeft'); pg.keyboard.down('Space'); pg.wait_for_timeout(9000)
    print('live',pg.evaluate('[game.G.mode,game.G.S.time,game.G.S.mode,game.G.S.seen]')); pg.keyboard.press('k'); pg.wait_for_timeout(700); print('parry pressed',pg.evaluate('game.G.S.parryAge<9')); pg.keyboard.press('Escape'); print(pg.evaluate('game.G.mode')); pg.evaluate("document.querySelector('#resume').click()"); print(pg.evaluate('game.G.mode')); b.close()
