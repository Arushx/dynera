// The private rulebooks. Only their owner's account is ever sent them: api/shelf.js decides, and this note only saves everyone else a pointless request.
const FLAG="shelf",safe=f=>{try{return f()}catch{return null}};
export const has=()=>!!safe(()=>localStorage.getItem(FLAG));
/** Called whenever the site learns who is signed in. When that changes, the page starts again so nothing private stays in memory. */
export function shelf(on){if(on===has())return;safe(()=>on?localStorage.setItem(FLAG,"1"):localStorage.removeItem(FLAG));if(on===has())location.reload()}
/** One private file, or an empty one. */
export const take=async name=>{if(!has())return{};try{const r=await fetch("/api/shelf?f="+name,{credentials:"same-origin",cache:"no-store"});return r.ok?await r.json():{}}catch{return{}}};
