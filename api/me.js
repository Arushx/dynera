import {createHash} from "node:crypto";import {deny,J} from "../lib/auth.js";import {text} from "../lib/clean.js";import {redactLoose} from "../lib/names.js";import {chat,picOk,refresh,forget as leaveChat} from "../lib/chat.js";import {forum,picture,forget as leaveForum,BIG} from "../lib/forum.js";
import {ready,site,foreign,body,who,signed,clear,issue,read,write,change,drop,under,home,equal,isMember,isOwner} from "../lib/session.js";
export const maxDuration=60;
// One person's own characters, homebrew and game stats, and the characters people chose to show the party.
const ID=/^[A-Za-z0-9][A-Za-z0-9_-]{2,63}$/,MAX={char:3e5,homebrew:1048576,games:2e5,settings:8000},CHARS=40,PARTY=60,KEEP=180*864e5,PFILE="party.json";
const obj=v=>v&&typeof v==="object"&&!Array.isArray(v),size=v=>Buffer.byteLength(JSON.stringify(v)),has=(o,k)=>obj(o)&&Object.hasOwn(o,k)?o[k]:null,sha=s=>createHash("sha256").update(s).digest("hex");
const bad=(m,s=400,more)=>J({error:m,final:true,...more},s),etagOk=e=>e===null||(typeof e==="string"&&e.length>0&&e.length<200),short=(v,n)=>typeof v==="string"?v.replace(/\s+/g," ").trim().slice(0,n):"";
const cfile=(u,id)=>`user/${u}/characters/${id}.json`,ufile=(u,k)=>`user/${u}/${k}.json`,pfile=sid=>`party/${sid}.json`;
// A light limit per person. Each running copy of the server counts for itself.
const hits=new Map();const fast=u=>{const t=Math.floor(Date.now()/6e4),h=hits.get(u);if(hits.size>500)hits.clear();if(!h||h.t!==t){hits.set(u,{t,n:1});return false}return++h.n>150};
const conflict=async file=>bad("This was changed somewhere else.",409,{etag:(await read(file)).etag});
const out=r=>{const h=r.headers;h.set("vary","Cookie, Origin");h.set("cross-origin-resource-policy","same-origin");return r};
const oops=(w,e)=>{console.error("me",w,e.message);return J({error:e.message==="busy"?"The server is busy. Try again.":"The server hit a problem.",final:false},500)};
const signin=req=>{const r=J({error:"Sign in first."},401);if(ready(req))r.headers.append("set-cookie",clear(req));return r};

export async function GET(req){try{
  if(!ready(req))return out(J({ready:false,user:null}));
  const q=new URL(req.url,site(req).origin).searchParams;if(q.has("pic"))return out(await picture(req,q.get("pic")));
  const me=await who(req),want=["char","homebrew","games"].find(k=>q.has(k));
  if(!me){if(want)return out(signin(req));return out(J({ready:true,user:null}))}
  if(want&&fast(me.uid))return out(bad("Too many requests. Wait a minute.",429));
  if(want==="char"){const id=q.get("char");if(!ID.test(id))return out(bad("That character could not be found.",404));const r=await read(cfile(me.uid,id));return out(r.data?J({doc:r.data,etag:r.etag,sum:has(me.index.characters,id)?.sum||""}):bad("That character could not be found.",404))}
  if(want)return out(J(await read(ufile(me.uid,want))));
  const x=me.index;return out(J({ready:true,user:{id:me.uid,name:me.name,made:x.made,chosen:!!x.name,pic:x.pic||"",chat:!!x.chat,member:await isMember(me.uid),...(await isOwner(me.uid)?{shelf:true}:{})},characters:x.characters,homebrew:x.homebrew,games:x.games,settings:x.settings}))}
  catch(e){return out(oops("get",e))}}

export async function POST(req){
  const no=foreign(req);if(no)return out(no);// Forum pictures are the one thing that may be this big, and only from someone signed in.
  const large=new URL(req.url,site(req).origin).searchParams.has("pic");if(large&&!signed(req))return out(signin(req));
  const{b,no:big}=await body(req,large?BIG:1.2e6);if(big)return out(big);if(large&&b.step!=="forum.pic")return out(bad("Unknown step."));
  try{
    if(typeof b.step==="string"&&b.step.startsWith("party.")){const wrong=await deny(typeof b.key==="string"?b.key:"",req);return out(wrong||await party(req,b))}
    if(typeof b.step==="string"&&b.step.startsWith("chat."))return out(await chat(req,b));if(typeof b.step==="string"&&b.step.startsWith("forum."))return out(await forum(req,b));
    const me=await who(req);if(!me)return out(signin(req));if(fast(me.uid))return out(bad("Too many changes at once. Wait a minute.",429));
    return out(await mine(req,b,me))}
  catch(e){return out(oops(String(b.step).slice(0,20),e))}}

