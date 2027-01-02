"""WebKit-specific regression: continuous multi-event touch drag and vertical intent.
Synthetic TouchEvents test the actual Safari-engine handlers, not a physical iPhone.
"""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kwargs): super().__init__(*args,directory=str(ROOT),**kwargs)
    def log_message(self,*args): pass

server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as p:
    browser=p.webkit.launch()
    context=browser.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,reduced_motion='reduce')
    page=context.new_page()
    page.route('https://fonts.googleapis.com/**',lambda r:r.fulfill(status=200,content_type='text/css',body=''))
    page.goto(f'http://127.0.0.1:{server.server_port}/',wait_until='domcontentloaded')
    rail=page.locator('#recentPhotos')
    rail.scroll_into_view_if_needed()
    page.wait_for_function("[...document.querySelectorAll('#recentPhotos img')].every(i=>i.complete&&i.naturalWidth>0)")
    result=rail.evaluate("""el => {
      const track=el.querySelector('.cinta-track'), imgs=[...track.children];
      const cycle=imgs[8].offsetLeft-imgs[0].offsetLeft;
      const pos=()=>-new DOMMatrixReadOnly(getComputedStyle(track).transform).m41;
      function event(type,x,y) {
        const t={identifier:1,clientX:x,clientY:y,target:imgs[8]};
        const e=new Event(type,{bubbles:true,cancelable:true});
        Object.defineProperties(e,{touches:{value:type==='touchend'?[]:[t]},changedTouches:{value:[t]}});
        imgs[8].dispatchEvent(e);
        return e.defaultPrevented;
      }
      const deltas=[];
      let allVisible=true;
      for (const sign of [...Array(9).fill(1),...Array(9).fill(-1)]) {
        const x0=sign===1?330:60, before=pos();
        event('touchstart',x0,100);
        for (let i=1;i<=9;i++) {
          const prev=pos();
          event('touchmove',x0-sign*30*i,100);
          const delta=(pos()-prev+cycle*1.5)%cycle-cycle/2;
          deltas.push({expected:sign*30,actual:delta});
        }
        event('touchend',x0-sign*270,100);
        const b=el.getBoundingClientRect();
        allVisible&&=imgs.some(i=>{const r=i.getBoundingClientRect();return r.right>b.left&&r.left<b.right&&i.complete&&i.naturalWidth>0});
      }
      const before=pos();
      event('touchstart',150,100);
      const verticalPrevented=event('touchmove',151,200);
      event('touchend',151,200);
      return {deltas,allVisible,verticalPrevented,verticalDistance:Math.abs(pos()-before),cycle};
    }""")
    assert result['allVisible'], result
    assert not result['verticalPrevented'] and result['verticalDistance']<1, result
    assert all(abs(x['actual']-x['expected'])<2 for x in result['deltas']), result
    print('PASS WebKit: 18 complete multi-event swipes, 162 measured steps, loaded images, vertical intent')
    browser.close()
server.shutdown()
