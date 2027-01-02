// Trusted Manager's device-side renderer; nothing is sent to the client portal from here.
// 4032 × 3024 is ~12.19 MP; newer cameras also capture 24/48 MP.
const MAX_PIXELS=52_000_000, MAX_EDGE=10000, MAX_INPUT=50*1024*1024;
export function photoError(error){
 return ({image_input_size:'El archivo supera los 50 MiB de entrada.',image_dimensions:'Resolución fuera del rango admitido (hasta 52 MP y 10 000 px por lado).',image_decode:'El navegador no pudo abrir este formato. Prueba con JPEG o PNG.',image_processing_failed:'El dispositivo no pudo procesar la imagen completa. Prueba desde una computadora.',image_output_size:'La versión JPEG final supera los 25 MiB permitidos.'})[error?.message]||'No se pudo preparar la fotografía.';
}
async function decode(file){
 // Keep the object URL alive through drawing; Safari can defer image decoding.
 if(typeof createImageBitmap==='function'){try{const image=await createImageBitmap(file,{imageOrientation:'from-image'});return {image,release:()=>image.close()};}catch{}}
 const url=URL.createObjectURL(file);
 try{const image=new Image();await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;image.src=url;});return {image,release:()=>URL.revokeObjectURL(url)};}catch{URL.revokeObjectURL(url);throw Error('image_decode');}
}
function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
function context(c){const ctx=c.getContext('2d');if(!ctx)throw Error('image_processing_failed');return ctx;}
function jpeg(c,quality){return new Promise((resolve,reject)=>{try{c.toBlob(b=>b&&b.size&&b.type==='image/jpeg'?resolve(b):reject(Error('image_processing_failed')),'image/jpeg',quality);}catch{reject(Error('image_processing_failed'));}});}
export function drawWatermark(c){
 const ctx=c.getContext('2d'),w=c.width,h=c.height,scale=Math.max(12,Math.round(Math.min(w,h)/35)),stepX=scale*8.5,stepY=scale*2.8,range=Math.ceil(Math.hypot(w,h));
 ctx.save();ctx.translate(w/2,h/2);ctx.rotate(-Math.PI/6);ctx.font='700 '+scale+'px system-ui,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineWidth=Math.max(1,scale/14);ctx.fillStyle='rgba(255,255,255,.60)';ctx.strokeStyle='rgba(0,0,0,.39)';
 for(let r=-Math.ceil(range/stepY);r<=Math.ceil(range/stepY);r++)for(let col=-Math.ceil(range/stepX);col<=Math.ceil(range/stepX);col++){const x=col*stepX+(r%2?stepX/2:0),y=r*stepY;ctx.strokeText('YULI VISUALS',x,y);ctx.fillText('YULI VISUALS',x,y);}
 ctx.restore();
}
export async function preparePhoto(file,{previewOnly=false}={}){
 if(file.size>MAX_INPUT)throw Error('image_input_size');
 const {image,release}=await decode(file);
 const w=image.naturalWidth||image.width,h=image.naturalHeight||image.height;
 let final,preview;
 try{
  if(w<32||h<32||w*h>MAX_PIXELS||w>MAX_EDGE||h>MAX_EDGE)throw Error('image_dimensions');
  // Preview directly from the decoded source: never allocate a full-resolution canvas just to see a preview.
  const ratio=Math.min(1,1000/Math.max(w,h));preview=canvas(Math.max(1,Math.round(w*ratio)),Math.max(1,Math.round(h*ratio)));const pc=context(preview);
  pc.fillStyle='white';pc.fillRect(0,0,preview.width,preview.height);pc.drawImage(image,0,0,preview.width,preview.height);drawWatermark(preview);
  const previewBlob=await jpeg(preview,.78);
  if(previewBlob.size>1024*1024)throw Error('image_output_size');
  preview.width=1;preview.height=1;
  if(previewOnly)return {preview:previewBlob,width:w,height:h};
  // Preserve the original dimensions. Never silently downscale the deliverable on a memory-limited device.
  final=canvas(w,h);const fc=context(final);fc.fillStyle='white';fc.fillRect(0,0,w,h);fc.drawImage(image,0,0,w,h);
  // A canvas exceeding Safari's allocation limits may silently return an empty/invalid image.
  const finalBlob=await jpeg(final,.94);
  if(finalBlob.size>25*1024*1024)throw Error('image_output_size');
  return {preview:previewBlob,final:finalBlob,width:w,height:h};
 }finally{release();if(final){final.width=1;final.height=1;}if(preview){preview.width=1;preview.height=1;}}
}
