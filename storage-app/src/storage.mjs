// Storage adapter boundary. Only validated private derivatives are passed here by the server.
// No user-controlled URL, provider key or public sharing link is ever accepted.
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const fileId=/^[A-Za-z0-9_-]{8,200}$/;
const types=new Set(['image/jpeg','image/png','image/webp']);
export const DRIVER_SCOPE='https://www.googleapis.com/auth/drive.file';
export const LIMITS={preview:1024*1024,final:25*1024*1024};
export const sha256=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
export function objectKey(role,gallery,asset){
 if(!Object.hasOwn(LIMITS,role)||!uuid.test(gallery)||!uuid.test(asset))throw Error('invalid_object');
 return role+'/'+gallery+'/'+asset;
}
export function imageType(bytes){
 const b=new Uint8Array(bytes);
 if(b.length>=4&&b[0]===255&&b[1]===216&&b[2]===255&&b.at(-2)===255&&b.at(-1)===217)return 'image/jpeg';
 if(b.length>=20&&[137,80,78,71,13,10,26,10].every((v,i)=>b[i]===v))return 'image/png';
 if(b.length>=12&&String.fromCharCode(...b.slice(0,4))==='RIFF'&&String.fromCharCode(...b.slice(8,12))==='WEBP')return 'image/webp';
 return null;
}
function validate(role,bytes,type){
 if(!Object.hasOwn(LIMITS,role)||!(bytes instanceof ArrayBuffer)||bytes.byteLength===0||bytes.byteLength>LIMITS[role]||!types.has(type)||imageType(bytes)!==type)throw Error('invalid_image');
}
async function bounded(response,max){
 const reader=response.body?.getReader();if(!reader)throw Error('empty_media');
 let n=0,chunks=[];while(true){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>max){await reader.cancel();throw Error('media_too_large');}chunks.push(value);}
 const buf=new Uint8Array(n);let offset=0;for(const c of chunks){buf.set(c,offset);offset+=c.byteLength;}return buf.buffer;
}
function checked(r){if(!r.ok)throw Error(r.status===401||r.status===403?'storage_authorization':'storage_unavailable');return r;}
function secretText(v){return typeof v==='string'&&v.length>0&&v.length<=8192;}
export function googleStorage({getToken,rootFolder,fetcher=fetch}){
 if(!fileId.test(rootFolder||''))throw Error('storage_not_configured');
 const headers=async(extra={})=>{const token=await getToken();if(!secretText(token))throw Error('storage_authorization');return {Authorization:'Bearer '+token,...extra};};
 const api='https://www.googleapis.com/drive/v3/files';
 const upload='https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,size,mimeType,parents,appProperties';
 async function quota(){const r=checked(await fetcher('https://www.googleapis.com/drive/v3/about?fields=storageQuota',{headers:await headers()}));const q=(await r.json()).storageQuota||{};const number=v=>v===undefined?null:Number(v);return {used:number(q.usage),limit:number(q.limit),drive:number(q.usageInDrive)};}
 async function put({role,gallery,asset,bytes,type}){
  const key=objectKey(role,gallery,asset);validate(role,bytes,type);
  const digest=await sha256(bytes);
  const meta={name:key.replaceAll('/','-')+({'image/jpeg':'.jpg','image/png':'.png','image/webp':'.webp'}[type]),mimeType:type,parents:[rootFolder],appProperties:{yuliKey:key,yuliDigest:digest}};
  const start=checked(await fetcher(upload,{method:'POST',headers:await headers({'Content-Type':'application/json','X-Upload-Content-Type':type,'X-Upload-Content-Length':String(bytes.byteLength)}),body:JSON.stringify(meta)}));
  const url=new URL(start.headers.get('location')||'');
  if(url.origin!=='https://www.googleapis.com'||url.pathname!=='/upload/drive/v3/files'||!url.searchParams.has('upload_id'))throw Error('invalid_upload_location');
  const result=checked(await fetcher(url.href,{method:'PUT',headers:await headers({'Content-Type':type,'Content-Length':String(bytes.byteLength)}),body:bytes,redirect:'error'}));
  const f=await result.json();if(!fileId.test(f.id||'')||Number(f.size)!==bytes.byteLength||f.mimeType!==type||!f.parents?.includes(rootFolder)||f.appProperties?.yuliKey!==key||f.appProperties?.yuliDigest!==digest)throw Error('storage_integrity');
  return {provider:'google',fileId:f.id,key,type,size:bytes.byteLength,digest};
 }
 async function get({role,gallery,asset,ref}){
  const key=objectKey(role,gallery,asset);
  if(ref?.provider!=='google'||ref.key!==key||!fileId.test(ref.fileId||'')||!types.has(ref.type)||!Number.isSafeInteger(ref.size)||ref.size<1||ref.size>LIMITS[role]||!/^[a-f0-9]{64}$/.test(ref.digest||''))throw Error('invalid_reference');
  const path=api+'/'+encodeURIComponent(ref.fileId);
  const meta=await checked(await fetcher(path+'?fields=id,size,mimeType,parents,appProperties,trashed',{headers:await headers(),redirect:'error'})).json();
  if(meta.id!==ref.fileId||meta.trashed||!meta.parents?.includes(rootFolder)||meta.appProperties?.yuliKey!==key||meta.appProperties?.yuliDigest!==ref.digest||Number(meta.size)!==ref.size||meta.mimeType!==ref.type)throw Error('storage_integrity');
  const bytes=await bounded(checked(await fetcher(path+'?alt=media',{headers:await headers(),redirect:'error'})),LIMITS[role]);
  validate(role,bytes,ref.type);if(bytes.byteLength!==ref.size||await sha256(bytes)!==ref.digest)throw Error('storage_integrity');
  return {body:bytes,httpMetadata:{contentType:ref.type}};
 }
 return {quota,put,get};
}
export function r2Storage(bucket){
 if(!bucket)throw Error('storage_not_configured');
 return {
  async put({role,gallery,asset,bytes,type}){const key=objectKey(role,gallery,asset);validate(role,bytes,type);const digest=await sha256(bytes);await bucket.put(key,bytes,{httpMetadata:{contentType:type},customMetadata:{digest}});return {provider:'r2',key,type,size:bytes.byteLength,digest};},
  async get({role,gallery,asset,ref}){const key=objectKey(role,gallery,asset);if(ref?.provider!=='r2'||ref.key!==key||!Number.isSafeInteger(ref.size)||ref.size<1||ref.size>LIMITS[role]||!/^[a-f0-9]{64}$/.test(ref.digest||''))throw Error('invalid_reference');const item=await bucket.get(key);if(!item||item.httpMetadata?.contentType!==ref.type||item.customMetadata?.digest!==ref.digest)throw Error('storage_integrity');const bytes=await bounded(new Response(item.body),LIMITS[role]);validate(role,bytes,ref.type);if(bytes.byteLength!==ref.size||await sha256(bytes)!==ref.digest)throw Error('storage_integrity');return {body:bytes,httpMetadata:item.httpMetadata};}
 };
}
