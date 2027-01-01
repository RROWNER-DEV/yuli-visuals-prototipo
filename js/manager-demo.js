const photos = ['cinta-restaurante-2.jpg','cinta-cocteles-1.jpg','cinta-rosa-blanca-3.jpg','brunch-1.jpg','bar-3.jpg'];
const initial = [
  {id:104,title:'Editorial de marca',type:'Negocios',status:'active',total:24,selected:0,cover:0},
  {id:103,title:'Retratos de estudio',type:'Personal',status:'selection',total:12,selected:0,cover:1},
  {id:102,title:'Celebración de invierno',type:'Eventos',status:'ready',total:40,selected:20,cover:2},
  {id:101,title:'Sesión de producto',type:'Negocios',status:'delivered',total:24,selected:12,cover:3}
];
const labels={active:'En proceso',selection:'Por seleccionar',ready:'Lista para entregar',delivered:'Entregada'};
const views={all:'Hola, Yuli.',active:'En proceso',selection:'Por seleccionar',ready:'Listas para entregar',delivered:'Entregadas'};
const next={active:'selection',selection:'ready',ready:'delivered'};
const actions={active:'Abrir selección de prueba',selection:'Registrar selección de prueba',ready:'Marcar entrega de prueba'};
const steps=['active','selection','ready','delivered'];
let galleries=initial.map(g=>({...g})), current='all', selectedId=null, nextId=105, opener=null;
const $=id=>document.getElementById(id);
const el=(tag,cls,content)=>{
  const node=document.createElement(tag);
  if(cls) node.className=cls;
  if(content!==undefined) node.textContent=content;
  return node;
};
function btn(text,cls,fn){
  const node=el('button','button '+cls,text);node.type='button';node.addEventListener('click',fn);return node;
}
function badge(status){return el('span','status status-'+status,labels[status]);}
function ref(g){return 'DEMO-'+g.id;}
function photo(index){const img=el('img');img.src='../assets/photos/'+photos[index%photos.length];img.alt='Fotografía de portafolio usada como muestra';img.loading='lazy';return img;}
function announce(text){$('feedback').textContent=text;}
function setView(view){
  current=view;$('viewTitle').textContent=views[view];
  document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===view)));
  document.querySelectorAll('[data-stat]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.stat===view)));
  render();
}
function render(){
  for(const state of steps){const n=galleries.filter(g=>g.status===state).length;$('count'+state[0].toUpperCase()+state.slice(1)).textContent=String(n);}
  const query=$('searchGallery').value.trim().toLowerCase(), order=$('sortGallery').value;
  const list=galleries.filter(g=>(current==='all'||g.status===current)&&[g.title,g.type,ref(g)].join(' ').toLowerCase().includes(query));
  if(order==='title') list.sort((a,b)=>a.title.localeCompare(b.title,'es'));
  else if(order==='status') list.sort((a,b)=>steps.indexOf(a.status)-steps.indexOf(b.status)||b.id-a.id);
  else list.sort((a,b)=>b.id-a.id);
  const container=$('galleryList');container.replaceChildren();
  for(const g of list){
    const card=el('article','gallery-card');card.dataset.galleryId=String(g.id);
    const image=photo(g.cover);image.className='cover';card.append(image);
    const body=el('div','card-body'), row=el('div','card-top');row.append(el('span','reference',ref(g)),badge(g.status));
    body.append(row,el('h3','',g.title),el('p','card-meta',g.type+' · '+g.total+' fotos de ejemplo'),
      btn('Ver galería','secondary',()=>openGallery(g.id)));
    card.append(body);container.append(card);
  }
  $('galleryCount').textContent=list.length+(list.length===1?' galería':' galerías');
  $('empty').hidden=list.length!==0;
}
function closeDialog(dialog){if(dialog.open)dialog.close();}
function openGallery(id){
  selectedId=id;opener=document.activeElement;renderDetail();$('galleryDialog').showModal();
}
function renderDetail(){
  const g=galleries.find(g=>g.id===selectedId);if(!g)return;
  $('dialogTitle').textContent=g.title;$('dialogRef').textContent=ref(g)+' · '+g.type;
  const root=$('galleryDetail');root.replaceChildren();
  const meta=el('div','detail-meta');meta.append(badge(g.status),el('span','reference','Flujo de trabajo simulado'));root.append(meta);
  const summary=el('div','detail-summary');
  for(const [name,n] of [['Fotos de ejemplo',g.total],['Seleccionadas',g.selected]]){
    const c=el('div');c.append(el('span','',name),el('strong','',String(n)));summary.append(c);
  }root.append(summary);
  const progress=el('ol','progress');
  for(const state of steps){const li=el('li',state===g.status?'current':'',labels[state]);if(state===g.status)li.setAttribute('aria-current','step');progress.append(li);}root.append(progress);
  const preview=el('section','sample-preview');preview.append(el('h3','','Vista de ejemplo para el cliente'));
  preview.append(el('p','',g.status==='delivered'?'Una galería real permitiría descargar los archivos finales autorizados. Aquí no hay archivos privados ni descarga.':'Las fotografías reales se mostrarán con una marca de agua incorporada al archivo. Aquí solo se simula visualmente con imágenes públicas.'));
  const grid=el('div','preview-grid');
  for(let i=0;i<3;i++){const f=el('figure');f.append(photo(g.cover+i));if(g.status!=='delivered')f.append(el('figcaption','','YULI VISUALS · DEMO'));grid.append(f);}preview.append(grid);root.append(preview);
  const controls=el('div','dialog-actions');
  if(next[g.status]){
    const advance=btn(actions[g.status],'primary',()=>{
      const old=g.status;g.status=next[old];if(old==='selection')g.selected=Math.ceil(g.total/2);
      renderDetail();render();announce(ref(g)+' · '+labels[g.status]+' (solo demo).');
    });
    controls.append(advance);
  }else controls.append(el('p','', 'Entrega de prueba completada.'));
  controls.append(btn('Cerrar','secondary',()=>closeDialog($('galleryDialog'))));root.append(controls);
}
document.querySelectorAll('[data-view],[data-stat]').forEach(b=>b.addEventListener('click',()=>setView(b.dataset.view||b.dataset.stat)));
$('searchGallery').addEventListener('input',render);$('sortGallery').addEventListener('change',render);
$('newGallery').addEventListener('click',()=>{$('createForm').reset();$('createDialog').showModal();});
$('createForm').addEventListener('submit',e=>{
  e.preventDefault();const type=$('sessionType').value,total=Number($('photoCount').value);
  if(!['Personal','Boda','Eventos','Negocios','Familia'].includes(type)||![12,24,40].includes(total))return;
  const id=nextId++;galleries.push({id,title:type+' · Ejemplo '+id,type,total,status:'active',selected:0,cover:id%photos.length});
  closeDialog($('createDialog'));$('searchGallery').value='';setView('all');announce('Galería '+id+' creada solo para esta demo.');
});
$('closeCreate').addEventListener('click',()=>closeDialog($('createDialog')));$('cancelCreate').addEventListener('click',()=>closeDialog($('createDialog')));
$('closeGallery').addEventListener('click',()=>closeDialog($('galleryDialog')));
$('galleryDialog').addEventListener('close',()=>{selectedId=null;if(opener?.isConnected)opener.focus();else $('newGallery').focus();opener=null;});
$('resetDemo').addEventListener('click',()=>{galleries=initial.map(g=>({...g}));nextId=105;$('searchGallery').value='';$('sortGallery').value='recent';setView('all');announce('Datos ficticios restaurados.');});
setView('all');
