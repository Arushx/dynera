import {randomBytes} from "node:crypto";import {J} from "./auth.js";import {live,month} from "./live.js";import {bad,tidy,pid,fast,pass,people} from "./chat.js";import {drop,putFile,getFile,seal,unseal,signed} from "./session.js";
// The group's forum: posts with pictures, votes, and comments that answer each other. Getting in, names and profile pictures are the chat's.
// Posts and comments are saved to storage at once. Votes wait for the next save, so that storage's monthly allowance lasts.
const FILE="forum.json",SAVES=300,SOON=6e5,SLOW=72e5,DAY=864e5,PAGE=15,PICS=4,MONTH=300,ROOM=5e8,FULL=17e5,STILL=12e5,MOVING=3e6,DEEP=40;
export const BIG=42e5,TAGS=["meme","story","question","art","plans"];
const ID=/^[a-z0-9]{12,40}$/,KIND={jpg:"image/jpeg",png:"image/png",gif:"image/gif",webp:"image/webp"},PID=/^[a-f0-9]{36}\.(jpg|png|gif|webp)$/,path=i=>"forum/"+i;
const blank=()=>({rev:"",dirty:0,saves:{m:month(),n:0},pics:{m:month(),n:0},loose:[],gone:[],posts:[],notes:[]});

/* ---------- two copies put together ---------- */
const newer=(x,y)=>{if(!x)return y;const top=(y.ed||0)>=(x.ed||0)?y:x,v={...x.v};for(const[p,w]of Object.entries(y.v))if(!v[p]||w[1]>=v[p][1])v[p]=w;return{...top,v}};
const merge=(a,b)=>{const gone=[...new Set([...(a?.gone||[]),...b.gone])].slice(-1500),no=new Set(gone),both=k=>{const m=new Map();for(const x of[...(a?.[k]||[]),...b[k]])if(!no.has(x.id))m.set(x.id,newer(m.get(x.id),x));return[...m.values()].sort((x,y)=>x.at-y.at)};
  const posts=both("posts"),have=new Set(posts.map(p=>p.id)),p=a?.pics,used=new Set,notes=both("notes").filter(n=>have.has(n.o));for(const x of[...posts,...notes])for(const i of x.i)used.add(i.i);
  const loose=[...new Map([...(a?.loose||[]),...b.loose].map(l=>[l.i,l])).values()].filter(l=>!used.has(l.i)&&!no.has(l.i));
  return{...b,gone,posts,notes,loose,pics:p&&p.m===b.pics.m?{m:p.m,n:Math.max(p.n,b.pics.n)}:p&&p.m>b.pics.m?p:b.pics}};
const wait=d=>d.saves.m===month()&&d.saves.n>=SAVES?SLOW:SOON,{load,edit,settle,head,use}=live({file:FILE,ns:"dynera-forum",blank,merge,wait});export const useCache=use;
// New writing is saved straight away until the month's share of saves is used up. After that it waits its turn.
const keep=async fn=>edit(fn,wait(await load())===SOON?"sure":false);

/* ---------- what people see ---------- */
const score=x=>{let n=0;for(const w of Object.values(x.v))n+=w[0];return n},hot=x=>{const s=score(x);return Math.sign(s)*Math.log10(Math.max(Math.abs(s),1))+x.at/45e6};
const SORT={hot:x=>hot(x),new:x=>x.at,top:x=>score(x)},order=s=>(a,b)=>SORT[s](b)-SORT[s](a)||b.at-a.at;
const card=(x,me,d)=>({id:x.id,p:x.p,at:x.at,...(x.ed?{ed:x.ed}:{}),k:x.k,t:x.t,x:x.x,i:x.i.map(({i,w,h})=>({i,w,h})),s:score(x),my:x.v[me]?.[0]||0,n:d.notes.filter(n=>n.o===x.id&&!n.del).length});
const note=(n,me)=>n.del?{id:n.id,to:n.to,at:n.at,del:true}:{id:n.id,to:n.to,p:n.p,at:n.at,...(n.ed?{ed:n.ed}:{}),x:n.x,i:n.i.map(({i,w,h})=>({i,w,h})),s:score(n),my:n.v[me]?.[0]||0};
const faces=async L=>{const all=await people(),o={};for(const x of L)if(x.p&&Object.hasOwn(all,x.p))o[x.p]=all[x.p];return o};
async function one(d,id,me){const p=d.posts.find(p=>p.id===id);if(!p)return bad("That post isn't here any more.",404);const notes=d.notes.filter(n=>n.o===id).map(n=>note(n,me));return J({me,rev:d.rev,post:card(p,me,d),notes,people:await faces([p,...notes])})}

