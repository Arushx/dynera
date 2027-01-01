// Where characters, homebrew and game stats are kept. Everything is saved on this device first.
// When someone is signed in, changes also go to their account in the background, and come back on their other devices.
const DB="dynera-pc",STORES=["chars","brew","meta"],LS="dynera-pc:",WAIT=12000,MAXWAIT=60000;
const clone=v=>JSON.parse(JSON.stringify(v)),str=v=>JSON.stringify(v);
export const newId=()=>"c"+[...crypto.getRandomValues(new Uint8Array(9))].map(x=>x.toString(36).padStart(2,"0")).join("").slice(0,17);
const okId=id=>typeof id==="string"&&/^[A-Za-z0-9][A-Za-z0-9_-]{2,63}$/.test(id);

/* ---------- the device ---------- */
let opening=null;
const open=()=>opening??=new Promise(done=>{try{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>STORES.forEach(s=>r.result.objectStoreNames.contains(s)||r.result.createObjectStore(s));
  r.onsuccess=()=>{const d=r.result;d.onversionchange=()=>{d.close();opening=null};done(d)};r.onerror=()=>done(null);r.onblocked=()=>done(null)}catch{done(null)}});
const mem=new Map(),ls={get(k){try{const v=localStorage.getItem(LS+k);if(v!==null)return JSON.parse(v)}catch{}return mem.get(k)},
  set(k,v){if(v===undefined){mem.delete(k);try{localStorage.removeItem(LS+k)}catch{}return}try{localStorage.setItem(LS+k,str(v));mem.delete(k)}catch{mem.set(k,v);throw Error("This browser has no room left to save. Export your characters to keep a copy.")}},
  keys(){const o=new Set(mem.keys());try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k.startsWith(LS))o.add(k.slice(LS.length))}}catch{}return[...o]}};
const full=e=>/quota/i.test(e?.name||"")?Error("This browser has no room left to save. Export your characters to keep a copy."):e||Error("This browser could not save.");
// Reads one record and writes back whatever fn returns, in one step. Returning undefined changes nothing; null removes it.
async function edit(st,k,fn){const d=await open();if(!d){const now=ls.get(st+"/"+k),next=fn(now);if(next!==undefined)ls.set(st+"/"+k,next===null?undefined:next);return next}
  return new Promise((ok,no)=>{let next;const t=d.transaction(st,"readwrite"),s=t.objectStore(st),g=s.get(k);g.onsuccess=()=>{try{next=fn(g.result);if(next===null)s.delete(k);else if(next!==undefined)s.put(next,k)}catch(e){t.abort();no(e)}};t.oncomplete=()=>ok(next);t.onabort=t.onerror=()=>no(full(t.error))})}
async function one(st,k){const d=await open();if(!d)return ls.get(st+"/"+k);return new Promise((ok,no)=>{const r=d.transaction(st).objectStore(st).get(k);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})}
async function all(st){const d=await open();if(!d)return ls.keys().filter(k=>k.startsWith(st+"/")).map(k=>ls.get(k)).filter(Boolean);return new Promise((ok,no)=>{const r=d.transaction(st).objectStore(st).getAll();r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})}
const meta=async(k,d)=>(await one("meta",k))??d,setMeta=(k,v)=>edit("meta",k,()=>v===undefined?null:v);

/* ---------- news for the pages that are open ---------- */
const S={known:false,ready:false,user:null,state:"idle",error:"",at:0,pending:0,unsaved:0},fns=new Set();
// fn({kind:"status"|"characters"|"homebrew"|"stats", ids:[...], ...status()}). Returns a function that stops it.
export const onSync=fn=>{fns.add(fn);return()=>fns.delete(fn)};
export const status=()=>({...S});
const tell=(kind="status",ids=[])=>{for(const f of[...fns])try{f({kind,ids,...S})}catch(e){console.error(e)}};
let chan=null;try{chan=new BroadcastChannel(DB);chan.unref?.();chan.onmessage=e=>{if(e.data?.kind==="account"){S.known=false;me(true)}else tell(e.data?.kind||"characters",e.data?.ids||[])}}catch{}
const news=(kind,ids)=>{tell(kind,ids);try{chan?.postMessage({kind,ids})}catch{}};

