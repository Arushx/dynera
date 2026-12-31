import {deny,J} from "../lib/auth.js";import {read,update,putImage,getImage,dropImages} from "../lib/store.js";
export const maxDuration=60;
// Suggested fixes are private: they are only ever returned to someone with the passphrase.
const FILE="fixes.json",ID=/^[a-z0-9]{12,40}$/,MAX_IMG=4,MAX_OPEN=300;
const KIND=b=>b[0]===0xff&&b[1]===0xd8?"jpg":b.subarray(0,4).toString("hex")==="89504e47"?"png":b.subarray(0,4).toString()==="RIFF"&&b.subarray(8,12).toString()==="WEBP"?"webp":null;
export async function POST(req){
  let b;try{b=await req.json()}catch{return J({error:"That request could not be read."},400)}
  const no=await deny(b?.key,req);if(no)return no;
  const bad=m=>J({error:m,final:true},400);
  try{
    if(b.step==="list"){const d=(await read(FILE)).data;return J({fixes:d.fixes||[],done:d.done||[]})}
    if(b.step==="image"){if(!/^[a-z0-9]{12,40}-\d\.(jpg|png|webp)$/.test(b.name||""))return bad("No such image.");const i=await getImage(b.name);return i?J({data:i}):J({error:"That image is gone.",final:true},404)}
    if(b.step==="add"){
      const text=typeof b.text==="string"?b.text.trim():"";if(!ID.test(b.id||""))return bad("That suggestion could not be read.");
      // Longer material is for the careful write-up: notes and lore that nobody has turned into entries yet.
      const long=b.kind==="material",title=typeof b.title==="string"?b.title.trim().slice(0,160):"";if(text.length<3||text.length>(long?60000:8000))return bad(`Say what should change, in up to ${long?"60,000":"8,000"} characters.`);
      const refs=Array.isArray(b.refs)?b.refs:[],imgs=Array.isArray(b.images)?b.images:[];
      if(refs.length>20||!refs.every(r=>r&&/^#\/[\w/%-]{0,200}$/.test(r.href)&&typeof r.label==="string"&&r.label.length<=300&&typeof r.quote==="string"&&r.quote.length<=2000))return bad("One of the references could not be read.");
      if(imgs.length>MAX_IMG)return bad(`Add up to ${MAX_IMG} images.`);
      const files=[];for(const[i,d]of imgs.entries()){const x=Buffer.from(String(d),"base64"),k=KIND(x);if(!k||x.length>1200000)return bad("One of the images could not be read, or is too large.");files.push([`${b.id}-${i+1}.${k}`,x])}
      const have=(await read(FILE)).data.fixes||[];if(have.some(f=>f.id===b.id))return J({ok:true});if(have.filter(f=>f.kind!=="edit").length>=MAX_OPEN)return bad("The fix list is full. Export it and clear it first.");
      for(const[n,x]of files)await putImage(n,x);
      await update(d=>({...d,fixes:[...(d.fixes||[]).filter(f=>f.id!==b.id),{id:b.id,at:new Date().toISOString(),...(long?{kind:"material",title}:{}),text,refs:refs.map(({href,label,quote})=>({href,label,quote})),images:files.map(f=>f[0])}]}),FILE);return J({ok:true})}
    if(b.step==="remove"){const ids=new Set(Array.isArray(b.ids)?b.ids:[]);let gone=[];await update(d=>{gone=(d.fixes||[]).filter(f=>ids.has(f.id));const at=new Date().toISOString();return{...d,fixes:(d.fixes||[]).filter(f=>!ids.has(f.id)),done:[...gone.map(f=>({id:f.id,at:f.at,done:at,off:true,text:(f.title||f.text).slice(0,600),note:f.kind==="edit"?"Taken off the list. The change itself is still on the site.":"Taken off the list without being worked in."})),...(d.done||[])].slice(0,600)}},FILE);await dropImages(gone.flatMap(f=>f.images));return J({ok:true,removed:gone.length})}
    return J({error:"Unknown step."},400)}
  catch(e){console.error("fixes",b.step,e.message);return J({error:"The server hit a problem.",final:false},500)}}
