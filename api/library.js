import {deny,J} from "../lib/auth.js";import {read,update,putDoc,getDoc,dropDocs} from "../lib/store.js";import {text,ID} from "../lib/clean.js";import {record} from "../lib/log.js";
export const maxDuration=60;
// Quotes and documents. Anyone can read them; adding and removing needs the passphrase.
const FILE="library.json",NAME=/^[a-z0-9]{12,40}-\d\.(jpg|png|webp|pdf)$/,MIME={jpg:"image/jpeg",png:"image/png",webp:"image/webp",pdf:"application/pdf"},MAX=3200000;
const kind=b=>b[0]===0xff&&b[1]===0xd8?"jpg":b.subarray(0,4).toString("hex")==="89504e47"?"png":b.subarray(0,4).toString()==="RIFF"&&b.subarray(8,12).toString()==="WEBP"?"webp":b.subarray(0,5).toString()==="%PDF-"?"pdf":null;
const items=d=>Array.isArray(d.items)?d.items:[];let memo=null;
export async function GET(req){
  const u=new URL(req.url),f=u.searchParams.get("f");
  if(u.search&&(!NAME.test(f||"")||u.search!=="?f="+f))return new Response(null,{status:404});
  try{
    if(f){if(!items((await read(FILE)).data).some(x=>x.files.includes(f)))return new Response(null,{status:404});const b=await getDoc(f);if(!b)return new Response(null,{status:404});
      return new Response(b,{headers:{"content-type":MIME[f.split(".").pop()],"content-disposition":"inline","x-content-type-options":"nosniff","cache-control":"public, max-age=3600","vercel-cdn-cache-control":"max-age=3600"}})}
    if(!memo||Date.now()-memo.t>30000)memo={t:Date.now(),d:items((await read(FILE)).data)};return Response.json({items:memo.d},{headers:{"cache-control":"public, max-age=0, must-revalidate","vercel-cdn-cache-control":"max-age=60, stale-while-revalidate=86400"}})}
  catch(e){console.error("library",e.message);return Response.json({items:[]},{status:503,headers:{"cache-control":"no-store"}})}}
export async function POST(req){
  let b;try{b=await req.json()}catch{return J({error:"That request could not be read."},400)}
  const no=await deny(b?.key,req);if(no)return no;const bad=m=>J({error:m,final:true},400);
  try{
    if(b.step==="save"){
      const title=text(b.title,160),body=text(b.text,20000),who=text(b.who,120),session=b.session==null?null:b.session,add=Array.isArray(b.files)?b.files:[];
      if(!ID.test(b.id||"")||!["quote","document"].includes(b.kind)||title===null||body===null||who===null||(session!==null&&!(Number.isInteger(session)&&session>0&&session<1000)))return bad("Something is missing or too long, so it was not saved.");
      if(b.kind==="quote"?!body:!title)return bad(b.kind==="quote"?"Write the quote first.":"Give it a title first.");
      if(add.length>4)return bad("Add up to 4 files.");const files=[];let size=0;
      for(const[i,d]of add.entries()){const x=Buffer.from(String(d),"base64"),k=kind(x);size+=x.length;if(!k||size>MAX)return bad(k?"Those files are too large together. Keep them under 3 MB.":"Only images and PDFs can be added.");files.push([`${b.id}-${i+1}.${k}`,x])}
      if(b.kind==="document"&&!files.length&&!body)return bad("Add a file or some text.");
      const have=items((await read(FILE)).data);if(have.some(x=>x.id===b.id))return J({items:have});if(have.length>=500)return bad("The library is full. Remove something first.");
      for(const[n,x]of files)await putDoc(n,x,MIME[n.split(".").pop()]);
      const d=await update(d=>({...d,items:[...items(d).filter(x=>x.id!==b.id),{id:b.id,kind:b.kind,title,text:body,who,session,files:files.map(f=>f[0]),at:new Date().toISOString().slice(0,10)}]}),FILE);memo=null;return J({items:items(d),logged:await record({what:"library",text:`Added ${title?`“${title}”`:"a quote"} to the Library`,href:"#/library/"+b.id,label:"Library"+(title?": "+title:""),source:body})})}
    if(b.step==="remove"){let gone=[];const d=await update(d=>{gone=items(d).filter(x=>x.id===b.id);return{...d,items:items(d).filter(x=>x.id!==b.id)}},FILE);await dropDocs(gone.flatMap(x=>x.files));memo=null;return J({items:items(d),logged:gone.length?await record({what:"library",text:`Removed ${gone[0].title?`“${gone[0].title}”`:"a quote"} from the Library`,source:gone[0].text}):true})}
    return bad("Unknown step.")}
  catch(e){console.error("library",b.step,e.message);return J({error:"The server hit a problem.",final:false},500)}}
