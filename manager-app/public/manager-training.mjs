// Shared isolated training. No fetch, API, file picker, storage, clipboard or actual send/download.
// Host supplies only an explicit preference callback, called on exit with a boolean.
const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
const button=(text,fn,cls='primary')=>{const b=make('button','button '+cls,text);b.type='button';b.addEventListener('click',fn);return b;};
const photos=['cinta-restaurante-2.jpg','cinta-cocteles-1.jpg','cinta-rosa-blanca-3.jpg'];
const labels=['Tu bandeja','Crear galería','Añadir fotos','Compartir vista','Elegir fotos','Autorizar entrega','Descargar','Organizar'];
const instructions=[
 ['Tu primera galería','Esta pequeña copia del Manager es tu zona de práctica. Pulsa Nueva galería para empezar.'],
 ['Crea una galería ficticia','Elige un nombre y un tipo de sesión, como harías con un cliente. Guarda el ejemplo.'],
 ['Carga las fotografías','Pulsa Añadir fotos de ejemplo. Verás el progreso de carga sin utilizar ningún archivo de tu dispositivo.'],
 ['Comparte la galería protegida','Revisa las marcas de agua y prepara un enlace de práctica. Después entra como si fueras tu cliente.'],
 ['Ahora eres el cliente','Marca dos fotos favoritas y confirma tu selección. Solo se enviará al simulador.'],
 ['Vuelve al Manager','Recibiste una selección de ejemplo. Autoriza la entrega cuando las fotos estén listas.'],
 ['Prueba la entrega final','Observa las fotos seleccionadas sin marcas. Simula la descarga para entender lo que verá el cliente.'],
 ['Organiza tus trabajos','Busca la sesión de ejemplo por su nombre, archívala y restáurala. No se borra nada.']
];
function image(base,n,marked){
 const figure=make('figure','training-photo');
 if(!marked){const img=make('img');img.src=base+photos[n];img.alt='Foto de práctica '+(n+1);figure.append(img);}
 else {
  const c=make('canvas');c.width=c.height=480;c.setAttribute('role','img');c.setAttribute('aria-label','Foto de práctica '+(n+1)+' con marcas de agua repetidas');
  figure.append(c);const ctx=c.getContext('2d');if(ctx){ctx.fillStyle='#e9dfcf';ctx.fillRect(0,0,480,480);const img=new Image();
    img.onload=()=>{const size=Math.min(img.naturalWidth,img.naturalHeight);ctx.drawImage(img,(img.naturalWidth-size)/2,(img.naturalHeight-size)/2,size,size,0,0,480,480);ctx.save();ctx.translate(240,240);ctx.rotate(-Math.PI/6);ctx.font='600 12px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.strokeStyle='rgba(0,0,0,.35)';ctx.lineWidth=1.2;ctx.fillStyle='rgba(255,255,255,.60)';for(let r=-9;r<=9;r++)for(let col=-5;col<=5;col++){const x=col*104+(r%2?52:0),y=r*38;ctx.strokeText('YULI VISUALS',x,y);ctx.fillText('YULI VISUALS',x,y);}ctx.restore();c.dataset.rendered='true';};
    img.onerror=()=>{ctx.fillStyle='#69553e';ctx.textAlign='center';ctx.font='16px system-ui';ctx.fillText('Foto de ejemplo',240,240);};img.src=base+photos[n];
  }
 }
 figure.append(make('figcaption','', 'Foto '+(n+1)));return figure;
}
export function installTraining({trigger,photoBase,initialHidden=false,onPreference=()=>{}}){
 const dialog=make('dialog','training-dialog');dialog.id='trainingDialog';dialog.setAttribute('aria-labelledby','trainingTitle');
 const header=make('div','training-head'),heading=make('div');heading.append(make('p','eyebrow','YULI VISUALS · MODO PRÁCTICA'));const title=make('h2','','Aprende haciendo');title.id='trainingTitle';title.tabIndex=-1;heading.append(title);
 const close=button('✕',exit,'close-button');close.setAttribute('aria-label','Cerrar práctica');header.append(heading,close);
 const progress=make('progress','training-progress');progress.max=labels.length;progress.value=1;progress.setAttribute('aria-label','Progreso de la práctica');
 const stepLabel=make('p','training-step');stepLabel.id='trainingStep';stepLabel.setAttribute('aria-live','polite');
 const instruction=make('p','training-instruction');
 const safety=make('p','training-safety','Zona de entrenamiento · No se guarda ni se envía nada.');
 const area=make('section','training-workspace');area.id='trainingWorkspace';area.setAttribute('aria-label','Ejercicio interactivo');
 const live=make('p','training-live');live.setAttribute('role','status');
 const footer=make('div','training-footer');
 const opt=make('label','tour-preference'),hide=make('input');hide.type='checkbox';hide.id='trainingHide';opt.append(hide,document.createTextNode(' No volver a mostrar automáticamente'));
 const controls=make('div','training-actions'),prev=button('Anterior',()=>go(step-1),'secondary'),next=button('Siguiente',advance);next.id='trainingNext';prev.id='trainingPrev';controls.append(prev,next);footer.append(opt,controls);
 dialog.append(header,progress,stepLabel,instruction,safety,area,live,footer);document.body.append(dialog);
 let step=0,opener=null,hidden=!!initialHidden,model=null,timer=null;
 function reset(){clearInterval(timer);timer=null;model={name:'Sesión de práctica',type:'Personal',expiry:'30 días',created:false,count:0,link:false,picks:new Set(),submitted:false,delivered:false,download:false,search:'',archived:false,restored:false,done:new Set()};}
 function finishTask(){model.done.add(step);next.disabled=false;}
 function invalidateAfter(i){for(const n of [...model.done])if(n>i)model.done.delete(n);}
 function go(i){if(i<0||i>=labels.length)return;clearInterval(timer);timer=null;step=i;render();title.focus({preventScroll:true});}
 function advance(){if(!model.done.has(step))return;if(step===labels.length-1){exit();return;}go(step+1);}
 function panel(role,headline){const top=make('div','training-shell-head');top.append(make('span','training-role',role),make('h3','',headline));area.append(top);return area;}
 function status(text){live.textContent=text;}
 function render(){
  area.replaceChildren();live.textContent='';title.textContent=instructions[step][0];instruction.textContent=instructions[step][1];progress.value=step+1;stepLabel.textContent='PASO '+(step+1)+' DE '+labels.length+' · '+labels[step];
  prev.disabled=step===0;next.textContent=step===labels.length-1?'Terminar práctica':'Siguiente';next.disabled=!model.done.has(step);
  if(step===0){panel('MANAGER','Hola, Yuli.');const cards=make('div','training-stats');for(const [num,title] of [['1','En preparación'],['1','Por seleccionar'],['1','Entregada']]){const c=make('div');c.append(make('strong','',num),make('span','',title));cards.append(c);}area.append(cards,button('+ Nueva galería',()=>{finishTask();advance();}));}
  if(step===1){panel('MANAGER','Nueva galería');
   const options=(label,values,current,change)=>{const l=make('label','training-label',label),s=make('select');for(const value of values){const o=make('option','',value);o.value=value;s.append(o);}s.value=current;s.addEventListener('change',()=>change(s.value));l.append(s);return l;};
   area.append(options('Nombre de ejemplo',['Sesión de práctica','Editorial de ejemplo','Evento de ejemplo'],model.name,v=>{model.name=v;invalidateAfter(0);next.disabled=true;}),options('Tipo de sesión',['Personal','Boda','Eventos','Negocios','Familia'],model.type,v=>{model.type=v;invalidateAfter(0);next.disabled=true;}),options('Caducidad del acceso de ejemplo',['30 días','60 días','90 días'],model.expiry,v=>{model.expiry=v;invalidateAfter(0);next.disabled=true;}),button('Guardar galería de práctica',()=>{model.created=true;model.count=0;model.link=false;model.picks.clear();model.submitted=false;model.delivered=false;model.download=false;model.search='';model.archived=false;model.restored=false;invalidateAfter(1);finishTask();advance();}));
  }
  if(step===2){panel('MANAGER',model.name);const count=make('p','training-count',model.count+' de 3 fotos');const bar=make('progress','training-progress');bar.max=3;bar.value=model.count;bar.setAttribute('aria-label','Progreso de carga ficticia');const grid=make('div','training-photos');const upload=button(model.count===3?'Fotos añadidas':'Añadir 3 fotos de ejemplo',()=>{
   upload.disabled=true;timer=setInterval(()=>{if(!model||step!==2){clearInterval(timer);timer=null;return;}model.count++;count.textContent=model.count+' de 3 fotos';bar.value=model.count;grid.append(image(photoBase,model.count-1,false));if(model.count===3){clearInterval(timer);timer=null;upload.textContent='Fotos añadidas';finishTask();status('Carga de ejemplo completada.');}},230);
  });upload.disabled=model.count===3;for(let i=0;i<model.count;i++)grid.append(image(photoBase,i,false));area.append(count,bar,grid,upload);}
  if(step===3){panel('MANAGER','Vista previa protegida');const grid=make('div','training-photos');for(let i=0;i<3;i++)grid.append(image(photoBase,i,true));area.append(grid,make('p','training-muted','El cliente solo recibirá vistas marcadas hasta que autorices la entrega. Enlace de acceso: '+model.expiry+' (ejemplo).'));
   const share=button(model.link?'Enlace de práctica preparado':'Preparar enlace de práctica',()=>{model.link=true;render();status('Enlace ficticio preparado. No se creó una URL real ni se envió un mensaje.');});share.disabled=model.link;area.append(share);
   if(model.link){area.append(make('p','training-token','GALERÍA DE PRÁCTICA · DEMO-001'),button('Abrir vista como cliente',()=>{finishTask();advance();}));}
  }
  if(step===4){panel('CLIENTE · SIMULACIÓN',model.name);const grid=make('div','training-photos'),selection=make('p','training-count',model.picks.size+' de 2 fotos seleccionadas');const submit=button('Confirmar selección de ejemplo',()=>{model.submitted=true;finishTask();advance();});submit.disabled=model.picks.size!==2;
   for(let i=0;i<3;i++){const b=button('',()=>{if(model.picks.has(i))model.picks.delete(i);else if(model.picks.size<2)model.picks.add(i);model.submitted=false;model.delivered=false;model.download=false;model.archived=false;model.restored=false;invalidateAfter(3);render();},'training-pick');b.setAttribute('aria-label','Seleccionar foto '+(i+1));b.setAttribute('aria-pressed',String(model.picks.has(i)));b.append(image(photoBase,i,true),make('span','training-pick-label',model.picks.has(i)?'✓ Elegida':'Elegir'));grid.append(b);}area.append(selection,grid,submit);}
  if(step===5){panel('MANAGER','Selección recibida');area.append(make('p','training-notification','✓ Aviso simulado: el cliente eligió '+model.picks.size+' fotografías.'));const grid=make('div','training-photos');for(const i of model.picks)grid.append(image(photoBase,i,true));area.append(grid,make('p','training-muted','En un trabajo real, revisa los archivos finales antes de desbloquear la descarga.'),button('Autorizar entrega de práctica',()=>{model.delivered=true;finishTask();advance();}));}
  if(step===6){panel('CLIENTE · SIMULACIÓN','Tus fotos están listas');const grid=make('div','training-photos');for(const i of model.picks)grid.append(image(photoBase,i,false));area.append(grid,make('p','training-muted','Acceso de ejemplo válido durante '+model.expiry+'.'),button(model.download?'Descarga simulada ✓':'Simular descarga de fotos',()=>{model.download=true;finishTask();render();status('¡Listo! Se simularon '+model.picks.size+' descargas. No se descargó ningún archivo.');}));}
  if(step===7){panel('MANAGER','Bandeja de galerías');const l=make('label','training-label','Buscar por nombre'),search=make('input');search.type='search';search.placeholder='Busca la sesión…';search.value=model.search;l.append(search);const card=make('div','training-result');const result=()=>{card.replaceChildren();const matches=model.search.trim()&&model.name.toLowerCase().includes(model.search.trim().toLowerCase());if(!matches){card.append(make('p','training-muted','Escribe parte del nombre: '+model.name));return;}card.append(make('strong','',model.name),make('p','training-muted',model.archived?'Archivada':'Entregada'),button(model.archived?'Restaurar ejemplo':'Archivar ejemplo',()=>{if(model.archived){model.archived=false;model.restored=true;finishTask();status('Galería restaurada. ¡Práctica completada!');}else{model.archived=true;model.restored=false;model.done.delete(7);next.disabled=true;status('Galería archivada sin borrarla.');}result();},'secondary'));};
   search.addEventListener('input',()=>{model.search=search.value;result();});area.append(l,card);result();if(model.restored)status('¡Práctica completada! Puedes repetirla cuando quieras.');}
 }
 function start(){if(dialog.open)return;opener=document.activeElement;reset();step=0;hide.checked=hidden;render();dialog.showModal();title.focus({preventScroll:true});}
 function exit(){if(!dialog.open)return;clearInterval(timer);timer=null;const changed=hidden!==hide.checked;hidden=hide.checked;dialog.close();model=null;area.replaceChildren();live.textContent='';if(changed)onPreference(hidden);if(opener?.isConnected&&opener!==document.body)opener.focus({preventScroll:true});else trigger.focus({preventScroll:true});opener=null;}
 dialog.addEventListener('cancel',e=>{e.preventDefault();exit();});trigger.addEventListener('click',start);
 if(!hidden)start();
 return {start};
}
