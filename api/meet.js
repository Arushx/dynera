import {deny,J} from "../lib/auth.js";import {read,update} from "../lib/store.js";
export const maxDuration=60;
// Who is free when. Private: only returned to someone with the passphrase.
// A slot is a half hour counted from 1970 in UTC, so everyone sees it in their own time zone.
const FILE="meet.json",HALF=1800000,DAY=48,WEEK=/^20\d\d-\d\d-\d\d$/,same=(a,b)=>a.toLowerCase()===b.toLowerCase();
const people=d=>Array.isArray(d.people)?d.people:[];
export async function POST(req){
  let b;try{b=await req.json()}catch{return J({error:"That request could not be read."},400)}
  const no=await deny(b?.key,req);if(no)return no;
  const bad=m=>J({error:m,final:true},400);
  try{
    if(b.step==="list")return J({people:people((await read(FILE)).data)});
    const name=typeof b.name==="string"?b.name.trim().replace(/\s+/g," "):"";if(!name||name.length>30)return bad("Enter a name of up to 30 characters.");
    if(b.step==="save"){
      const{week,from,to,slots,none}=b,now=Math.floor(Date.now()/HALF);
      if(!WEEK.test(week||"")||!Number.isInteger(from)||!Number.isInteger(to)||to-from<7*DAY-4||to-from>7*DAY+4||Math.abs(from-now)>400*DAY)return bad("That week could not be read.");
      if(!Array.isArray(slots)||slots.length>to-from||!slots.every(s=>Number.isInteger(s)&&s>=from&&s<to))return bad("Those times could not be read.");
      let full=false;const d=await update(d=>{const all=people(d),i=all.findIndex(p=>same(p.name,name)),old=i<0?{name,slots:[],weeks:{}}:all[i];full=i<0&&all.length>=40;if(full)return d;
        const keep=now-60*DAY,cut=new Date((now-60*DAY)*HALF).toISOString().slice(0,10);
        const p={name:old.name,slots:[...new Set([...old.slots.filter(s=>s>=keep&&(s<from||s>=to)),...(none?[]:slots)])].sort((x,y)=>x-y),weeks:{...Object.fromEntries(Object.entries(old.weeks).filter(([w])=>w>=cut)),[week]:none?"none":slots.length?"yes":"none"}};
        return{...d,people:i<0?[...all,p]:all.map((x,j)=>j===i?p:x)}},FILE);
      return full?bad("There are already 40 people. Remove someone first."):J({people:people(d)})}
    if(b.step==="remove"){const d=await update(d=>({...d,people:people(d).filter(p=>!same(p.name,name))}),FILE);return J({people:people(d)})}
    return bad("Unknown step.")}
  catch(e){console.error("meet",b.step,e.message);return J({error:"The server hit a problem.",final:false},500)}}
