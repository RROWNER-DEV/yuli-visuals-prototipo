"""Public portal demonstration: responsive, no network writes, selection and delivery."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
import os, base64
ROOT=Path(__file__).resolve().parents[1]
class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*a,**kw): super().__init__(*a,directory=str(ROOT),**kw)
    def log_message(self,*a): pass
server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/demo-portal/'
with sync_playwright() as p:
    for engine in (p.chromium,p.webkit):
        browser=engine.launch()
        for w,h in ((390,844),(1440,900)):
            page=browser.new_page(viewport={'width':w,'height':h})
            errors=[];writes=[]
            page.on('pageerror',lambda e: errors.append(str(e)))
            page.on('request',lambda r: writes.append(r.url) if r.method not in ('GET','HEAD') else None)
            # Local scratch checkout omits binary assets; CI uses actual repository photos.
            if os.environ.get('PORTAL_FIXTURE_IMAGES')=='1':
                page.route('**/assets/photos/*',lambda r:r.fulfill(status=200,content_type='image/png',body=base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aZ9kAAAAASUVORK5CYII=')))
            page.goto(url)
            page.locator('canvas[data-rendered=true]').nth(4).wait_for()
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            assert page.locator('a[download]').count()==0
            page.get_by_role('button',name='Ampliar Foto 01').click()
            page.get_by_role('dialog').get_by_role('button',name='Elegir Foto 01').click()
            page.get_by_role('button',name='Cerrar',exact=True).click()
            for n in (2,3,4): page.get_by_role('button',name=f'Elegir Foto {n:02}').click()
            assert page.get_by_text('3 / 3 seleccionadas').is_visible()
            assert page.get_by_text('Puedes seleccionar hasta 3 fotografías.').is_visible()
            page.get_by_role('button',name='Seleccionadas',exact=True).click()
            assert page.locator('.photo-card').count()==3
            page.get_by_role('button',name='Confirmar selección').click()
            page.get_by_text('✓ Selección confirmada. No es necesario volver a enviarla.').wait_for()
            assert page.locator('a[download]').count()==0
            page.get_by_role('button',name='Simular entrega final').click()
            page.get_by_role('link',name='Descargar Foto 01').wait_for()
            assert page.locator('a[download]').count()==3 and page.locator('canvas').count()==0
            page.get_by_role('button',name='Reiniciar selección').click()
            page.get_by_text('0 / 3 seleccionadas').wait_for()
            assert not errors and not writes,(errors,writes)
            page.close()
        browser.close()
server.shutdown()
print('PASS: portal demo, mobile and desktop, Chromium and WebKit, isolated selection and delivery')
