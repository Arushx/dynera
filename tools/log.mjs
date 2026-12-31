// The list on the site: suggested fixes, notes to write up, and every edit.
//   node --env-file=.env.local tools/log.mjs read <folder>          saves the list, its images and a copy of the live data to a folder outside the project
//   node --env-file=.env.local tools/log.mjs done <folder> notes.json   moves what was read off the list. notes.json is {"<id>":{"note":"what was done","href":"#/codex/..."}}
// Only items that are in notes.json AND unchanged since they were read are moved. The rest stay on the list.
import fs from "node:fs";import {read,update,getImage,dropImages} from "../lib/store.js";
const[cmd,dir,file]=process.argv.slice(2),FILE="fixes.json";if(!["read","done"].includes(cmd)||!dir)throw Error("read <folder> | done <folder> <notes.json>");
if(cmd==="read"){const d=(await read(FILE)).data,f=d.fixes||[];fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(dir+"/fixes.json",JSON.stringify(f,null,1));fs.writeFileSync(dir+"/chronicle.json",JSON.stringify((await read()).data));
  for(const x of f){console.log(`\n# ${x.id} ${x.at} ${(x.kind||"suggestion").toUpperCase()}${x.what?" "+x.what:""}\n${x.title?x.title+"\n":""}${x.text}`);for(const r of x.refs||[])console.log("  ref",r.label,r.href,r.quote?"| "+r.quote.slice(0,400):"");for(const c of x.changes||[])console.log(`  ${c.at}\n   - ${c.was}\n   + ${c.now}`);if(x.source)console.log("  source\n"+x.source);for(const n of x.images||[]){const b=await getImage(n);if(b)fs.writeFileSync(dir+"/"+n,Buffer.from(b,"base64"));console.log("  image",n,!!b)}}
  console.log(`\n${f.length} on the list, ${(d.done||[]).length} dealt with`)}
else{const notes=JSON.parse(fs.readFileSync(file)),mine=new Map(JSON.parse(fs.readFileSync(dir+"/fixes.json")).map(f=>[f.id,JSON.stringify(f)])),ready=f=>notes[f.id]&&mine.get(f.id)===JSON.stringify(f);let gone=[];
  const d=await update(d=>{gone=(d.fixes||[]).filter(ready);const now=new Date().toISOString();return{...d,fixes:(d.fixes||[]).filter(f=>!ready(f)),done:[...gone.map(f=>({id:f.id,at:f.at,done:now,kind:f.kind||"suggestion",text:(f.title?f.title+": ":"")+f.text.slice(0,600),note:notes[f.id].note,...(notes[f.id].href?{href:notes[f.id].href}:{})})),...(d.done||[])].slice(0,400)}},FILE);
  await dropImages(gone.flatMap(f=>f.images||[]));console.log("moved",gone.length,"still on the list",d.fixes?.length)}