async function mine(req,b,me){const u=me.uid,ix=home(u);
  if(b.step==="char.put"){
    if(typeof b.id!=="string"||!ID.test(b.id)||!obj(b.doc)||b.doc.id!==b.id||!etagOk(b.ifMatch))return bad("That character could not be read.");
    if(size(b.doc)>MAX.char)return bad("This character is too big for the account (300 KB at most). A smaller portrait may help.",413);
    const over=x=>!has(x.characters,b.id)&&Object.keys(x.characters).length>=CHARS,fullUp=()=>bad(`An account holds up to ${CHARS} characters. Delete one first.`,409,{full:true});if(over(me.index))return fullUp();
    const file=cfile(u,b.id),etag=await write(file,b.doc,b.ifMatch);if(!etag)return conflict(file);
    let left=false,gone=false;await change(ix,x=>{gone=!x;if(gone)return;left=over(x);return left?undefined:{...x,characters:{...x.characters,[b.id]:{name:short(b.doc.name,80)||"Unnamed",sum:short(b.sum,140),saved:Number.isFinite(b.doc.saved)?b.doc.saved:0,etag}}}});
    if(gone||left)await drop([file]);return gone?signin(req):left?fullUp():J({ok:true,etag})}
  if(b.step==="char.del"){
    if(typeof b.id!=="string"||!ID.test(b.id)||!etagOk(b.ifMatch))return bad("That character could not be read.");const file=cfile(u,b.id),now=await read(file);
    if(now.etag&&b.ifMatch&&now.etag!==b.ifMatch)return bad("This was changed somewhere else.",409,{etag:now.etag});if(now.etag)await drop([file]);
    await change(ix,x=>{if(!x||!has(x.characters,b.id))return;const c={...x.characters};delete c[b.id];return{...x,characters:c}});return J({ok:true})}
  if(b.step==="homebrew.put"||b.step==="games.put"){const k=b.step.split(".")[0];
    if(!obj(b.data)||!etagOk(b.ifMatch??null))return bad("That could not be read.");if(size(b.data)>MAX[k])return bad(k==="homebrew"?"Your homebrew is too big for the account (1 MB at most).":"Those stats are too big to save.",413);
    const file=ufile(u,k),etag=await write(file,b.data,b.ifMatch??null);if(!etag)return conflict(file);let gone=false;await change(ix,x=>{gone=!x;return x?{...x,[k]:etag}:undefined});if(gone){await drop([file]);return signin(req)}return J({ok:true,etag})}
  if(b.step==="settings"){if(!obj(b.data)||size(b.data)>MAX.settings)return bad("Those settings could not be saved.");await change(ix,x=>x?{...x,settings:b.data}:undefined);return J({ok:true})}
  if(b.step==="name"){const name=text(b.name,40)?.replace(/[\u0000-\u001f\u007f]/g,"").replace(/\s+/g," ").slice(0,40).trim();if(!name)return bad("Enter a name of up to 40 characters.");const index=await change(ix,x=>x?{...x,name}:undefined);if(index)await refresh({uid:u,name,index});const r=J({ok:true,name});r.headers.append("set-cookie",issue(req,u,name));return r}
  if(b.step==="pic"){if(!picOk(b.data))return bad("That picture could not be used. Try a different one.");const index=await change(ix,x=>x?{...x,pic:b.data}:undefined);if(index)await refresh({uid:u,name:me.name,index});return J({ok:true,pic:b.data})}
  if(b.step==="forget"){if(b.sure!=="delete")return bad("Confirm that you want to delete the account.");
    let sids=[];if((await read(PFILE)).data)await change(PFILE,d=>{sids=(d?.items||[]).filter(i=>i.u===u).map(i=>i.sid);return sids.length?{...d,items:d.items.filter(i=>i.u!==u)}:undefined});if(sids.length)await drop(sids.map(pfile));
    let skins=null;try{skins=await import("../lib/skins.js")}catch{}await skins?.forget?.(u);if(me.index.chat){await leaveForum(u);await leaveChat(u)}
    // The index goes last, so this can be tried again if something fails. Then anything another device wrote meanwhile goes too.
    const files=(await under(`user/${u}/`)).filter(f=>f!==ix);if(files.length)await drop(files);await drop([ix]);const late=await under(`user/${u}/`);if(late.length)await drop(late);await skins?.forget?.(u);
    const r=J({ok:true});r.headers.append("set-cookie",clear(req));return r}
  return bad("Unknown step.")}

