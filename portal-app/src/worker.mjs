import {googleStorage,r2Storage} from '../../storage-app/src/storage.mjs';
import {connectedGoogle,googleConfig} from '../../storage-app/src/oauth.mjs';
const security={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow, noarchive','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'",'Permissions-Policy':'camera=(), microphone=(), geolocation=()'};
const json=(v,status=200,extra={})=>new Response(JSON.stringify(v),{status,headers:{...security,'Content-Type':'application/json; charset=utf-8',...extra}});
const fail=(status)=>json({error:'gallery_unavailable'},status);
const tokenPattern=/^[a-f0-9]{64}$/;
const idPattern=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const now=()=>Math.floor(Date.now()/1000);
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
export const secret=()=>hex(crypto.getRandomValues(new Uint8Array(32)));
export const hash=async t=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t)));
async function body(request){
 if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')||''))throw Error();
 const reader=request.body?.getReader();if(!reader)throw Error();let length=0,chunks=[];
 while(true){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>8192){await reader.cancel();throw Error();}chunks.push(value);}
 const b=new Uint8Array(length);let offset=0;for(const c of chunks){b.set(c,offset);offset+=c.length;}return JSON.parse(new TextDecoder().decode(b));
}
const validGrant="p.revoked_at IS NULL AND p.expires_at>? AND g.state IN ('selection','ready','delivered') AND (g.expires_at IS NULL OR g.expires_at>=date('now'))";
const grantFields='p.id AS grant_id,p.gallery_id,p.expires_at,p.max_selection,p.selected_json,p.submitted_at,g.title,g.state';
const grantJoin=' FROM portal_grants p JOIN galleries g ON g.id=p.gallery_id ';
async function session(request,db){
 const cookies=(request.headers.get('cookie')||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith('__Host-yuli_portal='));
 if(cookies.length!==1)return null;const t=cookies[0].split('=')[1];if(!tokenPattern.test(t||''))return null;
 return db.prepare('SELECT '+grantFields+grantJoin+'JOIN portal_sessions s ON s.grant_id=p.id WHERE s.token_hash=? AND s.expires_at>? AND '+validGrant).bind(await hash(t),now(),now()).first();
}
const safeSelected=p=>{try{const ids=JSON.parse(p.selected_json);return Array.isArray(ids)?ids.filter(x=>typeof x==='string'&&idPattern.test(x)):[];}catch{return [];}};
export async function handle(request,env){
 const u=new URL(request.url),path=u.pathname,method=request.method;
 if(env.PORTAL_ENABLED!=='true'||u.protocol!=='https:'||u.origin!==env.PORTAL_ORIGIN||!env.DB||!env.ASSETS||!(env.STORAGE_PROVIDER==='google'?googleConfig(env):env.STORAGE_PROVIDER==='r2'&&env.PHOTOS))return fail(503);
 if(!path.startsWith('/api/')){
  if(!['GET','HEAD'].includes(method)||!['/','/index.html','/client-portal.css','/client-portal.mjs','/portal.mjs'].includes(path))return fail(404);
  const a=await env.ASSETS.fetch(request),h=new Headers(a.headers);for(const [k,v] of Object.entries(security))h.set(k,v);return new Response(a.body,{status:a.status,headers:h});
 }
 if(method!=='GET'&&method!=='POST')return fail(405);
 if(method==='POST'&&request.headers.get('origin')!==env.PORTAL_ORIGIN)return fail(403);
 const db=env.DB;
 try{
 if(path==='/api/exchange'&&method==='POST'){
  let b;try{b=await body(request);}catch{return fail(400);}
  if(typeof b?.token!=='string'||!tokenPattern.test(b.token))return fail(401);
  const grant=await db.prepare('SELECT '+grantFields+grantJoin+'WHERE p.token_hash=? AND '+validGrant).bind(await hash(b.token),now()).first();if(!grant)return fail(401);
  const sessionToken=secret(),expires=Math.min(grant.expires_at,now()+8*3600);
  await db.prepare('INSERT INTO portal_sessions(token_hash,grant_id,expires_at) VALUES (?,?,?)').bind(await hash(sessionToken),grant.grant_id,expires).run();
  return json({ok:true},200,{'Set-Cookie':'__Host-yuli_portal='+sessionToken+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+Math.max(0,expires-now())});
 }
 const p=await session(request,db);if(!p)return fail(401);const selected=safeSelected(p);
 if(path==='/api/gallery'&&method==='GET'){
  const all=(await db.prepare('SELECT id,position,final_key FROM gallery_assets WHERE gallery_id=? ORDER BY position LIMIT 1000').bind(p.gallery_id).all()).results;
  const photos=all.filter(a=>p.state==='delivered'?selected.includes(a.id)&&a.final_key:true).map(a=>({id:a.id,name:'Foto '+String(a.position+1).padStart(2,'0')}));
  return json({title:p.title,state:p.state==='delivered'?'delivered':'selection',submitted:p.submitted_at!==null||p.state!=='selection',limit:p.max_selection,selected,photos,expires:new Date(p.expires_at*1000).toISOString().slice(0,10)});
 }
 if(path==='/api/selection'&&method==='POST'){
  let b;try{b=await body(request);}catch{return fail(400);}
  if(p.state!=='selection'||p.submitted_at!==null)return fail(409);
  const ids=b?.ids;if(!Array.isArray(ids)||ids.length<1||ids.length>p.max_selection||new Set(ids).size!==ids.length||ids.some(i=>typeof i!=='string'||!idPattern.test(i)))return fail(400);
  const rows=(await db.prepare('SELECT id FROM gallery_assets WHERE gallery_id=?').bind(p.gallery_id).all()).results;
  const known=new Set(rows.map(a=>a.id));if(ids.some(id=>!known.has(id)))return fail(400);
  const r=await db.prepare("UPDATE portal_grants SET selected_json=?,submitted_at=? WHERE id=? AND revoked_at IS NULL AND expires_at>? AND submitted_at IS NULL AND EXISTS(SELECT 1 FROM galleries g WHERE g.id=portal_grants.gallery_id AND g.state='selection' AND (g.expires_at IS NULL OR g.expires_at>=date('now')))").bind(JSON.stringify(ids),now(),p.grant_id,now()).run();
  return r.meta.changes===1?json({ok:true}):fail(409);
 }
 const m=/^\/api\/photos\/([^/]+)\/(preview|final|download)$/.exec(path);
 if(m&&method==='GET'&&idPattern.test(m[1])){
  const final=m[2]!=='preview';
  if(final&&(p.state!=='delivered'||!selected.includes(m[1])))return fail(404);
  if(!final&&p.state==='delivered')return fail(404);
  const a=await db.prepare('SELECT preview_key,final_key FROM gallery_assets WHERE id=? AND gallery_id=?').bind(m[1],p.gallery_id).first();
  const key=final?a?.final_key:a?.preview_key;
  // Only role-specific derivatives from a private bucket; no fallback to originals.
  if(!key||!key.startsWith((final?'final/':'preview/')+p.gallery_id+'/'))return fail(404);
  let object;
  {
   const role=final?'final':'preview';
   const ref=await db.prepare('SELECT provider,object_key AS key,file_id AS fileId,mime_type AS type,size,digest FROM storage_objects WHERE asset_id=? AND role=?').bind(m[1],role).first();
   if(!ref||ref.provider!==env.STORAGE_PROVIDER)return fail(404);
   const driver=env.STORAGE_PROVIDER==='google'?googleStorage(await connectedGoogle(env)):r2Storage(env.PHOTOS);
   object=await driver.get({role,gallery:p.gallery_id,asset:m[1],ref});
  }
  if(!object)return fail(404);
  const type=object.httpMetadata?.contentType;if(!['image/jpeg','image/png','image/webp'].includes(type))return fail(404);
  const h={...security,'Content-Type':type};if(m[2]==='download')h['Content-Disposition']='attachment; filename="YuliVisuals-'+m[1]+'.'+({'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[type])+'"';
  return new Response(object.body,{headers:h});
 }
 return fail(404);
 }catch{return fail(503);}
}
export default {fetch:handle};
