// Where someone's dice cases live: in their account when they're signed in, otherwise on this device. The games and the cases page both use this.
import {claim,open,tradeUp,equip,sell,buyCase,mend,Stop,SOURCES,DAY} from "./caserules.js";import {skin} from "./skins.js";import * as account from "./store.js";
const KEY="dice-box",SKIN="dice-skin",today=()=>Math.floor(Date.now()/DAY);
const spin=()=>{const a=crypto.getRandomValues(new Uint32Array(2));return(a[0]*2**21+(a[1]>>>11))/2**53},newId=()=>[...crypto.getRandomValues(new Uint8Array(9))].map(x=>x.toString(16).padStart(2,"0")).join("");
const readBox=()=>{let v=null;try{v=JSON.parse(localStorage.getItem(KEY))}catch{}return mend(v)};
// The dice everywhere on the site take their look from this.
export function wear(box){const i=box.items.find(x=>x.u===box.on);try{i?localStorage.setItem(SKIN,JSON.stringify({id:i.s,shine:i.sh})):localStorage.removeItem(SKIN)}catch{}}
let S=null;export const now=()=>S;
const device=(ready,box=readBox())=>S={mode:"device",ready,box,day:today(),name:"",show:false,people:[],trades:[],recent:[],market:{mine:[],news:[]}};
async function api(q,body){let r,d=null;try{r=await fetch("/api/skins"+q,{credentials:"same-origin",cache:"no-store",...(body?{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)}:{})})}catch{throw Error("You seem to be offline. Try again when you're connected.")}
  try{d=await r.json()}catch{}if(!r.ok||!d||typeof d!=="object")throw Object.assign(Error(d?.error||"The server hit a problem. Try again soon."),{status:r.status});return d}
/** {mode:"account"|"device", ready: sign-in is on, box, day, name, show, people, trades, recent}. Throws when an account can't be reached. */
export async function load(){const s=await account.me();if(!s.known)throw Error("You seem to be offline. Try again when you're connected.");if(!s.user){device(s.ready);wear(S.box);return S}
  const d=await api("");if(!d.user){await account.me(true);device(d.ready);wear(S.box);return S}S={mode:"account",...d};wear(S.box);return S}
const LOCAL={claim:(b,o)=>claim(b,o.done,today()),open:(b,o)=>open(b,o.case,o.n??1,{rng:spin,newId,now:Date.now()}),up:(b,o)=>tradeUp(b,o.items,{rng:spin,newId,now:Date.now()}),equip:(b,o)=>({box:equip(b,o.item)}),sell:(b,o)=>sell(b,o.items),buycase:b=>buyCase(b,today())},MARKETS=["list","unlist","buy"];
// Saves once even if the answer gets lost on the way back: the second try carries the same request id.
async function send(body){const b={...body,rid:newId()};try{return await api("",b)}catch(e){if(e.status&&e.status<500)throw e;await new Promise(r=>setTimeout(r,700));return api("",b)}}
/** Does one thing and returns {got, fail, state}. */
export async function act(step,more={}){if(!S)await load();
  if(S.mode==="account"){let d;try{d=await send({step,...more})}catch(e){if(e.status===401){await account.me(true).catch(()=>{});S=null;throw Error("You've been signed out. Sign in again to keep going.")}throw e}const{got,fail,...rest}=d;S={mode:"account",...rest};wear(S.box);return{got,fail,state:S}}
  const f=LOCAL[step];if(!f)throw new Stop(MARKETS.includes(step)?"Sign in to use the market.":"Sign in to do that.");const go=()=>{const r=f(readBox(),more);try{localStorage.setItem(KEY,JSON.stringify(r.box))}catch{throw Error("This browser has no room left to save.")}device(S.ready,r.box);wear(r.box);return{got:r.got,state:S}};
  return navigator.locks?navigator.locks.request(KEY,go):go()}
/** The public market. Anyone can look. */
export function browse(f={}){const q=new URLSearchParams({market:"1"});for(const k of["skin","rarity","shine","max","sort","page"])if(f[k]!==undefined&&f[k]!==null&&f[k]!=="")q.set(k,f[k]);return api("?"+q)}
/** What one kind of die has been selling for. */
export const prices=s=>api("?prices="+encodeURIComponent(s));
export const shelf=p=>api("?with="+encodeURIComponent(p));
/** Daily games finished today or yesterday. Practice rounds are never in this list. */
export async function done(){const h=(await import("../games.js")).allStats()["game-history"]||{},d=today();return[d,d-1].flatMap(day=>SOURCES.filter(g=>h[g]?.[day]).map(game=>({game,day})))}
export const claimed=(box,x)=>!!box.claims[x.day+":"+x.game];
/** Collects every case that has been earned but not picked up. Returns how many. */
export async function collect(){const L=(await done()).filter(x=>!claimed(S.box,x));return L.length?(await act("claim",{done:L})).got||0:0}
export const rarityOf=i=>skin(i.s).rarity;
