'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {webcrypto}=require('node:crypto');
const source=fs.readFileSync(path.join(__dirname,'..','background.js'),'utf8');
const fixture=()=>({magic:'CMGISTPAYLOAD1',version:1,snapshots:{'https://example.test::Demo':{key:'https://example.test::Demo',origin:'https://example.test',label:'Demo',savedAt:'2026-12-30T00:00:00.000Z',cookies:[{name:'session',value:'synthetic-cookie-value',domain:'.example.test',path:'/',session:true,secure:true,storeId:'0'}],count:1}}});
const gid='abcde12345';
function harness(options={}) {
 const local={snapshots:fixture().snapshots,githubAuth:{accessToken:'synthetic-github-token',username:'tester'},...options.local};
 const session={};const calls=[],responses=[],gistListCalls=[],gistPages=[],timers=new Map(),badges=[];let timerId=0,now=Date.now(),handler,storageListener;
 const clone=x=>x===undefined?undefined:structuredClone(x);
 function area(data,which){return {
  async get(keys){if(keys===null||keys===undefined)return clone(data);if(typeof keys==='string')return {[keys]:clone(data[keys])};return Object.fromEntries(keys.map(k=>[k,clone(data[k])]));},
  async set(values){const changes={};for(const [k,v]of Object.entries(values)){changes[k]={oldValue:clone(data[k]),newValue:clone(v)};data[k]=clone(v);}if(storageListener)queueMicrotask(()=>storageListener(changes,which));},
  async remove(keys){for(const k of [].concat(keys))delete data[k];}
 };}
 class Clock extends Date{static now(){return now;}}
 const ctx=vm.createContext({URL,URLSearchParams,TextEncoder,TextDecoder,Blob,Response,CompressionStream:options.noCompression?undefined:CompressionStream,DecompressionStream,Uint8Array,ArrayBuffer,crypto:webcrypto,btoa,atob,AbortController,Date:Clock,
  setTimeout(fn,delay){timers.set(++timerId,{fn,delay});return timerId;},clearTimeout(id){timers.delete(id);},
  fetch:async(url,init)=>{if(url.includes('/gists?')){gistListCalls.push({url,init});const page=gistPages.shift()||{items:[]};return new Response(JSON.stringify(page.items),{headers:{'Content-Type':'application/json',...(page.next?{Link:'<https://api.github.com/gists?per_page=100&page=2>; rel="next"'}:{})}});}calls.push({url,init});if(!responses.length)throw Error('Unexpected network');const r=responses.shift();if(typeof r==='function')return r(url,init);return new Response(JSON.stringify(r.body??r),{status:r.status||200,headers:{'Content-Type':'application/json'}});},
  chrome:{runtime:{id:'test',getManifest:()=>options.firefox?{browser_specific_settings:{gecko:{data_collection_permissions:{optional:['authenticationInfo']}}}}:{},onMessage:{addListener(fn){handler=fn;}}},
   storage:{local:area(local,'local'),session:area(session,'session'),onChanged:{addListener(fn){storageListener=fn;}}},
   cookies:{getAll:async()=>[],getAllCookieStores:async()=>[{id:'0',tabIds:[10]}],set:async c=>c},
   permissions:{contains:async()=>!options.denied,onRemoved:{addListener(){}}},
   action:{
    setBadgeText:async({text})=>{badges.push({type:'text',text});},
    setBadgeBackgroundColor:async({color})=>{badges.push({type:'color',color});}
   }
  }});
 vm.runInContext(source.replace(/const GITHUB_OAUTH_CLIENT_ID = '[^']*';/, `const GITHUB_OAUTH_CLIENT_ID = '${options.blankClient ? "" : "test-client"}';`),ctx);
 return {ctx,local,session,calls,responses,gistListCalls,gistPages,timers,badges,async flushTimer(){const entry=[...timers.entries()][0];if(!entry)return false;const [id,{fn}]=entry;timers.delete(id);await fn();for(let i=0;i<15;i++)await new Promise(resolve=>setImmediate(resolve));return true;},advance(ms){now+=ms;},async send(req){return new Promise(resolve=>handler(req,{id:'test'},resolve));}};
}
const secret='correct horse battery';
const gist=(content,extra={})=>({id:gid,public:false,updated_at:'2026-12-30T12:00:00.000Z',files:{'cookie-manager-backup.enc.json':{content}},...extra});

test('native gzip + PBKDF2/AES-GCM round trip preserves cookies and excludes auth metadata',async()=>{
 const h=harness();const payload=fixture();payload.githubAuth={accessToken:'must-strip'};payload.snapshots[Object.keys(payload.snapshots)[0]].githubAuth={accessToken:'must-strip'};
 h.local.snapshots=payload.snapshots;
 Object.values(h.local.snapshots)[0].cookies[0].githubAuth={accessToken:'must-strip'};
 const clean=await h.ctx.githubPayload(await h.ctx.githubSettings());const envelope=await h.ctx.githubEncrypt(clean,secret);
 assert.equal(envelope.compressed,true);assert.equal(envelope.iterations,310000);assert.equal(Buffer.from(envelope.salt,'base64').length,16);assert.equal(Buffer.from(envelope.iv,'base64').length,12);
 const result=await h.ctx.githubDecrypt(envelope,secret);assert.equal(Object.values(result.snapshots)[0].cookies[0].value,'synthetic-cookie-value');
 assert.ok(!JSON.stringify(clean).includes('accessToken'));assert.ok(!JSON.stringify(envelope).includes('synthetic-cookie-value'));
});
test('wrong password and one-byte ciphertext tampering fail GCM authentication',async()=>{
 const h=harness();const e=await h.ctx.githubEncrypt(fixture(),secret);
 await assert.rejects(h.ctx.githubDecrypt(e,'wrong password'),/GITHUB_DECRYPT_FAILED/);
 const bytes=Buffer.from(e.data,'base64');bytes[0]^=1;
 await assert.rejects(h.ctx.githubDecrypt({...e,data:bytes.toString('base64')},secret),/GITHUB_DECRYPT_FAILED/);
 await assert.rejects(h.ctx.githubDecrypt({...e,compressed:false},secret),/GITHUB_DECRYPT_FAILED/);
});
test('uncompressed fallback works and malformed envelope is rejected',async()=>{
 const h=harness({noCompression:true});const e=await h.ctx.githubEncrypt(fixture(),secret);assert.equal(e.compressed,false);
 assert.equal((await h.ctx.githubDecrypt(e,secret)).version,1);
 await assert.rejects(h.ctx.githubDecrypt({...e,iterations:999999999},secret),/GITHUB_INVALID_BACKUP/);
 await assert.rejects(h.ctx.githubEncrypt(fixture(),'short'),/GITHUB_PASSWORD_REQUIRED/);
});
test('device flow resumes pending, slows down +5s and stores token separately',async()=>{
 const h=harness();delete h.local.githubAuth;
 h.responses.push({device_code:'private-device',user_code:'ABCD-EFGH',verification_uri:'https://github.com/login/device',interval:5,expires_in:900});
 let r=await h.send({action:'githubStartLogin'});assert.equal(r.success,true);assert.ok(!JSON.stringify(r).includes('private-device'));
 await h.send({action:'githubPollLogin'});assert.equal(h.calls.length,1,'must respect next poll time');
 h.advance(5000);h.responses.push({error:'authorization_pending'});await h.send({action:'githubPollLogin'});
 h.advance(5000);h.responses.push({error:'slow_down'});r=await h.send({action:'githubPollLogin'});assert.equal(r.state.device.interval,10);
 h.advance(10000);h.responses.push({access_token:'synthetic-github-token'},{login:'tester'});r=await h.send({action:'githubPollLogin'});
 assert.equal(r.state.connected,true);assert.equal(h.local.githubAuth.username,'tester');assert.ok(!JSON.stringify(r).includes('accessToken'));assert.equal(h.session.githubDevice,undefined);
});
test('blank client ID, access denied and expired device codes are explicit',async()=>{
 assert.equal((await harness({blankClient:true}).send({action:'githubStartLogin'})).error,'GITHUB_CLIENT_NOT_CONFIGURED');
 for(const [error,expected]of [['access_denied','GITHUB_ACCESS_DENIED'],['expired_token','GITHUB_DEVICE_EXPIRED']]){
  const h=harness();h.responses.push({device_code:'d',user_code:'u',verification_uri:'https://github.com/login/device',interval:5,expires_in:900});await h.send({action:'githubStartLogin'});h.advance(5000);h.responses.push({error});assert.equal((await h.send({action:'githubPollLogin'})).error,expected);
 }
});
test('upload POST then PATCH, skips identical payload, never sends plaintext or auth in Gist body',async()=>{
 const h=harness();h.responses.push(gist('cipher'));
 let r=await h.send({action:'githubUpload',password:secret});assert.equal(r.success,true);assert.equal(h.calls[0].init.method,'POST');
 const body=JSON.parse(h.calls[0].init.body);assert.equal(body.public,false);assert.deepEqual(Object.keys(body.files),['cookie-manager-backup.enc.json']);
 assert.ok(!h.calls[0].init.body.includes('synthetic-cookie-value'));assert.ok(!h.calls[0].init.body.includes('synthetic-github-token'));
 h.responses.push(gist('cipher'));r=await h.send({action:'githubUpload',password:secret});assert.equal(r.skipped,true);assert.equal(h.calls.length,2);
 h.local.snapshots[Object.keys(h.local.snapshots)[0]].label='Modified';h.responses.push(gist('cipher'),gist('new'));
 r=await h.send({action:'githubUpload',password:secret});assert.equal(r.success,true);assert.equal(h.calls.at(-1).init.method,'PATCH');
});
test('deleted Gist 404 creates another; revoked token 401 clears connection',async()=>{
 const h=harness({local:{githubSync:{gistId:gid,lastRemoteAt:'2026-12-30T12:00:00.000Z'}}});
 h.responses.push({status:404,body:{}},gist('new'));assert.equal((await h.send({action:'githubUpload',password:secret})).success,true);assert.equal(h.calls[1].init.method,'POST');
 h.responses.push({status:401,body:{}});const r=await h.send({action:'githubUpload',password:secret});assert.equal(r.error,'GITHUB_AUTH_EXPIRED');assert.equal(h.local.githubAuth,undefined);assert.equal(h.local.githubSync.autoSync,false);
});
test('remote-newer guard blocks overwrite until merge, preserving newer local snapshots',async()=>{
 const h=harness({local:{githubSync:{gistId:gid,lastRemoteAt:'2020-01-01T00:00:00.000Z'}}});h.responses.push(gist('cipher'));
 assert.equal((await h.send({action:'githubUpload',password:secret})).error,'GITHUB_REMOTE_NEWER');assert.equal(h.calls.length,1);
 h.local.snapshots[Object.keys(h.local.snapshots)[0]].savedAt='2026-12-31T12:00:00.000Z';
 const e=await h.ctx.githubEncrypt(fixture(),secret);h.responses.push(gist(JSON.stringify(e)));
 const r=await h.send({action:'githubDownload',password:secret});assert.equal(r.success,true);assert.equal(r.kept,1);assert.equal(Object.values(h.local.snapshots)[0].savedAt,'2026-12-31T12:00:00.000Z');
});
test('download handles direct content and truncated authorized raw content',async()=>{
 for(const truncated of [false,true]){
  const h=harness({local:{githubSync:{gistId:gid}}});const e=await h.ctx.githubEncrypt(fixture(),secret);
  const g=gist(JSON.stringify(e));if(truncated){g.files['cookie-manager-backup.enc.json']={truncated:true,raw_url:`https://gist.githubusercontent.com/tester/${gid}/raw/file`};h.responses.push(g,()=>new Response(JSON.stringify(e)));}else h.responses.push(g);
  assert.equal((await h.send({action:'githubDownload',password:secret})).success,true);
  if(truncated){assert.equal(h.calls[1].init.headers.Authorization,'Bearer synthetic-github-token');assert.equal(h.calls[1].init.redirect,'error');}
 }
});
test('raw URL token exfiltration is rejected',async()=>{
 const h=harness({local:{githubSync:{gistId:gid}}});h.responses.push(gist('',{files:{'cookie-manager-backup.enc.json':{truncated:true,raw_url:'https://evil.test/raw'}}}));
 assert.equal((await h.send({action:'githubDownload',password:secret})).error,'GITHUB_UNSAFE_URL');assert.equal(h.calls.length,1);
});
test('opt-in gate, session-only password and sign-out cleanup',async()=>{
 const h=harness();const r=await h.send({action:'githubGetState'});assert.equal(r.state.autoSync,false);assert.equal(r.state.includeAllBrowserCookies,false);
 await h.send({action:'githubCheckRemote'});assert.equal(h.calls.length,0);
 await h.send({action:'githubSetPassword',password:secret,remember:true});assert.equal(h.session.githubSyncPassword,secret);assert.ok(!JSON.stringify(h.local).includes(secret));
 await h.send({action:'githubLogout'});assert.equal(h.local.githubAuth,undefined);assert.equal(h.session.githubSyncPassword,undefined);assert.equal((await h.send({action:'githubGetState'})).state.hasPassword,false);
 const f=harness({firefox:true,denied:true});assert.equal((await f.send({action:'githubUpload',password:secret})).error,'GITHUB_CONSENT_REQUIRED');assert.equal(f.calls.length,0);
});
test('in-flight guard and logout cancel a pending upload before writing sync metadata',async()=>{
 const h=harness();let resolveFetch;h.responses.push(()=>new Promise(resolve=>{resolveFetch=resolve;}));
 const uploading=h.send({action:'githubUpload',password:secret});
 while(!resolveFetch)await new Promise(resolve=>setImmediate(resolve));
 assert.equal((await h.send({action:'githubUpload',password:secret})).error,'GITHUB_BUSY');
 await h.send({action:'githubLogout'});resolveFetch(new Response(JSON.stringify(gist('cipher'))));
 assert.equal((await uploading).error,'GITHUB_CANCELLED');assert.equal(h.local.githubSync.gistId,'');assert.equal(h.local.githubAuth,undefined);
});
test('backup/snapshot export allowlists exclude OAuth metadata even inside imported data',async()=>{
 const popup=fs.readFileSync(path.join(__dirname,'..','popup.js'),'utf8');const fn=popup.slice(popup.indexOf('function safeExportCookie'));
 const injected=fixture().snapshots;const snap=Object.values(injected)[0];snap.githubAuth={accessToken:'secret-injected'};snap.cookies[0].githubAuth={accessToken:'secret-injected'};
 const ctx=vm.createContext({snap,chrome:{storage:{local:{get:async()=>({snapshots:injected,githubAuth:{accessToken:'secret-injected'}})}}},sendBg:async()=>({success:true,cookies:snap.cookies}),BAK_MAGIC:'CMBAK',BAK_VERSION:1});
 vm.runInContext(fn,ctx);const start=popup.indexOf('async function buildBackupPayload()'),end=popup.indexOf("$('btn-toggle-bak-pw')",start);
 vm.runInContext(popup.slice(start,end),ctx);
 const bak=await ctx.buildBackupPayload();assert.ok(!JSON.stringify(bak).includes('accessToken'));assert.ok(!JSON.stringify(bak).includes('githubAuth'));assert.ok(!JSON.stringify(bak).includes('secret-injected'));
 assert.ok(!JSON.stringify(ctx.safeExportSnapshot(snap)).includes('githubAuth'));
});

test('snapshot debounce is 2.5s, persists dirty state and respects opt-in/password gates',async()=>{
 const h=harness();await h.ctx.chrome.storage.local.set({snapshots:fixture().snapshots});
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(h.local.githubSync.dirty,true);assert.ok([...h.timers.values()].some(x=>x.delay===2500));
 await h.ctx.githubMaybeAuto();assert.equal(h.calls.length,0,'default off');
 h.local.githubSync.autoSync=true;await h.ctx.githubMaybeAuto();assert.equal(h.calls.length,0,'missing password');
 await h.send({action:'githubSetPassword',password:secret,remember:true});h.responses.push(gist('new'));
 await h.ctx.githubMaybeAuto();assert.equal(h.calls[0].init.method,'POST');assert.equal(h.local.githubSync.dirty,false);
});
test('changes during upload stay dirty and schedule a subsequent upload',async()=>{
 const h=harness();h.responses.push(async()=>{
  const snapshots=fixture().snapshots;Object.values(snapshots)[0].savedAt='2026-12-31T11:00:00.000Z';
  await h.ctx.chrome.storage.local.set({snapshots});return new Response(JSON.stringify(gist('new')));
 });
 const r=await h.send({action:'githubUpload',password:secret});assert.equal(r.success,true);assert.equal(h.local.githubSync.dirty,true);
 assert.ok([...h.timers.values()].some(x=>x.delay===2500));
});
test('404 while PATCHing after a successful remote check recreates the Gist',async()=>{
 const h=harness({local:{githubSync:{gistId:gid,lastRemoteAt:'2026-12-30T12:00:00.000Z'}}});
 h.responses.push(gist('old'),{status:404,body:{}},gist('new'));
 assert.equal((await h.send({action:'githubUpload',password:secret})).success,true);
 assert.equal(h.calls[1].init.method,'PATCH');assert.equal(h.calls[2].init.method,'POST');
});
test('logout during OAuth user lookup cannot resurrect credentials',async()=>{
 const h=harness();delete h.local.githubAuth;h.responses.push({device_code:'d',user_code:'u',verification_uri:'https://github.com/login/device',interval:5,expires_in:900});
 await h.send({action:'githubStartLogin'});h.advance(5000);
 let resolveUser;h.responses.push({access_token:'synthetic-github-token'},()=>new Promise(resolve=>{resolveUser=resolve;}));
 const login=h.send({action:'githubPollLogin'});while(!resolveUser)await new Promise(resolve=>setImmediate(resolve));
 await h.send({action:'githubLogout'});resolveUser(new Response(JSON.stringify({login:'tester'})));
 assert.equal((await login).error,'GITHUB_CANCELLED');assert.equal(h.local.githubAuth,undefined);assert.equal(h.session.githubDevice,undefined);
});
test('network failures leave pending work without a rapid automatic retry loop',async()=>{
 const h=harness({local:{githubSync:{autoSync:true,dirty:true}}});await h.send({action:'githubSetPassword',password:secret});h.timers.clear();
 h.responses.push(()=>{throw Error('offline');});
 assert.equal((await h.send({action:'githubUpload',password:secret})).error,'GITHUB_NETWORK_ERROR');
 assert.equal(h.local.githubSync.dirty,true);assert.equal(h.timers.size,0);
});

test('a changed remote revision blocks overwrite even within the same timestamp second',async()=>{
 const h=harness({local:{githubSync:{gistId:gid,lastRemoteAt:'2026-12-30T12:00:00.000Z',lastRemoteVersion:'old-revision'}}});
 h.responses.push(gist('cipher',{history:[{version:'new-revision'}]}));
 assert.equal((await h.send({action:'githubUpload',password:secret})).error,'GITHUB_REMOTE_NEWER');assert.equal(h.calls.length,1);
});
test('public Gists and Gists with companion plaintext files are rejected before upload',async()=>{
 for(const change of [{public:true},{files:{'cookie-manager-backup.enc.json':{content:'cipher'},'plaintext.txt':{content:'not allowed'}}}]){
  const h=harness({local:{githubSync:{gistId:gid,lastRemoteAt:'2026-12-30T12:00:00.000Z'}}});h.responses.push(gist('cipher',change));
  assert.equal((await h.send({action:'githubUpload',password:secret})).error,'GITHUB_INVALID_GIST');assert.equal(h.calls.length,1);
 }
});

test('automatic discovery selects only Cookie Manager and never patches OpenKey backups',async()=>{
 const h=harness();
 h.gistPages.push({items:[
  {id:'111111',public:false,updated_at:'2026-12-31T15:00:00.000Z',files:{'openkey-studio-sync.json':{},'macros.txt':{}}},
  {...gist('encrypted'),public:true},
  gist('encrypted')
 ]});
 h.responses.push(gist('encrypted'));
 const result=await h.send({action:'githubUpload',password:secret});
 assert.equal(result.error,'GITHUB_REMOTE_NEWER','existing backup must be merged, not overwritten or duplicated');
 assert.equal(h.local.githubSync.gistId,gid);
 assert.equal(h.gistListCalls.length,1);
 assert.ok(h.calls.every(x=>x.init.method===undefined),'discovery must not write any Gist');
 assert.ok(!h.calls.some(x=>x.url.includes('111111')),'OpenKey Gist is never opened or changed');
});
test('automatic discovery paginates the account and saves the matching Gist ID',async()=>{
 const h=harness();h.gistPages.push({items:[{id:'111111',public:false,files:{'openkey-studio-sync.json':{}}}],next:true},{items:[gist('encrypted')]});
 h.responses.push(gist('encrypted'));
 const found=await h.ctx.githubFindRemoteGist();assert.equal(found.id,gid);
 assert.equal(h.gistListCalls.length,2);assert.ok(h.gistListCalls[1].url.endsWith('page=2'));
 assert.equal(h.local.githubSync.gistId,gid);assert.equal(h.local.githubSync.remoteNewer,true);
});
test('cached Gist is used first without listing the account',async()=>{
 const h=harness({local:{githubSync:{gistId:gid}}});h.responses.push(gist('encrypted'));
 assert.equal((await h.ctx.githubFindRemoteGist()).id,gid);assert.equal(h.gistListCalls.length,0);
});
test('a deleted cached Gist falls back to discovery without creating duplicate backups',async()=>{
 const h=harness({local:{githubSync:{gistId:'deadbeef',lastRemoteAt:'2026-12-31T00:00:00.000Z'}}});
 h.gistPages.push({items:[gist('encrypted')]});h.responses.push({status:404,body:{}},gist('encrypted'));
 const result=await h.send({action:'githubUpload',password:secret});
 assert.equal(result.error,'GITHUB_REMOTE_NEWER');assert.equal(h.local.githubSync.gistId,gid);
 assert.ok(h.calls.every(x=>x.init.method===undefined));
});
test('discovery limit fails safely instead of creating a duplicate Gist',async()=>{
 const h=harness();for(let i=0;i<20;i++)h.gistPages.push({items:[],next:true});
 const r=await h.send({action:'githubUpload',password:secret});assert.equal(r.error,'GITHUB_DISCOVERY_LIMIT');
 assert.equal(h.gistListCalls.length,20);assert.equal(h.calls.length,0);
});
test('shared backup password can be saved before login, encrypts .bak without returning plaintext, and clear locks sync',async()=>{
 const h=harness();delete h.local.githubAuth;
 let r=await h.send({action:'githubSetPassword',password:secret,remember:true});
 assert.equal(r.success,true);assert.equal(r.state.hasPassword,true);
 assert.equal(h.session.githubSyncPassword,secret);
 assert.ok(!JSON.stringify(h.local).includes(secret));
 assert.ok(!JSON.stringify(r).includes(secret));
 // Encrypt .bak payload with saved password
 const payload={magic:'CMBAK1',version:3,exportedAt:'2026-12-31T15:00:00.000Z',browserCookies:[],snapshots:[]};
 const enc=await h.send({action:'encryptBackupWithSavedPassword',payload});
 assert.equal(enc.success,true);assert.equal(enc.envelope.magic,'CMBAK1');assert.equal(enc.envelope.cipher,'AES-256-GCM');
 assert.equal(enc.envelope.iterations,310000);assert.ok(!JSON.stringify(enc).includes(secret));
 // Verify decrypt round-trip using popup-compatible PBKDF2-SHA256 / AES-256-GCM
 const key=await h.ctx.githubDerive(secret,Buffer.from(enc.envelope.salt,'base64'),['decrypt']);
 const plain=await webcrypto.subtle.decrypt({name:'AES-GCM',iv:Buffer.from(enc.envelope.iv,'base64')},key,Buffer.from(enc.envelope.data,'base64'));
 assert.equal(JSON.parse(new TextDecoder().decode(plain)).exportedAt,payload.exportedAt);
 // Sign in & enable autoSync, then clear password -> disables autoSync and locks upload/download while staying connected
 h.local.githubAuth={accessToken:'tok',username:'tester'};
 r=await h.send({action:'githubConfigure',settings:{autoSync:true}});assert.equal(r.success,true);
 r=await h.send({action:'githubClearPassword'});
 assert.equal(r.success,true);assert.equal(r.state.hasPassword,false);assert.equal(r.state.autoSync,false);assert.equal(r.state.connected,true);
 assert.equal(h.session.githubSyncPassword,undefined);
 assert.equal((await h.send({action:'encryptBackupWithSavedPassword',payload})).error,'GITHUB_PASSWORD_REQUIRED');
 assert.equal((await h.send({action:'githubUpload'})).error,'GITHUB_PASSWORD_REQUIRED');
 assert.equal((await h.send({action:'githubDownload'})).error,'GITHUB_PASSWORD_REQUIRED');
 assert.equal((await h.send({action:'githubConfigure',settings:{autoSync:true}})).error,'GITHUB_PASSWORD_REQUIRED');
});

test('service worker completes GitHub device flow via worker timer without popup polling',async()=>{
 const h=harness();delete h.local.githubAuth;
 h.responses.push({device_code:'bg-device',user_code:'WXYZ-1234',verification_uri:'https://github.com/login/device',interval:5,expires_in:900});
 let r=await h.send({action:'githubStartLogin'});
 assert.equal(r.success,true);
 assert.equal(h.timers.size,1,'worker must schedule poll timer');
 assert.equal(h.badges.filter(b=>b.type==='text').at(-1)?.text,'...');

 // First worker tick: authorization_pending
 h.advance(5000);h.responses.push({error:'authorization_pending'});
 assert.equal(await h.flushTimer(),true);
 assert.ok(h.session.githubDevice,'device remains pending');
 assert.equal(h.timers.size,1,'worker reschedules after pending');

 // Second worker tick: slow_down (+5s)
 h.advance(5000);h.responses.push({error:'slow_down'});
 assert.equal(await h.flushTimer(),true);
 assert.equal(h.session.githubDevice.interval,10);

 // Third worker tick: access_token + /user login
 h.advance(10000);h.responses.push({access_token:'worker-token'},{login:'worker-user'});
 assert.equal(await h.flushTimer(),true);
 await new Promise(resolve=>setTimeout(resolve,0));
 // Wait briefly for async fetch/storage writes in timer callback
 for(let i=0;i<10 && h.session.githubDevice;i++)await new Promise(resolve=>setImmediate(resolve));
 assert.equal(h.local.githubAuth?.username,'worker-user');
 assert.equal(h.session.githubDevice,undefined);
 assert.equal(h.badges.filter(b=>b.type==='text').at(-1)?.text,'OK');

 // Calling githubGetState with clearOkBadge clears the OK badge
 await h.send({action:'githubGetState',clearOkBadge:true});
 assert.equal(h.badges.filter(b=>b.type==='text').at(-1)?.text,'');
});

test('worker resumes pending login after restart and clears expired device',async()=>{
 const h=harness();delete h.local.githubAuth;
 h.session.githubDevice={deviceCode:'resume-dev',userCode:'RESU-ME01',verificationUri:'https://github.com/login/device',interval:5,nextPollAt:Date.now()+5000,expiresAt:Date.now()+60000};
 await h.ctx.githubResumePendingLogin();
 assert.equal(h.timers.size,1);
 assert.equal(h.badges.filter(b=>b.type==='text').at(-1)?.text,'...');

 // Cancel via logout clears timer, device and badge
 await h.send({action:'githubLogout'});
 assert.equal(h.timers.size,0);
 assert.equal(h.session.githubDevice,undefined);
 assert.equal(h.badges.filter(b=>b.type==='text').at(-1)?.text,'');

 // Expired device is removed on resume
 h.session.githubDevice={deviceCode:'old-dev',userCode:'OLD1-2345',verificationUri:'https://github.com/login/device',interval:5,nextPollAt:Date.now()-1000,expiresAt:Date.now()-100};
 await h.ctx.githubResumePendingLogin();
 assert.equal(h.session.githubDevice,undefined);
 assert.equal(h.local.githubSync.lastError,'GITHUB_DEVICE_EXPIRED');
 assert.equal(h.timers.size,0);
});

test('githubGetPassword returns saved password for popup hydration while state/setPassword omit it',async()=>{
 const h=harness();
 const setRes=await h.send({action:'githubSetPassword',password:secret,remember:false});
 assert.equal(setRes.success,true);
 assert.ok(!JSON.stringify(setRes).includes(secret));
 assert.equal(h.session.githubSyncPassword,undefined,'in-memory only when remember=false');
 const pwRes=await h.send({action:'githubGetPassword'});
 assert.equal(pwRes.success,true);
 assert.equal(pwRes.password,secret);
 await h.send({action:'githubClearPassword'});
 assert.equal((await h.send({action:'githubGetPassword'})).password,'');
});
