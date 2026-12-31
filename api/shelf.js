import {who,isOwner,shelfFile} from "../lib/session.js";
export const maxDuration=30;
// The private rulebooks: entries from books one person owns, for that person only.
// The server checks the signed-in account on every request. Everyone else gets the same plain 404 as a page that isn't there.
const FILES=["sources","options","spells","items","creatures"],H={"cache-control":"private, no-store","vercel-cdn-cache-control":"no-store","x-robots-tag":"noindex",vary:"cookie"};
const none=()=>new Response(null,{status:404,headers:H});
export async function GET(req){
  try{
    const f=new URL(req.url,"https://none.invalid").searchParams.get("f"),w=await who(req);
    if(!w||!FILES.includes(f)||!await isOwner(w.uid))return none();
    const b=await shelfFile(f);if(!b)return none();
    return new Response(b,{headers:{...H,"content-type":"application/json; charset=utf-8","content-encoding":"gzip","x-content-type-options":"nosniff"}})}
  catch(e){console.error("shelf",e.message);return new Response(null,{status:503,headers:H})}}