/* ---------- pictures ---------- */
// The file's own first bytes decide what it is, whatever the page called it.
const kind=b=>b[0]===0xff&&b[1]===0xd8&&b[2]===0xff?"jpg":b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))?"png":/^GIF8[79]a$/.test(b.toString("latin1",0,6))?"gif":b.toString("latin1",0,4)==="RIFF"&&b.toString("latin1",8,12)==="WEBP"?"webp":"";
/** Sends one picture. Its name can't be guessed and is only ever told to people inside, and the sign-in is checked too. */
export async function picture(req,id){
  if(!signed(req))return bad("Sign in first.",401);if(!PID.test(id))return bad("That picture could not be found.",404);const f=await getFile(path(id));if(!f)return bad("That picture could not be found.",404);
  return new Response(f,{headers:{"content-type":KIND[id.split(".")[1]],"cache-control":"private, max-age=31536000, immutable","x-content-type-options":"nosniff","content-security-policy":"default-src 'none'; sandbox","content-disposition":"inline"}})}
const side=v=>Number.isInteger(v)&&v>0&&v<=20000;
async function add(b,i){
  if(typeof b.data!=="string"||b.data.length>BIG||!/^[A-Za-z0-9+/]+={0,2}$/.test(b.data)||!side(b.w)||!side(b.h))return bad("That picture could not be read.");
  const f=Buffer.from(b.data,"base64"),k=kind(f);if(!k)return bad("Use a JPEG, PNG, GIF or WebP picture.");const moves=k==="gif"||k==="webp"&&f.subarray(0,64).includes("ANIM");if(f.length>(moves?MOVING:STILL))return bad(moves?"That GIF is too big. It can be up to 3 MB.":"That picture is too big.",413);
  const d=await load(),held=[...d.posts,...d.notes].flatMap(x=>x.i).concat(d.loose).reduce((n,x)=>n+(x.b||0),0);
  if(d.pics.m===month()&&d.pics.n>=MONTH)return bad(`The forum has had its ${MONTH} pictures for this month. You can still post without one.`,409);if(held+f.length>ROOM)return bad("The forum's picture space is full. Delete an old post with pictures to make room.",409);
  const name=randomBytes(18).toString("hex")+"."+k;await putFile(path(name),f,KIND[k]);
  // Pictures that were sent but never posted are cleared away after a day.
  let old=[];await edit(d=>{const t=Date.now();old=d.loose.filter(l=>t-l.at>DAY).map(l=>l.i);d.loose=d.loose.filter(l=>t-l.at<=DAY);d.gone=[...d.gone,...old];d.loose.push({i:name,b:f.length,at:t});d.pics=d.pics.m===month()?{m:d.pics.m,n:d.pics.n+1}:{m:month(),n:1}});
  if(old.length)await drop(old.map(path)).catch(()=>{});
  return J({ok:true,pic:seal("pic",{v:1,i:name,b:f.length,w:b.w,h:b.h,p:i,e:Date.now()+DAY/2})})}
// Turns the slips given out above back into pictures. Null when one is wrong, too old or somebody else's.
const slips=(L,max,i)=>{if(L===undefined)return[];if(!Array.isArray(L)||L.length>max)return null;const o=L.map(s=>unseal("pic",s));return o.every(x=>x&&x.p===i)?[...new Map(o.map(x=>[x.i,{i:x.i,b:x.b,w:x.w,h:x.h}])).values()]:null};
const clear=async L=>{if(L.length)await drop(L.map(x=>path(x.i))).catch(e=>console.error("forum pictures",e.message))};

