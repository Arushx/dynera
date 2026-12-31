import {esc,slug,fold,TYPES} from "./lore.js";
// Edits a draft session or lore note in place, before it is published.
const G={tldr:["TL;DR points","point",""],scenes:["Scenes","scene",{title:"",md:""}],sections:["Records","section",{title:"",md:""}],threads:["Open threads","thread",""],answers:["Questions answered","answered question",{q:"",asked:"",a:"",full:true}],quotes:["Memorable quotes","quote",{who:"",text:""}],discord:["Short summary for Discord","part",""],entities:["Codex entries","entry",{id:"",name:"",type:"person",aliases:[],desc:""}],links:["Ties in the Web","tie",{a:"",b:"",label:""}]};
const LIMIT=2000,norm=s=>fold(String(s).trim()).replace(/[’']/g,"");
export const strip=({_local,...x})=>x;
// Drops anything left blank and says what still needs fixing.
export function tidy(d){
  const has=x=>typeof x==="string"?x.trim():(x.title||"").trim()||(x.md||"").trim()||(x.text||"").trim();
  for(const k of["tldr","scenes","sections","threads","quotes","discord"])if(d[k])d[k]=d[k].filter(has);
  if(d.quotes)for(const q of d.quotes){const m=q.text.match(/^([^:"“]{1,60}):/);if(m)q.who=m[1].trim()}
  if(d.answers)d.answers=d.answers.filter(x=>x.q.trim()&&x.a.trim()).map(x=>({...x,asked:Math.max(1,Math.min(parseInt(x.asked)||d.number,d.number)),full:x.full!==false&&x.full!=="false"}));
  d.entities=d.entities.filter(e=>e.name.trim()&&e.id);d.links=d.links.filter(l=>l.a&&l.b&&l.a!==l.b&&l.label.trim());return d}
export function problems(d){const p=[];if(!d.title.trim())p.push("Give it a title.");if(d.scenes&&!d.scenes.length)p.push("Keep at least one scene.");d.scenes?.concat(d.sections).forEach(s=>{if(!s.title.trim())p.push("A scene or record has no title.")});if(!d.scenes&&!d.md.trim())p.push("The text is empty.");d.discord?.forEach((t,i)=>{if(t.length>LIMIT)p.push(`Discord part ${i+1} is ${t.length-LIMIT} characters too long.`)});return[...new Set(p)]}
export function rename(d,e,name){const old=e.id,id=slug(name);e.name=name;if(!id||id===old)return;const other=d.entities.find(x=>x!==e&&x.id===id);for(const l of d.links){if(old&&l.a===old)l.a=id;if(old&&l.b===old)l.b=id}
  if(other){if(e.desc&&!other.desc.includes(e.desc))other.desc=(other.desc+" "+e.desc).trim();other.aliases=[...new Set([...other.aliases,...e.aliases])];d.entities.splice(d.entities.indexOf(e),1)}else e.id=id}
export function replaceAll(d,from,to){let n=0;const re=new RegExp("(?<![\\p{L}\\d])"+from.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"(?![\\p{L}\\d])","gu"),f=s=>s.replace(re,()=>{n++;return to});
  const walk=v=>typeof v==="string"?f(v):Array.isArray(v)?v.map(walk):v&&typeof v==="object"?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,["id","a","b","type"].includes(k)?x:walk(x)])):v;
  for(const k of Object.keys(d)){if(k==="entities"||k==="id")continue;d[k]=walk(d[k])}
  for(const e of[...d.entities]){const name=f(e.name);e.desc=f(e.desc);e.aliases=[...new Set(e.aliases.map(f))];if(name!==e.name)rename(d,e,name)}return n}
export function editor(host,d,{lore,onChange}){
  const open=new Set(["top"]),name=id=>d.entities.find(e=>e.id===id)?.name||lore.ents.get(id)?.name||id;
  const find=t=>{const n=norm(t);if(!n)return"";const e=d.entities.find(e=>norm(e.name)===n)||d.entities.find(e=>e.aliases.some(a=>norm(a)===n));return e?e.id:lore.find(t.trim())||null};
  const rows=s=>Math.min(22,Math.max(2,Math.ceil(String(s).length/75)+(String(s).match(/\n/g)||[]).length+1));
  const area=(p,v,l)=>`<label>${l}<textarea data-p="${p}" rows="${rows(v)}">${esc(v)}</textarea></label>`,input=(p,v,l)=>`<label>${l}<input data-p="${p}" value="${esc(v)}"></label>`;
  const item=(k,x,i)=>{const p=`${k}.${i}`;
    if(k==="scenes"||k==="sections")return input(p+".title",x.title,"Title")+area(p+".md",x.md,"Text");
    if(k==="answers")return area(p+".q",x.q,"Question")+area(p+".a",x.a,"Answer")+`<div class="pair"><label>Asked in session<input type="number" min="1" max="${d.number}" data-p="${p}.asked" value="${esc(x.asked||d.number)}"></label><label>Settled?<select data-p="${p}.full"><option value="true">Yes</option><option value="false"${String(x.full)==="false"?" selected":""}>Only partly</option></select></label></div>`;
    if(k==="quotes")return area(p+".text",x.text,"Quote, with who said it first");
    if(k==="entities")return`<div class="pair"><label>Name<input data-n="${i}" value="${esc(x.name)}"></label><label>Kind<select data-p="${p}.type">${Object.entries(TYPES).map(([t,[l]])=>`<option value="${t}"${t===x.type?" selected":""}>${l}</option>`).join("")}</select></label></div>`+area(p+".desc",x.desc,"What we know")+`<label>Also called (separate with commas)<input data-al="${i}" value="${esc(x.aliases.join(", "))}"></label>`;
    if(k==="links")return`<div class="tie"><input data-l="${i}.a" list="names" aria-label="From" placeholder="From" value="${esc(x.a?name(x.a):"")}"><input data-p="${p}.label" aria-label="How they connect" placeholder="is searching for" value="${esc(x.label)}"><input data-l="${i}.b" list="names" aria-label="To" placeholder="To" value="${esc(x.b?name(x.b):"")}"></div>`;
    return area(p,x,k==="discord"?`Part ${i+1} <span data-c="${i}">${x.length} of ${LIMIT}</span>`:"")};
  function draw(msg=""){host.innerHTML=`<div class="editor"><div class="swap"><label>Find<input class="f1"></label><label>Replace with<input class="f2"></label><button class="btn ghost" type="button" data-swap>Replace everywhere</button></div><p class="say" role="status">${esc(msg)}</p>
    <datalist id="names">${[...new Set([...d.entities.map(e=>e.name),...[...lore.ents.values()].map(e=>e.name)])].filter(Boolean).sort().map(n=>`<option value="${esc(n)}">`).join("")}</datalist>
    ${input("title",d.title,"Title")}${d.tagline!==undefined?input("tagline",d.tagline,"One-line description"):""}${d.md!==undefined?area("md",d.md,"Text"):""}
    ${Object.entries(G).filter(([k])=>Array.isArray(d[k])).map(([k,[t,one]])=>`<details data-g="${k}"${open.has(k)?" open":""}><summary>${t} <span>${d[k].length}</span></summary>${d[k].map((x,i)=>`<div class="it" data-i="${k}.${i}">${item(k,x,i)}<div class="ops">${i&&!["entities","links"].includes(k)?`<button type="button" data-up="${k}.${i}">Move up</button>`:""}<button type="button" data-del="${k}.${i}">Remove</button></div></div>`).join("")}<button class="btn ghost" type="button" data-add="${k}">Add ${/^[ae]/.test(one)?"an":"a"} ${one}</button></details>`).join("")}
    <p class="copy"><span>Text can use **bold**, "- " for lists and "### " for headings.</span></p></div>`;
    host.querySelectorAll("details").forEach(x=>x.ontoggle=()=>x.open?open.add(x.dataset.g):open.delete(x.dataset.g))}
  const say=m=>host.querySelector(".say").textContent=m,done=()=>onChange(d);
  host.oninput=e=>{const t=e.target,p=t.dataset.p;if(!p)return;const ks=p.split("."),last=ks.pop();ks.reduce((o,k)=>o[k],d)[last]=t.value;const m=p.match(/^discord\.(\d+)$/);if(m){const c=host.querySelector(`[data-c="${m[1]}"]`);c.textContent=`${t.value.length} of ${LIMIT}`;c.classList.toggle("over",t.value.length>LIMIT)}done()};
  host.onchange=e=>{const t=e.target,{n,al,l}=t.dataset;
    if(n!==undefined){const x=d.entities[n],v=t.value.trim(),had=d.entities.length;if(!v){t.value=x.name;return say("An entry needs a name. To delete it, use Remove.")}const was=x.name;rename(d,x,v);if(d.entities.length<had)draw(`Merged with the ${v} entry that was already in this draft.`);else say(was&&was!==v?`Renamed. To change “${was}” in the text too, use Find and Replace.`:"");done()}
    else if(al!==undefined){d.entities[al].aliases=t.value.split(",").map(s=>s.trim()).filter(Boolean).slice(0,20);done()}
    else if(l){const[i,k]=l.split("."),id=find(t.value);if(id===null){t.setAttribute("aria-invalid","true");d.links[i][k]="";say(`There's no entry called “${t.value}”. Add it under Codex entries first, or this tie will be left out.`)}else{t.removeAttribute("aria-invalid");d.links[i][k]=id;say("")}done()}};
  host.onclick=e=>{const b=e.target.closest("button");if(!b)return;const{up,del,add}=b.dataset;
    if("swap" in b.dataset){const a=host.querySelector(".f1").value.trim(),z=host.querySelector(".f2").value.trim();if(!a||!z)return say("Fill in both boxes.");const n=replaceAll(d,a,z);draw(n?`Changed ${n} place${n===1?"":"s"}.`:`“${a}” isn't in this draft. Capitals have to match.`);if(n)done();return}
    if(add){d[add].push(structuredClone(G[add][2]));open.add(add);draw();const its=host.querySelectorAll(`[data-g="${add}"] .it`);its[its.length-1].querySelector("input,textarea").focus();return done()}
    if(del){const[k,i]=del.split(".");const[x]=d[k].splice(i,1);if(k==="entities"&&x.id&&!lore.ents.has(x.id))d.links=d.links.filter(l=>l.a!==x.id&&l.b!==x.id);draw();return done()}
    if(up){const[k,i]=up.split(".");d[k].splice(i-1,0,d[k].splice(i,1)[0]);draw();done()}};
  draw()}
// Unfinished drafts stay in this browser until they are published or discarded.
export const keep={get(k){try{return JSON.parse(localStorage.getItem("draft-"+k))}catch{return null}},set(k,v){try{localStorage.setItem("draft-"+k,JSON.stringify(v))}catch{}},clear(k){try{localStorage.removeItem("draft-"+k)}catch{}}};
// The bar and preview shared by sessions and lore.
export function desk({work,prev,draft,kind,lead,label,lore,read,publish,copyName,rev,edit,onDiscard}){
  let editing=!!edit;if(draft.scenes&&!Array.isArray(draft.answers))draft.answers=[];const save=()=>keep.set(kind,{draft:strip(draft),lead,rev,at:Date.now()}),q=s=>work.querySelector(s);if(!edit)save();
  work.innerHTML=`<p class="note ok">${lead}</p><p class="acts"><button class="btn pub">${label}</button><button class="btn ghost ed">Edit draft</button><button class="btn ghost dl">Save a copy</button><button class="btn ghost no">Discard</button></p><div class="err"></div>`;
  const view=()=>{q(".ed").textContent=editing?"Done editing":"Edit draft";prev.oninput=prev.onchange=prev.onclick=null;if(editing)editor(prev,draft,{lore,onChange:save});else read(prev,draft)};
  const check=()=>{tidy(draft);const p=problems(draft);q(".err").innerHTML=p.length?`<p class="note">${p.map(esc).join(" ")}</p>`:"";return!p.length};
  q(".ed").onclick=()=>{if(editing){tidy(draft);save();check()}editing=!editing;view()};
  q(".dl").onclick=()=>{const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify(strip(draft),null,2)],{type:"application/json"}));a.download=copyName;a.click()};
  q(".no").onclick=()=>{if(keep.get(kind)&&!confirm(edit?"Discard your changes? The published version stays as it is.":"Discard this draft? It can't be undone."))return;keep.clear(kind);work.innerHTML=prev.innerHTML="";onDiscard?.()};
  q(".pub").onclick=async()=>{const b=q(".pub");if(!check()){if(editing)view();return}save();b.disabled=true;b.textContent="Publishing";try{await publish(strip(draft),rev);keep.clear(kind)}catch(x){b.disabled=false;b.textContent=label;q(".err").innerHTML=`<p class="note">Not published: ${esc(x.message)}</p>`}};
  view();work.scrollIntoView({block:"center"})}
export const mayReplace=kind=>!keep.get(kind)?.draft||confirm("This will replace your unfinished draft. Go ahead?");
export function resume(work,kind,what,go,drop){const k=keep.get(kind);if(!k?.draft)return;work.innerHTML=`<p class="note ok">You have an unfinished draft: ${esc(what(k.draft))}.</p><p class="acts"><button class="btn go">Continue</button><button class="btn ghost no">Discard</button></p>`;work.querySelector(".go").onclick=()=>go(k);work.querySelector(".no").onclick=()=>{if(confirm("Discard this draft? It can't be undone.")){keep.clear(kind);work.innerHTML="";drop?.()}}}
