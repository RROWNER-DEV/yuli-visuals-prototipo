import {authorizeURL,exchange,nonce,digest,seal,unseal,googleConfig,connectedGoogle} from './oauth.mjs';
import {uploadsConfigured} from './upload.mjs';
import {googleStorage} from './storage.mjs';
const now=()=>Math.floor(Date.now()/1000);
// Return structured status; never return credentials or storage provider file identifiers.
export async function storageRoute({request,env,actor,respond,fail,fetcher=fetch}){
 const url=new URL(request.url),path=url.pathname,method=request.method,db=env.DB;
 if(path==='/api/storage'&&method==='GET'){
  if(env.STORAGE_PROVIDER==='r2')return respond({enabled:!!env.PHOTOS,connected:!!env.PHOTOS,provider:'r2',uploads:uploadsConfigured(env)});
  if(!googleConfig(env))return respond({enabled:false,connected:false,provider:'google',uploads:false});
  const c=await db.prepare("SELECT status,account_id FROM storage_connections WHERE provider='google'").first();
  if(c?.status!=='connected')return respond({enabled:true,connected:false,provider:'google',uploads:false});
  let quota=null,authorizationRequired=false;try{quota=await googleStorage(await connectedGoogle(env,fetcher)).quota();}catch(e){authorizationRequired=e.message==='storage_authorization';}
  return respond({enabled:true,connected:true,provider:'google',quota,authorizationRequired,canReconnect:!!c.account_id,uploads:!authorizationRequired&&uploadsConfigured(env)});
 }
 if(!googleConfig(env))return fail('storage_not_configured',503);
 const redirect=env.MANAGER_ORIGIN+'/api/storage/google/callback';
 if(['/api/storage/google/start','/api/storage/google/reconnect'].includes(path)&&method==='POST'){
  const action=path.endsWith('/reconnect')?'reconnect':'connect';
  const existing=await db.prepare("SELECT account_id FROM storage_connections WHERE provider='google'").first();
  if(action==='connect'&&existing)return fail('storage_already_connected',409);
  if(action==='reconnect'&&!existing?.account_id)return fail('storage_reconnect_unavailable',409);
  const state=nonce(),verifier=nonce(),stateHash=await digest(state);
  await db.batch([
   db.prepare('DELETE FROM storage_oauth_states WHERE expires_at<=? OR actor=?').bind(now(),actor),
   db.prepare('INSERT INTO storage_oauth_states(state_hash,actor,verifier_cipher,expires_at,action) VALUES (?,?,?,?,?)').bind(stateHash,actor,await seal(verifier,env.STORAGE_ENCRYPTION_KEY,'yuli:oauth:'+stateHash),now()+600,action)
  ]);
  return respond({url:await authorizeURL({clientId:env.GOOGLE_CLIENT_ID,redirect,state,verifier})});
 }
 if(path==='/api/storage/google/callback'&&method==='GET'){
  const state=url.searchParams.get('state')||'',code=url.searchParams.get('code')||'';
  if(!/^[A-Za-z0-9_-]{43}$/.test(state)||!code||code.length>4096||url.searchParams.has('error'))return fail('storage_authorization',400);
  const stateHash=await digest(state),row=await db.prepare('SELECT actor,verifier_cipher,expires_at,action FROM storage_oauth_states WHERE state_hash=?').bind(stateHash).first();
  if(!row||row.actor!==actor||row.expires_at<=now())return fail('storage_authorization',403);
  const consumed=await db.prepare('DELETE FROM storage_oauth_states WHERE state_hash=? AND actor=? AND expires_at>?').bind(stateHash,actor,now()).run();if(consumed.meta.changes!==1)return fail('storage_authorization',403);
  const existing=await db.prepare("SELECT root_folder,account_id,refresh_cipher FROM storage_connections WHERE provider='google'").first();
  if(row.action==='connect'&&existing)return fail('storage_already_connected',409);
  if(row.action==='reconnect'&&!existing?.account_id)return fail('storage_reconnect_unavailable',409);
  const token=await exchange({clientId:env.GOOGLE_CLIENT_ID,clientSecret:env.GOOGLE_CLIENT_SECRET,code,redirect,verifier:await unseal(row.verifier_cipher,env.STORAGE_ENCRYPTION_KEY,'yuli:oauth:'+stateHash),fetcher});
  const authorization={Authorization:'Bearer '+token.access_token};
  const account=await fetcher('https://www.googleapis.com/drive/v3/about?fields=user(permissionId)',{headers:authorization,redirect:'error'});
  if(!account.ok)return fail('storage_authorization',403);
  const accountId=(await account.json()).user?.permissionId;
  if(typeof accountId!=='string'||!accountId||accountId.length>200)return fail('storage_authorization',403);
  if(row.action==='reconnect'){
   if(accountId!==existing.account_id)return fail('storage_account_mismatch',403);
   const response=await fetcher('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(existing.root_folder)+'?fields=id,mimeType,trashed,capabilities(canAddChildren)',{headers:authorization,redirect:'error'});
   if(!response.ok)return fail('storage_authorization',403);const f=await response.json();
   if(f.id!==existing.root_folder||f.mimeType!=='application/vnd.google-apps.folder'||f.trashed||f.capabilities?.canAddChildren!==true)return fail('storage_authorization',403);
   const changed=await db.prepare("UPDATE storage_connections SET refresh_cipher=?,status='connected' WHERE provider='google' AND account_id=? AND root_folder=? AND refresh_cipher=?").bind(await seal(token.refresh_token,env.STORAGE_ENCRYPTION_KEY,'yuli:google:refresh'),accountId,existing.root_folder,existing.refresh_cipher).run();
   if(changed.meta.changes!==1)return fail('storage_reconnect_unavailable',409);
   return new Response(null,{status:303,headers:{Location:env.MANAGER_ORIGIN+'/', 'Cache-Control':'no-store','Referrer-Policy':'no-referrer'}});
  }
  // No permission changes or public sharing. New folder only; no access to unrelated files.
  const folder=await fetcher('https://www.googleapis.com/drive/v3/files?fields=id,mimeType',{method:'POST',headers:{Authorization:'Bearer '+token.access_token,'Content-Type':'application/json'},body:JSON.stringify({name:'YuliVisuals Manager',mimeType:'application/vnd.google-apps.folder'}),redirect:'error'});
  if(!folder.ok)return fail('storage_unavailable',503);
  const f=await folder.json();if(!/^[A-Za-z0-9_-]{8,200}$/.test(f.id||'')||f.mimeType!=='application/vnd.google-apps.folder')return fail('storage_unavailable',503);
  await db.prepare("INSERT INTO storage_connections(provider,root_folder,refresh_cipher,status,created_at,account_id) VALUES ('google',?,?,'connected',?,?)").bind(f.id,await seal(token.refresh_token,env.STORAGE_ENCRYPTION_KEY,'yuli:google:refresh'),now(),accountId).run();
  return new Response(null,{status:303,headers:{Location:env.MANAGER_ORIGIN+'/', 'Cache-Control':'no-store','Referrer-Policy':'no-referrer'}});
 }
 return fail('not_found',404);
}
