import {deny,J} from "../lib/auth.js";import {read,update} from "../lib/store.js";import {text,ID} from "../lib/clean.js";
export const maxDuration=60;
// The conspiracy board, shared by everyone with the passphrase. Changes come in as small steps,
// so two people working at once keep each other's cards.
const FILE="board.json",KINDS=["note","entry"],COLOURS=["amber","ember","sky","green","violet"],num=v=>Number.isFinite(v)&&Math.abs(v)<100000;
const card=c=>{const t=text(c?.text,1200);return c&&ID.test(c.id)&&KINDS.includes(c.kind)&&num(c.x)&&num(c.y)&&t!==null&&COLOURS.includes(c.colour)&&(c.kind==="note"||/^[a-z0-9-]{1,120}$/.test(c.ref||""))?{id:c.id,kind:c.kind,x:Math.round(c.x),y:Math.round(c.y),text:t,colour:c.colour,...(c.kind==="entry"?{ref:c.ref}:{})}:null};
const thread=l=>{const t=text(l?.label,120);return l&&ID.test(l.id)&&ID.test(l.a)&&ID.test(l.b)&&l.a!==l.b&&t!==null?{id:l.id,a:l.a,b:l.b,label:t}:null};
const board=d=>({cards:Array.isArray(d.cards)?d.cards:[],threads:Array.isArray(d.threads)?d.threads:[]});
export async function POST(req){
  let b;try{b=await req.json()}catch{return J({error:"That request could not be read."},400)}
  const no=await deny(b?.key,req);if(no)return no;const bad=m=>J({error:m,final:true},400);
  try{
    if(b.step==="list")return J(board((await read(FILE)).data));
    if(b.step!=="save")return bad("Unknown step.");
    if(!Array.isArray(b.cards)||!Array.isArray(b.threads)||!Array.isArray(b.gone)||b.cards.length>500||b.threads.length>900||b.gone.length>1500||!b.gone.every(x=>ID.test(x)))return bad("Those changes could not be read.");
    const cs=b.cards.map(card),ts=b.threads.map(thread);if(cs.includes(null)||ts.includes(null))return bad("One of the cards or threads could not be read, or is too long.");
    const gone=new Set(b.gone),mine=new Set([...cs,...ts].map(x=>x.id));let full=false;
    const d=await update(d=>{const o=board(d),cards=[...o.cards.filter(c=>!mine.has(c.id)&&!gone.has(c.id)),...cs.filter(c=>!gone.has(c.id))],have=new Set(cards.map(c=>c.id)),threads=[...o.threads.filter(t=>!mine.has(t.id)&&!gone.has(t.id)),...ts.filter(t=>!gone.has(t.id))].filter(t=>have.has(t.a)&&have.has(t.b));full=cards.length>500||threads.length>900;return full?d:{cards,threads}},FILE);
    return full?bad("The board is full. Remove some cards first."):J(board(d))}
  catch(e){console.error("board",b.step,e.message);return J({error:"The server hit a problem.",final:false},500)}}
