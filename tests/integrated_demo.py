"""Public demo flow in one tab + real access UI on mock backend, no live accounts."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*a,**kw): super().__init__(*a,directory=str(ROOT),**kw)
    def log_message(self,*a): pass
server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
token='a'*64
with sync_playwright() as p:
    for engine in (p.chromium,p.webkit):
        browser=engine.launch()
        for width in (390,1440):
            page=browser.new_page(viewport={'width':width,'height':844})
            page.add_init_script("localStorage.setItem('yuli-lang','es');localStorage.setItem('yuli-manager-training-v2-hidden','1')")
            page.goto(base+'/demo-manager/')
            page.get_by_role('button',name='+ Nueva galería').click()
            page.locator('#projectName').fill('Prueba boda ficticia')
            page.get_by_role('button',name='Crear galería de prueba').click()
            page.locator('.gallery-card').filter(has_text='Prueba boda ficticia').get_by_role('button',name='Ver galería').click()
            page.get_by_role('button',name='Abrir selección de prueba').click()
            page.get_by_role('link',name='Ir a Mis fotografías').click()
            page.locator('#galleryCode').fill('DEMO-999')
            page.get_by_role('button',name='Acceder a mi galería').click()
            page.get_by_text('No encontramos la galería',exact=False).wait_for()
            page.locator('#galleryCode').fill('DEMO-105')
            page.get_by_role('button',name='Acceder a mi galería').click()
            page.get_by_role('heading',name='Prueba boda ficticia').wait_for()
            page.get_by_role('button',name='Elegir Foto 02').click()
            page.get_by_role('button',name='Confirmar selección').click()
            page.get_by_text('✓ Selección confirmada.',exact=False).wait_for()
            page.get_by_role('link',name='Volver al Manager').click()
            page.locator('.gallery-card').filter(has_text='Prueba boda ficticia').get_by_role('button',name='Ver galería').click()
            page.get_by_text('Selección del cliente: 1 fotos de muestra.').wait_for()
            page.get_by_role('button',name='Registrar selección de prueba').click()
            page.get_by_role('button',name='Marcar entrega de prueba').click()
            page.get_by_role('link',name='Abrir como cliente').click()
            page.get_by_role('link',name='Descargar Foto 02').wait_for()
            assert page.locator('a[download]').count()==1
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            page.close()
        browser.close()
server.shutdown()
print('PASS: linked sample Manager and client portal, code validation, selection and delivery, Chromium/WebKit')
