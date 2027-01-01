import {createHash,randomBytes} from "node:crypto";import {deny,J} from "./auth.js";import {text} from "./clean.js";
import {who,change,read,home,isMember,seal,unseal,signed} from "./session.js";
// The live chat. Pages ask for news every few seconds, and storage only allows a few thousand reads and writes a month for the whole site.
// So the chat lives in Vercel's short-term cache, asking for news never touches storage, and a copy is saved every few minutes.
const FILE="chat.json",KEEP=300,MAXLEN=1000,TICKET=12e5,BACK=12e4,WAIT=3e5,SLOW=36e5,SAVES=300,TTL=2592e3,MAXPEOPLE=60;
const ID=/^[a-z0-9]{12,40}$/,PIC=/^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/]+={0,2}$/;
export const picOk=p=>p===""||typeof p==="string"&&p.length<=24000&&PIC.test(p);
const bad=(m,s=400,x)=>J({error:m,final:true,...x},s),rnd=()=>randomBytes(9).toString("hex"),month=()=>new Date().toISOString().slice(0,7);
// What other people see instead of the account's own code.
export const pid=u=>createHash("sha256").update("chat:"+u).digest("hex").slice(0,16);
const tidy=(v,n,lines)=>{const t=text(v,n);return t===null?null:t.replace(/\r\n?/g,"\n").replace(lines?/[\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g:/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g," ").replace(/\n{3,}/g,"\n\n").trim()};

let store=null;export const useCache=c=>{store=c;mem=null;tried=0};
const cache=async()=>store??=await import("@vercel/functions").then(m=>m.getCache({namespace:"dynera-chat"}));
const cget=async k=>{try{return await(await cache()).get(k)??null}catch(e){console.error("chat cache",e.message);return null}};
const cset=async(k,v)=>{try{await(await cache()).set(k,v,{ttl:TTL})}catch(e){console.error("chat cache",e.message)}};

const blank=()=>({rev:"",msgs:[],gone:[],people:{},saves:{m:month(),n:0},dirty:0});
// Two copies put together: everything either has, minus what was deleted.
const merge=(a,b)=>{const gone=[...new Set([...(a?.gone||[]),...b.gone])].slice(-200),no=new Set(gone),m=new Map();for(const x of[...(a?.msgs||[]),...b.msgs])if(!no.has(x.id)&&Object.hasOwn(b.people,x.p))m.set(x.id,x);return{...b,gone,msgs:[...m.values()].sort((x,y)=>x.at-y.at).slice(-KEEP)}};
let mem=null,tried=0;
async function load(head){
  head=head===undefined?await cget("head"):head;if(head&&mem?.rev===head.rev)return mem;
  const d=head&&await cget("doc");if(d?.rev)return mem=d;
  // The cache is empty or can't be reached. Storage is read at most twice a minute here, however many people are asking.
  if(mem&&Date.now()-tried<3e4)return mem;tried=Date.now();const s=(await read(FILE)).data;mem=s?(mem?{...merge(s,mem),dirty:mem.dirty}:{...blank(),...s,dirty:0}):mem||blank();mem.rev||=rnd();await put(mem);return mem}
const put=async d=>{mem=d;await cset("doc",d);await cset("head",{rev:d.rev,dirty:d.dirty,wait:wait(d)})};
const wait=d=>d.saves.m===month()&&d.saves.n>=SAVES?SLOW:WAIT;
let line=Promise.resolve();const turn=f=>{const r=line.then(f);line=r.catch(()=>{});return r};
async function save(d){const n=d.saves.m===month()?d.saves.n+1:1,out={...d,saves:{m:month(),n}};let full;await change(FILE,old=>{full=merge(old,out);const{dirty,...x}=full;return x});await put({...full,dirty:0})}
// fn changes a copy, or returns false to leave things alone.
const edit=(fn,now)=>turn(async()=>{const d=structuredClone(await load());if(fn(d)===false)return d;d.rev=rnd();d.dirty||=Date.now();await put(d);if(now||Date.now()-d.dirty>wait(d))await save(d).catch(e=>console.error("chat save",e.message));return mem});
const settle=min=>turn(async()=>{const d=await load();if(d.dirty&&Date.now()-d.dirty>min)await save(d)}).catch(e=>console.error("chat save",e.message));

const person=me=>({n:me.name,p:me.index.pic||""});
const put1=me=>d=>{const i=pid(me.uid),p=person(me),o=Object.hasOwn(d.people,i)?d.people[i]:null;if(o&&o.n===p.n&&o.p===p.p)return false;d.people[i]=p};
/** After someone changes their name or picture. */
export const refresh=async me=>{if(me.index.chat)await edit(put1(me))};
export const forget=async u=>{const i=pid(u);if((await load()).people[i])await edit(d=>{const mine=d.msgs.filter(m=>m.p===i).map(m=>m.id);d.gone=[...d.gone,...mine].slice(-200);d.msgs=d.msgs.filter(m=>m.p!==i);delete d.people[i]},true)};

const hits=new Map();const fast=(u,max)=>{const t=Math.floor(Date.now()/6e4),k=u+max,h=hits.get(k);if(hits.size>1000)hits.clear();if(!h||h.t!==t){hits.set(k,{t,n:1});return false}return++h.n>max};
const view=(d,since=0)=>({rev:d.rev,msgs:d.msgs.filter(m=>m.at>since-BACK),gone:d.gone,people:d.people});
export async function chat(req,b){
  if(b.step==="chat.open"||b.step==="chat.join"){
    let me=await who(req);if(!me)return bad("Sign in first.",401,{need:"signin"});if(fast(me.uid,30))return bad("Too many tries. Wait a minute.",429);
    if(!await isMember(me.uid)){const k=typeof b.key==="string"?b.key:"";if(!k||k==="signed-in")return bad("The chat is for the group. Enter the passphrase to come in.",401,{need:"key"});const no=await deny(k,req);if(no)return no.status===401?bad("That passphrase isn't right.",401,{need:"key"}):no}
    if(b.step==="chat.join"){const name=tidy(b.name,40);if(!name)return bad("Enter a name of up to 40 characters.");const index=await change(home(me.uid),x=>x?{...x,name:name.slice(0,40),chat:true}:undefined);if(!index)return bad("Sign in first.",401,{need:"signin"});me={...me,name:index.name,index}}
    if(!me.index.chat)return J({joined:false,name:me.name,pic:me.index.pic||""});
    const i=pid(me.uid);let d=await load();if(!Object.hasOwn(d.people,i)&&Object.keys(d.people).length>=MAXPEOPLE)return bad("The chat is full.");d=await edit(put1(me));
    return J({joined:true,me:i,ticket:seal("chat",{v:1,u:me.uid,e:Date.now()+TICKET}),...view(d,BACK-1)})}
  // A ticket lasts 20 minutes and only works together with the sign-in it was made for. Checking both needs no storage.
  const t=unseal("chat",b.ticket),s=signed(req);if(!t||!s||t.u!==s.u)return bad("Reconnecting.",401,{need:"open"});const i=pid(t.u);
  if(b.step==="chat.poll"){if(fast(t.u,120))return bad("Too many requests. Wait a minute.",429);const head=await cget("head");if(head?.dirty&&Date.now()-head.dirty>head.wait)await settle(head.wait);
    if(head&&head.rev===b.rev)return J({rev:head.rev});const d=await load(head);return J(d.rev===b.rev?{rev:d.rev}:view(d,Number.isFinite(b.since)?b.since:0))}
  if(b.step==="chat.leave"){const d=await load();if(wait(d)===WAIT)await settle(6e4);return J({ok:true})}
  if(typeof b.id!=="string"||!ID.test(b.id))return bad("That message could not be read.");
  if(b.step==="chat.send"){const words=tidy(b.text,MAXLEN,true);if(words===null)return bad(`A message can be up to ${MAXLEN} characters.`);if(!words)return bad("Write something first.");if(fast(t.u,20))return bad("You're sending messages too quickly. Wait a moment.",429);
    let no="";const d=await edit(d=>{no="";if(!Object.hasOwn(d.people,i)){no="out";return false}if(d.gone.includes(b.id)||d.msgs.some(m=>m.id===b.id))return false;d.msgs.push({id:b.id,at:Math.max(Date.now(),(d.msgs.at(-1)?.at||0)+1),p:i,t:words});d.msgs=d.msgs.slice(-KEEP)});
    return no?bad("Reconnecting.",401,{need:"open"}):J({ok:true,...view(d,Number.isFinite(b.since)?b.since:0)})}
  if(b.step==="chat.del"){let no=false;const d=await edit(d=>{no=false;const m=d.msgs.find(m=>m.id===b.id);if(!m)return false;if(m.p!==i){no=true;return false}d.msgs=d.msgs.filter(x=>x!==m);d.gone=[...d.gone,b.id].slice(-200)});return no?bad("You can only delete your own messages.",403):J({ok:true,...view(d,Number.isFinite(b.since)?b.since:0)})}
  return bad("Unknown step.")}
