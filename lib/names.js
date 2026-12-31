// Real names never reach the public site. Anything that slips through is swapped here.
// The list itself is private, so it lives in the PLAYER_NAMES setting and not in this file. It is JSON:
//   [{"as":"Callum's player","names":["Someone"]}, ...]
// "word":true marks a name that is also an ordinary word: in notes it only counts at the start of a line, as a speaker.
// "note":true marks a username, which is only looked for in pasted notes.
let made=null,from=null;
function lists(){const raw=process.env.PLAYER_NAMES||"";if(made&&raw===from)return made;
  let L;try{L=JSON.parse(raw)}catch{}
  // Without the list nothing can be checked, so nothing gets through.
  if(!Array.isArray(L)||!L.length||!L.every(x=>typeof x?.as==="string"&&Array.isArray(x.names)&&x.names.length&&x.names.every(n=>/^[\p{L}\p{N}_.' -]+$/u.test(n))))throw Error("The PLAYER_NAMES setting is missing or can't be read.");
  const any=x=>`(?:${x.names.map(n=>n.replace(/\./g,"\\.")).join("|")})`;from=raw;
  return made={map:L.filter(x=>!x.note).map(x=>[new RegExp(`\\b${any(x)}\\b`,"g"),x.as]),
    // Pasted notes and Discord posts are often lowercase and carry usernames.
    loose:[...L.filter(x=>!x.word&&!x.note),...L.filter(x=>x.word||x.note)].map(x=>[x.word?new RegExp(`^${any(x)}\\b(?=\\s*(?:[:—–-]|$))`,"gim"):new RegExp(`\\b${any(x)}\\b`,"gi"),x.as])}}
const swap=(l,s)=>l.reduce((t,[r,as])=>t.replace(r,()=>as),s);
export const redactLoose=s=>swap(lists().loose,String(s));
export const redact=s=>swap(lists().map,s);
export const deep=v=>typeof v==="string"?redact(v):Array.isArray(v)?v.map(deep):v&&typeof v==="object"?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,deep(x)])):v;
