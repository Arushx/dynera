import {randomBytes} from "node:crypto";import {read,change} from "./session.js";
// One shared document that is asked for often and changed now and then. It lives in Vercel's short-term cache, and a copy is saved to
// storage now and then, because storage only allows a few thousand reads and writes a month for the whole site.
const TTL=2592e3,rnd=()=>randomBytes(9).toString("hex");export const month=()=>new Date().toISOString().slice(0,7);
/** merge(a,b) puts two copies together, the newer one last. wait(doc) is how long changes may stay unsaved. */
export function live({file,ns,blank,merge,wait}){
  let store=null,mem=null,tried=0,line=Promise.resolve();
  const cache=async()=>store??=await import("@vercel/functions").then(m=>m.getCache({namespace:ns}));
  const cget=async k=>{try{return await(await cache()).get(k)??null}catch(e){console.error(ns,e.message);return null}};
  const cset=async(k,v)=>{try{await(await cache()).set(k,v,{ttl:TTL})}catch(e){console.error(ns,e.message)}};
  const turn=f=>{const r=line.then(f);line=r.catch(()=>{});return r},put=async d=>{mem=d;await cset("doc",d);await cset("head",{rev:d.rev,dirty:d.dirty,wait:wait(d)})};
  async function load(head){
    head=head===undefined?await cget("head"):head;if(head&&mem?.rev===head.rev)return mem;
    const d=head&&await cget("doc");if(d?.rev)return mem=d;
    // The cache is empty or can't be reached. Storage is read at most twice a minute here, however many people are asking.
    if(mem&&Date.now()-tried<3e4)return mem;const s=(await read(file)).data;tried=Date.now();mem=s?(mem?{...merge(s,mem),dirty:mem.dirty}:{...blank(),...s,dirty:0}):mem||blank();mem.rev||=rnd();await put(mem);return mem}
  async function save(d){const n=d.saves.m===month()?d.saves.n+1:1,out={...d,saves:{m:month(),n}};let full;await change(file,old=>{full=merge(old,out);const{dirty,...x}=full;return x});
    // Another server may have changed the cached copy while this was being saved.
    const c=await cget("doc");await put(c?.rev&&c.rev!==d.rev?{...merge(c,full),rev:rnd(),dirty:c.dirty||0}:{...full,rev:d.rev,dirty:0})}
  return{load,head:()=>cget("head"),use:c=>{store=c;mem=null;tried=0},
    /** fn changes a copy, or returns false to leave things alone. With now, a failed save is the caller's problem. */
    edit:(fn,now)=>turn(async()=>{const d=structuredClone(await load());if(fn(d)===false)return d;d.rev=rnd();d.dirty||=Date.now();await put(d);
      if(now==="sure")await save(d);else if(now||Date.now()-d.dirty>wait(d))await save(d).catch(e=>console.error(ns,e.message));return mem}),
    settle:min=>turn(async()=>{const d=await load();if(d.dirty&&Date.now()-d.dirty>min)await save(d)}).catch(e=>console.error(ns,e.message))}}
