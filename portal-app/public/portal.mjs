import {mountPortal} from './client-portal.mjs';
const token=location.hash.slice(1),changing=new URLSearchParams(location.search).has('change');history.replaceState(null,'',location.pathname);
const valid=t=>/^[a-f0-9]{64}$/.test(t);
const root=document.getElementById('portal');
const change=document.getElementById('changeGallery');
let gallery=null;
async function api(path,method='GET',data){const res=await fetch('/api/'+path,{method,credentials:'same-origin',cache:'no-store',headers:method==='GET'?{}:{'Content-Type':'application/json'},body:data===undefined?undefined:JSON.stringify(data)});if(!res.ok)throw Error('gallery_unavailable');return res.json();}
function entry(message=''){
 change.hidden=true;root.replaceChildren();
 const section=document.createElement('section');section.className='access-card';
 const h=document.createElement('h1');h.textContent='Mis fotografías';
 const p=document.createElement('p');p.textContent='Introduce el código privado que te compartió Yuli o abre directamente su enlace.';
 const form=document.createElement('form'),label=document.createElement('label'),input=document.createElement('input'),button=document.createElement('button'),status=document.createElement('p');
 label.textContent='Código de tu galería';input.type='password';input.required=true;input.autocomplete='off';input.autocapitalize='none';input.spellcheck=false;input.maxLength=64;input.name='code';label.append(input);
 button.type='submit';button.className='button primary';button.textContent='Acceder a mi galería';status.setAttribute('role','status');status.textContent=message;form.append(label,button,status);
 form.onsubmit=async e=>{e.preventDefault();const value=input.value.trim().toLowerCase();if(!valid(value)){status.textContent='Comprueba el código privado que te compartió Yuli.';return;}button.disabled=true;try{await exchange(value);input.value='';open();}catch{status.textContent='No encontramos una galería disponible con ese código.';button.disabled=false;}};
 section.append(h,p,form);root.append(section);
}
async function exchange(t){await api('exchange','POST',{token:t});gallery=await api('gallery');}
function open(){const provider={async load(){if(gallery){const g=gallery;gallery=null;return g;}return api('gallery');},async submit(ids){await api('selection','POST',{ids});return api('gallery');},media(p,final){const img=new Image();img.src='/api/photos/'+p.id+'/'+(final?'final':'preview');img.alt=p.name;img.loading='lazy';return img;},download:p=>'/api/photos/'+p.id+'/download'};
 change.hidden=false;mountPortal(root,provider);}
change.onclick=()=>location.assign('/?change=1');
try{if(token){if(!valid(token))throw Error();await exchange(token);open();}else if(changing){entry();}else{gallery=await api('gallery');open();}}catch{entry(token?'El enlace no está disponible. Solicita uno nuevo a Yuli.':'');}
