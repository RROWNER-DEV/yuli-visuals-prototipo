import {preparePhoto,photoError} from './photo-prepare.mjs';
const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const button=(text,fn,cls='button secondary')=>{const b=node('button',text,cls);b.type='button';b.onclick=fn;return b;};
const labels={draft:'En preparación',selection:'Por seleccionar',ready:'Lista para entregar',delivered:'Entregada',archived:'Archivada'};
export function installGalleryWorkflow({api,refresh,features}){
 const dialog=node('dialog');dialog.setAttribute('aria-label','Gestionar galería');document.body.append(dialog);let busy=false,g=null,notice='',link='';
 dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
 const run=async fn=>{if(busy)return;busy=true;render();try{await fn();}catch(e){notice=({upload_requires_review:'La carga necesita revisión. Usa las opciones de recuperación para no duplicar archivos.',storage_capacity:'No hay suficiente espacio disponible.',image_size:'La fotografía supera el tamaño permitido.',image_dimensions:features.processing==='device'?photoError(e):'La fotografía supera las dimensiones piloto del servidor (12 MP) o es demasiado pequeña.',invalid_image:'Formato no compatible. Exporta la fotografía como JPEG.',upload_busy:'Otra carga está en curso o requiere revisión. Si se cerró la página, espera hasta 15 minutos.',upload_source_required:'Faltan archivos. Reanuda con la misma fotografía desde el mismo dispositivo.',upload_id_conflict:'El archivo no coincide con la carga original. Selecciona exactamente la misma fotografía y dispositivo.',selection_incomplete:'El cliente aún no confirmó su selección.'})[e.message]||(['image_input_size','image_decode','image_processing_failed','image_output_size'].includes(e.message)?photoError(e):'No se pudo completar. Revisa el estado antes de reintentar.');}finally{busy=false;try{await reload();}catch{render();}}};
 let photos=[],jobs=[],access=null,otherPending=null;const retryPayloads=new Map();
 async function prepare(file,id){let payload=file,headers={'X-Upload-Id':id,'Content-Type':'image/jpeg'};if(features.processing==='device'){const pair=await preparePhoto(file);payload=new Blob([pair.preview,pair.final]);headers={'X-Upload-Id':id,'Content-Type':'application/octet-stream','X-Preview-Length':String(pair.preview.size)};}return {payload,headers,gallery:g.id};}
 async function sendPrepared(id,prepared){retryPayloads.set(id,prepared);const response=await fetch('/api/galleries/'+g.id+'/photos',{method:'POST',cache:'no-store',credentials:'same-origin',headers:prepared.headers,body:prepared.payload});const result=await response.json();if(!response.ok)throw Error(result.error);retryPayloads.delete(id);return result;}
 async function recover(id){const r=await fetch('/api/galleries/'+g.id+'/photos',{method:'PATCH',cache:'no-store',credentials:'same-origin',headers:{'X-Upload-Id':id}});const result=await r.json();if(!r.ok)throw Error(result.error);retryPayloads.delete(id);return result;}
 async function reload(){
  if(!g)return;const list=await api('galleries/'+g.id+'/photos');photos=list.photos;jobs=list.jobs;otherPending=list.other_pending_gallery;for(const job of jobs)if(['complete','failed'].includes(job.status))retryPayloads.delete(job.id);
  if(features.client_portal&&g.state!=='draft'&&g.state!=='archived'){try{access=(await api('galleries/'+g.id+'/portal')).access;}catch{access=null;}}
  else access=null;render();
 }
 async function open(record){g=record;photos=[];jobs=[];access=null;otherPending=null;link='';notice='';render();dialog.showModal();try{await reload();}catch{notice='No se pudo consultar la galería.';render();}}
 function render(){
  if(!g)return;dialog.replaceChildren();const head=node('div',undefined,'dialog-head');head.append(node('h2',g.title),button('Cerrar',()=>{if(!busy){link='';dialog.close();}}));dialog.append(head,node('p',labels[g.state]+' · '+photos.length+' fotografías'));
  if(busy)dialog.append(node('p','Procesando... no cierres la página.','notice'));
  if(notice){const p=node('p',notice,'notice');p.setAttribute('role','status');dialog.append(p);}
  const pending=jobs.find(j=>j.status==='pending');
  const retry=[...retryPayloads.entries()].find(([,p])=>p.gallery===g.id);
  if(otherPending)dialog.append(node('p','Hay una carga pendiente en otra galería. Revisa esa galería antes de continuar.','notice'));
  if(pending||retry){
   const jobId=pending?.id||retry?.[0];const box=node('section',undefined,'workflow-actions');
   box.append(node('h3','Recuperar carga'),node('p','No vuelvas a crear otra carga para esta foto. Comprueba la existente o reanúdala con el mismo archivo.'));
   if(pending?.lease_until>Math.floor(Date.now()/1000))box.append(node('p','Puede seguir procesándose. Vuelve a comprobar al terminar o después de 15 minutos.'));
   box.append(button('Comprobar carga existente',()=>run(async()=>{await recover(jobId);notice='Fotografía recuperada.';})));
   const cached=retryPayloads.get(jobId);
   if(cached)box.append(button('Reintentar la carga',()=>run(async()=>{await sendPrepared(jobId,cached);notice='Fotografía recuperada.';}),'button primary'));
   else {const input=node('input');input.type='file';input.accept='image/*,.heic,.heif';const label=node('label','Seleccionar el mismo archivo editado');label.append(input);box.append(label,button('Reanudar con el mismo archivo',()=>{const file=input.files[0];if(file)run(async()=>{await sendPrepared(jobId,await prepare(file,jobId));notice='Fotografía recuperada.';});},'button primary'));}
   dialog.append(box);
  }
  const section=node('section');
  if(g.state==='draft'&&!pending&&!retry&&!otherPending){
   const label=node('label','Añadir fotografías editadas');const files=node('input');files.type='file';files.multiple=true;files.accept=features.processing==='device'?'image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif':'image/jpeg';files.disabled=busy;label.append(files);section.append(node('p','Sube las fotos ya editadas una sola vez. Crearemos una vista con marca de agua y una versión privada para entregar a tu cliente.'),label,node('p',features.processing==='device'?'Se preparan en este dispositivo; formato compatible con el navegador. Hasta 52 MP y 50 MiB de entrada; la versión final conserva sus dimensiones, si tu dispositivo puede procesarla. Para fotos grandes usa una computadora.':'JPEG, máximo 20 MB y 12 MP. El servidor prepara las versiones.','card-meta'));
   const send=button('Subir fotografías',()=>{const selected=[...files.files];if(!selected.length)return;run(async()=>{
    let done=0;for(const file of selected){
     notice='Preparando '+(done+1)+' de '+selected.length;render();const id=crypto.randomUUID();await sendPrepared(id,await prepare(file,id));done++;notice=done+' de '+selected.length+' fotos guardadas.';render();
    }});
   },'button primary');send.disabled=true;files.onchange=()=>{send.disabled=busy||!files.files.length;};section.append(send);
   if(features.client_portal&&photos.length){const publish=button('Habilitar selección',()=>transition('publish'),'button secondary');publish.disabled=busy;section.append(publish);}
  }
  if(g.state==='selection'&&features.client_portal){
   if(!access){const days=node('input');days.type='number';days.min='1';days.max='90';days.value='30';const limit=node('input');limit.type='number';limit.min='1';limit.max=String(Math.min(100,photos.length));limit.value=String(Math.min(10,photos.length));
    const a=node('label','Días de acceso');a.append(days);const b=node('label','Máximo de fotos seleccionadas');b.append(limit);section.append(a,b,button('Generar enlace privado',()=>run(async()=>{const result=await api('galleries/'+g.id+'/portal','POST',{days:Number(days.value),max_selection:Number(limit.value)});link=result.url;notice='Enlace preparado. Compártelo únicamente con tu cliente.';}),'button primary'));
   } else {section.append(node('p',access.submitted_at?'El cliente confirmó su selección.':'Esperando selección del cliente.'));if(access.submitted_at)section.append(button('Marcar lista para entregar',()=>transition('prepare'),'button primary'));}
  }
  if(g.state==='ready'&&features.client_portal)section.append(node('p','Se entregarán las versiones editadas que ya cargaste, sin marca de agua.'),button('Autorizar descarga final',()=>transition('deliver'),'button primary'));
  if(g.state==='delivered')section.append(node('p','Las fotografías autorizadas ya pueden descargarse con el enlace privado.'));
  if(link){const input=node('input');input.readOnly=true;input.value=link;input.setAttribute('aria-label','Enlace privado');section.append(input,button('Copiar enlace',async()=>{try{await navigator.clipboard.writeText(link);notice='Enlace copiado.';render();}catch{input.select();}}));
   const code=new URL(link).hash.slice(1);if(/^[a-f0-9]{64}$/.test(code)){const field=node('input');field.readOnly=true;field.value=code;field.setAttribute('aria-label','Código privado');section.append(node('p','El cliente también puede acceder con este código, desde Mis fotografías.'),field,button('Copiar código',async()=>{try{await navigator.clipboard.writeText(code);notice='Código copiado.';render();}catch{field.select();}}));}
   if(navigator.share)section.append(button('Compartir con cliente',async()=>{try{await navigator.share({title:'Yuli Visuals',text:'Tus fotografías están listas para revisar.',url:link});}catch{}}));
   const whatsapp=node('a','Compartir por WhatsApp','button secondary');whatsapp.href='https://wa.me/?text='+encodeURIComponent('Tus fotografías de Yuli Visuals: '+link);whatsapp.target='_blank';whatsapp.rel='noopener noreferrer';section.append(whatsapp);
   section.append(node('p','Guarda o comparte el enlace antes de cerrar: por seguridad no podemos mostrarlo de nuevo.'));
  }
  if(access&&features.client_portal)section.append(button('Revocar enlace',()=>{if(confirm('El cliente perderá acceso a esta galería. ¿Revocar?'))run(async()=>{await api('galleries/'+g.id+'/portal','PATCH',{revoke:true});link='';notice='Enlace revocado.';});}));
  section.className='workflow-actions';dialog.append(section);
  for(const b of dialog.querySelectorAll('button'))if(busy)b.disabled=true;
 }
 function transition(action){run(async()=>{const result=await api('galleries/'+g.id+'/workflow','POST',{action,revision:g.revision});g={...g,state:result.state,revision:result.revision};await refresh();notice='Estado actualizado.';});}
 return {open};
}