const VIEW=["hp","hpMax","ac","init","speed","seen","str","dex","con","int","wis","cha"];
const clean=v=>typeof v==="string"?(v.startsWith("data:")?v:redactLoose(v)):Array.isArray(v)?v.map(clean):obj(v)?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,clean(x)])):v;
async function party(req,b){const me=await who(req).catch(()=>null),u=me?.uid||null,now=Date.now(),live=d=>(d?.items||[]).filter(i=>now-i.at<KEEP);
  if(b.step==="party.list")return J({party:live((await read(PFILE)).data).map(({sid,cid,name,sum,view,thumb,all,at,u:o})=>({sid,name,sum,view,thumb,all,at,...(u&&o===u?{mine:true,cid}:{})}))});
  if(typeof b.sid!=="string"||!ID.test(b.sid))return bad("That character could not be found.",404);
  if(b.step==="party.get"){const i=live((await read(PFILE)).data).find(i=>i.sid===b.sid);if(!i)return bad("That character is no longer shared.",404);if(!i.all)return bad("Only the summary of this character is shared.",403);const d=(await read(pfile(b.sid))).data;return d?J({doc:d,at:i.at}):bad("That character is no longer shared.",404)}
  const own=i=>(u&&i.u===u)||(typeof b.own==="string"&&b.own.length>=16&&equal(i.h,sha(b.own)));
  if(b.step==="party.del"){let no=false,had=false;await change(PFILE,d=>{no=had=false;const i=(d?.items||[]).find(i=>i.sid===b.sid);if(!i)return;if(!own(i)){no=true;return}had=true;return{...d,items:d.items.filter(x=>x!==i)}});if(no)return bad("Only the person who shared this character can take it back.",403);if(had)await drop([pfile(b.sid)]);return J({ok:true})}
  if(b.step==="party.put"){
    const name=short(redactLoose(short(b.name,80)),80);if(!name||typeof b.own!=="string"||b.own.length<16||b.own.length>100||typeof b.cid!=="string"||!ID.test(b.cid)||!obj(b.view)||(b.doc!==null&&!obj(b.doc)))return bad("That character could not be read.");
    if(b.doc&&size(b.doc)>MAX.char)return bad("This character is too big to share (300 KB at most).",413);
    const view=Object.fromEntries(VIEW.filter(k=>Number.isFinite(b.view[k])&&Math.abs(b.view[k])<1e5).map(k=>[k,b.view[k]])),thumb=typeof b.thumb==="string"&&b.thumb.length<16000&&/^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(b.thumb)?b.thumb:"";
    // The same character shared from another of this person's devices replaces the old copy.
    const twin=i=>i.sid!==b.sid&&u&&i.u===u&&i.cid===b.cid,test=d=>{const L=live(d),i=L.find(i=>i.sid===b.sid);return i&&!own(i)?"not yours":!i&&L.filter(x=>!twin(x)).length>=PARTY?"full":""},say=w=>w==="full"?bad("The party page is full."):bad("Only the person who shared this character can change it.",403);
    let why=test((await read(PFILE)).data);if(why)return say(why);
    if(b.doc)await change(pfile(b.sid),()=>({...clean(b.doc),id:"party-"+b.sid}));
    let dead=[];await change(PFILE,d=>{why=test(d);if(why)return;const L=live(d),stay=L.filter(i=>i.sid!==b.sid&&!twin(i));dead=(d?.items||[]).filter(i=>i.sid!==b.sid&&!stay.includes(i)).map(i=>i.sid);
      const old=L.find(i=>i.sid===b.sid);return{items:[...stay,{sid:b.sid,cid:b.cid,name,sum:short(redactLoose(short(b.sum,140)),140),view,thumb,all:!!b.doc,at:now,h:old?old.h:sha(b.own),u:u||old?.u||null}]}});if(why)return say(why);
    if(!b.doc)dead.push(b.sid);if(dead.length)await drop(dead.map(pfile));return J({ok:true,at:now})}
  return bad("Unknown step.")}
