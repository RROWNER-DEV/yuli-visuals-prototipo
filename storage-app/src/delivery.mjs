const idPattern=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const next={publish:['draft','selection'],prepare:['selection','ready'],deliver:['ready','delivered']};
export async function deliveryRoute({env,gallery,actor,body,respond,fail}){
 if(env.UPLOADS_ENABLED!=='true'||env.PORTAL_LINKS_ENABLED!=='true')return fail('delivery_not_configured',503);
 const t=Object.hasOwn(next,body?.action)?next[body.action]:null;
 if(!t||!Number.isInteger(body.revision)||body.revision<1)return fail('invalid_action',400);
 const db=env.DB,g=await db.prepare('SELECT state,revision FROM galleries WHERE id=?').bind(gallery).first();
 if(!g)return fail('not_found',404);if(g.state!==t[0]||g.revision!==body.revision)return fail('state_conflict',409);
 const assets=(await db.prepare("SELECT a.id,p.provider AS preview_provider,f.provider AS final_provider FROM gallery_assets a JOIN storage_objects p ON p.asset_id=a.id AND p.role='preview' JOIN storage_objects f ON f.asset_id=a.id AND f.role='final' WHERE a.gallery_id=?").bind(gallery).all()).results;
 const count=await db.prepare('SELECT COUNT(*) AS n FROM gallery_assets WHERE gallery_id=?').bind(gallery).first();
 if(!assets.length||assets.length!==count.n||assets.some(a=>a.preview_provider!==env.STORAGE_PROVIDER||a.final_provider!==env.STORAGE_PROVIDER))return fail('assets_incomplete',409);
 const pending=await db.prepare("SELECT id FROM gallery_uploads WHERE gallery_id=? AND status='pending'").bind(gallery).first();if(pending)return fail('upload_busy',409);
 let grant=null;
 if(t[0]!=='draft'){
  grant=await db.prepare('SELECT id,selected_json,submitted_at FROM portal_grants WHERE gallery_id=? AND revoked_at IS NULL AND expires_at>?').bind(gallery,Math.floor(Date.now()/1000)).first();
  let selected;try{selected=JSON.parse(grant?.selected_json);}catch{}
  if(!grant?.submitted_at||!Array.isArray(selected)||!selected.length||selected.some(id=>!idPattern.test(id)||!assets.some(a=>a.id===id)))return fail('selection_incomplete',409);
 }
 // Revision compare and pending job checked atomically. Grant revocation checked again on update.
 const statements=[
  db.prepare("UPDATE galleries SET state=?,revision=revision+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND state=? AND revision=? AND NOT EXISTS(SELECT 1 FROM gallery_uploads WHERE gallery_id=? AND status='pending') AND (? IS NULL OR EXISTS(SELECT 1 FROM portal_grants WHERE id=? AND revoked_at IS NULL AND expires_at>? AND submitted_at IS NOT NULL))").bind(t[1],gallery,t[0],g.revision,gallery,grant?.id||null,grant?.id||null,Math.floor(Date.now()/1000)),
  db.prepare('INSERT INTO manager_audit(id,gallery_id,actor,action,revision) SELECT ?,?,?,?,? WHERE changes()=1').bind(crypto.randomUUID(),gallery,actor,'gallery_'+body.action,g.revision+1)
 ];
 const r=await db.batch(statements);return r[0].meta.changes===1?respond({state:t[1],revision:g.revision+1}):fail('state_conflict',409);
}
