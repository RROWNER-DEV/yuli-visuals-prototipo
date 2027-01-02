import {uploadRoute,uploadsConfigured} from '../../storage-app/src/upload.mjs';
import {deliveryRoute} from '../../storage-app/src/delivery.mjs';
import {storageRoute} from '../../storage-app/src/manager.mjs';
import {authConfigured,verifyAccess} from './auth.mjs';
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow, noarchive','Permissions-Policy':'camera=(), microphone=(), geolocation=()','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; connect-src 'self'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'"};
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{...headers,'Content-Type':'application/json; charset=utf-8'}});
const error=(code,status)=>json({error:code},status);
const types=['Personal','Boda','Eventos','Negocios','Familia','Otro'];
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
function input(body){
  if(!body||typeof body!=='object'||Array.isArray(body))return null;
  const title=typeof body.title==='string'?body.title.trim():'';
  if(title.length<1||title.length>100||!types.includes(body.session_type))return null;
  const expires=body.expires_at;
  if(expires!==null&&(!/^\d{4}-\d{2}-\d{2}$/.test(expires||'')||Number.isNaN(Date.parse(expires))||new Date(expires).toISOString().slice(0,10)!==expires))return null;
  return {title,session_type:body.session_type,expires_at:expires};
}
async function body(request){
  if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')||''))throw new Error('content');
  const reader=request.body?.getReader();if(!reader)throw new Error('body');
  let length=0;const chunks=[];
  while(true){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>4096){await reader.cancel();throw new Error('size');}chunks.push(value);}
  let bytes=new Uint8Array(length),offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
  return JSON.parse(new TextDecoder().decode(bytes));
}
function config(env,origin){
  return env.MANAGER_ENABLED==='true'&&env.MANAGER_ORIGIN===origin&&authConfigured(env)&&env.DB&&env.ASSETS;
}
const fields='id,title,session_type,state,expires_at,created_at,updated_at,revision';
export async function handle(request,env,verify=verifyAccess){
  const url=new URL(request.url),path=url.pathname;
  if(!config(env,url.origin))return error('manager_not_configured',503);
  const actor=await verify(request,env);
  if(!actor)return error('authentication_required',401);
  if(!path.startsWith('/api/')){
    if(!['GET','HEAD'].includes(request.method))return error('method_not_allowed',405);
    const asset=await env.ASSETS.fetch(request);const h=new Headers(asset.headers);for(const [k,v] of Object.entries(headers))h.set(k,v);
    return new Response(asset.body,{status:asset.status,headers:h});
  }
  const db=env.DB,method=request.method;
  if(!['GET','POST','PATCH'].includes(method))return error('method_not_allowed',405);
  if(method!=='GET'&&request.headers.get('origin')!==env.MANAGER_ORIGIN)return error('origin_rejected',403);
  try{
    if(path==='/api/storage'||path.startsWith('/api/storage/'))return await storageRoute({request,env,actor,respond:json,fail:error});
    if(path==='/api/session'&&method==='GET'){
      const p=await db.prepare('SELECT hide_tour FROM manager_preferences WHERE actor=?').bind(actor).first();
      return json({authenticated:true,hide_tour:!!p?.hide_tour,features:{photos:uploadsConfigured(env),processing:uploadsConfigured(env)?env.IMAGE_PROCESSING_MODE:null,client_portal:uploadsConfigured(env)&&env.PORTAL_LINKS_ENABLED==='true',notifications:env.NOTIFICATIONS_ENABLED==='true'}});
    }
    if(path==='/api/notifications'||path.startsWith('/api/notifications/')){
      if(env.NOTIFICATIONS_ENABLED!=='true')return error('notifications_not_configured',503);
      if(path==='/api/notifications'&&method==='GET'){
        const rows=await db.prepare("SELECT n.id,n.gallery_id,n.kind,n.created_at,n.read_at,g.title FROM manager_notifications n JOIN galleries g ON g.id=n.gallery_id ORDER BY n.read_at IS NOT NULL,n.created_at DESC LIMIT 100").all();
        const count=await db.prepare('SELECT COUNT(*) AS n FROM manager_notifications WHERE read_at IS NULL').first();
        return json({notifications:rows.results,unread:count.n});
      }
      const nid=path.split('/')[3];
      if(method==='PATCH'&&path==='/api/notifications/'+nid&&uuid.test(nid||'')){
        let b;try{b=await body(request);}catch{return error('invalid_body',400);}
        if(b?.read!==true)return error('invalid_action',400);
        const r=await db.prepare('UPDATE manager_notifications SET read_at=COALESCE(read_at,?),read_by=COALESCE(read_by,?) WHERE id=?').bind(Math.floor(Date.now()/1000),actor,nid).run();
        return r.meta.changes===1?json({ok:true}):error('not_found',404);
      }
      return error('method_not_allowed',405);
    }
    if(path==='/api/preferences'&&method==='PATCH'){
      let b;try{b=await body(request);}catch{return error('invalid_body',400);}
      if(typeof b?.hide_tour!=='boolean')return error('invalid_preference',400);
      await db.prepare("INSERT INTO manager_preferences(actor,hide_tour) VALUES (?,?) ON CONFLICT(actor) DO UPDATE SET hide_tour=excluded.hide_tour, updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')").bind(actor,Number(b.hide_tour)).run();
      return json({hide_tour:b.hide_tour});
    }
    if(path==='/api/galleries'&&method==='GET'){
      const result=await db.prepare('SELECT '+fields+' FROM galleries ORDER BY updated_at DESC,id LIMIT 100').all();
      return json({galleries:result.results,limit:100});
    }
    if(path==='/api/galleries'&&method==='POST'){
      let b;try{b=input(await body(request));}catch{return error('invalid_body',400);}
      if(!b)return error('invalid_gallery',400);
      const id=crypto.randomUUID();
      await db.batch([
        db.prepare('INSERT INTO galleries(id,title,session_type,expires_at) VALUES (?,?,?,?)').bind(id,b.title,b.session_type,b.expires_at),
        db.prepare('INSERT INTO manager_audit(id,gallery_id,actor,action,revision) VALUES (?,?,?,?,1)').bind(crypto.randomUUID(),id,actor,'created')
      ]);
      return json({gallery:await db.prepare('SELECT '+fields+' FROM galleries WHERE id=?').bind(id).first()},201);
    }
    const id=path.split('/')[3];
    if(path==='/api/galleries/'+id+'/photos'&&uuid.test(id||''))return await uploadRoute({request,env,actor,gallery:id,respond:json,fail:error});
    if(path==='/api/galleries/'+id+'/workflow'&&uuid.test(id||'')&&method==='POST'){let b;try{b=await body(request);}catch{return error('invalid_body',400);}return await deliveryRoute({env,actor,gallery:id,body:b,respond:json,fail:error});}
    if(path==='/api/galleries/'+id+'/portal'&&uuid.test(id||'')){
      let origin;try{origin=new URL(env.PORTAL_ORIGIN);}catch{return error('portal_not_configured',503);}
      if(env.PORTAL_LINKS_ENABLED!=='true'||origin.protocol!=='https:'||origin.origin!==env.PORTAL_ORIGIN)return error('portal_not_configured',503);
      const g=await db.prepare('SELECT '+fields+' FROM galleries WHERE id=?').bind(id).first();
      if(!g)return error('not_found',404);
      const active=await db.prepare('SELECT id,expires_at,max_selection,submitted_at,selected_json FROM portal_grants WHERE gallery_id=? AND revoked_at IS NULL').bind(id).first();
      if(method==='GET')return json({access:active||null});
      const now=Math.floor(Date.now()/1000);
      if(method==='PATCH'){
        let b;try{b=await body(request);}catch{return error('invalid_body',400);}
        if(b?.revoke!==true)return error('invalid_action',400);
        if(!active)return error('not_found',404);
        await db.batch([
          db.prepare('UPDATE portal_grants SET revoked_at=? WHERE id=? AND revoked_at IS NULL').bind(now,active.id),
          db.prepare('INSERT INTO manager_audit(id,gallery_id,actor,action,revision) SELECT ?,?,?,?,? WHERE changes()=1').bind(crypto.randomUUID(),id,actor,'portal_revoked',g.revision)
        ]);return json({revoked:true});
      }
      if(method==='POST'){
        let b;try{b=await body(request);}catch{return error('invalid_body',400);}
        if(!Number.isInteger(b?.days)||b.days<1||b.days>90||!Number.isInteger(b?.max_selection)||b.max_selection<1||b.max_selection>100)return error('invalid_access',400);
        if(g.state!=='selection'||active)return error('state_conflict',409);
        const count=await db.prepare('SELECT COUNT(*) AS n FROM gallery_assets WHERE gallery_id=?').bind(id).first();
        const prior=await db.prepare('SELECT id FROM portal_grants WHERE gallery_id=? AND submitted_at IS NOT NULL LIMIT 1').bind(id).first();
        if(prior||count.n>1000||count.n<b.max_selection)return error('state_conflict',409);
        const expiry=Math.min(now+b.days*86400,g.expires_at?Math.floor(Date.parse(g.expires_at+'T23:59:59Z')/1000):Infinity);
        if(expiry<=now)return error('state_conflict',409);
        const hex=a=>Array.from(new Uint8Array(a),v=>v.toString(16).padStart(2,'0')).join('');
        const token=hex(crypto.getRandomValues(new Uint8Array(32))),digest=hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token)));
        const grantId=crypto.randomUUID();
        const result=await db.batch([
          db.prepare("INSERT OR IGNORE INTO portal_grants(id,gallery_id,token_hash,expires_at,max_selection,created_at) SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM galleries WHERE id=? AND state='selection' AND revision=?) AND NOT EXISTS(SELECT 1 FROM portal_grants WHERE gallery_id=? AND submitted_at IS NOT NULL)").bind(grantId,id,digest,expiry,b.max_selection,now,id,g.revision,id),
          db.prepare('INSERT INTO manager_audit(id,gallery_id,actor,action,revision) SELECT ?,?,?,?,? WHERE changes()=1').bind(crypto.randomUUID(),id,actor,'portal_issued',g.revision)
        ]);
        if(result[0].meta.changes!==1)return error('state_conflict',409);
        return json({url:origin.origin+'/#'+token,expires_at:expiry},201);
      }
    }
    if(path==='/api/galleries/'+id&&uuid.test(id||'')){
      if(method==='GET'){
        const g=await db.prepare('SELECT '+fields+' FROM galleries WHERE id=?').bind(id).first();
        return g?json({gallery:g}):error('not_found',404);
      }
      if(method==='PATCH'){
        let b;try{b=await body(request);}catch{return error('invalid_body',400);}
        if(!Number.isInteger(b?.revision)||b.revision<1)return error('revision_required',400);
        const old=await db.prepare('SELECT '+fields+' FROM galleries WHERE id=?').bind(id).first();
        if(!old)return error('not_found',404);
        if(old.revision!==b.revision)return error('revision_conflict',409);
        const archive=b.archive===true, restore=b.restore===true;
        if(archive&&restore)return error('invalid_action',400);
        if(archive&&old.state!=='draft'||restore&&old.state!=='archived'||!archive&&!restore&&old.state!=='draft')return error('state_conflict',409);
        const values=archive||restore?old:input(b);
        if(!values)return error('invalid_gallery',400);
        const state=archive?'archived':restore?'draft':old.state;
        // D1 batch is atomic. Use changes() immediately after guarded update.
        const results=await db.batch([
          db.prepare("UPDATE galleries SET title=?,session_type=?,expires_at=?,state=?,revision=revision+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND revision=? AND NOT EXISTS(SELECT 1 FROM gallery_uploads WHERE gallery_id=? AND status='pending')").bind(values.title,values.session_type,values.expires_at,state,id,b.revision,id),
          db.prepare('INSERT INTO manager_audit(id,gallery_id,actor,action,revision) SELECT ?,?,?,?,? WHERE changes()=1').bind(crypto.randomUUID(),id,actor,archive?'archived':restore?'restored':'edited',b.revision+1)
        ]);
        if(results[0].meta.changes!==1)return error('revision_conflict',409);
        return json({gallery:await db.prepare('SELECT '+fields+' FROM galleries WHERE id=?').bind(id).first()});
      }
    }
    return error('not_found',404);
  }catch{return error('storage_unavailable',503);}
}
export default {fetch:(request,env)=>handle(request,env)};
