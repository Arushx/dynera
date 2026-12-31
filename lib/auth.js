import {createHash,timingSafeEqual} from "node:crypto";
const sha=s=>createHash("sha256").update(String(s)).digest();
export const J=(b,s=200)=>Response.json(b,{status:s,headers:{"cache-control":"no-store"}});
// Returns an error response, or null when the passphrase is right. Signed-in people on the member list send "signed-in" instead of it.
export async function deny(key,req){
  const want=process.env.SCRIBE_PASSPHRASE;if(!want)return J({error:"Uploads are closed until a passphrase is set in Vercel.",final:true},503);
  if(key==="signed-in"){const{member,sameSite}=await import("./session.js");if(req&&sameSite(req)&&await member(req))return null;return J({error:"You've been signed out. Sign in again, or use the passphrase."},401)}
  if(timingSafeEqual(sha(key||""),sha(want)))return null;
  await new Promise(r=>setTimeout(r,1200));return J({error:"That passphrase isn't right."},401)}
