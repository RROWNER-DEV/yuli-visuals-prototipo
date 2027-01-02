// Shared portal UI. The provider controls all permissions and data; demo provider is isolated.
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const btn=(text,fn,cls='button')=>{const b=el('button',cls,text);b.type='button';b.addEventListener('click',fn);return b;};
export function mountPortal(root,provider){
 let data=null,picks=new Set(),filter='all',current=null,busy=false,note='';
 const viewer=el('dialog');viewer.setAttribute('aria-label','Visor de fotografías');document.body.append(viewer);
 function media(p,final=false){return provider.media(p,final);}
 function close(){if(viewer.open)viewer.close();viewer.replaceChildren();current=null;}
 viewer.addEventListener('close',()=>{if(!viewer.open){viewer.replaceChildren();current=null;}});
 function open(p){current=p.id;renderViewer();if(!viewer.open)viewer.showModal();}
 const favorite=p=>{const b=btn(picks.has(p.id)?'✓ Seleccionada':'♡ Elegir',()=>{toggle(p.id);},'favorite');b.setAttribute('aria-label',(picks.has(p.id)?'Quitar':'Elegir')+' '+p.name);b.setAttribute('aria-pressed',String(picks.has(p.id)));return b;};
 function toggle(id){if(data.state!=='selection'||data.submitted||busy)return;if(picks.has(id))picks.delete(id);else if(picks.size<data.limit)picks.add(id);else note='Puedes seleccionar hasta '+data.limit+' fotografías.';render();if(viewer.open)renderViewer();}
 function download(p){const a=el('a','button primary','Descargar');a.href=provider.download(p);a.download='';a.setAttribute('aria-label','Descargar '+p.name);return a;}
 function renderViewer(){const i=data.photos.findIndex(p=>p.id===current),p=data.photos[i];if(!p)return;viewer.replaceChildren();const top=el('div','viewer-top');top.append(el('strong','',p.name+' · '+(i+1)+' de '+data.photos.length),btn('Cerrar',close));viewer.append(top);const image=el('div','viewer-image');image.append(media(p,data.state==='delivered'));viewer.append(image);const nav=el('div','viewer-bottom');const prev=btn('← Anterior',()=>{current=data.photos[i-1].id;renderViewer();}),next=btn('Siguiente →',()=>{current=data.photos[i+1].id;renderViewer();});prev.disabled=i===0;next.disabled=i===data.photos.length-1;nav.append(prev);if(data.state==='delivered')nav.append(download(p));else if(data.state==='selection'&&!data.submitted)nav.append(favorite(p));nav.append(next);viewer.append(nav);}
 function showError(message){root.replaceChildren(el('h1','','Galería privada'),el('p','notice',message));}
 async function load(){try{data=await provider.load();picks=new Set(data.selected||[]);filter='all';note='';render();}catch{showError('No pudimos abrir esta galería. El enlace puede haber caducado o no estar disponible. Solicita un nuevo acceso a YuliVisuals.');}}
 async function submit(){if(busy||picks.size===0||data.submitted)return;busy=true;render();try{data=await provider.submit([...picks]);picks=new Set(data.selected||[]);note='Tu selección está confirmada.';}catch{note='No pudimos confirmar la selección. Actualiza la galería y vuelve a intentarlo.';}finally{busy=false;render();}}
 function render(){
  root.replaceChildren();const intro=el('section','intro'),left=el('div');left.append(el('p','eyebrow','TU GALERÍA'),el('h1','',data.title),el('p','',data.state==='delivered'?'Tus fotografías finales están listas. Abre cada imagen y descarga la versión autorizada.':data.submitted?'Gracias por elegir tus fotografías. Yuli revisará tu selección y preparará la entrega.':'Elige tus fotografías favoritas. Las vistas previas llevan marca de agua hasta la entrega final.'));intro.append(left,el('span','status',data.state==='delivered'?'Lista para descargar':data.submitted?'Selección confirmada':'Por seleccionar'));root.append(intro);
  if(provider.demoControls)root.append(provider.demoControls(load,data));
  if(data.expires)root.append(el('p','instruction','Acceso disponible hasta '+data.expires+'.'));
  if(data.submitted&&data.state!=='delivered')root.append(el('p','notice good','✓ Selección confirmada. No es necesario volver a enviarla.'));
  const tools=el('div','toolbar');const tabs=el('div','tabs');for(const [value,text] of [['all','Todas'],['selected','Seleccionadas']]){const b=btn(text,()=>{filter=value;render();},'tab');b.setAttribute('aria-pressed',String(filter===value));tabs.append(b);}tools.append(tabs,el('span','instruction',data.photos.length+' fotografías'));root.append(tools);
  const grid=el('section','photo-grid');grid.setAttribute('aria-label','Fotografías de la sesión');const list=data.photos.filter(p=>filter==='all'||picks.has(p.id));
  for(const p of list){const card=el('article','photo-card'+(picks.has(p.id)?' selected':''));const photo=btn('',()=>open(p),'photo-open');photo.setAttribute('aria-label','Ampliar '+p.name);photo.append(media(p,data.state==='delivered'),el('span','zoom','Ampliar'));const foot=el('div','card-foot');foot.append(el('span','photo-name',p.name));
   if(data.state==='delivered')foot.append(download(p));else if(!data.submitted)foot.append(favorite(p));else if(picks.has(p.id))foot.append(el('span','status','Elegida'));card.append(photo,foot);grid.append(card);}
  if(!list.length)grid.append(el('p','empty','Aún no has seleccionado fotografías.'));root.append(grid);
  if(data.state==='selection'&&!data.submitted){const bar=el('div','bottom-bar'),text=el('div');text.append(el('strong','',picks.size+' / '+data.limit+' seleccionadas'),el('small','','Elige hasta '+data.limit+' fotos'));const confirm=btn(busy?'Confirmando…':'Confirmar selección',submit,'button primary');confirm.disabled=busy||picks.size===0;bar.append(text,confirm);root.append(bar);}
  if(note){const n=el('p','live',note);n.setAttribute('role','status');root.append(n);}
 }
 load();return {reload:load};
}
