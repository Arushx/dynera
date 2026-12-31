import {get,put,del,BlobPreconditionFailedError} from "@vercel/blob";
const FILE="chronicle.json";
export async function read(file=FILE){const r=await get(file,{access:"private",useCache:false});if(!r||!r.stream)return{data:file===FILE?{sessions:[]}:{},etag:null};return{data:JSON.parse(await new Response(r.stream).text()),etag:r.blob.etag.replace(/^W\//,"")}}
export async function update(fn,file=FILE){for(let i=0;i<4;i++){const{data,etag}=await read(file),next=fn(data);try{await put(file,JSON.stringify(next),{access:"private",contentType:"application/json",cacheControlMaxAge:60,...(etag?{allowOverwrite:true,ifMatch:etag}:{})});return next}catch(e){if(!(e instanceof BlobPreconditionFailedError)&&!/already exists/i.test(e.message))throw e}}throw Error("Someone else is publishing right now. Try again.")}
export const putImage=(name,buf)=>put("fix/"+name,buf,{access:"private",allowOverwrite:true,contentType:"image/"+name.split(".").pop().replace("jpg","jpeg")});
export async function getImage(name){const r=await get("fix/"+name,{access:"private"});return r?.stream?Buffer.from(await new Response(r.stream).arrayBuffer()).toString("base64"):null}
export const dropImages=async names=>{if(names.length)await del(names.map(n=>"fix/"+n))};

export const putDoc=(name,buf,type)=>put("lib/"+name,buf,{access:"private",allowOverwrite:true,contentType:type});
export async function getDoc(name){const r=await get("lib/"+name,{access:"private"});return r?.stream?await new Response(r.stream).arrayBuffer():null}
export const dropDocs=async names=>{if(names.length)await del(names.map(n=>"lib/"+n))};
