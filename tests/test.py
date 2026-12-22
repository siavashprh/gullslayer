import sys, json, http.server, threading, functools, os
from playwright.sync_api import sync_playwright
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory='site')); port=srv.server_port
threading.Thread(target=srv.serve_forever,daemon=True).start()
def cdn(r):
    n=r.request.url.split('/build/')[-1]
    r.fulfill(path='node_modules/three/build/'+n,content_type='text/javascript')
def open_page(p,w=960,h=540,**k):
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_context(viewport={'width':w,'height':h},**k).new_page()
    pg.on('console',lambda m: print('LOG',m.type,m.text[:600]) if m.type in('error','warning') and 'GPU stall' not in m.text and 'ERR_' not in m.text and 'nominal' not in m.text else None)
    pg.on('pageerror',lambda e: print('ERR',str(e)[:600]))
    pg.route('**/npm/three@**',cdn); pg.route('**/fonts.g*/**',lambda r:r.abort())
    pg.add_init_script('window.__TEST=1'); pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function('window.game',timeout=60000)
    return b,pg
SIM='''(n)=>{const g=game;for(let i=0;i<n;i++)g.step(1/60);}'''
