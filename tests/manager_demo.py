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
            assert page.locator('#trainingDialog').is_visible()
            assert '1 DE 8' in page.locator('#trainingStep').inner_text()
            assert page.locator('#trainingNext').is_disabled()
            page.get_by_role('button',name='+ Nueva galería',exact=True).last.click()
            assert '2 DE 8' in page.locator('#trainingStep').inner_text()
            page.locator('#trainingPrev').click()
            assert '1 DE 8' in page.locator('#trainingStep').inner_text()
            page.get_by_role('button',name='Cerrar práctica').click()
            page.reload(wait_until='domcontentloaded')
            page.locator('#trainingDialog').wait_for()
            assert '1 DE 8' in page.locator('#trainingStep').inner_text()
            training=page.locator('#trainingWorkspace')
            training.get_by_role('button',name='+ Nueva galería').click()
            training.get_by_label('Nombre de ejemplo').select_option('Editorial de ejemplo')
            training.get_by_label('Tipo de sesión').select_option('Negocios')
            training.get_by_label('Caducidad del acceso de ejemplo').select_option('60 días')
            training.get_by_role('button',name='Guardar galería de práctica').click()
            training.get_by_role('button',name='Añadir 3 fotos de ejemplo').click()
            training.get_by_role('button',name='Fotos añadidas').wait_for()
            assert training.locator('.training-photo img').count()==3
            page.locator('#trainingNext').click()
            training.locator('canvas[data-rendered=true]').nth(2).wait_for()
            assert training.locator('canvas').count()==3
            training.get_by_role('button',name='Preparar enlace de práctica').click()
            training.get_by_role('button',name='Abrir vista como cliente').click()
            assert training.get_by_role('button',name='Confirmar selección de ejemplo').is_disabled()
            training.get_by_role('button',name='Seleccionar foto 1').click()
            training.get_by_role('button',name='Seleccionar foto 3').click()
            training.get_by_role('button',name='Confirmar selección de ejemplo').click()
            assert 'Selección recibida' in training.inner_text()
            training.get_by_role('button',name='Autorizar entrega de práctica').click()
            assert training.locator('img').count()==2
            assert training.locator('canvas').count()==0
            training.get_by_role('button',name='Simular descarga de fotos').click()
            page.locator('#trainingNext').click()
            training.get_by_label('Buscar por nombre').fill('Editorial')
            training.get_by_role('button',name='Archivar ejemplo').click()
            assert 'Archivada' in training.inner_text()
            training.get_by_role('button',name='Restaurar ejemplo').click()
            assert not page.locator('#trainingNext').is_disabled()
            page.locator('#trainingHide').check()
            page.locator('#trainingNext').click()
            assert not page.locator('#trainingDialog').is_visible()
            assert page.locator('.gallery-card').count()==4, 'Training must not change example galleries'
            assert page.locator('#countDelivered').inner_text()=='1'
            page.reload(wait_until='domcontentloaded')
            assert not page.locator('#trainingDialog').is_visible(), 'Training opt-out should persist'
            page.locator('#openTour').click()
            assert page.locator('#trainingDialog').is_visible()
            assert page.locator('#trainingHide').is_checked()
            page.locator('#trainingHide').uncheck()
            page.keyboard.press('Escape')
            assert not page.locator('#trainingDialog').is_visible()
            page.reload(wait_until='domcontentloaded')
            page.locator('#trainingDialog').wait_for()
            assert '1 DE 8' in page.locator('#trainingStep').inner_text()
            page.locator('#trainingHide').check()
            page.get_by_role('button',name='Cerrar práctica').click()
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
            print(f'PASS Manager demo {engine.name} {width}: interactive training, isolation and preference, watermarked bitmap preview, gallery lifecycle, search, create, reset, no network writes, responsive')
            page.close()
        browser.close()
server.shutdown()

