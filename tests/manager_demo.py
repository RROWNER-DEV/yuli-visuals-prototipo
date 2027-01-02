"""Checks the public demonstration: no backend, gallery flow, responsive layout."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kwargs): super().__init__(*args,directory=str(ROOT),**kwargs)
    def log_message(self,*args): pass
    def end_headers(self):
        for line in (ROOT/'_headers').read_text().splitlines():
            if line.startswith('  '):
                key,val=line.strip().split(': ',1); self.send_header(key,val)
        super().end_headers()
server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/demo-manager/'
with sync_playwright() as p:
    for engine in (p.chromium,p.webkit):
        browser=engine.launch()
        for width,height in ((390,844),(1440,900)):
            page=browser.new_page(viewport={'width':width,'height':height})
            errors=[];writes=[]
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.on('console',lambda m:errors.append(m.text) if m.type=='error' and 'Content Security Policy' in m.text else None)
            page.on('request',lambda r:writes.append(r.url) if r.method not in ('GET','HEAD') else None)
            page.goto(url,wait_until='domcontentloaded')
            page.locator('.gallery-card').first.wait_for()
            assert page.locator('meta[name=robots]').get_attribute('content')=='noindex,nofollow,noarchive'
            assert page.locator('.gallery-card').count()==4
            assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
            assert page.locator('#tourDialog').is_visible()
            assert '1 DE 6' in page.locator('#tourStep').inner_text()
            page.locator('#nextTour').click()
            assert '2 DE 6' in page.locator('#tourStep').inner_text()
            assert page.locator('#newGallery').evaluate("(el)=>el.classList.contains('tour-highlight')")
            page.locator('#prevTour').click()
            assert '1 DE 6' in page.locator('#tourStep').inner_text()
            page.locator('#closeTour').click()
            page.reload(wait_until='domcontentloaded')
            assert page.locator('#tourDialog').is_visible(), 'Tour should repeat until opted out'
            for _ in range(5): page.locator('#nextTour').click()
            assert '6 DE 6' in page.locator('#tourStep').inner_text()
            page.locator('#hideTour').check()
            page.locator('#nextTour').click()
            assert not page.locator('#tourDialog').is_visible()
            page.reload(wait_until='domcontentloaded')
            assert not page.locator('#tourDialog').is_visible(), 'Tour opt-out should persist'
            page.locator('#openTour').click()
            assert page.locator('#tourDialog').is_visible()
            assert page.locator('#hideTour').is_checked()
            page.locator('#hideTour').uncheck()
            page.keyboard.press('Escape')
            assert not page.locator('#tourDialog').is_visible()
            page.reload(wait_until='domcontentloaded')
            assert page.locator('#tourDialog').is_visible(), 'Manual reopening can reenable the tour'
            page.locator('#hideTour').check()
            page.locator('#closeTour').click()
            page.locator('[data-view=selection]').click()
            assert page.locator('.gallery-card').count()==1
            page.locator('.gallery-card button').click()
            assert page.locator('#galleryDialog').is_visible()
            page.locator('.preview-grid canvas[data-rendered=true]').nth(2).wait_for()
            assert page.locator('.preview-grid canvas').count()==3
            assert page.locator('.preview-grid img').count()==0
            assert page.locator('.preview-grid canvas').first.evaluate("(c)=>c.width===600 && c.height===600 && c.getContext('2d').getImageData(300,300,1,1).data[3]===255")
            page.get_by_role('button',name='Registrar selección de prueba').click()
            assert 'Lista para entregar' in page.locator('#galleryDetail .status').inner_text()
            page.get_by_role('button',name='Marcar entrega de prueba').click()
            assert 'Entregada' in page.locator('#galleryDetail .status').inner_text()
            assert page.locator('.preview-grid canvas').count()==0
            assert page.locator('.preview-grid img').count()==3
            page.locator('#closeGallery').click()
            assert page.locator('#empty').is_visible()
            page.locator('#newGallery').click()
            page.locator('#sessionType').select_option('Boda')
            page.locator('#photoCount').select_option('40')
            page.get_by_role('button',name='Crear galería de prueba').click()
            assert page.locator('.gallery-card').count()==5
            page.locator('#searchGallery').fill('DEMO-105')
            assert page.locator('.gallery-card').count()==1
            assert '40 fotos' in page.locator('.gallery-card').inner_text()
            page.locator('.gallery-card button').click()
            page.get_by_role('button',name='Abrir selección de prueba').click()
            assert 'Por seleccionar' in page.locator('#galleryDetail .status').inner_text()
            page.locator('#closeGallery').click()
            page.locator('#resetDemo').click()
            assert page.locator('.gallery-card').count()==4
            assert page.locator('#countDelivered').inner_text()=='1'
            assert not errors,errors
            assert not writes,writes
            print(f'PASS Manager demo {engine.name} {width}: tour traversal and preference, watermarked bitmap preview, gallery lifecycle, search, create, reset, no network writes, responsive')
            page.close()
        browser.close()
server.shutdown()

