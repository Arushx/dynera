// Which book an entry comes from, and the two big lists (items and creatures) that load only when they're needed.
import*as E from"./engine.js";
import{h}from"./ui.js";import{take}from"./shelf.js";
export const LICENCE={"CC-BY-4.0":["Creative Commons Attribution 4.0","https://creativecommons.org/licenses/by/4.0/"],"OGL-1.0a":["Open Game License 1.0a",""],private:["Your own copy. Only your account can see it",""]};
const MAP=new Map();let asked=null;
/** Reads the list of books once. Names fall back to their short codes until it is here. */
export const books=()=>asked??=Promise.all([fetch("/rules/sources.json").then(r=>{if(!r.ok)throw Error();return r.json()}),take("sources")]).then(([d,own])=>{d.sources=[...(d.sources||[]),...(own.sources||[])];for(const s of d.sources||[])MAP.set(s.code,s);return d}).catch(()=>{asked=null;return null});
export const book=code=>MAP.get(code)||null;
/** The code of the book for anything outside the core rules, and "" for the core rules and homebrew. */
export const bookOf=e=>e&&!e.brew&&!String(e.id||"").startsWith("hb-")&&typeof e.book==="string"&&e.book!=="core"?e.book:"";
export const bookName=code=>MAP.get(code)?.name||code||"";
export const bookTag=(e,cls)=>bookOf(e)?` <span class="${cls}">${h(bookName(e.book))}</span>`:"";
export const coreFirst=(l,f=x=>x)=>[...l].sort((a,b)=>!!bookOf(f(a))-!!bookOf(f(b)));
/** Loads what this character uses from the big lists, so nothing on them is unknown. Throws when it can't. */
export async function whole(c,R){const k=E.needsMore(c,R);if(k.length&&!(await Promise.all(k.map(x=>E.loadMore(R,x)))).every(Boolean))throw Error("Part of this character comes from a book that didn't load. Check your connection and try again.");return R}
