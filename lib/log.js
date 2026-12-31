import {randomBytes} from "node:crypto";import {update} from "./store.js";
// Every change made on the site is written down next to the suggested fixes, so it can be worked in properly later.
export const LOG="fixes.json";
const cut=(s,n)=>s.length>n?s.slice(0,n)+" […]":s,one=v=>typeof v==="string"?v:JSON.stringify(v);
// The parts of two texts that differ, with a little of what's around them.
function part(a,b){let i=0;while(i<a.length&&i<b.length&&a[i]===b[i])i++;let j=0;while(j<a.length-i&&j<b.length-i&&a[a.length-1-j]===b[b.length-1-j])j++;const from=Math.max(0,i-50),f=s=>(from?"…":"")+s.slice(from,Math.min(s.length,s.length-j+50))+(j>50?"…":"");return[f(a),f(b)]}
export function diff(a,b,at="",out=[]){
  if(out.length>=60||JSON.stringify(a)===JSON.stringify(b))return out;
  if(typeof a==="string"&&typeof b==="string"){const[x,y]=a&&b?part(a,b):[a,b];out.push({at,was:cut(x,3000),now:cut(y,6000)});return out}
  if(Array.isArray(a)&&Array.isArray(b)){if(a.length===b.length){a.forEach((x,i)=>diff(x,b[i],`${at}[${i+1}]`,out));return out}const A=new Set(a.map(x=>JSON.stringify(x))),B=new Set(b.map(x=>JSON.stringify(x)));for(const x of a)if(!B.has(JSON.stringify(x))&&out.length<60)out.push({at,was:cut(one(x),3000),now:""});for(const x of b)if(!A.has(JSON.stringify(x))&&out.length<60)out.push({at,was:"",now:cut(one(x),6000)});return out}
  if(a&&b&&typeof a==="object"&&typeof b==="object"&&!Array.isArray(a)&&!Array.isArray(b)){for(const k of new Set([...Object.keys(a),...Object.keys(b)]))if(k!=="tmp"&&k!=="at")diff(a[k]??(Array.isArray(b[k])?[]:typeof b[k]==="string"?"":null),b[k]??(Array.isArray(a[k])?[]:typeof a[k]==="string"?"":null),at?at+"."+k:k,out);return out}
  out.push({at,was:a==null?"":cut(one(a),3000),now:b==null?"":cut(one(b),6000)});return out}
// Never blocks the change itself. Says whether it was written down.
export async function record({what,text,href,label,changes=[],source=""}){
  const e={id:randomBytes(12).toString("hex"),at:new Date().toISOString(),kind:"edit",what,text,refs:href?[{href,label:label||text,quote:""}]:[],images:[],changes,...(source?{source:cut(source,60000)}:{})};
  try{await update(d=>({...d,fixes:[...(d.fixes||[]),e]}),LOG);return true}catch(x){console.error("log",x.message);return false}}
