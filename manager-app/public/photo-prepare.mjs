// Trusted Manager's device-side renderer; nothing is sent to the client portal from here.
const MAX_PIXELS=12_000_000;
async function decode(file){
 // Native support varies by device; fall back to image element for formats the browser can open.
 if(typeof createImageBitmap==='function'){try{return await createImageBitmap(file,{imageOrientation:'from-image'});}catch{}}
 const url=URL.createObjectURL(file);try{const img=new Image();img.src=url;await img.decode();return img;}finally{URL.revokeObjectURL(url);}
}
function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
function jpeg(c,quality){return new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('image_processing_failed')),'image/jpeg',quality));}
export function drawWatermark(c){
 const ctx=c.getContext('2d'),w=c.width,h=c.height,scale=Math.max(12,Math.round(Math.min(w,h)/35)),stepX=scale*8.5,stepY=scale*2.8,range=Math.ceil(Math.hypot(w,h));
 ctx.save();ctx.translate(w/2,h/2);ctx.rotate(-Math.PI/6);ctx.font='700 '+scale+'px system-ui,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineWidth=Math.max(1,scale/14);ctx.fillStyle='rgba(255,255,255,.60)';ctx.strokeStyle='rgba(0,0,0,.39)';
 for(let r=-Math.ceil(range/stepY);r<=Math.ceil(range/stepY);r++)for(let col=-Math.ceil(range/stepX);col<=Math.ceil(range/stepX);col++){const x=col*stepX+(r%2?stepX/2:0),y=r*stepY;ctx.strokeText('YULI VISUALS',x,y);ctx.fillText('YULI VISUALS',x,y);}
 ctx.restore();
}
export async function preparePhoto(file){
 if(file.size>30*1024*1024)throw Error('image_size');
 const image=await decode(file);
 const w=image.width||image.naturalWidth,h=image.height||image.naturalHeight;
 let final,preview;
 try{
  if(w<32||h<32||w*h>MAX_PIXELS||w>6000||h>6000)throw Error('image_dimensions');
  final=canvas(w,h);const fc=final.getContext('2d');fc.fillStyle='white';fc.fillRect(0,0,w,h);fc.drawImage(image,0,0,w,h);
  const ratio=Math.min(1,1000/Math.max(w,h));preview=canvas(Math.round(w*ratio),Math.round(h*ratio));const pc=preview.getContext('2d');pc.drawImage(final,0,0,preview.width,preview.height);drawWatermark(preview);
  const previewBlob=await jpeg(preview,.78),finalBlob=await jpeg(final,.94);
  if(previewBlob.size>1024*1024||finalBlob.size>25*1024*1024)throw Error('image_size');
  return {preview:previewBlob,final:finalBlob,width:w,height:h};
 }finally{image.close?.();if(final){final.width=1;final.height=1;}if(preview){preview.width=1;preview.height=1;}}
}