/* ---------- talking to the server ---------- */
async function api(q,body){let r;try{r=await fetch("/api/me"+q,{credentials:"same-origin",cache:"no-store",...(body?{method:"POST",headers:{"content-type":"application/json"},body:str(body)}:{})})}catch{throw Object.assign(Error("You seem to be offline."),{offline:true})}
  let d=null;try{d=await r.json()}catch{}
  if(!r.ok||!d||typeof d!=="object")throw Object.assign(Error(d?.error||(r.ok||r.status===404?"This isn't available right now.":"The server hit a problem. Try again soon.")),{status:r.ok?0:r.status,data:d||{}});return d}
let asking=null,remote=null;
// Who is signed in. {ready:false} means the site owner hasn't switched sign-in on.
export function me(again){if(S.known&&!again)return Promise.resolve(status());return asking??=(async()=>{
  try{const r=await api("");S.known=true;S.ready=!!r.ready;S.user=r.user||null;remote=r.user?r:null;if(S.state==="offline")S.state="idle"}
  catch(e){if(e.offline)S.state="offline";else{S.known=true;S.ready=false;S.user=null}remote=null}
  await count();asking=null;tell();return status()})()}
const uid=()=>S.user?.id||null,mine=r=>!r.acc||!S.user||r.acc===uid();
async function count(){const cs=(await all("chars")).filter(mine),bs=(await all("brew")).filter(mine);S.pending=S.user?cs.filter(r=>!r.acc).length+bs.filter(r=>!r.acc).length:0;S.unsaved=S.user?cs.filter(r=>r.acc&&r.saved!==r.synced).length:0}

/* ---------- characters ---------- */
const plain=d=>{const n=(d.classes||[]).reduce((a,c)=>a+(+c?.level||0),0);return n?`Level ${n}`:"Not finished"};
let rules=null;
async function describe(d){try{const e=await import("./engine.js"),R0=await(rules??=e.loadRules()),R=e.withBrew(R0,d.brew||{}),nm=i=>i?R.get(i)?.name||"":"",cl=(d.classes||[]).filter(c=>c?.cls);
  return[plain(d),nm(d.species),cl.length>1?cl.map(c=>`${nm(c.cls)} ${c.level}`).join(", "):nm(cl[0]?.cls)].filter(Boolean).join(" ")}catch{rules=null;return null}}
const nameOf=d=>String(d?.name||"").trim().slice(0,80)||"Unnamed";
const later=id=>one("chars",id).then(async r=>{if(!r)return;const sum=await describe(r.doc);if(sum&&sum!==r.sum){await edit("chars",id,x=>x&&x.saved===r.saved?{...x,sum}:undefined);tell("characters",[id])}}).catch(()=>{});
const asked=new Set();
export async function list(){const rs=(await all("chars")).filter(mine);for(const r of rs)if(!asked.has(r.id)){asked.add(r.id);later(r.id)}
  return rs.map(r=>({id:r.id,name:nameOf(r.doc),sum:r.sum||plain(r.doc),portrait:r.doc.details?.portrait||"",saved:r.saved,where:S.user&&r.acc&&r.synced?"account":"device",waiting:!!(S.user&&r.acc&&r.saved!==r.synced)})).sort((a,b)=>b.saved-a.saved)}
export async function get(id){if(/^party-/.test(id||""))return partyDoc(id.slice(6));const r=okId(id)?await one("chars",id):null;return r&&mine(r)?clone(r.doc):null}
// Saves on this device straight away. If a newer copy arrived from the account while an older one was open, that copy is kept too.
export async function put(c){if(!c||!okId(c.id))throw Error("This character has no id, so it can't be saved.");if(/^party-/.test(c.id)||c.readonly)return c;
  const doc=clone(c);let kept=null,gone=await meta("gone",{}),was=gone[c.id];
  await edit("chars",c.id,r=>{const at=Math.max(Date.now(),(r?.saved||0)+1);if(r?.pull&&c.saved&&c.saved!==r.pull.at&&c.saved<=r.pull.was)kept=r;doc.saved=at;
    return{id:c.id,acc:r?r.acc:was?.acc||uid(),etag:r?r.etag:was?.etag||null,synced:r?.synced||0,saved:at,sum:r?.sum&&r.sum.startsWith(plain(doc))?r.sum:plain(doc),doc}});
  if(was)await edit("meta","gone",g=>{const o={...g};delete o[c.id];return o});
  c.saved=doc.saved;if(kept)await copyOf(kept);later(c.id);news("characters",[c.id]);await count();soon();return c}
