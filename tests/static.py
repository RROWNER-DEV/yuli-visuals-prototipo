"""Dependency-free checks for local asset references, anchors, and form safety."""
from html.parser import HTMLParser
from pathlib import Path
from collections import Counter
from urllib.parse import urlparse
import json, os

ROOT = Path(__file__).resolve().parents[1]
class Page(HTMLParser):
    def __init__(self): super().__init__(); self.ids=[]; self.refs=[]; self.anchors=[]; self.scripts=[]; self.forms=[]
    def handle_starttag(self, tag, attrs):
        a=dict(attrs)
        if 'id' in a: self.ids.append(a['id'])
        for k in ('src','href','poster'):
            v=a.get(k,'')
            if v.startswith('#'): self.anchors.append(v[1:])
            elif v and not urlparse(v).scheme and not v.startswith('//'): self.refs.append(v)
        assert not any(k.startswith('on') or k=='style' for k in a), (tag,a)
        if tag=='script': assert 'src' in a
        if tag=='img': assert 'alt' in a
        if tag=='video': assert a.get('preload')=='none' and 'controls' in a and a.get('aria-label')
        if tag=='form': self.forms.append(a)
        if tag=='a' and a.get('target')=='_blank': assert 'noopener' in a.get('rel','').split()
parser=Page(); code=(ROOT/'index.html').read_text(); parser.feed(code)
assert len(set(parser.ids))==len(parser.ids), Counter(parser.ids)
assert set(parser.anchors)<=set(parser.ids)
manifest=os.getenv('ASSET_MANIFEST')
known={x['path'] for x in json.loads(Path(manifest).read_text())} if manifest else set()
def exists(ref): return (ROOT/ref).is_file() or (ref.endswith('/') and (ROOT/ref/'index.html').is_file()) or ref in known
assert all(map(exists,parser.refs)), [ref for ref in parser.refs if not exists(ref)]
assert all(f.get('method')=='post' for f in parser.forms)
assert 'form-action \'none\'' in (ROOT/'_headers').read_text()
assert 'https://yulivisuals.com/' in code and 'vercel.app' not in code
assert '<section class="section" id="reservar">' in code
assert code.index('id="reservar"')<code.index('id="faq"')
print(f'PASS: {len(set(parser.refs))} local references, {len(parser.ids)} unique IDs, anchors, media attributes, CSP, canonical, form method and FAQ order')
