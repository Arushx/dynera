import {deny,J} from "../lib/auth.js";import {read,update} from "../lib/store.js";import {text} from "../lib/clean.js";
export const maxDuration=60;
// The crew's scores for the daily dive. The first dive someone logs in a day is the one that counts.
const FILE="dive.json",MARKS=[-10,0,10,20,40,65,85,100];
export async function POST(req){
  let b;try{b=await req.json()}catch{return J({error:"That request could not be read."},400)}
  const no=await deny(b?.key,req);if(no)return no;const bad=m=>J({error:m,final:true},400),days=d=>d.days&&typeof d.days==="object"?d.days:{};
  const today=Math.floor(Date.now()/864e5);if(!Number.isInteger(b.day)||Math.abs(b.day-today)>1)return bad("That dive is over. Start today's.");
  try{
    if(b.step==="list")return J({crew:days((await read(FILE)).data)[b.day]||[]});
    if(b.step!=="save")return bad("Unknown step.");
    const name=text(b.name,30)?.replace(/\s+/g," ");if(!name)return bad("Enter a name of up to 30 characters.");
    if(!Array.isArray(b.marks)||b.marks.length!==7||!b.marks.every(m=>MARKS.includes(m)))return bad("That score could not be read.");
    let full=false;const d=await update(d=>{const all=days(d),crew=all[b.day]||[];if(crew.some(c=>c.name.toLowerCase()===name.toLowerCase()))return d;if(crew.length>=40){full=true;return d}
      return{...d,days:{...Object.fromEntries(Object.entries(all).filter(([k])=>+k>today-60)),[b.day]:[...crew,{name,marks:b.marks,score:Math.max(0,b.marks.reduce((a,c)=>a+c,0))}]}}},FILE);
    return full?bad("Today's board is full."):J({crew:days(d)[b.day]||[]})}
  catch(e){console.error("dive",b.step,e.message);return J({error:"The server hit a problem.",final:false},500)}}