async function copyOf(r){const id=newId(),now=Date.now(),doc={...clone(r.doc),id,saved:now,name:(nameOf(r.doc).slice(0,64)+" (other copy)")};await edit("chars",id,()=>({id,acc:r.acc,etag:null,synced:0,saved:now,sum:r.sum,doc}));news("characters",[id]);return id}
// Returns the removed character, so put() can bring it back.
export async function remove(id){let old=null;await edit("chars",id,r=>{old=r||null;return r?null:undefined});if(!old)return null;
  if(old.acc)await edit("meta","gone",g=>({...g,[id]:{acc:old.acc,etag:old.etag,at:Date.now()}}));news("characters",[id]);await count();soon();return clone(old.doc)}

/* ---------- homebrew ---------- */
export const brewList=async()=>(await all("brew")).filter(mine).map(({id,type,data,saved})=>({id,type,data:clone(data),saved})).sort((a,b)=>b.saved-a.saved);
export async function brewPut(e){if(!e||!okId(e.id)||!e.type)throw Error("This entry can't be saved.");await edit("brew",e.id,r=>({id:e.id,type:e.type,data:clone(e.data),saved:Math.max(Date.now(),(r?.saved||0)+1),acc:r?r.acc:uid()}));await setMeta("brewDirty",true);news("homebrew",[e.id]);soon();return e}
export async function brewRemove(id){let old=null;await edit("brew",id,r=>{old=r;return r?null:undefined});if(old?.acc)await edit("meta","brewGone",g=>({...g,[id]:{acc:old.acc,at:Date.now()}}));await setMeta("brewDirty",true);news("homebrew",[id]);soon()}

/* ---------- keeping the account up to date ---------- */
let timer=0,first=0,busy=null,again=false;
const soon=(ms=WAIT)=>{if(!S.user&&S.known){shareSoon();return}clearTimeout(timer);first||=Date.now();timer=setTimeout(()=>sync().catch(()=>{}),Math.max(0,Math.min(ms,first+MAXWAIT-Date.now())));timer.unref?.()};
export const sync=()=>{if(busy){again=true;return busy}clearTimeout(timer);first=0;
  return busy=(async()=>{try{do{again=false;await(globalThis.navigator?.locks?navigator.locks.request(DB,turn):turn())}while(again)}finally{busy=null}return status()})()};
async function turn(){await me(true);if(S.state==="offline")return;if(!S.user){await reshare().catch(()=>{});return}
  S.state="syncing";S.error="";tell();const errs=[];
  for(const f of[chars,brew,games,reshare])try{await f()}catch(e){if(e.offline){S.state="offline";break}if(e.status===401&&f!==reshare){S.user=null;S.state="idle";break}errs.push(e.message)}
  if(S.state==="syncing"){S.state=errs.length?"error":"idle";S.error=errs[0]||"";if(!errs.length)S.at=Date.now()}await count();tell()}
const has=(o,k)=>o&&Object.hasOwn(o,k)?o[k]:null,same=(a,b)=>str({...a,saved:0})===str({...b,saved:0});
async function chars(){const u=uid(),R=remote?.characters||{},errs=[];const go=async f=>{try{await f()}catch(e){if(e.offline||e.status===401)throw e;errs.push(e)}};
  for(const[id,g]of Object.entries(await meta("gone",{})))if(g.acc===u)await go(async()=>{const far=has(R,id);if(far&&(far.etag===g.etag||!g.etag)){try{await api("",{step:"char.del",id,ifMatch:far.etag})}catch(e){if(e.status!==409&&e.status!==404)throw e}delete R[id]}
    await edit("meta","gone",o=>{const n={...o};delete n[id];return n})});
  const have=new Set();
  for(const r of(await all("chars")).filter(r=>r.acc===u)){have.add(r.id);const far=has(R,r.id),dirty=r.saved!==r.synced;
    await go(async()=>{if(!far){if(r.etag&&!dirty){await edit("chars",r.id,x=>x&&x.saved===r.saved?null:undefined);news("characters",[r.id])}else await send(r,null)}
      else if(far.etag!==r.etag)await(dirty?clash(r):pull(r.id,r));else if(dirty)await send(r,r.etag)})}
  for(const id of Object.keys(R))if(!have.has(id)&&okId(id))await go(()=>pull(id,null));
  if(errs.length)throw errs[0]}
