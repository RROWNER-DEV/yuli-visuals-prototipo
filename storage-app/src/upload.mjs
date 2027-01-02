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
const roles=['preview','final'],LEASE=900;
async function buildPlan(env,d,gallery,id,derived){
 const ids=d.reserve?await d.reserve():[null,null];
 const refs={};
 for(const [i,role] of roles.entries())refs[role]={provider:env.STORAGE_PROVIDER,key:objectKey(role,gallery,id),...(ids[i]?{fileId:ids[i]}:{}),type:derived.type,size:derived[role].byteLength,digest:await sha256(derived[role])};
 return {refs,width:derived.width,height:derived.height};
}
async function sameBytes(plan,derived){
 if(plan.width!==derived.width||plan.height!==derived.height)return false;
 for(const role of roles)if(plan.refs[role].type!==derived.type||plan.refs[role].size!==derived[role].byteLength||plan.refs[role].digest!==await sha256(derived[role]))return false;
 return true;
}
function validPlan(plan,env,gallery,id){
 return plan&&Number.isInteger(plan.width)&&Number.isInteger(plan.height)&&roles.every(role=>{const r=plan.refs?.[role];return r?.provider===env.STORAGE_PROVIDER&&r.key===objectKey(role,gallery,id)&&r.type==='image/jpeg'&&Number.isSafeInteger(r.size)&&r.size>0&&r.size<=LIMITS[role]&&/^[a-f0-9]{64}$/.test(r.digest||'')&&(r.provider!=='google'||/^[A-Za-z0-9_-]{8,200}$/.test(r.fileId||''));})&&(env.STORAGE_PROVIDER!=='google'||plan.refs.preview.fileId!==plan.refs.final.fileId);
}
export async function uploadRoute({request,env,actor,gallery,respond,fail,makeDriver=driver,process=processJPEG}){
 const db=env.DB;if(!uploadsConfigured(env))return fail('uploads_not_configured',503);
 const g=await db.prepare('SELECT id,state,revision FROM galleries WHERE id=?').bind(gallery).first();if(!g)return fail('not_found',404);
 if(request.method==='GET'){
  const rows=(await db.prepare('SELECT id,position FROM gallery_assets WHERE gallery_id=? ORDER BY position LIMIT 1000').bind(gallery).all()).results;
  const jobs=(await db.prepare('SELECT id,status,lease_until,recovery_plan IS NOT NULL AS recoverable FROM gallery_uploads WHERE gallery_id=? ORDER BY created_at DESC LIMIT 1000').bind(gallery).all()).results;
  const pending=await db.prepare("SELECT gallery_id FROM gallery_uploads WHERE status='pending'").first();
  return respond({photos:rows,jobs,other_pending_gallery:pending?.gallery_id!==gallery?pending?.gallery_id||null:null});
 }
 const recover=request.method==='PATCH';
 if(request.method!=='POST'&&!recover)return fail('method_not_allowed',405);
 const id=request.headers.get('x-upload-id')||'';if(!idPattern.test(id))return fail('invalid_upload_id',400);
 let bytes,digest;
 if(!recover){try{bytes=await raw(request,env.IMAGE_PROCESSING_MODE);}catch(e){return fail(e.message==='image_size'?'image_size':'invalid_image',400);}digest=await sha256(bytes);}
 let prior=await db.prepare('SELECT * FROM gallery_uploads WHERE id=?').bind(id).first();
 if(prior&&(prior.gallery_id!==gallery||!recover&&prior.input_digest!==digest))return fail('upload_id_conflict',409);
 if(prior?.status==='complete')return respond({id,status:'complete',reused:true});
 if(g.state!=='draft')return fail('state_conflict',409);
 if(recover&&!prior)return fail('not_found',404);
 if(prior&&prior.status!=='pending')return fail('upload_requires_review',409);
 // Older reservations without a persisted plan or lease identity cannot safely be retried.
 if(prior&&!prior.recovery_plan&&!prior.lease_token)return fail('upload_requires_review',409);
 const lease=crypto.randomUUID(),now=epoch();
 if(prior){
  if(prior.lease_until>now)return fail('upload_busy',409);
  if(recover&&!prior.recovery_plan)return fail('upload_source_required',409);
  const claimed=await db.prepare("UPDATE gallery_uploads SET lease_token=?,lease_until=?,updated_at=? WHERE id=? AND gallery_id=? AND status='pending' AND lease_until<=? AND EXISTS(SELECT 1 FROM galleries WHERE id=? AND state='draft' AND revision=?)").bind(lease,now+LEASE,now,id,gallery,now,gallery,g.revision).run();
  if(claimed.meta.changes!==1)return fail('upload_busy',409);
 }else{
  const count=await db.prepare('SELECT COUNT(*) AS n FROM gallery_assets WHERE gallery_id=?').bind(gallery).first();
  if(count.n>=1000)return fail('gallery_limit',409);
  const claimed=await db.prepare("INSERT OR IGNORE INTO gallery_uploads(id,gallery_id,actor,status,input_digest,created_at,updated_at,lease_token,lease_until) SELECT ?,?,?,'pending',?,?,?,?,? WHERE EXISTS(SELECT 1 FROM galleries WHERE id=? AND state='draft' AND revision=?)").bind(id,gallery,actor,digest,now,now,lease,now+LEASE,gallery,g.revision).run();
  if(claimed.meta.changes!==1)return fail('upload_busy',409);
 }
 const release=()=>db.prepare("UPDATE gallery_uploads SET lease_until=0,updated_at=? WHERE id=? AND lease_token=? AND status='pending'").bind(epoch(),id,lease).run();
 const renew=async()=>{const r=await db.prepare("UPDATE gallery_uploads SET lease_until=?,updated_at=? WHERE id=? AND lease_token=? AND status='pending'").bind(epoch()+LEASE,epoch(),id,lease).run();if(r.meta.changes!==1)throw Error('upload_busy');};
 let planned=!!prior?.recovery_plan;
 try{
  let plan=planned?JSON.parse(prior.recovery_plan):null,derived=null;
  if(!recover)derived=env.IMAGE_PROCESSING_MODE==='device'?await validateDevicePair(bytes,Number(request.headers.get('x-preview-length'))):await process(bytes);
  if(planned&&(!validPlan(plan,env,gallery,id)||derived&&!await sameBytes(plan,derived)))throw Error('upload_id_conflict');
  const d=await makeDriver(env);
  const existing={};
  if(planned)for(const role of roles){await renew();existing[role]=!!(await d.lookup({role,gallery,asset:id,ref:plan.refs[role]}));}
  if(recover&&roles.some(role=>!existing[role])){await release();return fail('upload_source_required',409);}
  if(!planned){
   const used=await db.prepare('SELECT COALESCE(SUM(size),0) AS bytes FROM storage_objects').first();
   const orphan=await db.prepare("SELECT COALESCE(SUM(COALESCE(json_extract(preview_ref,'$.size'),0)+COALESCE(json_extract(final_ref,'$.size'),0)),0) AS bytes FROM gallery_uploads WHERE status='failed'").first();
   const total=derived.preview.byteLength+derived.final.byteLength;
   if(used.bytes+orphan.bytes+total>cap(env))throw Error('storage_capacity');
   if(d.quota){const q=await d.quota();if(Number.isFinite(q.limit)&&Number.isFinite(q.used)&&q.limit-q.used<total)throw Error('storage_capacity');}
   plan=await buildPlan(env,d,gallery,id,derived);
   if(!validPlan(plan,env,gallery,id))throw Error('storage_integrity');
   // Persist both provider identities and content hashes BEFORE either provider write.
   const saved=await db.prepare("UPDATE gallery_uploads SET recovery_plan=? WHERE id=? AND lease_token=? AND status='pending' AND recovery_plan IS NULL").bind(JSON.stringify(plan),id,lease).run();
   if(saved.meta.changes!==1)throw Error('upload_busy');
   planned=true;
  }
  const missing=roles.reduce((n,role)=>n+(existing[role]?0:plan.refs[role].size),0);
  if(prior&&missing&&d.quota){const q=await d.quota();if(Number.isFinite(q.limit)&&Number.isFinite(q.used)&&q.limit-q.used<missing)throw Error('storage_capacity');}
  for(const role of roles){
   await renew();const expected=plan.refs[role];
   const ref=existing[role]?expected:await d.put({role,gallery,asset:id,bytes:derived[role],type:derived.type,ref:expected});
   if(ref.provider!==expected.provider||ref.key!==expected.key||ref.fileId!==expected.fileId||ref.digest!==expected.digest||ref.size!==expected.size||ref.type!==expected.type)throw Error('storage_integrity');
   const col=role==='preview'?'preview_ref':'final_ref';
   const saved=await db.prepare("UPDATE gallery_uploads SET "+col+"=?,updated_at=? WHERE id=? AND lease_token=? AND status='pending'").bind(JSON.stringify(ref),epoch(),id,lease).run();
   if(saved.meta.changes!==1)throw Error('upload_busy');
  }
  const p=plan.refs.preview,f=plan.refs.final;
  const committed=await db.batch([
   db.prepare("INSERT INTO gallery_assets(id,gallery_id,position,preview_key,final_key) SELECT ?,?,COALESCE((SELECT MAX(position)+1 FROM gallery_assets WHERE gallery_id=?),0),?,? WHERE EXISTS(SELECT 1 FROM galleries WHERE id=? AND state='draft' AND revision=?) AND EXISTS(SELECT 1 FROM gallery_uploads WHERE id=? AND status='pending' AND lease_token=?)").bind(id,gallery,gallery,p.key,f.key,gallery,g.revision,id,lease),
   ...roles.map(role=>{const r=plan.refs[role];return db.prepare('INSERT INTO storage_objects(asset_id,role,provider,object_key,file_id,mime_type,size,digest) VALUES (?,?,?,?,?,?,?,?)').bind(id,role,r.provider,r.key,r.fileId||null,r.type,r.size,r.digest);}),
   db.prepare("UPDATE gallery_uploads SET status='complete',updated_at=?,lease_until=0 WHERE id=? AND status='pending' AND lease_token=?").bind(epoch(),id,lease),
   db.prepare('INSERT INTO manager_audit(id,gallery_id,actor,action,revision) VALUES (?,?,?,?,?)').bind(crypto.randomUUID(),gallery,actor,prior?'photo_recovered':'photo_uploaded',g.revision)
  ]);
  if(committed[0].meta.changes!==1)throw Error('upload_busy');
  return respond({id,status:'complete',width:plan.width,height:plan.height},201);
 }catch(e){
  if(!planned&&!prior){await db.prepare("UPDATE gallery_uploads SET status='failed',updated_at=?,lease_until=0 WHERE id=? AND lease_token=? AND status='pending' AND recovery_plan IS NULL").bind(epoch(),id,lease).run();}
  else await release();
  if(e.message==='storage_capacity')return fail('storage_capacity',409);
  if(e.message==='upload_id_conflict')return fail('upload_id_conflict',409);
  if(e.message==='upload_busy')return fail('upload_busy',409);
  if(!planned&&!prior)return fail('image_processing_failed',400);
  return fail('upload_requires_review',503);
 }
}
