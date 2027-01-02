const $=id=>document.getElementById(id);
const providers={google:{name:'Google Drive',message:'El sistema se conectará a una carpeta creada en tu cuenta de Google.'},onedrive:{name:'OneDrive',message:'Integración prevista mediante una carpeta dedicada de tu cuenta Microsoft.'},dropbox:{name:'Dropbox',message:'Integración prevista mediante una carpeta de aplicación de Dropbox.'},r2:{name:'Sign&Site',message:'Alternativa administrada. No se activará ni se generarán cargos en esta prueba.'}};
let active='google';
for(const button of document.querySelectorAll('[data-provider]'))button.addEventListener('click',()=>{
 active=button.dataset.provider;for(const b of document.querySelectorAll('[data-provider]')){b.setAttribute('aria-pressed',String(b===button));b.querySelector('.provider-status').textContent=b===button?'Seleccionado':'';}
 $('providerInfo').textContent=providers[active].message;$('simulate').textContent='Simular conexión a '+providers[active].name;$('quota').hidden=true;
 $('simulate').disabled=active!=='google';
});
$('simulate').onclick=()=>{if(active!=='google')return;$('quota').hidden=false;$('providerInfo').textContent='Conexión ficticia preparada. No se inició sesión ni se concedió acceso.';};
$('files').onchange=()=>{const files=[...$('files').files];const mb=files.reduce((sum,f)=>sum+f.size,0)/1000000;$('fileSummary').textContent=files.length?files.length+' archivos seleccionados · '+mb.toFixed(2)+' MB · solo en este dispositivo, no se han subido.':'No hay archivos seleccionados.';$('clearFiles').disabled=!files.length;};
$('clearFiles').onclick=()=>{$('files').value='';$('files').dispatchEvent(new Event('change'));};
