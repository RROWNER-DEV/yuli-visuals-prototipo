"""Exercise the actual Manager UI with fictional responses, not live credentials or data."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]/'manager-app'/'public'
class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*a,**kw): super().__init__(*a,directory=str(ROOT),**kw)
    def log_message(self,*a): pass
server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
Thread(target=server.serve_forever,daemon=True).start()
g='11111111-1111-4111-8111-111111111111'
job='22222222-2222-4222-8222-222222222222'
note='33333333-3333-4333-8333-333333333333'
with sync_playwright() as p:
    for engine in (p.chromium,p.webkit):
        browser=engine.launch()
        for width in (390,1440):
            page=browser.new_page(viewport={'width':width,'height':844})
            state={'read':False,'recovered':False,'writes':[]}
            gallery={'id':g,'title':'Sesión de prueba','session_type':'Personal','state':'draft','revision':1,'expires_at':None}
            def mock(route):
                req=route.request;path=req.url.split('/api/',1)[1]
                if req.method!='GET': state['writes'].append((req.method,path))
                if path=='session': data={'authenticated':True,'hide_tour':True,'features':{'photos':True,'processing':'device','client_portal':True,'notifications':True}}
                elif path=='storage': data={'enabled':True,'connected':True,'uploads':True,'provider':'google','canReconnect':True}
                elif path=='galleries': data={'galleries':[gallery]}
                elif path=='notifications':
                    data={'unread':int(not state['read']),'notifications':[{'id':note,'title':gallery['title'],'gallery_id':g,'kind':'selection_submitted','created_at':1800000000,'read_at':1800000000 if state['read'] else None}]}
                elif path=='notifications/'+note:
                    assert req.method=='PATCH' and req.post_data_json=={'read':True};state['read']=True;data={'ok':True}
                elif path=='galleries/'+g+'/photos':
                    if req.method=='PATCH':
                        assert req.headers['x-upload-id']==job;state['recovered']=True;data={'id':job,'status':'complete'}
                    else: data={'photos':[{'id':job,'position':0}] if state['recovered'] else [],'jobs':[{'id':job,'status':'complete' if state['recovered'] else 'pending','lease_until':0,'recoverable':True}],'other_pending_gallery':None}
                else: raise AssertionError(path)
                route.fulfill(status=200,json=data)
            page.route('**/api/**',mock)
            page.goto(f'http://127.0.0.1:{server.server_port}/')
            page.get_by_role('button',name='Marcar como leída').click()
            page.get_by_text('Leída',exact=True).wait_for()
            page.get_by_role('button',name='Gestionar fotos').click()
            page.get_by_role('heading',name='Recuperar carga').wait_for()
            assert not page.get_by_role('button',name='Subir fotografías').is_visible()
            page.get_by_role('button',name='Comprobar carga existente').click()
            page.get_by_text('Fotografía recuperada.',exact=True).wait_for()
            page.get_by_text('En preparación · 1 fotografías',exact=True).wait_for()
            assert page.get_by_role('button',name='Subir fotografías').is_visible()
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            assert state['writes']==[('PATCH','notifications/'+note),('PATCH','galleries/'+g+'/photos')]
            page.close()
        browser.close()
server.shutdown()
print('PASS private Manager UI: fictional data, notifications and interrupted-upload recovery, Chromium and WebKit')
