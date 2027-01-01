"""Run from repository root: python tests/smoke.py (Playwright + Chromium).
Set MOCK_MEDIA=1 only for a partial checkout; full checkout tests actual assets.
"""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
import os, base64, shutil

ROOT = Path(__file__).resolve().parents[1]
class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kwargs): super().__init__(*args,directory=str(ROOT),**kwargs)
    def end_headers(self):
        for line in (ROOT/'_headers').read_text().splitlines():
            if line.startswith('  '):
                key,val=line.strip().split(': ',1); self.send_header(key,val)
        super().end_headers()
    def log_message(self,*args): pass

server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/'
mock=os.getenv('MOCK_MEDIA')=='1'
png=base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j4n0AAAAASUVORK5CYII=')
with sync_playwright() as p:
    executable=os.getenv('CHROMIUM_EXECUTABLE')
    browser=p.chromium.launch(executable_path=executable,headless=True,args=['--no-sandbox'])
    for width,height in [(320,750),(390,844),(768,1024),(1440,900)]:
        ctx=browser.new_context(viewport={'width':width,'height':height},locale='es-US',reduced_motion='reduce')
        page=ctx.new_page(); errors=[]
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.on('console',lambda m: errors.append(m.text) if m.type=='error' and 'Content Security Policy' in m.text else None)
        page.route('https://fonts.googleapis.com/**',lambda r:r.fulfill(status=200,content_type='text/css',body=''))
        if mock:
            page.route('**/assets/**',lambda r:r.fulfill(status=200,content_type='image/png',body=png) if not r.request.url.endswith('.mp4') else r.abort())
        page.goto(url,wait_until='domcontentloaded')
        page.locator('.enhanced').wait_for()
        assert page.title().startswith('Yuli Visuals | Fotografía')
        assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth'), f'overflow {width}'
        if width<=980:
            page.locator('#menuBtn').click()
            assert page.locator('#mainNav').is_visible()
            page.keyboard.press('Escape')
            assert not page.locator('#mainNav').is_visible()
        else: assert page.locator('#mainNav').is_visible()
        page.locator('[data-lang-btn=en]').click()
        assert page.locator('html').get_attribute('lang')=='en'
        assert 'Photography' in page.title()
        page.locator('#themeBtn').click()
        assert page.locator('html').get_attribute('data-theme')=='dark'
        page.locator('#bk-name').fill('Test')
        page.locator('#bk-type').select_option(index=1)
        page.locator('#bk-date').fill('2027-06-15')
        page.locator('#bk-msg').fill('Test idea')
        page.locator('#bookingForm button[type=submit]').click()
        assert page.locator('#bookingResult').is_visible()
        assert 'Wedding' in page.locator('#bookingText').input_value()
        assert 'June 15, 2027' in page.locator('#bookingText').input_value()
        page.locator('[data-lang-btn=es]').click()
        assert 'Boda' in page.locator('#bookingText').input_value()
        assert '15 de junio' in page.locator('#bookingText').input_value()
        page.locator('#copyBtn').click()
        page.locator('#copyStatus').wait_for()
        assert page.locator('#copyStatus').inner_text() in ('¡Copiado!','No se pudo copiar automáticamente. Selecciona y copia el mensaje manualmente.')
        page.locator('#faq summary').first.click()
        assert page.locator('#faq details').first.get_attribute('open') is not None
        page.reload(wait_until='domcontentloaded')
        page.locator('.enhanced').wait_for()
        assert page.locator('html').get_attribute('data-theme')=='dark'
        assert page.locator('html').get_attribute('lang')=='es'
        assert not errors, errors
        print(f'PASS {width}x{height}: responsive, language, theme, booking, copy status, FAQ, no JS/CSP errors')
        ctx.close()
    ctx=browser.new_context(java_script_enabled=False)
    page=ctx.new_page()
    page.route('https://fonts.googleapis.com/**',lambda r:r.fulfill(status=200,content_type='text/css',body=''))
    if mock: page.route('**/assets/**',lambda r:r.abort())
    page.goto(url,wait_until='domcontentloaded')
    assert page.locator('#bookingForm button[type=submit]').is_disabled()
    assert page.locator('a[href="https://ig.me/m/yulivisuals"]').first.is_visible()
    print('PASS no JavaScript: direct DM link available, no form submission')
    browser.close()
server.shutdown()
