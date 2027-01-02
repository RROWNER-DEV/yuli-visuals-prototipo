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
// Public portfolio demonstration only. The real portal must receive a server-generated
// derivative, never the original; this flattened canvas is an illustrative preview.
function watermarkedPhoto(index){
  const canvas=el('canvas','watermarked-photo');canvas.width=600;canvas.height=600;
  canvas.setAttribute('role','img');canvas.setAttribute('aria-label','Fotografía de ejemplo con marca de agua repetida de Yuli Visuals');
  const ctx=canvas.getContext('2d');if(!ctx)return canvas;
  ctx.fillStyle='#e9dfcf';ctx.fillRect(0,0,600,600);
  const img=new Image();
  img.onload=()=>{
    const size=Math.min(img.naturalWidth,img.naturalHeight);
    ctx.drawImage(img,(img.naturalWidth-size)/2,(img.naturalHeight-size)/2,size,size,0,0,600,600);
    ctx.save();ctx.translate(300,300);ctx.rotate(-Math.PI/6);
    ctx.font='600 13px system-ui, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.lineWidth=1.5;ctx.strokeStyle='rgba(20,20,20,.30)';ctx.fillStyle='rgba(255,255,255,.54)';
    for(let row=-10;row<=10;row++){
      for(let col=-5;col<=5;col++){
        const x=col*112+(row%2?56:0),y=row*43;
        ctx.strokeText('YULI VISUALS',x,y);ctx.fillText('YULI VISUALS',x,y);
      }
    }
    ctx.restore();canvas.dataset.rendered='true';
  };
  img.onerror=()=>{ctx.fillStyle='#69553e';ctx.font='18px system-ui';ctx.textAlign='center';ctx.fillText('Vista no disponible',300,300);};
  img.src='../assets/photos/'+photos[index%photos.length];return canvas;
}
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
  preview.append(el('p','',g.status==='delivered'?'Una galería real permitiría descargar los archivos finales autorizados. Aquí no hay archivos privados ni descarga.':'Las fotografías reales se mostrarán con una marca de agua incorporada al archivo. Esta demo incorpora marcas repetidas sobre imágenes públicas. En el portal real, la versión marcada se generará antes de entregarla al navegador.'));
  const grid=el('div','preview-grid');
  for(let i=0;i<3;i++){const f=el('figure');f.append(g.status==='delivered'?photo(g.cover+i):watermarkedPhoto(g.cover+i));grid.append(f);}preview.append(grid);root.append(preview);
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


// The preference is the only persistent value in the public demo.
const tourKey='yuli-manager-tour-v1-hidden';
const tourSteps=[
  {title:'Tu estudio de un vistazo',text:'Aquí puedes ver cuántas galerías están en preparación, esperan selección, están listas o ya fueron entregadas. Toca una tarjeta para filtrar.',target:'.stats'},
  {title:'Crea una galería',text:'Pulsa Nueva galería, elige el tipo de sesión y crea un ejemplo. En el Manager real podrás cargar las fotos y asignar el acceso al cliente.',target:'#newGallery'},
  {title:'Encuentra tus trabajos',text:'Cambia de vista desde el menú o busca por nombre, tipo de sesión o referencia. También puedes ordenar las galerías.',target:'.filters'},
  {title:'Abre una sesión',text:'Pulsa Ver galería para consultar su estado, las fotos seleccionadas y la vista del cliente con marcas de agua repetidas.',target:'.gallery-card'},
  {title:'De la selección a la entrega',text:'Dentro de cada galería, abre la selección, registra las fotos elegidas y marca la entrega cuando estén listas. En la demo solo se simulan esos cambios.',target:'.gallery-card'},
  {title:'Consulta la guía cuando quieras',text:'Puedes volver a abrir esta guía desde el botón superior. Para empezar de nuevo con los ejemplos, usa Restablecer demo.',target:'#openTour'}
];
let tourIndex=0,tourTarget=null,tourOpener=null;
const tour=$('tourDialog');
function hiddenPreference(){try{return localStorage.getItem(tourKey)==='1';}catch{return false;}}
function saveTourPreference(){try{if($('hideTour').checked)localStorage.setItem(tourKey,'1');else localStorage.removeItem(tourKey);}catch{/* Storage may be disabled. */}}
function clearTourTarget(){tourTarget?.classList.remove('tour-highlight');tourTarget=null;}
function renderTour(){
  clearTourTarget();
  const step=tourSteps[tourIndex];
  $('tourStep').textContent='GUÍA RÁPIDA · '+(tourIndex+1)+' DE '+tourSteps.length;
  $('tourProgress').max=tourSteps.length;$('tourProgress').value=tourIndex+1;
  $('tourTitle').textContent=step.title;$('tourText').textContent=step.text;
  $('prevTour').disabled=tourIndex===0;$('nextTour').textContent=tourIndex===tourSteps.length-1?'Terminar':'Siguiente';
  tourTarget=document.querySelector(step.target)||$('galleryHeading');
  tourTarget.classList.add('tour-highlight');
  tourTarget.scrollIntoView({block:'start',inline:'nearest',behavior:'instant'});
}
function startTour(){
  if(tour.open)return;
  tourOpener=document.activeElement;tourIndex=0;$('hideTour').checked=hiddenPreference();
  renderTour();tour.showModal();$('tourTitle').focus({preventScroll:true});
}
function finishTour(){saveTourPreference();if(tour.open)tour.close();}
$('openTour').addEventListener('click',startTour);
$('closeTour').addEventListener('click',finishTour);
$('prevTour').addEventListener('click',()=>{if(tourIndex>0){tourIndex--;renderTour();$('tourTitle').focus({preventScroll:true});}});
$('nextTour').addEventListener('click',()=>{if(tourIndex===tourSteps.length-1)finishTour();else{tourIndex++;renderTour();$('tourTitle').focus({preventScroll:true});}});
tour.addEventListener('cancel',event=>{event.preventDefault();finishTour();});
tour.addEventListener('close',()=>{clearTourTarget();if(tourOpener?.isConnected&&tourOpener!==document.body)tourOpener.focus({preventScroll:true});else $('openTour').focus({preventScroll:true});tourOpener=null;});
if(!hiddenPreference())startTour();