const full=d=>Buffer.byteLength(JSON.stringify(d))>FULL;
export async function forum(req,b){
  const u=pass(req,b);if(!u)return bad("Reconnecting.",401,{need:"open"});const i=pid(u),now=Date.now(),slow=()=>bad("You're going too fast. Wait a minute.",429);
  if(b.step==="forum.list"||b.step==="forum.get"){if(fast("read:"+u,90))return slow();const h=await head();if(h?.dirty&&now-h.dirty>h.wait)await settle(h.wait);const d=await load();if(b.step==="forum.get")return one(d,b.id,i);
    const s=Object.hasOwn(SORT,b.sort)?b.sort:"hot",tag=TAGS.includes(b.tag)?b.tag:"",from=Number.isInteger(b.from)&&b.from>0?b.from:0,L=d.posts.filter(p=>!tag||p.k===tag).sort(order(s)),cut=L.slice(from,from+PAGE).map(p=>card(p,i,d));
    return J({me:i,rev:d.rev,posts:cut,more:L.length>from+PAGE,people:await faces(cut)})}
  if(!Object.hasOwn(await people(),i))return bad("Reconnecting.",401,{need:"open"});
  if(b.step==="forum.pic")return fast("pic:"+u,15)?slow():add(b,i);
  if(typeof b.id!=="string"||!ID.test(b.id))return bad("That could not be read.");
  let no=null;const stop=r=>{no=r;return false};
  if(b.step==="forum.post"){const t=tidy(b.title,150),x=tidy(b.text??"",8000,true),pics=slips(b.pics,PICS,i);
    if(t===null)return bad("A title can be up to 150 characters.");if(!t)return bad("Give it a title.");if(x===null)return bad("A post can be up to 8,000 characters.");if(!pics)return bad("A picture was lost on the way. Add it again.",400,{pics:true});if(fast("post:"+u,6))return slow();
    const d=await keep(d=>{no=null;if(d.gone.includes(b.id))return stop(bad("That post was deleted.",409));if(d.posts.some(p=>p.id===b.id))return false;if(full(d))return stop(bad("The forum is full. Delete an old post to make room.",409));
      d.posts.push({id:b.id,at:now,p:i,k:TAGS.includes(b.tag)?b.tag:"",t,x,i:pics,v:{[i]:[1,now]}});d.loose=d.loose.filter(l=>!pics.some(p=>p.i===l.i))});return no||one(d,b.id,i)}
  if(b.step==="forum.note"){const x=tidy(b.text??"",3000,true),pics=slips(b.pics,1,i);
    if(x===null)return bad("A comment can be up to 3,000 characters.");if(!pics)return bad("The picture was lost on the way. Add it again.",400,{pics:true});if(!x&&!pics.length)return bad("Write something first.");if(fast("note:"+u,15))return slow();
    const d=await keep(d=>{no=null;if(!d.posts.some(p=>p.id===b.post))return stop(bad("That post isn't here any more.",404));if(d.gone.includes(b.id)||d.notes.some(n=>n.id===b.id))return false;if(full(d))return stop(bad("The forum is full. Delete an old post to make room.",409));
      let up=b.to?d.notes.find(n=>n.id===b.to&&n.o===b.post):null,deep=0;if(b.to&&(!up||up.del))return stop(bad("That comment isn't here any more.",404));for(let n=up;n&&deep<=DEEP;n=d.notes.find(y=>y.id===n.to))deep++;if(deep>=DEEP)return stop(bad("This thread is as deep as it goes. Start a new comment."));
      d.notes.push({id:b.id,o:b.post,to:up?.id||"",at:now,p:i,x,i:pics,v:{[i]:[1,now]}});d.loose=d.loose.filter(l=>!pics.some(p=>p.i===l.i))});return no||one(d,b.post,i)}
  const find=d=>d.posts.find(p=>p.id===b.id)||d.notes.find(n=>n.id===b.id&&!n.del),lost=()=>stop(bad("That isn't here any more.",404));
  if(b.step==="forum.vote"){if(![1,0,-1].includes(b.v))return bad("That vote could not be read.");if(fast("vote:"+u,60))return slow();const d=await edit(d=>{no=null;const x=find(d);if(!x)return lost();if((x.v[i]?.[0]||0)===b.v)return false;x.v[i]=[b.v,Date.now()]});if(no)return no;const x=find(d);return J({ok:true,s:score(x),my:b.v})}
  if(b.step==="forum.edit"){const x=tidy(b.text??"",8000,true);if(fast("edit:"+u,15))return slow();if(x===null)return bad("That is too long.");let post="";
    const d=await keep(d=>{no=null;const o=find(d);if(!o)return lost();if(o.p!==i)return stop(bad("You can only edit what you wrote.",403));if(o.o&&x.length>3000)return stop(bad("A comment can be up to 3,000 characters."));if(!x&&o.o&&!o.i.length)return stop(bad("Write something first."));post=o.o||o.id;if(o.x===x)return false;o.x=x;o.ed=Date.now()});return no||one(d,post,i)}
  if(b.step==="forum.del"){let old=[],post="";if(fast("del:"+u,20))return slow();
    const d=await keep(d=>{no=null;old=[];const o=find(d);if(!o)return lost();if(o.p!==i)return stop(bad("You can only delete what you wrote.",403));post=o.o||"";old=o.o?cutNote(d,o):cutPost(d,o)});if(no)return no;await clear(old);return post?one(d,post,i):J({ok:true})}
  return bad("Unknown step.")}

// Both give back the pictures that went with it.
function cutPost(d,p){const under=d.notes.filter(n=>n.o===p.id);d.posts=d.posts.filter(x=>x!==p);d.notes=d.notes.filter(n=>n.o!==p.id);d.gone=[...d.gone,p.id,...under.map(n=>n.id)];return[p,...under].flatMap(x=>x.i)}
// A comment with answers leaves an empty place behind, so the answers still hang together.
function cutNote(d,n){const pics=n.i;Object.assign(n,{x:"",i:[],v:{},p:"",del:true,ed:Date.now()});for(let x=n;x?.del&&!d.notes.some(y=>y.to===x.id);){const up=x.to;d.notes=d.notes.filter(y=>y!==x);d.gone=[...d.gone,x.id];x=d.notes.find(y=>y.id===up)}return pics}
export async function forget(u){const i=pid(u),d=await load();if(![...d.posts,...d.notes].some(x=>x.p===i||x.v[i]))return;let old=[];
  await edit(d=>{old=[];for(const p of d.posts.filter(p=>p.p===i))old.push(...cutPost(d,p));for(const n of d.notes.filter(n=>n.p===i))old.push(...cutNote(d,n));
    // Their votes stay counted as nothing, so an older copy can't bring them back.
    for(const x of[...d.posts,...d.notes])if(x.v[i])x.v[i]=[0,Date.now()]},"sure");await clear(old)}
