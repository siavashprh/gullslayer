"""Walks every menu route with the live loop and real key presses."""
import sys; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from test import *
if __name__=='__main__':
  with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']); pg=b.new_page(viewport={'width':420,'height':420}); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.route('**/npm/three@**',cdn); pg.route('**/fonts.g*/**',lambda r:r.abort()); pg.goto(f'http://127.0.0.1:{port}/'); pg.wait_for_function('window.game')
    st=lambda: pg.evaluate("[game.G.mode,!document.querySelector('#menu').hidden,[...document.querySelectorAll('[data-page]')].find(e=>!e.hidden).dataset.page,document.activeElement.textContent.trim().slice(0,20)]")
    def key(k,want,n=1):
        for _ in range(n): pg.keyboard.press(k); pg.wait_for_timeout(250)
        s=st(); ok=all(w in s for w in want); print('ok ' if ok else 'BAD',k,s); 
        if not ok: errs.append(k)
    q=lambda js: pg.evaluate(js)
    key('ArrowDown',['title']); key('ArrowDown',['title','How to play']); key('Enter',['how']); key('Escape',['home','How to play']); key('ArrowDown',['Wardrobe']); key('Enter',['wardrobe']); key('ArrowRight',['wardrobe']); key('Escape',['home','Wardrobe'])
    key('ArrowDown',['Album']); key('Enter',['album']); key('Escape',['home','Album']); key('ArrowDown',['Settings'],2); key('Enter',['settings','Sound']); key('Enter',['sound']); pg.keyboard.press('ArrowLeft'); assert q("+document.querySelector('#r-volume').value")==75
    pg.click('[data-page=sound] [data-mute=music]'); assert q("document.querySelector('#r-musicv').textContent")=='Muted'; pg.keyboard.press('m'); assert q("[...document.querySelectorAll('[data-mute=volume]')].every(b=>b.getAttribute('aria-pressed')==='true')"); pg.keyboard.press('m'); pg.keyboard.press('ArrowDown')
    key('Escape',['settings','Sound']); pg.click('[data-go=controls]'); pg.click('[data-bind=slash]'); pg.keyboard.press('k'); pg.wait_for_timeout(100); assert q("[...document.querySelectorAll('[data-bind] b')].map(b=>b.textContent).join()")=='A,D,W,S,Space,K,J,L,P,M'
    key('Escape',['settings']); pg.click('#defaults'); assert q("document.querySelector('[data-bind=slash] b').textContent")=='J'
    key('Escape',['home','Settings']); key('ArrowUp',['Paddle out'],6); key('Enter',['play']); pg.wait_for_timeout(1500)
    key('Escape',['paused','home','Keep riding']); key('Escape',['play']); key('Escape',['paused']); key('ArrowUp',['Main menu']); key('Enter',['paused','Leave this run?']); key('Enter',['title','Paddle out'])
    key('Enter',['play']); pg.evaluate("game.G.S.over='drown';game.G.S.mode='wipe';game.G.S.wipeT=2"); pg.wait_for_timeout(900); print(st()[0]); key('Escape',['title'])
    b.close(); print('errors',errs); sys.exit(bool(errs))
