// Trusted server JPEG processing. Never enabled on a live worker before resource benchmarks.
// Low resolution previews have repeated text physically baked into every region.
import jpeg from 'jpeg-js';
import {imageType,LIMITS} from './storage.mjs';
export const MAX_INPUT=20*1024*1024, MAX_PIXELS=12_000_000;
export const DEVICE_MAX_PIXELS=52_000_000, DEVICE_MAX_EDGE=10000;
const FONT={
 Y:['10001','01010','00100','00100','00100','00100','00100'],
 U:['10001','10001','10001','10001','10001','10001','01110'],
 L:['10000','10000','10000','10000','10000','10000','11111'],
 I:['11111','00100','00100','00100','00100','00100','11111'],
 V:['10001','10001','10001','10001','10001','01010','00100'],
 S:['01111','10000','10000','01110','00001','00001','11110'],
 A:['01110','10001','10001','11111','10001','10001','10001'],
 ' ':['00000','00000','00000','00000','00000','00000','00000']
};
export function dimensionsAndOrientation(bytes,{clean=false,maxPixels=MAX_PIXELS,maxEdge=6000}={}){
 const b=new Uint8Array(bytes),view=new DataView(b.buffer,b.byteOffset,b.byteLength);
 let p=2,dim=null,orientation=1;
 while(p+4<=b.length&&b[p]===255){
  while(b[p]===255)p++;const marker=b[p++];if(marker===0xda||marker===0xd9)break;
  if(marker===0x01||(marker>=0xd0&&marker<=0xd7))continue;
  if(p+2>b.length)throw Error('invalid_image');
  const size=view.getUint16(p);if(size<2||p+size>b.length)throw Error('invalid_image');
  const start=p+2,end=p+size;
  if(clean&&([0xe1,0xed,0xfe].includes(marker)))throw Error('image_metadata');
  if([0xc0,0xc1,0xc2].includes(marker)){if(size<8||dim)throw Error('invalid_image');dim={height:view.getUint16(start+1),width:view.getUint16(start+3)};}
  if(marker===0xe1&&end-start>=14&&String.fromCharCode(...b.slice(start,start+6))==='Exif\0\0'){
   const t=start+6,little=b[t]===73&&b[t+1]===73;
   if((little||b[t]===77&&b[t+1]===77)&&view.getUint16(t+2,little)===42){
    const ifd=t+view.getUint32(t+4,little);
    if(ifd>=t+8&&ifd+2<=end){const count=view.getUint16(ifd,little);for(let i=0;i<count&&ifd+2+(i+1)*12<=end;i++){const e=ifd+2+i*12;if(view.getUint16(e,little)===0x112&&view.getUint16(e+2,little)===3&&view.getUint32(e+4,little)===1){const v=view.getUint16(e+8,little);if(v>=1&&v<=8)orientation=v;break;}}}
   }
  }
  p=end;
 }
 if(!dim||dim.width<32||dim.height<32||dim.width>maxEdge||dim.height>maxEdge||dim.width*dim.height>maxPixels)throw Error('image_dimensions');
 return {...dim,orientation};
}
function resized(data,sourceW,sourceH,orientation,maxEdge){
 const turned=orientation>=5,ow=turned?sourceH:sourceW,oh=turned?sourceW:sourceH;
 const ratio=Math.min(1,maxEdge/Math.max(ow,oh)),width=Math.max(1,Math.round(ow*ratio)),height=Math.max(1,Math.round(oh*ratio)),out=new Uint8Array(width*height*4);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const u=Math.min(ow-1,Math.floor((x+.5)*ow/width)),v=Math.min(oh-1,Math.floor((y+.5)*oh/height));let sx=u,sy=v;
  switch(orientation){case 2:sx=sourceW-1-u;break;case 3:sx=sourceW-1-u;sy=sourceH-1-v;break;case 4:sy=sourceH-1-v;break;case 5:sx=v;sy=u;break;case 6:sx=v;sy=sourceH-1-u;break;case 7:sx=sourceW-1-v;sy=sourceH-1-u;break;case 8:sx=sourceW-1-v;sy=u;break;}
  const i=(sy*sourceW+sx)*4,j=(y*width+x)*4;out[j]=data[i];out[j+1]=data[i+1];out[j+2]=data[i+2];out[j+3]=255;
 }
 return {data:out,width,height};
}
export function watermark(img){
 const {data,width,height}=img,text='YULI VISUALS',scale=Math.max(1,Math.round(Math.min(width,height)/320)),tileW=6*text.length*scale+26*scale,tileH=28*scale;
 const angle=Math.PI/6,c=Math.cos(angle),s=Math.sin(angle);
 const mod=(x,n)=>((x%n)+n)%n;
 // Sample a tiled bitmap after rotation, with alternating rows and a dark shadow/light lettering.
 const glyph=(x,y)=>{const row=Math.floor(y/tileH);const tx=mod(x+(row%2?tileW/2:0),tileW),ty=mod(y,tileH);const ci=Math.floor(tx/(6*scale)),gx=Math.floor(tx/scale)%6,gy=Math.floor(ty/scale);return ci<text.length&&gx<5&&gy<7&&FONT[text[ci]][gy][gx]==='1';};
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){const rx=x*c-y*s,ry=x*s+y*c;const light=glyph(rx,ry),shadow=!light&&glyph(rx-scale,ry-scale);if(!light&&!shadow)continue;const n=(y*width+x)*4,a=light?.56:.34,target=light?255:0;for(let k=0;k<3;k++)data[n+k]=Math.round(data[n+k]*(1-a)+target*a);}
 return img;
}
const exact=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
export function processJPEG(bytes){
 if(!(bytes instanceof ArrayBuffer)||bytes.byteLength>MAX_INPUT||imageType(bytes)!=='image/jpeg')throw Error('invalid_image');
 const source=dimensionsAndOrientation(bytes);
 let decoded;try{decoded=jpeg.decode(new Uint8Array(bytes),{useTArray:true,formatAsRGBA:true,tolerantDecoding:false,maxResolutionInMP:12,maxMemoryUsageInMB:90});}catch{throw Error('invalid_image');}
 if(decoded.width!==source.width||decoded.height!==source.height)throw Error('invalid_image');
 const final=source.orientation===1?{data:decoded.data,width:decoded.width,height:decoded.height}:resized(decoded.data,source.width,source.height,source.orientation,6000);
 // Preserve pixel dimensions; re-encode to strip EXIF/GPS/comments and never overwrite source.
 const preview=watermark(resized(decoded.data,source.width,source.height,source.orientation,1000));
 const finalBytes=exact(jpeg.encode(final,94).data),previewBytes=exact(jpeg.encode(preview,78).data);
 if(finalBytes.byteLength>LIMITS.final||previewBytes.byteLength>LIMITS.preview)throw Error('image_size');
 return {preview:previewBytes,final:finalBytes,type:'image/jpeg',width:final.width,height:final.height,previewWidth:preview.width,previewHeight:preview.height};
}
