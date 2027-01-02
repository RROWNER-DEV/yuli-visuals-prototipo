import {mountPortal} from './client-portal.mjs';
const token=location.hash.slice(1);history.replaceState(null,'',location.pathname);
let exchanged=false;
async function api(path,method='GET',data){const res=await fetch('/api/'+path,{method,credentials:'same-origin',cache:'no-store',headers:method==='GET'?{}:{'Content-Type':'application/json'},body:data===undefined?undefined:JSON.stringify(data)});if(!res.ok)throw Error('gallery_unavailable');return res.json();}
const provider={async load(){if(token&&!exchanged){await api('exchange','POST',{token});exchanged=true;}return api('gallery');},async submit(ids){await api('selection','POST',{ids});return api('gallery');},media(p,final){const img=new Image();img.src='/api/photos/'+p.id+'/'+(final?'final':'preview');img.alt=p.name;img.loading='lazy';return img;},download:p=>'/api/photos/'+p.id+'/download'};
mountPortal(document.getElementById('portal'),provider);