async function send(r,ifMatch){let a;try{a=await api("",{step:"char.put",id:r.id,doc:r.doc,sum:r.sum||"",ifMatch})}catch(e){if(e.status===409&&!e.data.full)return clash(r);throw e}
  await edit("chars",r.id,x=>x?{...x,etag:a.etag,synced:r.saved}:undefined);tell("characters",[r.id])}
const fetchOne=async id=>{try{return await api("?char="+encodeURIComponent(id))}catch(e){if(e.status===404)return null;throw e}};
const rec=(id,a,was)=>({id,acc:uid(),etag:a.etag,saved:+a.doc.saved||1,synced:+a.doc.saved||1,sum:a.sum||plain(a.doc),doc:a.doc,...(was?{pull:{at:+a.doc.saved||1,was}}:{})});
async function pull(id,r){const a=await fetchOne(id);if(!a?.doc)return;let moved=false;await edit("chars",id,x=>{if((x?.saved||0)!==(r?.saved||0)){moved=true;return}return rec(id,a,x?.saved)});if(moved)again=true;else news("characters",[id])}
// Changed here and somewhere else since they last met. The newest keeps its place, and the other becomes its own character.
async function clash(r){const a=await fetchOne(r.id);if(!a?.doc)return send(r,null);
  if(same(a.doc,r.doc)){await edit("chars",r.id,x=>x?{...x,etag:a.etag,synced:x.saved===r.saved?x.saved:x.synced}:undefined);return}
  let other=null;await edit("chars",r.id,x=>{if(!x)return;if((+a.doc.saved||0)>x.saved){other=x;return rec(r.id,a,x.saved)}other=rec(r.id,a);return{...x,etag:a.etag}});
  if(other)await copyOf(other);news("characters",[r.id]);again=true}
async function brew(){const u=uid(),dirty=await meta("brewDirty",false),at=await meta("brewAt",{});if(!dirty&&at.u===u&&(remote?.homebrew||null)===(at.etag||null))return;
  for(let i=0;i<4;i++){const far=await api("?homebrew=1"),E={...(far.data?.entries||{})},G={...(far.data?.gone||{})},here=(await all("brew")).filter(r=>r.acc===u),gone=await meta("brewGone",{}),before=str([E,G]),changed=[];
    for(const[id,g]of Object.entries(gone))if(g.acc===u&&!(has(G,id)>=g.at))G[id]=g.at;
    for(const r of here)if(!(has(E,r.id)?.saved>=r.saved))E[r.id]={type:r.type,data:r.data,saved:r.saved};
    for(const id of Object.keys(G)){if(has(E,id)?.saved<=G[id])delete E[id];else if(has(E,id))delete G[id];if(G[id]<Date.now()-120*864e5)delete G[id]}
    let etag=far.etag;if(str([E,G])!==before)try{etag=(await api("",{step:"homebrew.put",data:{entries:E,gone:G},ifMatch:far.etag})).etag}catch(e){if(e.status===409)continue;throw e}
    let late=false;const L=new Map(here.map(r=>[r.id,r]));
    for(const[id,e]of Object.entries(E))if(okId(id)&&L.get(id)?.saved!==e.saved){changed.push(id);await edit("brew",id,x=>x&&x.saved>e.saved?(late=true,undefined):{id,type:e.type,data:e.data,saved:e.saved,acc:u})}
    for(const r of here)if(!has(E,r.id)){changed.push(r.id);await edit("brew",r.id,x=>x&&x.saved>r.saved?(late=true,undefined):x?null:undefined)}
    await edit("meta","brewGone",g=>Object.fromEntries(Object.entries(g||{}).filter(([k,v])=>has(gone,k)?.at!==v.at)));
    const now=(await all("brew")).filter(r=>r.acc===u);if(now.some(r=>has(E,r.id)?.saved!==r.saved))late=true;
    await setMeta("brewDirty",late);await setMeta("brewAt",{u,etag});if(changed.length)news("homebrew",changed);if(late)again=true;return}
  throw Error("Homebrew is being changed somewhere else. It will try again.")}
