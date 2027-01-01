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
        assert page.locator('#about h2').inner_text()=='Hi, I’m Yuli'
        page.locator('#themeBtn').click()
        assert page.locator('html').get_attribute('data-theme')=='dark'
        # Filters, expanded images and package handoff work in both languages.
        page.locator('[data-filter=weddings]').click()
        assert page.locator('#publicGallery .gallery-item:visible').count()==2
        page.locator('#publicGallery .gallery-item:visible .gallery-link').first.click()
        assert page.locator('#photoDialog').is_visible()
        first=page.locator('#dialogPhoto').get_attribute('src')
        page.locator('#photoNext').click()
        assert first!=page.locator('#dialogPhoto').get_attribute('src')
        page.keyboard.press('Escape')
        assert not page.locator('#photoDialog').is_visible()
        page.locator('[data-filter=all]').click()
        assert page.locator('#publicGallery .gallery-item:visible').count()==14
        assert page.locator('#marqueeToggle').get_attribute('aria-pressed')=='true'
        before=page.locator('#recentPhotos').evaluate('(el)=>-new DOMMatrixReadOnly(getComputedStyle(el.querySelector(".cinta-track")).transform).m41')
        page.locator('[data-scroll="1"]').click()
        assert page.locator('#recentPhotos').evaluate('(el)=>-new DOMMatrixReadOnly(getComputedStyle(el.querySelector(".cinta-track")).transform).m41')!=before
        page.locator('[data-package-type=personal]').first.click()
        assert page.locator('#selectedPackage').is_visible()
        assert page.locator('#bk-type').input_value()=='personal'
        page.locator('#bk-name').fill('Test')
        page.locator('#bookingForm button[type=submit]').click()
        assert 'Mini Session' in page.locator('#bookingText').input_value()
        page.locator('#bk-type').select_option(index=1)
        assert not page.locator('#selectedPackage').is_visible()
        page.locator('#bk-date').fill('2027-06-15')
        page.locator('#bk-msg').fill('Test idea')
        page.locator('#bookingForm button[type=submit]').click()
        assert page.locator('#bookingResult').is_visible()
        assert 'Wedding' in page.locator('#bookingText').input_value()
        assert 'June 15, 2027' in page.locator('#bookingText').input_value()
        page.locator('[data-lang-btn=es]').click()
        assert 'Boda' in page.locator('#bookingText').input_value()
        assert page.locator('#about h2').inner_text()=='Hola, soy Yuli'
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
    # Motion-enabled context: measurable slow movement, drag and explicit pause.
    ctx=browser.new_context(viewport={'width':1280,'height':950},locale='en-US',reduced_motion='no-preference')
    page=ctx.new_page()
    page.route('https://fonts.googleapis.com/**',lambda r:r.fulfill(status=200,content_type='text/css',body=''))
    if mock: page.route('**/assets/**',lambda r:r.fulfill(status=200,content_type='image/png',body=png) if not r.request.url.endswith('.mp4') else r.abort())
    page.goto(url,wait_until='domcontentloaded')
    rail=page.locator('#recentPhotos')
    rail.scroll_into_view_if_needed()
    page.mouse.move(5,5)
    page.wait_for_timeout(300)
    before=rail.evaluate('(el)=>-new DOMMatrixReadOnly(getComputedStyle(el.querySelector(".cinta-track")).transform).m41')
    page.wait_for_timeout(900)
    after=rail.evaluate('(el)=>-new DOMMatrixReadOnly(getComputedStyle(el.querySelector(".cinta-track")).transform).m41')
    assert after!=before, (before,after)
    page.locator('#marqueeToggle').click()
    before=rail.evaluate('(el)=>-new DOMMatrixReadOnly(getComputedStyle(el.querySelector(".cinta-track")).transform).m41')
    page.wait_for_timeout(400)
    assert abs(rail.evaluate('(el)=>-new DOMMatrixReadOnly(getComputedStyle(el.querySelector(".cinta-track")).transform).m41')-before)<=1
    rail.scroll_into_view_if_needed()
    box=rail.bounding_box()
    page.mouse.move(box['x']+box['width']*.7,box['y']+box['height']*.5)
    page.mouse.down()
    page.mouse.move(box['x']+box['width']*.4,box['y']+box['height']*.5,steps=8)
    page.mouse.up()
    assert rail.evaluate('(el)=>-new DOMMatrixReadOnly(getComputedStyle(el.querySelector(".cinta-track")).transform).m41')!=before
    print('PASS infinite marquee: automatic movement, explicit pause, mouse drag')
    ctx.close()
    # Fast touch swipes cross the loop repeatedly in both directions.
    ctx=browser.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,
                            locale='en-US',reduced_motion='no-preference')
    page=ctx.new_page()
    page.route('https://fonts.googleapis.com/**',lambda r:r.fulfill(status=200,content_type='text/css',body=''))
    if mock: page.route('**/assets/**',lambda r:r.fulfill(status=200,content_type='image/png',body=png) if not r.request.url.endswith('.mp4') else r.abort())
    page.goto(url,wait_until='domcontentloaded')
    rail=page.locator('#recentPhotos')
    rail.scroll_into_view_if_needed()
    page.locator('#marqueeToggle').click()
    rail.scroll_into_view_if_needed()
    page.wait_for_function("[...document.querySelectorAll('#recentPhotos img')].every(i=>i.complete&&i.naturalWidth>0)")
    session=ctx.new_cdp_session(page)
    box=rail.bounding_box()
    y=box['y']+box['height']/2
    for direction in [1]*9+[-1]*9:
        start_x=box['x']+box['width']*(.85 if direction==1 else .15)
        end_x=box['x']+box['width']*(.15 if direction==1 else .85)
        before=rail.evaluate('(el)=>-new DOMMatrixReadOnly(getComputedStyle(el.querySelector(".cinta-track")).transform).m41')
        session.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':start_x,'y':y}]})
        for step in range(1,7):
            x=start_x+(end_x-start_x)*step/6
            session.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x,'y':y}]})
            page.wait_for_timeout(15)
        held=rail.evaluate('(el)=>-new DOMMatrixReadOnly(getComputedStyle(el.querySelector(".cinta-track")).transform).m41')
        cycle=rail.evaluate("(el)=>{const i=el.querySelectorAll('img');return i[8].offsetLeft-i[0].offsetLeft}")
        displacement=(held-before+cycle/2)%cycle-cycle/2
        expected=start_x-end_x
        assert abs(displacement-expected)<10,(displacement,expected,direction)
        session.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
        page.wait_for_timeout(60)
        state=rail.evaluate("""el => {
          const imgs=[...el.querySelectorAll('img')], b=el.getBoundingClientRect();
          const visible=imgs.filter(i=>{const r=i.getBoundingClientRect();return r.right>b.left&&r.left<b.right});
          const cycle=imgs[8].offsetLeft-imgs[0].offsetLeft;
          return {position:-new DOMMatrixReadOnly(getComputedStyle(el.querySelector(".cinta-track")).transform).m41,cycle,visible:visible.length,loaded:visible.every(i=>i.complete&&i.naturalWidth>0)};
        }""")
        assert state['position']!=before, state
        assert state['cycle']*.5-2<=state['position']<=state['cycle']*1.5+2 and state['visible']>=1, state
        assert state['loaded'], state
    print('PASS fast touch swipes: repeated wrap in both directions with visible loaded photos')
    ctx.close()
    ctx=browser.new_context(java_script_enabled=False)
    page=ctx.new_page()
    page.route('https://fonts.googleapis.com/**',lambda r:r.fulfill(status=200,content_type='text/css',body=''))
    if mock: page.route('**/assets/**',lambda r:r.abort())
    page.goto(url,wait_until='domcontentloaded')
    assert page.locator('#bookingForm button[type=submit]').is_disabled()
    assert page.locator('.booking-alternatives a[href="https://ig.me/m/yulivisuals"]').is_visible()
    print('PASS no JavaScript: direct DM link available, no form submission')
    browser.close()
server.shutdown()
