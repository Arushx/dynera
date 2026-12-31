import {read} from "../lib/store.js";
let memo=null;
export async function GET(req){
  // Unknown query strings would dodge the cache and use up free storage reads.
  if(new URL(req.url).search)return new Response(null,{status:404});
  try{if(!memo||Date.now()-memo.t>30000)memo={t:Date.now(),d:(await read()).data};return Response.json(memo.d,{headers:{"cache-control":"public, max-age=0, must-revalidate","vercel-cdn-cache-control":"max-age=60, stale-while-revalidate=86400"}})}
  catch(e){console.error("chronicle",e.message);return Response.json({sessions:[]},{status:503,headers:{"cache-control":"no-store"}})}}