let quiet=false;
async function games(){let G;try{G=await import("../games.js")}catch{return}if(!G.allStats||!G.mergeStats||!G.putStats)return;
  const u=uid(),at=await meta("games",{});if(at.u&&at.u!==u)return; // these stats belong to another account that used this browser
  const here=await G.allStats();if(at.u===u&&at.etag===(remote?.games||null)&&at.text===str(here))return;
  for(let i=0;i<4;i++){const far=await api("?games=1"),now=await G.allStats(),both=far.data?await G.mergeStats(now,far.data):now;let etag=far.etag;
    if(str(both)!==str(far.data))try{etag=(await api("",{step:"games.put",data:both,ifMatch:far.etag})).etag}catch(e){if(e.status===409)continue;throw e}
    if(str(both)!==str(now)){quiet=true;try{await G.putStats(both)}finally{quiet=false}news("stats",[])}
    await setMeta("games",{u,etag,text:str(await G.allStats())});return}}
if(typeof addEventListener==="function"){addEventListener("game-saved",()=>{if(!quiet)me().then(s=>{if(s.user)soon(4000)}).catch(()=>{})});
  addEventListener("online",()=>sync().catch(()=>{}));globalThis.document?.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden"){if(first||shareT)sync().catch(()=>{})}else if(S.user&&Date.now()-S.at>60000)sync().catch(()=>{})})}

/* ---------- the account itself ---------- */
// Moves what is only on this device into the account.
export async function adopt(){const u=uid();if(!u)return status();for(const r of await all("chars"))if(!r.acc)await edit("chars",r.id,x=>x&&!x.acc?{...x,acc:u,etag:null,synced:0}:undefined);
  for(const r of await all("brew"))if(!r.acc)await edit("brew",r.id,x=>x&&!x.acc?{...x,acc:u}:undefined);await setMeta("brewDirty",true);return sync()}
export async function rename(name){const r=await api("",{step:"name",name});if(S.user)S.user={...S.user,name:r.name};tell();return r.name}
/** Sets the profile picture, or takes it away with "". */
export async function picture(data){const r=await api("",{step:"pic",data});if(S.user)S.user={...S.user,pic:r.pic};tell();return r.pic}
export const chat=b=>api("",b);
/** The forum. A picture is allowed to be bigger than everything else. */
export const forum=b=>api(b.step==="forum.pic"?"?pic":"",b);
// Takes everything that belongs to the signed-in account off this device.
async function wipe(u){for(const st of["chars","brew"])for(const r of await all(st))if(r.acc===u)await edit(st,r.id,()=>null);const here=new Set((await all("chars")).map(r=>r.id));await edit("meta","shares",o=>Object.fromEntries(Object.entries(o||{}).filter(([k])=>here.has(k))))}
// After the account is gone, what is left here becomes this device's own.
async function loosen(u){for(const r of await all("chars"))if(r.acc===u)await edit("chars",r.id,x=>x?{...x,acc:null,etag:null,synced:0,pull:undefined}:undefined);for(const r of await all("brew"))if(r.acc===u)await edit("brew",r.id,x=>x?{...x,acc:null}:undefined);
  for(const k of["gone","brewGone","brewAt","games","brewDirty"])await setMeta(k,undefined)}
const left=async()=>{S.user=null;S.state="idle";S.error="";S.at=0;remote=null;clearTimeout(timer);first=0;await count();news("characters",[]);try{chan?.postMessage({kind:"account"})}catch{}tell()};
export async function signOut(clear){const u=uid();if(clear&&u){await sync();await count();if(S.state!=="idle"||S.unsaved)throw Error("Some changes haven't reached your account yet, so nothing was removed. Try again when you're online.")}
  let r;try{r=await fetch("/api/auth?go=logout",{method:"POST",credentials:"same-origin",headers:{"content-type":"application/json"},body:"{}"})}catch{throw Error("You seem to be offline.")}if(!r.ok)throw Error("Signing out didn't work. Try again.");
  if(clear&&u)await wipe(u);await left()}
export async function forget(clear){const u=uid();await api("",{step:"forget",sure:"delete"});await setMeta("shares",undefined);if(u)await(clear?wipe(u):loosen(u));if(u&&clear)for(const k of["gone","brewGone","brewAt","games","brewDirty"])await setMeta(k,undefined);await left()}

/* ---------- the party ---------- */
const KEY="scribe-key";let shareT=0;const seen=new Map();
export const partyKey=()=>{try{return sessionStorage.getItem(KEY)||""}catch{return""}};
const party=async b=>{const key=b.key??partyKey();try{const r=await api("",{...b,key});try{sessionStorage.setItem(KEY,key)}catch{}return r}catch(e){if(e.status===401){try{sessionStorage.removeItem(KEY)}catch{}if(key==="signed-in")me(true).catch(()=>{})}throw e}};
export const partyList=async key=>(await party({step:"party.list",...(key===undefined?{}:{key})})).party;
export async function partyDoc(sid){if(seen.has(sid))return clone(seen.get(sid));const r=await party({step:"party.get",sid});if(!r.doc)return null;const d={...r.doc,id:"party-"+sid,readonly:true};seen.set(sid,d);return clone(d)}
export const shared=async id=>(await meta("shares",{}))[id]||null;
async function glance(d){const e=await import("./engine.js"),R0=await(rules??=e.loadRules()).catch(x=>{rules=null;throw x});await(await import("./books.js")).whole(d,R0);try{const D=e.derive(d,e.withBrew(R0,d.brew||{})),v={hp:D.hp?.now,hpMax:D.hp?.max,ac:D.ac?.value,init:D.init,speed:D.speed?.walk,seen:D.skills?.prc?.passive};for(const[k,a]of Object.entries(D.abilities||{}))v[k]=a.score;return Object.fromEntries(Object.entries(v).filter(([,n])=>Number.isFinite(n)))}catch{return{}}}
async function thumb(src){if(!src||!globalThis.document)return"";try{const i=new Image;i.src=src;await i.decode();const c=document.createElement("canvas"),n=c.width=c.height=112,s=Math.min(i.width,i.height);c.getContext("2d").drawImage(i,(i.width-s)/2,Math.max(0,(i.height-s)/4),s,s,0,0,n,n);const u=c.toDataURL("image/webp",.75);return u.length<12000?u:c.toDataURL("image/jpeg",.6)}catch{return""}}
// Shares a character with the party, or refreshes the shared copy. all:true lets them open the whole sheet.
export async function share(id,{all:whole=false,key}={}){const r=await one("chars",id);if(!r)throw Error("That character isn't on this device.");const old=await shared(id),s={sid:old?.sid||newId(),own:old?.own||newId()+newId(),all:!!whole};
  await party({step:"party.put",...(key===undefined?{}:{key}),sid:s.sid,own:s.own,cid:id,name:nameOf(r.doc),sum:r.sum||plain(r.doc),view:await glance(r.doc),thumb:await thumb(r.doc.details?.portrait),doc:whole?r.doc:null});
  await edit("meta","shares",o=>({...o,[id]:{...s,at:r.saved}}));tell("characters",[id])}
export async function unshare(id,{sid,key}={}){const s=await shared(id);if(s||sid)await party({step:"party.del",sid:s?.sid||sid,own:s?.own||"",...(key===undefined?{}:{key})});await edit("meta","shares",o=>{const n={...o};delete n[id];return n});tell("characters",[id])}
const shareSoon=()=>{if(!partyKey())return;clearTimeout(shareT);shareT=setTimeout(()=>{shareT=0;reshare().catch(()=>{})},WAIT);shareT.unref?.()};
export const shares=()=>meta("shares",{});
async function reshare(){if(!partyKey())return;for(const[id,s]of Object.entries(await shares())){const r=await one("chars",id);if(!r)await unshare(id);else if(r.saved!==s.at)await share(id,{all:s.all})}}
// Start: see who is signed in and catch up. Nothing here is needed for saving on the device.
if(globalThis.document)setTimeout(()=>sync().catch(()=>{}),300);
