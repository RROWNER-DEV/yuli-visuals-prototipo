import {test} from 'node:test';
import assert from 'node:assert/strict';
import jpeg from 'jpeg-js';
import {processJPEG,watermark} from '../src/processor.mjs';
import {sha256} from '../src/storage.mjs';
const exact=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
function sample(w,h){const data=new Uint8Array(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4;data[i]=40+(x%170);data[i+1]=60+(y%150);data[i+2]=140;data[i+3]=255;}return exact(jpeg.encode({data,width:w,height:h},90).data);}
test('server decodes image, strips source metadata, preserves final dimensions, bakes repeated watermark',async()=>{
 const source=sample(1200,800),r=processJPEG(source);
 assert.deepEqual([r.width,r.height],[1200,800]);assert.deepEqual([r.previewWidth,r.previewHeight],[1000,667]);
 const f=jpeg.decode(new Uint8Array(r.final)),p=jpeg.decode(new Uint8Array(r.preview));assert.equal(f.width,1200);assert.equal(p.width,1000);
 assert.notEqual(await sha256(r.final),await sha256(r.preview));
 // Test each quadrant has substantial light/dark marks, not only a corner.
 const w=800,h=600,base=new Uint8Array(w*h*4).fill(100),after=watermark({data:base.slice(),width:w,height:h}).data;
 for(let q=0;q<4;q++){let changed=0;for(let y=(q>>1)*300;y<(q>>1)*300+300;y++)for(let x=(q%2)*400;x<(q%2)*400+400;x++)if(base[(y*w+x)*4]!==after[(y*w+x)*4])changed++;assert.ok(changed>3000,'watermark quadrant '+q+': '+changed);}
 assert.throws(()=>processJPEG(new Uint8Array([255,216,255,224,255,217]).buffer));
 // Insert fake EXIF user metadata (APP1); processor emits new JPEG and strips it.
 const src=new Uint8Array(source),tag=new TextEncoder().encode('PRIVATE_TEST_GPS_METADATA'),len=tag.length+2,withMeta=new Uint8Array(src.length+tag.length+4);
 withMeta.set(src.slice(0,2));withMeta.set([255,225,len>>8,len&255],2);withMeta.set(tag,6);withMeta.set(src.slice(2),6+tag.length);
 const stripped=processJPEG(withMeta.buffer);assert.ok(!new TextDecoder().decode(stripped.final).includes('PRIVATE_TEST_GPS_METADATA'));
});
test('device pair validation rejects equal originals, mismatched aspect/dimensions, metadata, excessive length',async()=>{
 const {validateDevicePair}=await import('../src/upload.mjs');
 const r=processJPEG(sample(600,400)),combine=(a,b)=>{const out=new Uint8Array(a.byteLength+b.byteLength);out.set(new Uint8Array(a));out.set(new Uint8Array(b),a.byteLength);return out.buffer;};
 const good=await validateDevicePair(combine(r.preview,r.final),r.preview.byteLength);assert.equal(good.width,600);
 await assert.rejects(validateDevicePair(combine(r.final,r.final),r.final.byteLength));
 const wrong=sample(400,600);await assert.rejects(validateDevicePair(combine(wrong,r.final),wrong.byteLength));
 await assert.rejects(validateDevicePair(combine(r.preview,r.final),0));
});

// A 4032x3024 photo must pass the device header validator without raising the Worker decode budget.
test('device accepts common 12.19 MP JPEG; server decode budget remains unchanged',async()=>{
 const {validateDevicePair}=await import('../src/upload.mjs');
 const {dimensionsAndOrientation}=await import('../src/processor.mjs');
 const final=sample(4032,3024),preview=sample(1000,750);
 const bytes=new Uint8Array(preview.byteLength+final.byteLength);bytes.set(new Uint8Array(preview));bytes.set(new Uint8Array(final),preview.byteLength);
 const r=await validateDevicePair(bytes.buffer,preview.byteLength);
 assert.equal(r.width,4032);assert.equal(r.height,3024);
 assert.throws(()=>dimensionsAndOrientation(final),/image_dimensions/);
});
