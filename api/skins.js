import {J} from "../lib/auth.js";import {ready,user,sameSite,body} from "../lib/session.js";import {look,shelf,step,browse,prices,Stop} from "../lib/skins.js";
export const maxDuration=60;
// Dice cases, collections and trades for signed-in people. The rules are in lib/skins.js.
// A light limit per person. Each running copy of the server counts for itself.
const hits=new Map(),fast=u=>{const t=Math.floor(Date.now()/6e4),h=hits.get(u);if(hits.size>500)hits.clear();if(!h||h.t!==t){hits.set(u,{t,n:1});return false}return++h.n>90};
const from=req=>"ip:"+(req.headers.get("x-real-ip")||(req.headers.get("x-forwarded-for")||"").split(",")[0]||"none").trim().slice(0,60);
const out=r=>{r.headers.set("vary","Cookie, Origin");r.headers.set("cross-origin-resource-policy","same-origin");return r},no=(m,s=400)=>J({error:m,final:true},s);
const oops=e=>{if(e instanceof Stop)return out(no(e.message,409));console.error("skins",e.message);return out(J({error:e.message==="busy"?"The server is busy. Try again.":"The server hit a problem.",final:false},500))};
export async function GET(req){try{if(!ready(req))return out(J({ready:false,user:false}));const me=await user(req),q=new URL(req.url,"https://x.invalid").searchParams;
  // Anyone may look at the market. Without an account no names are shown.
  if(q.has("market")||q.has("prices")){if(fast(me?.uid||from(req)))return out(no("Too many requests. Wait a minute.",429));const r=q.has("prices")?await prices(me?.uid||null,q.get("prices")):await browse(me?.uid||null,Object.fromEntries(q));return out(J({ready:true,user:!!me,...r}))}
  if(!me)return out(J({ready:true,user:false}));if(fast(me.uid))return out(no("Too many requests. Wait a minute.",429));
  const p=q.get("with");return out(J(p?await shelf(me.uid,p):{ready:true,user:true,...await look(me.uid)}))}catch(e){return oops(e)}}
export async function POST(req){try{if(!sameSite(req))return out(no("That request came from another site, so it was refused.",403));const{b,no:big}=await body(req,8000);if(big)return out(big);
  const me=await user(req);if(!me)return out(no("Sign in first.",401));if(fast(me.uid))return out(no("Too many changes at once. Wait a minute.",429));return out(J({ready:true,user:true,...await step(me.uid,b)}))}catch(e){return oops(e)}}
