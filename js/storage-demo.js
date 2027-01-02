import {preparePhoto} from './photo-prepare.js';
const $=id=>document.getElementById(id);
const providers={google:{name:'Google Drive',message:'El sistema se conectará a una carpeta creada en tu cuenta de Google.'},onedrive:{name:'OneDrive',message:'Integración prevista mediante una carpeta dedicada de tu cuenta Microsoft.'},dropbox:{name:'Dropbox',message:'Integración prevista mediante una carpeta de aplicación de Dropbox.'},r2:{name:'Sign&Site',message:'Alternativa administrada. No se activará ni se generarán cargos en esta prueba.'}};
let active='google';
for(const button of document.querySelectorAll('[data-provider]'))button.addEventListener('click',()=>{
 active=button.dataset.provider;for(const b of document.querySelectorAll('[data-provider]')){b.setAttribute('aria-pressed',String(b===button));b.querySelector('.provider-status').textContent=b===button?'Seleccionado':'';}
 $('providerInfo').textContent=providers[active].message;$('simulate').textContent='Simular conexión a '+providers[active].name;$('quota').hidden=true;
 $('simulate').disabled=active!=='google';
});
$('simulate').onclick=()=>{if(active!=='google')return;$('quota').hidden=false;$('providerInfo').textContent='Conexión ficticia preparada. No se inició sesión ni se concedió acceso.';};
$('files').onchange=()=>{const files=[...$('files').files];const mb=files.reduce((sum,f)=>sum+f.size,0)/1000000;$('fileSummary').textContent=files.length?files.length+' archivos seleccionados · '+mb.toFixed(2)+' MB · solo en este dispositivo, no se han subido.':'No hay archivos seleccionados.';$('clearFiles').disabled=!files.length;$('prepareFiles').disabled=!files.length;$('processedPhotos').replaceChildren();$('processStatus').textContent='';};
$('clearFiles').onclick=()=>{$('files').value='';$('files').dispatchEvent(new Event('change'));};

let working=false;
async function processFiles(files){
 if(working)return;working=true;
 $('prepareFiles').disabled=true;$('samplePhoto').disabled=true;$('files').disabled=true;$('clearFiles').disabled=true;
 const container=$('processedPhotos');container.replaceChildren();let ok=0,failed=0;
 try{for(const file of files.slice(0,10)){
  $('processStatus').textContent='Preparando '+(ok+failed+1)+' de '+Math.min(files.length,10)+'…';
  try{const result=await preparePhoto(file);const url=URL.createObjectURL(result.preview);
   try{const img=new Image();img.src=url;await img.decode();const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;c.getContext('2d').drawImage(img,0,0);c.dataset.ready='true';c.setAttribute('aria-label','Vista de prueba con marcas de agua');const fig=document.createElement('figure'),caption=document.createElement('figcaption');caption.textContent='Vista protegida · '+Math.round(result.preview.size/1024)+' KB · final '+result.width+' × '+result.height+' px';fig.append(c,caption);container.append(fig);ok++;}finally{URL.revokeObjectURL(url);}
  }catch{failed++;}
 }
 $('processStatus').textContent=ok+' vistas preparadas en este dispositivo. '+(failed?failed+' archivos incompatibles o demasiado grandes. ':'')+(files.length>10?'Solo los primeros 10 archivos en esta demostración. ':'')+'No se subió ninguna fotografía.';
 }finally{working=false;$('files').disabled=false;$('samplePhoto').disabled=false;$('prepareFiles').disabled=!$('files').files.length;$('clearFiles').disabled=!$('files').files.length;}
}
$('prepareFiles').onclick=()=>processFiles([...$('files').files]);
$('samplePhoto').onclick=async()=>{if(working)return;try{const response=await fetch('../assets/photos/brunch-1.jpg');if(!response.ok)throw Error();await processFiles([new File([await response.blob()],'ejemplo.jpg',{type:'image/jpeg'})]);}catch{$('processStatus').textContent='No se pudo abrir la foto de ejemplo.';}};
