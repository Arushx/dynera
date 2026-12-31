import {createHash,randomBytes} from "node:crypto";import {J} from "../lib/auth.js";
import {site,ready,foreign,seal,unseal,equal,cookie,clear,jar,issue,pseudonym,ensure} from "../lib/session.js";
export const maxDuration=30;
// Sign in with Discord. It only asks who the person is; the token is used once, handed back and never stored.
const TEN=6e5,API="https://discord.com/api",rnd=()=>randomBytes(32).toString("base64url");
const go=(to,cookies=[])=>{const h=new Headers({location:to,"cache-control":"no-store","referrer-policy":"no-referrer"});cookies.forEach(c=>h.append("set-cookie",c));return new Response(null,{status:302,headers:h})};
// Only pages inside this site can be returned to.
const safe=b=>/^#\/[A-Za-z0-9][A-Za-z0-9/_-]{0,90}$/.test(b||"")?b:"#/account";
const back=s=>s.origin+"/api/auth?go=callback";
export async function GET(req){
  const s=site(req);if(!s)return J({error:"Sign-in only works on the site's main address."},400);
  const q=new URL(req.url,s.origin).searchParams,step=q.get("go"),end=(r,hash="#/account",more=[])=>go(`${s.origin}/?signin=${r}${hash}`,more);
  if(step!=="login"&&step!=="callback")return J({error:step==="logout"?"Signing out has to be sent from the site.":"Unknown step."},step==="logout"?405:400);
  if(!ready(req))return end("off");
  if(step==="login"){const state=rnd(),p=rnd(),u=new URL("https://discord.com/oauth2/authorize");
    u.search=new URLSearchParams({response_type:"code",client_id:process.env.DISCORD_CLIENT_ID,scope:"identify",redirect_uri:back(s),state,code_challenge:createHash("sha256").update(p).digest("base64url"),code_challenge_method:"S256"});
    return go(u.href,[cookie(req,"signin",seal("signin",{v:1,s:state,p,b:safe(q.get("back")),e:Date.now()+TEN}),TEN)])}
  const was=unseal("signin",jar(req,"signin")),off=[clear(req,"signin")],code=q.get("code")||"",iss=q.get("iss");
  if(!was||!equal(was.s,q.get("state")||""))return end("expired",undefined,off);
  if(q.get("error"))return end("cancelled",safe(was.b),off);
  if((iss&&iss!=="https://discord.com")||!/^[\w.-]{1,300}$/.test(code))return end("failed",safe(was.b),off);
  try{
    const auth="Basic "+Buffer.from(process.env.DISCORD_CLIENT_ID+":"+process.env.DISCORD_CLIENT_SECRET).toString("base64"),form=(path,f)=>fetch(API+path,{method:"POST",headers:{authorization:auth,"content-type":"application/x-www-form-urlencoded"},body:new URLSearchParams(f).toString(),redirect:"error",signal:AbortSignal.timeout(8000)});
    const t=await form("/oauth2/token",{grant_type:"authorization_code",code,redirect_uri:back(s),code_verifier:was.p});if(!t.ok)throw Error("token "+t.status);const tok=(await t.json())?.access_token;if(typeof tok!=="string"||!tok)throw Error("no token");
    const m=await fetch(API+"/users/@me",{headers:{authorization:"Bearer "+tok},redirect:"error",signal:AbortSignal.timeout(8000)}),d=m.ok?await m.json():null;
    await form("/oauth2/token/revoke",{token:tok,token_type_hint:"access_token"}).catch(()=>{});
    if(!d||!/^\d{5,25}$/.test(d.id||""))throw Error("user "+m.status);
    const uid=await pseudonym(d.id),ix=await ensure(uid),name=ix.name||String(d.global_name||d.username||"Player").replace(/[\u0000-\u001f\u007f]/g,"").trim().slice(0,40)||"Player";
    return end("ok",safe(was.b),[...off,issue(req,uid,name)])}
  catch(e){console.error("auth callback",e.message);return end("failed",safe(was.b),off)}}
export async function POST(req){
  const no=foreign(req);if(no)return no;if(new URL(req.url,site(req).origin).searchParams.get("go")!=="logout")return J({error:"Unknown step."},400);
  const r=J({ok:true});r.headers.append("set-cookie",clear(req));return r}
