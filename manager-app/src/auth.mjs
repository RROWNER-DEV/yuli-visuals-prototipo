const cache = new Map();
const decoder = new TextDecoder();
const decode = (value) => Uint8Array.from(atob(value.replace(/-/g,'+').replace(/_/g,'/')), c=>c.charCodeAt(0));
function object(value) { return JSON.parse(decoder.decode(decode(value))); }
export function authConfigured(env) {
  return /^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(env.ACCESS_ISSUER || '') &&
    typeof env.ACCESS_AUDIENCE === 'string' && env.ACCESS_AUDIENCE.length >= 16 &&
    typeof env.ADMIN_EMAILS === 'string' && env.ADMIN_EMAILS.split(',').some(e => e.trim());
}
export async function verifyAccess(request, env, fetcher = fetch) {
  if (!authConfigured(env)) return null;
  const jwt = request.headers.get('Cf-Access-Jwt-Assertion');
  if (!jwt || jwt.length > 10000) return null;
  try {
    const parts = jwt.split('.');
    if(parts.length !== 3 || parts.some(p=>!/^[A-Za-z0-9_-]+$/.test(p))) return null;
    const [header, claims] = parts.slice(0,2).map(object);
    const now = Math.floor(Date.now()/1000);
    if(header.alg!=='RS256' || typeof header.kid!=='string' || claims.iss!==env.ACCESS_ISSUER ||
      !Array.isArray(claims.aud) || !claims.aud.includes(env.ACCESS_AUDIENCE) ||
      !Number.isFinite(claims.exp) || claims.exp<=now || !Number.isFinite(claims.iat) || claims.iat>now+60 ||
      (claims.nbf!==undefined && (!Number.isFinite(claims.nbf)||claims.nbf>now+60))) return null;
    const email = typeof claims.email==='string' ? claims.email.toLowerCase() : '';
    if (!env.ADMIN_EMAILS.split(',').map(e=>e.trim().toLowerCase()).includes(email) || !email) return null;
    let entry=cache.get(env.ACCESS_ISSUER);
    if(!entry || entry.until<Date.now() || !entry.keys.some(k=>k.kid===header.kid)) {
      const response=await fetcher(env.ACCESS_ISSUER+'/cdn-cgi/access/certs',{redirect:'error',signal:AbortSignal.timeout(5000)});
      if(!response.ok) return null;
      const result=await response.json();
      if(!Array.isArray(result.keys)) return null;
      entry={keys:result.keys,until:Date.now()+300000};
      cache.set(env.ACCESS_ISSUER,entry);
    }
    const jwk=entry.keys.find(k=>k.kid===header.kid && k.kty==='RSA');
    if(!jwk) return null;
    const key=await crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
    const valid=await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,decode(parts[2]),new TextEncoder().encode(parts[0]+'.'+parts[1]));
    return valid ? email : null;
  } catch { return null; }
}

