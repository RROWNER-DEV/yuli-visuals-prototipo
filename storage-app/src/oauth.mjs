import {DRIVER_SCOPE} from './storage.mjs';
const enc=new TextEncoder(),dec=new TextDecoder();
const random=n=>crypto.getRandomValues(new Uint8Array(n));
const base64url=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
const decode=s=>Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')+'='.repeat((4-s.length%4)%4)),c=>c.charCodeAt(0));
export const nonce=()=>base64url(random(32));
export const digest=async s=>base64url(await crypto.subtle.digest('SHA-256',enc.encode(s)));
async function key(secret){const bytes=decode(secret);if(bytes.length!==32)throw Error('invalid_encryption_key');return crypto.subtle.importKey('raw',bytes,'AES-GCM',false,['encrypt','decrypt']);}
export async function seal(value,secret,context){const iv=random(12);const result=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(context)},await key(secret),enc.encode(value));return base64url(iv)+'.'+base64url(result);}
export async function unseal(value,secret,context){const [a,b]=value.split('.');return dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(a),additionalData:enc.encode(context)},await key(secret),decode(b)));}
export async function authorizeURL({clientId,redirect,state,verifier}){
 const u=new URL('https://accounts.google.com/o/oauth2/v2/auth');u.search=new URLSearchParams({client_id:clientId,redirect_uri:redirect,response_type:'code',scope:DRIVER_SCOPE,access_type:'offline',prompt:'consent',state,code_challenge:await digest(verifier),code_challenge_method:'S256'});return u.href;
}
async function token(params,fetcher){const r=await fetcher('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(params),redirect:'error'});if(!r.ok)throw Error('storage_authorization');const v=await r.json();if(typeof v.access_token!=='string'||v.token_type?.toLowerCase()!=='bearer')throw Error('storage_authorization');return v;}
export async function exchange({clientId,clientSecret,code,redirect,verifier,fetcher=fetch}){const v=await token({client_id:clientId,client_secret:clientSecret,code,redirect_uri:redirect,code_verifier:verifier,grant_type:'authorization_code'},fetcher);if(!v.refresh_token||!v.scope?.split(' ').includes(DRIVER_SCOPE))throw Error('storage_authorization');return v;}
export async function refresh({clientId,clientSecret,refreshToken,fetcher=fetch}){return token({client_id:clientId,client_secret:clientSecret,refresh_token:refreshToken,grant_type:'refresh_token'},fetcher);}
export function googleConfig(env){return env.GOOGLE_STORAGE_ENABLED==='true'&&!!env.GOOGLE_CLIENT_ID&&!!env.GOOGLE_CLIENT_SECRET&&typeof env.STORAGE_ENCRYPTION_KEY==='string'&&/^[A-Za-z0-9_-]{43}$/.test(env.STORAGE_ENCRYPTION_KEY);}
export async function connectedGoogle(env,fetcher=fetch){
 if(!googleConfig(env))throw Error('storage_not_configured');
 const c=await env.DB.prepare("SELECT root_folder,refresh_cipher FROM storage_connections WHERE provider='google' AND status='connected'").first();if(!c)throw Error('storage_not_connected');
 // In-memory per request only; never expose token to the browser.
 let cached;
 return {rootFolder:c.root_folder,fetcher,getToken:async()=>{if(!cached){const t=await unseal(c.refresh_cipher,env.STORAGE_ENCRYPTION_KEY,'yuli:google:refresh');cached=(await refresh({clientId:env.GOOGLE_CLIENT_ID,clientSecret:env.GOOGLE_CLIENT_SECRET,refreshToken:t,fetcher})).access_token;}return cached;}};
}
