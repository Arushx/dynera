// Checks the private rulebook files against the engine.   node tools/shelf-test.mjs <folder made by shelf.py>
import fs from "node:fs";import * as E from "../public/js/pc/engine.js";
const dir=process.argv[2],P=new URL("../public/rules/",import.meta.url),J=f=>JSON.parse(fs.readFileSync(new URL(f+".json",P))),M=f=>JSON.parse(fs.readFileSync(`${dir}/${f}.json`));
let ok=0;const bad=[],t=(n,v,m="")=>v?ok++:bad.push(n+": "+m);
const parts={misc:J("misc").misc||J("misc")};for(const f of["classes","features","origins","spells","items","creatures"])Object.assign(parts,J(f));
const O=M("options"),own={...O,...M("spells"),...M("items"),...M("creatures")},pub={...J("more-options"),...J("more-spells"),...J("more-items"),...J("more-creatures")},more={};delete own.also;for(const k of new Set([...Object.keys(own),...Object.keys(pub)]))more[k]=[...(pub[k]||[]),...(own[k]||[])];
const seen=new Set();for(const[k,l]of Object.entries(more))for(const e of l){t("id is new",!seen.has(e.id),k+" "+e.name);seen.add(e.id);if(own[k]?.includes(e))t("id shape",/^x[a-z0-9]{15}$/.test(e.id),e.name)}
const R=E.makeRules({...parts,more});for(const[id]of O.also)t("spell exists",!!R.get(id),id);
// html: known tags only, balanced
const TAGS=new Set(["p","strong","em","ul","li","h3","h4"]);const walk=(x,id)=>{if(typeof x==="string"){const st=[];for(const m of x.matchAll(/<(\/?)([a-z0-9]*)([^>]*)>/gi)){if(!TAGS.has(m[2])||m[3])return t("tag",false,id+" "+m[0]);if(!m[1])st.push(m[2]);else if(st.pop()!==m[2])return t("balanced",false,id)}t("closed",!st.length,id)}else if(x&&typeof x==="object")for(const v of Object.values(x))walk(v,id)};
for(const l of Object.values(own))for(const e of l)walk(e,e.name);
for(const c of own.creatures)t("numbers",[c.cr,c.ac,c.hp,...Object.values(c.abilities)].every(Number.isFinite)&&Object.keys(c.abilities).length===6&&c.ac>4&&c.ac<31&&c.hp>0,c.src+" "+c.name);
for(const c of own.creatures){const m=/^(\d+)d(\d+)\s*([+\-–−]\s*\d+)?$/.exec(c.hpf);if(m&&!["Stone Cursed","Demilich"].includes(c.name))t("hit points match their dice",Math.abs(Math.floor(m[1]*(+m[2]+1)/2)+(m[3]?+m[3].replace(/\s/g,"").replace(/[–−]/,"-"):0)-c.hp)<=1,`${c.src} ${c.name} ${c.hp} (${c.hpf})`)}
for(const x of[...own.subclasses,...own.species,...own.backgrounds,...own.classes])for(const a of x.adv)for(const r of a.refs||[])t("reference",!!R.get(r),x.name+" "+r);
const run=(what,f)=>{try{let c=f(E.blank("T"));c=E.autofill(c,R);const D=E.derive(c,R);t("derives",Number.isFinite(D.hp?.max??D.hpMax??1),what)}catch(e){t("no crash",false,what+" "+e.message)}};
const cls=s=>R.classes.find(x=>x.slug===s),set=(c,slug,lv)=>{c.classes=[{cls:cls(slug).id,level:lv}];return c};
for(const s of own.subclasses)for(const lv of[3,20])run(s.name,c=>{set(c,s.cls,lv);return E.setSub?E.setSub(c,cls(s.cls).id,s.id)||c:c});
for(const lv of[1,2,5,11,20])run("artificer "+lv,c=>own.classes[0]?set(c,"artificer",lv):c);
for(const s of own.species)run(s.name,c=>{c.species=s.id;return set(c,"fighter",5)});for(const s of own.backgrounds)run(s.name,c=>{c.background=s.id;return set(c,"wizard",5)});
console.log(ok+" checks passed, "+bad.length+" failed");for(const b of bad.slice(0,60))console.log("  "+b);process.exitCode=bad.length?1:0;
