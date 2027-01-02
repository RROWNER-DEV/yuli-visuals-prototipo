import {googleConfig,connectedGoogle} from './oauth.mjs';
import {googleStorage,r2Storage,sha256,objectKey,imageType,LIMITS} from './storage.mjs';
import {processJPEG,MAX_INPUT,dimensionsAndOrientation,DEVICE_MAX_PIXELS,DEVICE_MAX_EDGE} from './processor.mjs';
const idPattern=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[0-9a-f]{12}$/;
const epoch=()=>Math.floor(Date.now()/1000);
const cap=env=>Number(env.STORAGE_MAX_BYTES);
export function uploadsConfigured(env){return env.UPLOADS_ENABLED==='true'&&['server','device'].includes(env.IMAGE_PROCESSING_MODE)&&Number.isSafeInteger(cap(env))&&cap(env)>0&&(env.STORAGE_PROVIDER==='google'?googleConfig(env):env.STORAGE_PROVIDER==='r2'&&!!env.PHOTOS);}
async function driver(env){return env.STORAGE_PROVIDER==='google'?googleStorage(await connectedGoogle(env)):r2Storage(env.PHOTOS);}
async function raw(request,mode){
 const device=mode==='device',limit=device?LIMITS.preview+LIMITS.final:MAX_INPUT;
 if(request.headers.get('content-type')!==(device?'application/octet-stream':'image/jpeg'))throw Error('invalid_image');
 const declared=Number(request.headers.get('content-length')||0);if(declared>limit)throw Error('image_size');
 const reader=request.body?.getReader();if(!reader)throw Error('invalid_image');let length=0,parts=[];
 while(true){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>limit){await reader.cancel();throw Error('image_size');}parts.push(value);}
 if(!length)throw Error('invalid_image');const b=new Uint8Array(length);let offset=0;for(const part of parts){b.set(part,offset);offset+=part.byteLength;}return b.buffer;
}
export async function validateDevicePair(bytes,previewLength){
 if(!Number.isSafeInteger(previewLength)||previewLength<=0||previewLength>LIMITS.preview||bytes.byteLength-previewLength<=0||bytes.byteLength-previewLength>LIMITS.final)throw Error('image_size');
 const preview=bytes.slice(0,previewLength),final=bytes.slice(previewLength);
 if(imageType(preview)!=='image/jpeg'||imageType(final)!=='image/jpeg')throw Error('invalid_image');
 const p=dimensionsAndOrientation(preview,{clean:true}),f=dimensionsAndOrientation(final,{clean:true,maxPixels:DEVICE_MAX_PIXELS,maxEdge:DEVICE_MAX_EDGE});
 const ratio=Math.min(1,1000/Math.max(f.width,f.height));
 if(p.width!==Math.round(f.width*ratio)||p.height!==Math.round(f.height*ratio)||p.orientation!==1||f.orientation!==1||await sha256(preview)===await sha256(final))throw Error('image_dimensions');
 // This path trusts the authenticated Manager's local renderer. It does NOT attest pixels
 // or guarantee that a malicious studio owner provided a watermark. Private roles remain enforced.
 return {preview,final,type:'image/jpeg',width:f.width,height:f.height,previewWidth:p.width,previewHeight:p.height};
}
export async function uploadRoute({request,env,actor,gallery,respond,fail,makeDriver=driver,process=processJPEG}){
 const db=env.DB;if(!uploadsConfigured(env))return fail('uploads_not_configured',503);
 const g=await db.prepare('SELECT id,state,revision FROM galleries WHERE id=?').bind(gallery).first();if(!g)return fail('not_found',404);
 if(request.method==='GET'){
  const rows=(await db.prepare('SELECT id,position FROM gallery_assets WHERE gallery_id=? ORDER BY position LIMIT 1000').bind(gallery).all()).results;
  const jobs=(await db.prepare('SELECT id,status FROM gallery_uploads WHERE gallery_id=? ORDER BY created_at DESC LIMIT 1000').bind(gallery).all()).results;
  return respond({photos:rows,jobs});
 }
 if(request.method!=='POST')return fail('method_not_allowed',405);
 if(g.state!=='draft')return fail('state_conflict',409);
 const id=request.headers.get('x-upload-id')||'';if(!idPattern.test(id))return fail('invalid_upload_id',400);
 let bytes;try{bytes=await raw(request,env.IMAGE_PROCESSING_MODE);}catch(e){return fail(e.message==='image_size'?'image_size':'invalid_image',400);}
 const digest=await sha256(bytes);
 const prior=await db.prepare('SELECT gallery_id,status,input_digest FROM gallery_uploads WHERE id=?').bind(id).first();
 if(prior){if(prior.gallery_id!==gallery||prior.input_digest!==digest)return fail('upload_id_conflict',409);return prior.status==='complete'?respond({id,status:'complete',reused:true}):fail(prior.status==='pending'?'upload_pending':'upload_requires_review',409);}
 const count=await db.prepare('SELECT COUNT(*) AS n FROM gallery_assets WHERE gallery_id=?').bind(gallery).first();
 if(count.n>=1000)return fail('gallery_limit',409);
 // Reserve before external writes. A stuck job stops later uploads until an admin reconciles it.
 const claimed=await db.prepare("INSERT OR IGNORE INTO gallery_uploads(id,gallery_id,actor,status,input_digest,created_at,updated_at) SELECT ?,?,?,'pending',?,?,? WHERE EXISTS(SELECT 1 FROM galleries WHERE id=? AND state='draft' AND revision=?)").bind(id,gallery,actor,digest,epoch(),epoch(),gallery,g.revision).run();
 if(claimed.meta.changes!==1)return fail('upload_busy',409);
 let written=false;
 try{
  const derived=env.IMAGE_PROCESSING_MODE==='device'?await validateDevicePair(bytes,Number(request.headers.get('x-preview-length'))):await process(bytes);
  const used=await db.prepare('SELECT COALESCE(SUM(size),0) AS bytes FROM storage_objects').first();
  // Unresolved failed uploads with external refs count against the logical cap.
  const orphan=await db.prepare("SELECT COALESCE(SUM(COALESCE(json_extract(preview_ref,'$.size'),0)+COALESCE(json_extract(final_ref,'$.size'),0)),0) AS bytes FROM gallery_uploads WHERE status='failed'").first();
  const total=derived.preview.byteLength+derived.final.byteLength;
  if(used.bytes+orphan.bytes+total>cap(env))throw Error('storage_capacity');
  const d=await makeDriver(env);
  if(d.quota){const q=await d.quota();if(Number.isFinite(q.limit)&&Number.isFinite(q.used)&&q.limit-q.used<total)throw Error('storage_capacity');}
  // A file may have been written if the external request errors; do not retry automatically.
  written=true;
  const p=await d.put({role:'preview',gallery,asset:id,bytes:derived.preview,type:derived.type});
  await db.prepare("UPDATE gallery_uploads SET preview_ref=?,updated_at=? WHERE id=? AND status='pending'").bind(JSON.stringify(p),epoch(),id).run();
  const f=await d.put({role:'final',gallery,asset:id,bytes:derived.final,type:derived.type});
  await db.prepare("UPDATE gallery_uploads SET final_ref=?,updated_at=? WHERE id=? AND status='pending'").bind(JSON.stringify(f),epoch(),id).run();
  const refs=[['preview',p],['final',f]];
  for(const [role,r] of refs)if(r.provider!==env.STORAGE_PROVIDER||r.key!==objectKey(role,gallery,id))throw Error('storage_integrity');
  // Atomic publication of references; never expose partial or unverified assets.
  await db.batch([
   db.prepare("INSERT INTO gallery_assets(id,gallery_id,position,preview_key,final_key) SELECT ?,?,COALESCE((SELECT MAX(position)+1 FROM gallery_assets WHERE gallery_id=?),0),?,? WHERE EXISTS(SELECT 1 FROM galleries WHERE id=? AND state='draft' AND revision=?) AND EXISTS(SELECT 1 FROM gallery_uploads WHERE id=? AND status='pending')").bind(id,gallery,gallery,p.key,f.key,gallery,g.revision,id),
   ...refs.map(([role,r])=>db.prepare('INSERT INTO storage_objects(asset_id,role,provider,object_key,file_id,mime_type,size,digest) VALUES (?,?,?,?,?,?,?,?)').bind(id,role,r.provider,r.key,r.fileId||null,r.type,r.size,r.digest)),
   db.prepare("UPDATE gallery_uploads SET status='complete',updated_at=? WHERE id=? AND status='pending'").bind(epoch(),id),
   db.prepare("INSERT INTO manager_audit(id,gallery_id,actor,action,revision) VALUES (?,?,?,?,?)").bind(crypto.randomUUID(),gallery,actor,'photo_uploaded',g.revision)
  ]);
  return respond({id,status:'complete',width:derived.width,height:derived.height},201);
 }catch(e){
  // Unknown external failure must stop the queue rather than create duplicates/uncapped orphans.
  if(!written){await db.prepare("UPDATE gallery_uploads SET status='failed',updated_at=? WHERE id=? AND status='pending'").bind(epoch(),id).run();return fail(e.message==='storage_capacity'?'storage_capacity':'image_processing_failed',e.message==='storage_capacity'?409:400);}
  // Preserve pending reservation for reconciliation. No automatic deletion of personal files.
  return fail('upload_requires_review',503);
 }
}
