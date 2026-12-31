// Sends the private rulebook files to the private store.   node --env-file=.env.local tools/shelf-put.mjs <folder made by shelf.py>
// They are only ever handed out by api/shelf.js, to one account. Nothing goes in public/.
import fs from "node:fs";import path from "node:path";import {gzipSync,gunzipSync} from "node:zlib";import {put,get} from "@vercel/blob";
const dir=process.argv[2];if(!dir)throw Error("Which folder?");let total=0;
for(const f of["options","spells","items","creatures","sources"]){
  const t=fs.readFileSync(path.join(dir,f+".json"),"utf8");JSON.parse(t);const z=gzipSync(t,{level:9});if(z.length>4e6)throw Error(f+" is too big to send in one piece.");
  await put(`shelf/${f}.json.gz`,z,{access:"private",allowOverwrite:true,contentType:"application/gzip",cacheControlMaxAge:60});
  const r=await get(`shelf/${f}.json.gz`,{access:"private",useCache:false}),b=Buffer.from(await new Response(r.stream).arrayBuffer());if(gunzipSync(b).toString()!==t)throw Error(f+" did not arrive whole.");
  total+=z.length;console.log(f,(z.length/1024).toFixed(0)+" KB, checked")}
console.log("total",(total/1e6).toFixed(2)+" MB");
