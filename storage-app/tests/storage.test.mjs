import {test} from 'node:test';
import assert from 'node:assert/strict';
import {googleStorage,r2Storage,objectKey,sha256,DRIVER_SCOPE} from '../src/storage.mjs';
import {authorizeURL,nonce,digest,seal,unseal,exchange,refresh} from '../src/oauth.mjs';
const gallery=crypto.randomUUID(),asset=crypto.randomUUID(),other=crypto.randomUUID();
const bytes=Uint8Array.of(255,216,255,224,1,2,3,255,217).buffer;
const root='rootFolder123',id='driveFile12345',type='image/jpeg',token='fictional_token';
const digestValue=await sha256(bytes),key=objectKey('preview',gallery,asset);
test('OAuth uses narrow scope, PKCE, authenticated encryption and refresh',async()=>{
 const secret=nonce(),state=nonce(),verifier=nonce();
 const u=new URL(await authorizeURL({clientId:'test',redirect:'https://example.test/callback',state,verifier}));
 assert.equal(u.origin,'https://accounts.google.com');assert.equal(u.searchParams.get('scope'),DRIVER_SCOPE);
 assert.equal(u.searchParams.get('code_challenge'),await digest(verifier));assert.equal(u.searchParams.get('state'),state);
 const cipher=await seal('fictional refresh',secret,'yuli:google:refresh');assert.ok(!cipher.includes('fictional'));assert.equal(await unseal(cipher,secret,'yuli:google:refresh'),'fictional refresh');
 await assert.rejects(unseal(cipher,secret,'another context'));await assert.rejects(unseal(cipher,nonce(),'yuli:google:refresh'));
 const fetcher=async (url,options)=>{assert.equal(url,'https://oauth2.googleapis.com/token');assert.equal(options.redirect,'error');assert.equal(options.body.get('client_secret'),'test');return Response.json({access_token:token,refresh_token:'fake_refresh',token_type:'Bearer',scope:DRIVER_SCOPE});};
 assert.equal((await exchange({clientId:'test',clientSecret:'test',code:'fake',redirect:'https://example.test/callback',verifier,fetcher})).refresh_token,'fake_refresh');
 assert.equal((await refresh({clientId:'test',clientSecret:'test',refreshToken:'fake',fetcher})).access_token,token);
});
test('Google resumable upload, quota, private role and integrity checks',async()=>{
 let meta={id,size:bytes.byteLength,mimeType:type,parents:[root],appProperties:{yuliKey:key,yuliDigest:digestValue}},media=bytes,evil=false;
 const requests=[];
 const fetcher=async (url,o)=>{requests.push(url);assert.equal(o.headers.Authorization,'Bearer '+token);
  if(url.includes('/about?'))return Response.json({storageQuota:{usage:'100',limit:'1000',usageInDrive:'80'}});
  if(o.method==='POST'){assert.deepEqual(JSON.parse(o.body).parents,[root]);return new Response(null,{headers:{Location:evil?'https://evil.test/upload?upload_id=secret':'https://www.googleapis.com/upload/drive/v3/files?upload_id=fictional'}});}
  if(o.method==='PUT'){assert.deepEqual(o.body,bytes);return Response.json(meta);}
  if(url.includes('alt=media'))return new Response(media,{headers:{'Content-Type':type}});
  return Response.json(meta);
 };
 const d=googleStorage({rootFolder:root,getToken:async()=>token,fetcher});
 assert.deepEqual(await d.quota(),{used:100,limit:1000,drive:80});
 const ref=await d.put({role:'preview',gallery,asset,bytes,type});assert.equal(ref.digest,digestValue);
 assert.deepEqual((await d.get({role:'preview',gallery,asset,ref})).body,bytes);
 await assert.rejects(d.get({role:'final',gallery,asset,ref}));await assert.rejects(d.get({role:'preview',gallery:other,asset,ref}));
 media=Uint8Array.of(255,216,255,224,9,9,9,255,217).buffer;await assert.rejects(d.get({role:'preview',gallery,asset,ref}),/integrity/);
 meta={...meta,parents:['unrelatedFolder']};await assert.rejects(d.get({role:'preview',gallery,asset,ref}),/integrity/);
 evil=true;await assert.rejects(d.put({role:'preview',gallery,asset,bytes,type}),/invalid_upload_location/);
 assert.ok(!requests.some(u=>u.startsWith('https://evil.test')));
 await assert.rejects(d.put({role:'preview',gallery,asset,bytes,type:'image/png'}),/invalid_image/);
});
test('R2 implementation shares role-key and digest checks',async()=>{
 const m=new Map();const d=r2Storage({put:async(k,b,o)=>m.set(k,{body:b,...o}),get:async k=>m.get(k)});
 const ref=await d.put({role:'preview',gallery,asset,bytes,type});
 assert.deepEqual((await d.get({role:'preview',gallery,asset,ref})).body,bytes);
 await assert.rejects(d.get({role:'final',gallery,asset,ref}));
});

test('Google reserves stable IDs before writes and verifies a retry conflict without duplication',async()=>{
 const ids=[id,'driveFinal12345'],meta={id,size:bytes.byteLength,mimeType:type,parents:[root],appProperties:{yuliKey:key,yuliDigest:digestValue}};
 let created=false,writes=0;
 const fetcher=async(url,o)=>{
  if(url.includes('/generateIds?'))return Response.json({ids});
  if(o.method==='POST'){assert.equal(JSON.parse(o.body).id,id);if(created)return new Response(null,{status:409});return new Response(null,{headers:{Location:'https://www.googleapis.com/upload/drive/v3/files?upload_id=fictional'}});}
  if(o.method==='PUT'){writes++;created=true;throw Error('response_lost');}
  if(url.includes('alt=media'))return new Response(bytes);
  return created?Response.json(meta):new Response(null,{status:404});
 };
 const driver=googleStorage({rootFolder:root,getToken:async()=>token,fetcher});
 assert.deepEqual(await driver.reserve(),ids);
 const ref={provider:'google',fileId:id,key,type,size:bytes.byteLength,digest:digestValue},args={role:'preview',gallery,asset,bytes,type,ref};
 assert.equal(await driver.lookup(args),null);
 await assert.rejects(driver.put(args),/response_lost/);
 assert.deepEqual(await driver.put(args),ref);assert.equal(writes,1);
 assert.deepEqual((await driver.get(args)).body,bytes);
});
