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
with sync_playwright() as p:
    for engine in (p.chromium,p.webkit):
        browser=engine.launch()
        for width in (390,1440):
            page=browser.new_page(viewport={'width':width,'height':844})
            writes=[]
            page.on('request',lambda r:writes.append(r.url) if r.method not in ('GET','HEAD') else None)
            page.goto(f'http://127.0.0.1:{server.server_port}/demo-storage/')
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            page.get_by_role('button',name='Simular conexión a Google Drive').click()
            assert page.get_by_text('4 / 15 GB').is_visible()
            page.locator('[data-provider=onedrive]').click()
            assert page.get_by_role('button',name='Simular conexión a OneDrive').is_disabled()
            page.locator('#files').set_input_files({'name':'demo.jpg','mimeType':'image/jpeg','buffer':b'fictional'})
            assert '1 archivos seleccionados' in page.locator('#fileSummary').inner_text()
            page.get_by_role('button',name='Quitar selección').click()
            assert 'No hay archivos' in page.locator('#fileSummary').inner_text()
            page.get_by_role("button",name="Probar con foto de ejemplo").click()
            page.locator("canvas[data-ready=true]").wait_for(timeout=20000)
            assert "No se subió ninguna fotografía" in page.locator("#processStatus").inner_text()
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            assert not writes
            page.close()
        browser.close()
server.shutdown()
print('PASS storage demo: mobile and desktop, provider selection and local import, no network writes')
