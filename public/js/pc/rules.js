// The rules library: every class, spell, item, creature and rule in one place, with a page of its own for each.
import*as E from"./engine.js";
import{LICENCE,book,bookName,bookOf,bookTag,books}from"./books.js";
import{css,h,fold,sign,cap,plural,cleanHTML,glassOf,icon,ABIL,schoolName,sizeName,levelName,damageText,cost,speedText,itemKind,card}from"./ui.js";

const arr=v=>Array.isArray(v)?v:v==null||v===""?[]:[v],strip=s=>String(s||"").replace(/<\/(p|li|h\d|td)>|<br>/g," ").replace(/<[^>]*>/g,"").replace(/&nbsp;/g," ").replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/\s+/g," ").trim();
const cut=(s,n=120)=>{s=strip(s);return s.length>n?s.slice(0,n).replace(/\s+\S*$/,"").replace(/[.,;:]+$/,"")+"…":s};
const slugOf=s=>fold(s).replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
const crText=n=>({.125:"1/8",.25:"1/4",.5:"1/2"})[n]||String(n??"");
const link=(t,s,f)=>`#/rules/${t}${s?"/"+encodeURIComponent(s):""}${f?"/"+encodeURIComponent(f):""}`;
const FEAT={origin:"Origin",general:"General",fightingStyle:"Fighting style",epicBoon:"Epic boon"},FEATS={origin:"Origin feats",general:"General feats",fightingStyle:"Fighting styles",epicBoon:"Epic boons"};
const KIND={weapon:"Weapons",armor:"Armor",shield:"Shields",gear:"Gear",tool:"Tools",ammo:"Ammunition",container:"Containers",consumable:"Consumables",magic:"Wondrous and other magic"},RAR=["common","uncommon","rare","very rare","legendary","artifact"];
const MAGIC={full:"Full caster",half:"Half caster",third:"Some spells",pact:"Pact magic",none:""};
const OPT={"channel-divinity":"Channel Divinity options",focus:"Focus options",metamagic:"Metamagic options",invocation:"Invocations","fighting-style":"Fighting style options",lineage:"Lineages",maneuver:"Maneuvers"};
const optName=k=>OPT[k]||cap(String(k).replace(/-/g," "));
// The rules data only names these, so the wording is ours.
const PROPS={
  amm:"<p>You need the right ammunition to make a ranged attack with this weapon. Each attack uses one piece, and drawing it is part of the attack. A one-handed weapon needs a free hand to load.</p><p>After a fight you can spend 1 minute to recover half the ammunition you used, rounded down.</p>",
  fin:"<p>Use your Strength or Dexterity modifier for the attack and damage rolls, whichever you like. Use the same one for both.</p>",
  hvy:"<p>You have Disadvantage on attack rolls with a Heavy melee weapon if your Strength is below 13, or with a Heavy ranged weapon if your Dexterity is below 13.</p>",
  lgt:"<p>When you take the Attack action and attack with a Light weapon, you can make one extra attack as a Bonus Action later in the same turn. It must be with a different Light weapon, and you don't add your ability modifier to its damage unless the modifier is negative.</p>",
  lod:"<p>You can fire only one piece of ammunition from this weapon with an action, a Bonus Action or a Reaction, however many attacks you can normally make.</p>",
  rch:"<p>This weapon adds 5 feet to your reach when you attack with it, and when working out your reach for Opportunity Attacks with it.</p>",
  thr:"<p>You can throw this weapon to make a ranged attack, and you can draw it as part of that attack. A thrown melee weapon uses the same ability modifier it uses in melee.</p>",
  two:"<p>This weapon needs two hands when you attack with it.</p>",
  ver:"<p>You can use this weapon with one or two hands. It deals its larger damage die when you make a melee attack with two hands.</p>"};
const SKILL={acr:"Stay on your feet in a tricky spot, or pull off a stunt.",ani:"Calm or train an animal, or get it to behave a certain way.",arc:"Recall lore about spells, magic items and the planes.",ath:"Jump farther, stay afloat in rough water, or break something.",dec:"Tell a convincing lie, or wear a disguise well.",his:"Recall lore about past events, people, nations and cultures.",ins:"Work out a person's mood and what they mean to do.",itm:"Awe or threaten someone into doing what you want.",inv:"Find hidden facts in books, or work out how something works.",med:"Diagnose an illness, or work out what killed someone.",nat:"Recall lore about terrain, plants, animals and weather.",prc:"Notice something that's easy to miss, using your senses.",prf:"Act, tell a story, play music or dance.",per:"Win someone over honestly and politely.",rel:"Recall lore about gods, rites and holy symbols.",slt:"Pick a pocket, hide something in your hand, or do a trick.",ste:"Move quietly and hide.",sur:"Follow tracks, forage, find a trail, or avoid natural dangers."};

// ---------- everything, once, in a form that is quick to search
const TYPES=[["classes","Classes","class","shield"],["subclasses","Subclasses","subclass","star"],["species","Species","species","users"],["backgrounds","Backgrounds","background","book"],["feats","Feats","feat","bolt"],["spells","Spells","spell","wand"],["items","Items","item","bag"],["creatures","Creatures","creature","paw"],["bits","Basics","rule","note"]];
const LINE={classes:"Level tables and every feature",subclasses:"What each one gives, and when",species:"Size, speed and traits",backgrounds:"Skills, feat and starting kit",feats:"Origin, general, styles and boons",spells:"By class, level and school",items:"Weapons, armor, gear and magic",creatures:"Stat blocks by type and challenge",bits:"Conditions, actions, skills, weapon properties"};
const NAME=Object.fromEntries(TYPES.map(t=>[t[0],t[1]]));NAME.features="Features";
let LIB=null;
const BIG=["items","creatures"],HOME={class:"classes",subclass:"subclasses",species:"species"};
/** One list, sorted, with a short name for every link. Core entries keep the plain name when two share it. */
function fill(L,t,list){const seen=new Set(),out=[];
  for(const e of [...list].sort((a,b)=>!!bookOf(a)-!!bookOf(b))){if(!e?.name)continue;const src=bookOf(e),base=String(e.slug||slugOf(e.name));let slug=base,n=2;if(seen.has(slug)&&src)slug=`${base}-${slugOf(src)}`;while(seen.has(slug))slug=`${base}-${n++}`;seen.add(slug);
    const x=L.of.get(e.id)||{t,e,src,name:e.name,f:fold(e.name)};x.slug=slug;x.href=link(t,slug);x.meta??=fold(metaOf(x,L));out.push(x);L.at.set(t+"/"+slug,x);if(e.id)L.of.set(e.id,x)}
  L.by[t]=out.sort((a,b)=>a.name.localeCompare(b.name))}
const gather=L=>{L.all=[...TYPES.flatMap(([t])=>L.by[t]),...L.inside]};
async function load(){
  if(LIB)return LIB;
  const[R,raw]=await Promise.all([E.loadRules(),books()]),m=R.misc||{};
  const L={R,raw,by:{},all:[],inside:[],at:new Map(),of:new Map(),feats:new Map(),late:Object.fromEntries(BIG.map(k=>[k,R[k].some(bookOf)?"here":""]))};
  for(const[t]of TYPES)if(t!=="bits")fill(L,t,arr(R[t]));
  fill(L,"bits",[...arr(m.conditions).map(x=>({...x,kind:"Conditions"})),...arr(m.actions).map(x=>({...x,kind:"Actions"})),...Object.entries(m.skills||{}).map(([k,x])=>({...x,key:k,kind:"Skills",desc:`<p>${h(ABIL[x.ability]||"")} check. ${h(SKILL[k]||"")}</p>`})),...Object.entries(PROPS).map(([k,desc])=>({key:k,name:typeof m.props?.[k]==="string"?m.props[k]:m.props?.[k]?.name||k,desc,kind:"Weapon properties"})),...Object.entries(m.masteries||{}).map(([k,x])=>({...x,key:k,kind:"Weapon mastery"}))]);
  // Features don't have pages. They open inside the class, subclass or species they belong to.
  for(const e of arr(R.features)){const t=HOME[e.src],ps=t?L.by[t].filter(p=>p.e.slug===e.of):[],p=ps.find(p=>p.src===bookOf(e))||ps[0];if(!p)continue;(L.feats.get(p)||L.feats.set(p,[]).get(p)).push(e);const x={t:"features",e,src:bookOf(e),slug:e.slug,name:e.name,f:fold(e.name),href:link(t,p.slug,e.slug),parent:p};x.meta=fold(metaOf(x,L));L.inside.push(x)}
  gather(L);return LIB=L;
}
/** Adds the extra items or creatures. L.late says how far that got: "", "wait", "here" or "lost". */
const jobs={};
const bring=(L,k)=>L.late[k]==="here"?Promise.resolve(true):jobs[k]??=(async()=>{L.late[k]="wait";const ok=await E.loadMore(L.R,k);if(ok){fill(L,k,L.R[k]);gather(L)}L.late[k]=ok?"here":"lost";delete jobs[k];return ok})();
/** How many there are, counting the ones that haven't loaded yet. */
const countOf=(L,t)=>L.by[t].length+(BIG.includes(t)&&L.late[t]!=="here"?arr(L.raw?.sources).reduce((n,s)=>n+(s.code==="core"?0:s.counts?.[t]||0),0):0);
const srcName=(L,c)=>c?bookName(c):"Core rules";
const crType=e=>{const t=String(typeof e.type==="object"?e.type?.value||"":e.type||"").toLowerCase().trim();return/^[a-z]+$/.test(t)&&t!=="custom"?cap(t):"Other"};
const skillName=(R,s)=>R.misc.skills?.[s]?.name||cap(s);
const clsName=(L,s)=>L.at.get("classes/"+s)?.name||cap(String(s||"").replace(/-/g," "));
function metaOf(x,L){const e=x.e,R=L.R;switch(x.t){
  case"spells":return[e.level?`${levelName(e.level)} level`:"Cantrip",schoolName(e.school),e.conc&&"concentration",e.ritual&&"ritual"].filter(Boolean).join(", ");
  case"items":return[itemKind(e,R),e.rarity&&cap(e.rarity)].filter(Boolean).join(", ");
  case"creatures":return`${sizeName(e.size)} ${crType(e).toLowerCase()}, CR ${crText(e.cr)}`;
  case"feats":return FEAT[e.cat]?`${FEAT[e.cat]}${/style|boon/.test(FEAT[e.cat])?"":" feat"}`:"Feat";
  case"subclasses":return`${clsName(L,e.cls)} subclass`;case"features":return[x.parent.name,e.kind&&optName(e.kind).replace(/s$/,""),e.level&&!e.kind&&`level ${e.level}`].filter(Boolean).join(", ");
  case"bits":return e.kind;case"classes":return"Class";case"species":return"Species";case"backgrounds":return"Background"}return""}
const textOf=x=>x.text??=fold(strip([x.e.desc,...["traits","actions","bonus","reactions","legendary"].flatMap(k=>arr(x.e[k]).map(y=>y.name+" "+y.desc))].join(" ")));
/** Lower is better: 0 the exact name, up to 5 for words found only in the text. 9 is no match. */
function rank(x,q,ws){if(x.f===q)return 0;if(x.f.startsWith(q))return 1;if((" "+x.f).includes(" "+q))return 2;if(ws.every(w=>x.f.includes(w)))return 3;const left=ws.filter(w=>!x.f.includes(w)&&!x.meta.includes(w));if(!left.length)return 4;if(q.length>2){const t=textOf(x);if(left.every(w=>t.includes(w)))return 5}return 9}
const search=(list,q)=>{q=fold(q).replace(/\s+/g," ");const ws=q.split(" ").filter(Boolean);return ws.length?list.map(x=>[rank(x,q,ws),x]).filter(r=>r[0]<9).sort((a,b)=>a[0]-b[0]||a[1].name.localeCompare(b[1].name)):null};

// ---------- filters and columns for each list
const opts=(L,t,f)=>[...new Set(L.by[t].flatMap(x=>f(x.e)))].filter(v=>v!=null&&v!=="");
const abc=(vs,name=v=>v)=>vs.map(v=>[v,name(v)]).sort((a,b)=>String(a[1]).localeCompare(String(b[1])));
const FIL={
  spells:L=>[["class","Class",[...abc(opts(L,"spells",e=>arr(e.classes)),v=>clsName(L,v)),...(L.by.spells.some(x=>!arr(x.e.classes).length)?[["none","No class list"]]:[])],(e,v)=>v==="none"?!arr(e.classes).length:arr(e.classes).includes(v)],["level","Level",opts(L,"spells",e=>[e.level]).sort((a,b)=>a-b).map(v=>[v,v?levelName(v)+" level":"Cantrips"]),(e,v)=>String(e.level)===v],["school","School",abc(opts(L,"spells",e=>[e.school]),schoolName),(e,v)=>e.school===v],["time","Casting time",[["action","Action"],["bonus","Bonus action"],["reaction","Reaction"],["long","Longer"]],(e,v)=>v==="long"?!["action","bonus","reaction"].includes(e.timeType):e.timeType===v],["ritual","Ritual",null,e=>e.ritual],["conc","Concentration",null,e=>e.conc]],
  items:L=>[["kind","Kind",opts(L,"items",e=>[e.kind]).map(v=>[v,KIND[v]||cap(v)]).sort((a,b)=>Object.keys(KIND).indexOf(a[0])-Object.keys(KIND).indexOf(b[0])),(e,v)=>e.kind===v],["rarity","Rarity",[["none","Not magical"],...RAR.map(v=>[v,cap(v)])],(e,v)=>v==="none"?!e.rarity:String(e.rarity).toLowerCase()===v],["attune","Attunement",[["yes","Needs it"],["no","Doesn't need it"]],(e,v)=>!!e.attune===(v==="yes")]],
  feats:L=>[["cat","Kind",Object.entries(FEATS).filter(([k])=>L.by.feats.some(x=>x.e.cat===k)),(e,v)=>e.cat===v]],
  creatures:L=>[["type","Type",abc([...new Set(L.by.creatures.map(x=>crType(x.e)))]),(e,v)=>crType(e)===v],["cr","Challenge",opts(L,"creatures",e=>[e.cr]).sort((a,b)=>a-b).map(v=>[v,"CR "+crText(v)]),(e,v)=>String(e.cr)===v],["size","Size",["tiny","sm","med","lg","huge","grg"].map(sizeName).map(v=>[v,v]),(e,v)=>sizeName(e.size)===v],["sort","Sort by",[["","Name"],["cr","Challenge"]],()=>true]],
  subclasses:L=>[["class","Class",abc(opts(L,"subclasses",e=>[e.cls]),v=>clsName(L,v)),(e,v)=>e.cls===v]],
  backgrounds:L=>[["ab","Raises",Object.entries(ABIL),(e,v)=>arr(e.abilities).includes(v)],["skill","Skill",abc(opts(L,"backgrounds",e=>arr(e.skills)),v=>skillName(L.R,v)),(e,v)=>arr(e.skills).includes(v)]],
  bits:L=>[["kind","Kind",[...new Set(L.by.bits.map(x=>x.e.kind))].map(v=>[v,v]),(e,v)=>e.kind===v]]};
const filters=(L,t)=>{const f=FIL[t]?.(L)||[],s=[...new Set(L.by[t].map(x=>x.src))];return s.length>1?[...f,["src","Source",s.sort((a,b)=>!!a-!!b||srcName(L,a).localeCompare(srcName(L,b))).map(v=>[v||"core",srcName(L,v)]),(e,v,x)=>(x.src||"core")===v]]:f};
const ab3=a=>arr(a).map(x=>ABIL[x]||x).join(", ");
const acText=a=>a?a.type==="shield"?`+${a.ac} AC`:`AC ${a.ac}${a.dex===0?"":a.dex===2?" + Dex, max 2":" + Dex"}`:"";
// heading, cell, and a word to put before it on phones
const COL={
  spells:[["School",e=>schoolName(e.school)],["Casting time",e=>String(e.time||"").split(",")[0]],["Range",e=>String(e.range||"").replace(/ feet\b/,"\u00a0ft")],["Duration",e=>e.conc?cap(String(e.dur||"").replace(/^concentration,?\s*/i,"")):e.dur],["Marks",e=>[e.conc&&"Concentration",e.ritual&&"Ritual"].filter(Boolean).join(", ")]],
  items:[["Kind",(e,L)=>itemKind(e,L.R)],["Damage or armor",e=>damageText(e.dmg)||acText(e.armor)],["Rarity",e=>cap(e.rarity||"")],["Attunement",e=>e.attune?"Needed":"",1,"attunement"],["Cost",e=>cost(e.cost)]],
  feats:[["Kind",e=>FEAT[e.cat]||""],["Needs",e=>[e.level>1&&`Level ${e.level}`,/feature$/.test(e.prereq||"")?"":e.prereq].filter(Boolean).join(", "),0,"needs"],["In short",e=>gist(e),2]],
  creatures:[["Challenge",e=>crText(e.cr),0,"CR"],["Type",crType],["Size",e=>sizeName(e.size)],["Armor",e=>e.ac,0,"AC"],["Hit points",e=>e.hp,0,"HP"]],
  classes:[["Hit die",e=>"d"+e.hd],["Main ability",e=>arr(e.primary).map(a=>ABIL[a]||a).join(" or ")],["Saves",e=>ab3(e.saves),0,"saves:"],["Magic",e=>MAGIC[e.caster]||""]],
  subclasses:[["Class",(e,L)=>clsName(L,e.cls)],["In short",e=>gist(e),2]],
  species:[["Size",e=>arr(e.size).map(sizeName).join(" or ")],["Speed",e=>speedText(e.speed)],["Darkvision",e=>e.darkvision?`${e.darkvision} ft`:"",0,"darkvision"]],
  backgrounds:[["Raises",e=>ab3(e.abilities)],["Feat",(e,L)=>L.R.get(e.feat)?.name||""],["Skills",(e,L)=>arr(e.skills).map(s=>skillName(L.R,s)).join(", ")]],
  bits:[["Kind",e=>e.kind,3],["In short",e=>gist(e),2]]};
const gist=(e,n=110)=>cut(strip(String(e.desc||"").replace(/([a-z])<\/p>/g,"$1.</p>").replace(/\[No description provided\]/g,"")).replace(/^(?:Prerequisite|Prerequisites):?.*?(?=You |When |Choose |Once |As |While |Your )/i,"").replace(/^(?:You gain the following benefits\.|While you have the \w+ condition, you experience the following effects\.)\s*/,""),n);
const GROUP={spells:x=>x.e.level?`${levelName(x.e.level)} level`:"Cantrips",bits:x=>x.e.kind};
const ORDER={spells:(a,b)=>a.e.level-b.e.level,bits:(()=>{const o=["Conditions","Actions","Skills","Weapon properties","Weapon mastery"];return(a,b)=>o.indexOf(a.e.kind)-o.indexOf(b.e.kind)})()};

// ---------- what you left behind on each page, so Back puts it back
const kept=new Map(),STEP=120;let clicked=-1e9;
addEventListener("click",e=>{const a=e.target.closest?.("a[href^='#']");if(a&&!a.closest("[data-back]"))clicked=performance.now()},true);

export async function rules(root,{type="",slug=""}={}){
  const at=location.hash,fromLink=performance.now()-clicked<1500;clicked=-1e9;
  const un=s=>{try{return decodeURIComponent(s||"")}catch{return s||""}};type=un(type);slug=un(slug);const inner=un(at.split("/")[4]);
  let L;await Promise.all([css("/css/pc.css"),css("/css/pc-rules.css")]);
  try{L=await load()}catch(e){console.warn(e);root.innerHTML=`<div class="wrap"><h1>Rules</h1><p class="lede">The rules didn't load. Check your connection and open this page again.</p></div>`;return()=>{}}
  if(!root.isConnected)return()=>{};
  const known=!!L.by[type],isList=known&&!slug,isSrc=type==="sources"&&!slug,big=BIG.includes(type);let x=known&&slug?L.at.get(type+"/"+slug):null,gone=false;
  // A link straight to something in a big list has to wait for that list.
  const waiting=()=>big&&slug&&!x&&L.late[type]!=="here",isLost=()=>!!type&&!isList&&!isSrc&&!x&&!waiting();
  const st=!kept.has(at)||fromLink&&!isList?{q:"",f:{},n:STEP,y:0}:kept.get(at);kept.set(at,st);if(fromLink){st.y=0;st.n=STEP}
  const name=()=>{const t=x?x.name:isLost()?"Not found":isSrc?"Sources":known?NAME[type]:"Rules";document.title=`${t}${t==="Rules"?"":" · Rules"} · The Chronicle of Dynera`};name();
  const tag=x=>bookTag(x.e,"pc-lib-tag");
  const total=TYPES.reduce((n,[t])=>n+countOf(L,t),0);
  root.innerHTML=`<div class="wrap pc-lib"><header class="pc-lib-top"><h1>Rules</h1><nav class="chips pc-lib-tabs" aria-label="Character pages"><a href="#/characters">My characters</a><a href="#/homebrew">Homebrew</a><a href="#/rules" aria-current="page">Rules</a></nav></header>
  <div class="pc-lt pc-cardx pc-lib-card"><div class="pc-lib-find">${icon("search")}<input type="search" autocomplete="off" spellcheck="false" aria-label="${isList?`Search ${NAME[type].toLowerCase()}`:"Search all the rules"}" placeholder="${isList?`Search ${NAME[type].toLowerCase()}`:`Search all ${total.toLocaleString("en")} entries`}" value="${h(st.q)}"></div>
  <div class="pc-lib-cols"><nav class="pc-lib-nav" aria-label="Rules">${TYPES.map(([t,n])=>`<a href="${link(t)}"${t===type&&known?' aria-current="page"':""}><span>${n}</span> <small data-n="${t}">${countOf(L,t).toLocaleString("en")}</small></a>`).join("")}<a href="#/rules/sources"${isSrc?' aria-current="page"':""}><span>Sources</span></a></nav><section class="pc-lib-main" aria-live="off"></section></div></div></div>`;
  const $=q=>root.querySelector(q),M=$(".pc-lib-main"),I=$(".pc-lib-find input"),ctl=new AbortController(),on={signal:ctl.signal};
  let rows=[],io=null;

  // ---- one list
  const rowHTML=y=>`<tr><th scope="row"><a href="${y.href}">${h(y.name)}</a>${tag(y)}</th>${COL[type].map(([,f,c,lab])=>{const v=f(y.e,L);return`<td${c?` class="${["","pc-lib-low","pc-lib-gist","pc-lib-opt"][c]}"`:""}${lab&&v!==""?` data-l="${h(lab)} "`:""}>${h(v)}</td>`}).join("")}</tr>`;
  let F=isList?filters(L,type):[];
  function pick(){
    const found=search(L.by[type],st.q),fs=F.filter(([k])=>st.f[k]&&k!=="sort"),ok=y=>fs.every(([k,,,t])=>t(y.e,st.f[k],y));
    if(found)return found.filter(r=>ok(r[1])).map(([r,y])=>({y,g:r===5?"Found in the text":""}));
    const o=ORDER[type],g=GROUP[type],l=L.by[type].filter(ok);if(o)l.sort((a,b)=>o(a,b)||a.name.localeCompare(b.name));if(st.f.sort==="cr")l.sort((a,b)=>a.e.cr-b.e.cr||a.name.localeCompare(b.name));
    return l.map(y=>({y,g:g?g(y):""}))}
  const chunk=(a,b)=>{let o="",was=a?rows[a-1]?.g:"";for(const r of rows.slice(a,b)){if(r.g!==was){was=r.g;o+=`<tr class="pc-lib-grp"><th colspan="${COL[type].length+1}" scope="colgroup">${h(r.g)}</th></tr>`}o+=rowHTML(r.y)}return o};
  function drawRows(){rows=pick();const n=rows.length,all=L.by[type].length,used=F.some(([k])=>st.f[k]&&k!=="sort");
    $(".pc-lib-n").textContent=n===all?`${all.toLocaleString("en")} in all`:`${n.toLocaleString("en")} of ${all.toLocaleString("en")}`;$("[data-clear]").hidden=!used;
    const more=st.q.trim()?elsewhere():"";
    $(".pc-lib-rows").innerHTML=n?`<table class="pc-lib-t" data-t="${type}"><thead><tr><th scope="col">Name</th>${COL[type].map(([t])=>`<th scope="col">${t}</th>`).join("")}</tr></thead><tbody>${chunk(0,st.n)}</tbody></table>${n>st.n?`<p class="pc-lib-more"><button type="button" class="btn ghost" data-more>Show more</button></p>`:""}${more}`:`<div class="pc-lib-none"><p>${st.q.trim()?`Nothing here matches “${h(st.q.trim())}”${used?" with these filters":""}.`:"Nothing matches these filters."}</p>${more}</div>`;watch()}
  function elsewhere(){const c=new Map();for(const[r,y]of search(L.all,st.q)||[])if(r<5&&y.t!==type)c.set(y.t,(c.get(y.t)||0)+1);
    return c.size?`<p class="pc-lib-else">Also found in ${[...TYPES.map(t=>t[0]),"features"].filter(t=>c.has(t)).map(t=>t==="features"?`<a href="#/rules" data-q>class and species features (${c.get(t)})</a>`:`<a href="${link(t)}" data-q>${NAME[t].toLowerCase()} (${c.get(t)})</a>`).join(", ")}.</p>`:""}
  function grow(){const a=st.n;if(a>=rows.length)return;st.n+=STEP;$(".pc-lib-t tbody").insertAdjacentHTML("beforeend",chunk(a,st.n));if(st.n>=rows.length)$(".pc-lib-more")?.remove();else watch()}
  function watch(){io?.disconnect();const b=$("[data-more]");if(!b)return;io=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting))grow()},{rootMargin:"900px"});io.observe(b)}
  const CLEAR=`<button type="button" class="pc-lib-clear" data-clear hidden>Clear filters</button>`;
  const filHTML=()=>F.map(([k,n,os])=>os?`<label>${n}<select data-f="${k}">${k==="sort"?"":`<option value="">Any</option>`}${os.map(([v,t])=>`<option value="${h(v)}"${st.f[k]===String(v)?" selected":""}>${h(t)}</option>`).join("")}</select></label>`:`<button type="button" class="pc-lib-pill" data-f="${k}" aria-pressed="${!!st.f[k]}">${n}</button>`).join("");
  function drawList(){M.innerHTML=`<header class="pc-lib-h"><h2 tabindex="-1">${NAME[type]}</h2><p class="pc-lib-n" role="status"></p></header>${F.length?`<div class="pc-lib-fil">${filHTML()}${CLEAR}</div>`:`<span data-clear hidden></span>`}<div class="pc-lib-late"></div><div class="pc-lib-rows"></div>`;showLate();drawRows()}

  // ---- the big lists: shown as soon as they arrive, without moving anything the reader has set
  const lateHTML=ks=>{const w=ks.filter(k=>L.late[k]==="wait"),l=ks.filter(k=>L.late[k]==="lost"),say=k=>k.map(x=>NAME[x].toLowerCase()).join(" and ");return(w.length?`<p class="pc-lib-wait" role="status">Loading ${say(w)} from the other books…</p>`:"")+(l.length?`<p class="pc-lib-wait" role="alert">The ${say(l)} from the other books didn't load. <button type="button" class="pc-lib-link" data-late>Try again</button></p>`:"")};
  const showLate=()=>{const e=$(".pc-lib-late");if(e)e.innerHTML=lateHTML(isList&&!st.q.trim()?BIG.filter(k=>k===type):BIG)};
  async function need(...ks){ks=ks.filter(k=>L.late[k]!=="here");if(!ks.length)return;const all=Promise.all(ks.map(k=>bring(L,k).then(()=>{if(!gone&&root.isConnected)arrived(k)})));showLate();return all}
  function arrived(k){const n=$(`[data-n="${k}"]`);if(n)n.textContent=countOf(L,k).toLocaleString("en");if(big&&slug&&!x&&k===type){x=L.at.get(type+"/"+slug)||null;name();draw();return}
    showLate();if(L.late[k]!=="here")return;const y=scrollY,a=document.activeElement,at1=M.contains(a)&&a.getAttribute("href");
    if(isList){if(k===type){F=filters(L,type);const b=$(".pc-lib-fil"),f=a?.dataset?.f;if(b){b.innerHTML=filHTML()+CLEAR;if(f)b.querySelector(`[data-f="${f}"]`)?.focus({preventScroll:true})}drawRows()}else if(st.q.trim())drawRows()}else if(st.q.trim())drawFound();else return;
    if(at1)[...M.querySelectorAll("a")].find(z=>z.getAttribute("href")===at1)?.focus({preventScroll:true});if(scrollY!==y)scrollTo(0,y)}

  // ---- results from everywhere
  const hit=y=>`<li><a href="${y.href}"><b>${h(y.name)}</b><small>${h(metaOf(y,L))}</small></a>${tag(y)}</li>`;
  function drawFound(){const found=search(L.all,st.q)||[],g=new Map();for(const r of found){if(!g.has(r[1].t))g.set(r[1].t,[]);g.get(r[1].t).push(r)}
    M.innerHTML=`<header class="pc-lib-h"><h2 tabindex="-1">Results</h2><p class="pc-lib-n" role="status">${found.length?plural(found.length,"match","matches"):"No matches"}</p></header><div class="pc-lib-late">${lateHTML(BIG)}</div>${found.length?[...g].map(([t,l])=>{const n=t==="features"&&st.allF?l.length:l[0][0]===5?5:8;return`<section class="pc-lib-res"><h3>${NAME[t]}</h3><ul>${l.slice(0,n).map(r=>hit(r[1])).join("")}</ul>${l.length>n?t==="features"?`<p><button type="button" class="pc-lib-link" data-allf>Show all ${l.length} features</button></p>`:`<p><a href="${link(t)}" data-q>All ${l.length} in ${NAME[t].toLowerCase()}</a></p>`:""}</section>`}).join(""):`<div class="pc-lib-none"><p>Nothing matches “${h(st.q.trim())}”. Try fewer letters.</p></div>`}`}

  // ---- the front page
  const homeHTML=()=>`<h2 class="pc-lib-sr" tabindex="-1">Everything in the rules</h2><ul class="pc-lib-tiles">${TYPES.map(([t,n,,ic])=>`<li><a href="${link(t)}">${icon(ic)}<span><b>${n}</b><small>${LINE[t]}</small></span><i>${countOf(L,t).toLocaleString("en")}</i></a></li>`).join("")}</ul>`;

  // ---- one entry
  const chip=y=>y?`<a class="pc-lib-chip" href="${y.href}">${h(y.name)}</a>`:"",plainChips=l=>`<p class="pc-lib-chips">${l.map(chip).join("")}</p>`,chips=l=>{const core=l.filter(y=>!y.src),more=l.filter(y=>y.src);return(core.length?plainChips(core):"")+(more.length?more.length<=8?plainChips(more):foldHTML(`${core.length?"More from":"From"} other books`,String(more.length),plainChips(more)):"")};
  const sect=(t,b)=>b?`<section class="pc-lib-sec"><h3>${t}</h3>${b}</section>`:"";
  const foldHTML=(t,sub,body,open)=>`<details class="pc-lib-fold"${open?" open":""}><summary><b>${t}</b>${sub?`<small>${sub}</small>`:""}</summary><div>${body}</div></details>`;
  const spellSet=l=>{const by=new Map();for(const y of [...l].sort((a,b)=>a.e.level-b.e.level||a.name.localeCompare(b.name))){if(!by.has(y.e.level))by.set(y.e.level,[]);by.get(y.e.level).push(y)}return[...by].map(([n,l])=>`<h4>${n?levelName(n)+" level":"Cantrips"}</h4>${plainChips(l)}`).join("")};
  const grants=e=>arr(e.adv).filter(a=>a.type==="grant").flatMap(a=>arr(a.refs).map(r=>({lv:a.level,f:L.R.get(r)}))).filter(g=>g.f&&L.R.type(g.f.id)==="feature"&&!g.f.kind);
  const featHTML=(f,lv)=>`<div class="pc-lib-feat" data-feat="${h(f.slug)}"><h4>${h(f.name)}${lv?`<small>Level ${lv}</small>`:""}</h4><div class="pc-prose">${cleanHTML(f.desc)||"<p>No description.</p>"}</div></div>`;
  /** Features in level order, then the ones you pick from, by kind. */
  function features(y){const g=grants(y.e),have=new Set(g.map(z=>z.f.id)),mine=L.feats.get(y)||[];for(const f of mine)if(!f.kind&&!have.has(f.id))g.push({lv:f.level||0,f});g.sort((a,b)=>a.lv-b.lv);
    const by=new Map();for(const f of mine)if(f.kind){if(!by.has(f.kind))by.set(f.kind,[]);by.get(f.kind).push(f)}
    return{g,opts:[...by].map(([k,l])=>[optName(k),l.sort((a,b)=>(a.level||0)-(b.level||0)||a.name.localeCompare(b.name))])}}
  const optHTML=o=>o.map(([t,l])=>foldHTML(h(t),String(l.length),l.map(f=>featHTML(f,f.level>1?f.level:0)).join(""))).join("");
  const slotRow=(c,l)=>{const s=L.R.misc.slots||[],i=c==="full"?l:c==="half"?Math.ceil(l/2):c==="third"?l<3?0:Math.ceil(l/3):0;return i?arr(s[i-1]):[]};
  function levelTable(y){const e=y.e,sc=arr(e.adv).filter(a=>a.type==="scale"&&a.values),g=grants(e),max={full:9,half:5,third:4}[e.caster]||0,pact=e.caster==="pact";
    const val=(a,l)=>{let v="";for(const k of Object.keys(a.values).map(Number).sort((p,q)=>p-q))if(k<=l)v=a.values[k];return v===""?"":a.kind==="distance"?`${v} ft`:typeof v==="object"?damageText(v):v};
    const row=l=>{const fs=g.filter(z=>z.lv===l).map(z=>`<a href="${link("classes",y.slug,z.f.slug)}" data-jump="${h(z.f.slug)}">${h(z.f.name)}</a>`);for(const a of arr(e.adv))if(a.level===l){if(a.type==="asi")fs.push(h(/epic/i.test(a.title)?"Epic boon":"Ability scores or a feat"));if(a.type==="subclass")fs.push(`${h(y.name)} subclass`)}
      if(L.by.subclasses.some(s=>s.e.cls===e.slug&&!s.src&&arr(s.e.adv).some(a=>a.level===l&&a.type==="grant"))&&l>(e.subLevel||3))fs.push("Subclass feature");
      const s=slotRow(e.caster,l),p=L.R.misc.pact?.[l-1];
      return`<tr><th scope="row">${l}</th><td>${sign(Math.floor((l-1)/4)+2)}</td><td class="pc-lib-fs">${fs.join(", ")}</td>${sc.map(a=>`<td>${h(val(a,l))}</td>`).join("")}${pact&&p?`<td>${h(p.slots)}</td><td>${h(p.level)}</td>`:""}${Array.from({length:max},(_,i)=>`<td>${s[i]||""}</td>`).join("")}</tr>`};
    return`<div class="pc-lib-wide" tabindex="0" role="region" aria-label="${h(y.name)} by level"><table class="pc-lib-lv"><thead>${max?`<tr class="pc-lib-over"><td colspan="${3+sc.length}"></td><th colspan="${max}" scope="colgroup">Spell slots by spell level</th></tr>`:""}<tr><th scope="col">Level</th><th scope="col"><abbr title="Proficiency bonus">Prof.</abbr></th><th scope="col">Features</th>${sc.map(a=>`<th scope="col">${h(a.title)}</th>`).join("")}${pact?`<th scope="col">Spell slots</th><th scope="col">Slot level</th>`:""}${Array.from({length:max},(_,i)=>`<th scope="col">${i+1}</th>`).join("")}</tr></thead><tbody>${Array.from({length:20},(_,i)=>row(i+1)).join("")}</tbody></table></div>`}
  function kitHTML(e){return arr(e.equip).length?`<ul>${e.equip.map(o=>`<li><b>${h(o.label)}.</b> ${[...arr(o.items).map(i=>{const y=L.of.get(i.ref);return`${i.qty>1?i.qty+" ":""}${y?`<a href="${y.href}">${h(i.name||y.name)}</a>`:h(i.name||"")}`}),o.gp?`${h(o.gp)} gp`:""].filter(Boolean).join(", ")}</li>`).join("")}</ul>`:""}
  const skillPick=e=>{const a=arr(e.adv).find(a=>a.type==="trait"&&/skill/i.test(a.title||"")),p=arr(a?.pick)[0];if(!p)return"";const l=arr(p.from).map(s=>String(s).replace(/^skills:/,"")).filter(s=>L.R.misc.skills?.[s]);return`Pick ${p.count}${l.length&&l.length<18?` from ${l.map(s=>skillName(L.R,s)).join(", ")}`:" from any skill"}.`};
  const BODY={
    classes(y){const e=y.e,{g,opts}=features(y),subs=L.by.subclasses.filter(s=>s.e.cls===e.slug).sort((a,b)=>!!a.src-!!b.src),sp=L.by.spells.filter(s=>arr(s.e.classes).includes(e.slug)),sk=skillPick(e);
      return card({...e,desc:String(e.desc||"").replace(/<h\d>\s*Becoming an? [\s\S]*$/,"")},"class",L.R)+sect("Levels",levelTable(y))+sect("Starting out",`${sk?`<p><b>Skills.</b> ${h(sk)}</p>`:""}${kitHTML(e)}`)+sect("Features",g.map(z=>featHTML(z.f,z.lv)).join("")+optHTML(opts))+sect(subs.length===1?"Subclass":`Subclasses (${subs.length})`,subs.map(s=>{const k=features(s);return foldHTML(h(s.name)+tag(s),"",`<div class="pc-prose">${cleanHTML(s.e.desc)}</div>${k.g.map(z=>featHTML(z.f,z.lv)).join("")}${optHTML(k.opts)}<p><a href="${s.href}">Open ${h(s.name)} on its own page</a></p>`,subs.length===1)}).join(""))+(sp.length?sect("Spells",[[`${h(y.name)} spells`,sp.filter(z=>!z.src)],["More from other books",sp.filter(z=>z.src)]].filter(z=>z[1].length).map(([t,l])=>foldHTML(t,String(l.length),spellSet(l))).join("")+`<p><a href="${link("spells")}" data-set="class=${h(e.slug)}">See them as a list you can filter</a></p>`):"")},
    subclasses(y){const e=y.e,c=L.at.get("classes/"+e.cls),k=features(y),third=e.caster==="third";
      return card(e,"subclass",L.R)+(c?`<p class="pc-lib-also">Class ${chip(c)}</p>`:"")+sect("Features",k.g.map(z=>featHTML(z.f,z.lv)).join("")+optHTML(k.opts))+(third?sect("Spell slots",`<div class="pc-lib-wide" tabindex="0" role="region" aria-label="Spell slots by level"><table class="pc-lib-lv"><thead><tr><th scope="col">Level</th>${[1,2,3,4].map(n=>`<th scope="col">${levelName(n)}</th>`).join("")}</tr></thead><tbody>${Array.from({length:18},(_,i)=>{const s=slotRow("third",i+3);return`<tr><th scope="row">${i+3}</th>${[0,1,2,3].map(j=>`<td>${s[j]||""}</td>`).join("")}</tr>`}).join("")}</tbody></table></div>`):"")},
    species(y){const k=features(y),d=fold(strip(y.e.desc)),extra=k.g.filter(z=>!d.includes(fold(z.f.name)));return card(y.e,"species",L.R)+sect("Traits",extra.map(z=>featHTML(z.f,z.lv>1?z.lv:0)).join(""))+sect("Options",optHTML(k.opts))},
    backgrounds(y){const e=y.e,f=L.of.get(e.feat);return card(e,"background",L.R)+(f?`<p class="pc-lib-also">Feat ${chip(f)}</p>`:"")+sect("Skills",chips(arr(e.skills).map(s=>L.by.bits.find(b=>b.e.kind==="Skills"&&b.e.key===s)).filter(Boolean)))+sect("Starting kit",kitHTML(e))},
    feats(y){const b=L.by.backgrounds.filter(z=>z.e.feat===y.e.id);return card(y.e,"feat",L.R)+(b.length?sect("Backgrounds that give this",chips(b)):"")},
    spells(y){const c=arr(y.e.classes).map(s=>L.at.get("classes/"+s)).filter(Boolean);return card(y.e,"spell",L.R)+(c.length?sect("Classes with this spell",chips(c)):"")},
    items(y){const e=y.e,b=L.by.bits.filter(z=>z.e.kind==="Weapon properties"&&arr(e.props).includes(z.e.key));const m=e.mastery&&L.by.bits.find(z=>z.e.kind==="Weapon mastery"&&z.e.key===e.mastery);return card(e,"item",L.R)+(m?`<p class="pc-lib-also">Weapons with the same mastery ${chip(m)}</p>`:"")+(e.kind==="weapon"&&b.length?sect("What its properties do",b.map(z=>`<div class="pc-lib-feat"><h4><a href="${z.href}">${h(z.name)}</a></h4><div class="pc-prose">${cleanHTML(z.e.desc)}</div></div>`).join("")):"")},
    creatures(y){const e=y.e,say=(o,name)=>o&&typeof o==="object"&&!Array.isArray(o)?Object.entries(o).map(([k,v])=>typeof v==="number"?`${name(k)} ${sign(v)}`:v===true?name(k):`${name(k)} ${v}`):o;return card({...e,skills:say(e.skills,s=>skillName(L.R,s)),saves:say(e.saves,a=>ABIL[a]||cap(a))},"creature",L.R)},
    bits(y){const e=y.e,k=e.kind;let more="";
      if(k==="Weapon properties"||k==="Weapon mastery")more=sect("Weapons with this",chips(L.by.items.filter(z=>z.e.kind==="weapon"&&!z.e.rarity&&(k==="Weapon mastery"?z.e.mastery===e.key:arr(z.e.props).includes(e.key)))));
      if(k==="Skills")more=sect("Backgrounds that give this",chips(L.by.backgrounds.filter(z=>arr(z.e.skills).includes(e.key))));
      if(k==="Conditions"){const w=fold(e.name)+" condition",l=L.by.spells.filter(z=>textOf(z).includes(w));more=l.length?sect("Spells that mention it",chips(l)):""}
      return`<div class="pc-prose">${cleanHTML(e.desc)}</div>${more}`}};
  function drawEntry(){const n=L.by[type],i=n.indexOf(x),p=n[i-1],q=n[i+1],s=book(x.src);
    M.innerHTML=`<article class="pc-lib-art"><p class="pc-lib-crumb" data-back><a href="${link(type)}">${icon("back")}${NAME[type]}</a></p><h2 tabindex="-1">${h(x.name)}</h2><p class="pc-lib-src">${type==="bits"?h(x.e.kind)+". ":""}From <a href="#/rules/sources">${h(srcName(L,x.src))}</a>${s?.publisher?`, ${h(s.publisher)}`:""}${s?.licence==="private"?". Only you can see this":""}</p>${BODY[type](x)}</article><nav class="pc-lib-pn" aria-label="Next to this">${p?`<a href="${p.href}"><small>Before</small>${h(p.name)}</a>`:"<span></span>"}${q?`<a href="${q.href}"><small>After</small>${h(q.name)}</a>`:""}</nav>`;
    if(type==="classes"||type==="subclasses")$(".pc-lib-card").style.setProperty("--glass",glassOf(type==="classes"?x.slug:x.e.cls))}
  /** Opens whatever is folded around a feature and scrolls to it. */
  function jump(s){const el=[...M.querySelectorAll("[data-feat]")].find(z=>z.dataset.feat===s);if(!el)return false;for(let d=el.closest("details");d;d=d.parentElement.closest("details"))d.open=true;const t=el.querySelector("h4");t.tabIndex=-1;t.focus({preventScroll:true});el.scrollIntoView({block:"start"});return true}

  // ---- sources and licences
  const web=u=>/^https?:\/\//i.test(u||"")?u:"",linkify=s=>h(s).replace(/https?:\/\/[^\s<&]+[^\s<&.,)]/g,u=>`<a href="${u}" rel="noopener noreferrer" target="_blank">${u}</a>`);
  const licHTML=c=>{const[n,u]=LICENCE[c]||[c,""];return u?`<a href="${u}" rel="noopener noreferrer" target="_blank">${h(n)}</a>`:c==="OGL-1.0a"?`<button type="button" class="pc-lib-link" data-ogl>${h(n)}</button>`:h(n)};
  function drawSources(){const D=L.raw,g=D?.ogl||{},list=arr(D?.sources),paras=t=>String(t||"").trim().split(/\n+/).filter(Boolean).map(p=>`<p>${linkify(p)}</p>`).join("");
    const what=c=>Object.entries(c||{}).filter(([k,n])=>n&&NAME[k]).map(([k,n])=>`${n.toLocaleString("en")} ${n===1?({classes:"class",subclasses:"subclass",species:"species"})[k]||k.replace(/s$/,""):NAME[k].toLowerCase()}`).join(", ");
    const one=s=>`<section class="pc-lib-source"><h3>${h(s.name)}</h3><p>${s.code==="core"?"The core rules. ":""}${h(s.publisher||"")}. ${licHTML(s.licence)}</p>${what(s.counts)?`<p class="pc-lib-dim">${what(s.counts)}</p>`:""}<p class="pc-lib-att">${linkify(s.attribution||"")}</p>${web(s.url)?`<p><a href="${h(s.url)}" rel="noopener noreferrer" target="_blank">Where to find it</a></p>`:""}</section>`;
    M.innerHTML=`<header class="pc-lib-h"><h2 tabindex="-1">Sources</h2></header><p class="pc-lib-intro">Where every entry comes from, and the licence that lets us use it.</p>${D?"":`<p class="pc-lib-wait" role="alert">The list of books didn't load. <button type="button" class="pc-lib-link" data-books>Try again</button></p>${one({code:"core",name:"System Reference Document 5.2",publisher:"Wizards of the Coast",licence:"CC-BY-4.0",attribution:L.R.misc.credits})}`}${list.map(one).join("")}${D?.changes?`<section class="pc-lib-source"><h3>What we changed</h3><p>${linkify(D.changes)}</p></section>`:""}${g.text?`<section class="pc-lib-source pc-lib-ogls"><h3 tabindex="-1">Open Game License 1.0a</h3>${g.open?`<p>${linkify(g.open)}</p>`:""}<div class="pc-lib-ogl" tabindex="0" role="region" aria-label="Open Game License text">${paras(g.text)}</div>${arr(g.section15).length?`<h4>Section 15: copyright notice</h4><ul class="pc-lib-s15">${g.section15.map(x=>`<li>${linkify(x)}</li>`).join("")}</ul>`:""}</section>`:""}`}

  function draw(){io?.disconnect();if(isList)return drawList();if(st.q.trim())return drawFound();if(x)return drawEntry();if(isSrc)return drawSources();
    M.innerHTML=waiting()?`<div class="pc-lib-late"></div>`:isLost()?`<div class="pc-lib-none"><h2 tabindex="-1">That isn't in the rules</h2><p>The link may be mistyped, or the entry may have been renamed. Try searching for it above.</p><p><a class="btn" href="${known?link(type):"#/rules"}">${known?`All ${NAME[type].toLowerCase()}`:"All the rules"}</a></p></div>`:homeHTML();if(waiting())showLate()}

  let tm=0;
  I.addEventListener("input",()=>{clearTimeout(tm);tm=setTimeout(()=>{st.q=I.value;st.n=STEP;st.allF=false;isList?drawRows():draw();if(st.q.trim())need(...BIG);else showLate()},70)},on);
  const links=()=>[...M.querySelectorAll(isList?".pc-lib-t a":".pc-lib-res a,.pc-lib-tiles a")];
  root.addEventListener("keydown",e=>{if(e.target===I){if(e.key==="Escape"&&I.value){e.preventDefault();I.value="";clearTimeout(tm);st.q="";st.n=STEP;isList?drawRows():draw()}else if(e.key==="ArrowDown"||e.key==="Enter"){if(e.key==="Enter"&&tm){clearTimeout(tm);if(st.q!==I.value){st.q=I.value;isList?drawRows():draw()}}const a=links()[0];if(a){e.preventDefault();a.focus()}}return}
    if(e.key!=="ArrowDown"&&e.key!=="ArrowUp"||e.altKey||e.metaKey||e.ctrlKey)return;const l=links(),i=l.indexOf(e.target);if(i<0)return;e.preventDefault();if(e.key==="ArrowUp"&&!i)I.focus();else l[i+(e.key==="ArrowDown"?1:-1)]?.focus()},on);
  root.addEventListener("change",e=>{const k=e.target.dataset?.f;if(!k)return;st.f[k]=e.target.value;st.n=STEP;drawRows()},on);
  root.addEventListener("click",e=>{const t=e.target,b=t.closest("button"),a=t.closest("a");
    if(b){if(b.dataset.f){const k=b.dataset.f;st.f[k]=st.f[k]?"":"1";b.setAttribute("aria-pressed",!!st.f[k]);st.n=STEP;drawRows()}else if("clear"in b.dataset){st.f=st.f.sort?{sort:st.f.sort}:{};drawList();M.querySelector("select,button")?.focus()}else if("late"in b.dataset)need(...BIG.filter(k=>L.late[k]==="lost"));else if("ogl"in b.dataset){const t=M.querySelector(".pc-lib-ogls");t?.scrollIntoView();t?.querySelector("h3").focus({preventScroll:true})}else if("books"in b.dataset){b.disabled=true;books().then(d=>{if(d&&!gone){L.raw=d;drawSources()}else b.disabled=false})}else if("more"in b.dataset)grow();else if("allf"in b.dataset){st.allF=true;drawFound()}return}
    if(a){if(e.metaKey||e.ctrlKey||e.shiftKey)return;
      if(a.dataset.jump&&jump(a.dataset.jump)){e.preventDefault();return}
      if("q"in a.dataset){const to=a.getAttribute("href");kept.set(to,{q:st.q,f:{},n:STEP,y:0,allF:to==="#/rules"});clicked=-1e9}
      if(a.dataset.set){const[k,v]=a.dataset.set.split("=");kept.set(a.getAttribute("href"),{q:"",f:{[k]:v},n:STEP,y:0});clicked=-1e9}
      if(M.contains(a))st.from=a.getAttribute("href");return}
    const tr=t.closest(".pc-lib-t tbody tr");if(tr&&!String(getSelection()).trim())tr.querySelector("a")?.click()},on);
  addEventListener("scroll",()=>{if(location.hash===at&&root.isConnected)st.y=scrollY},{passive:true,...on});

  const y0=st.y;if(isList&&big&&L.late[type]!=="here")L.late[type]="wait";draw();
  $(".pc-lib-nav [aria-current]")?.scrollIntoView({block:"nearest",inline:"center"});scrollTo(0,0);
  if(inner&&x&&(fromLink||!y0))jump(inner);
  else if(!fromLink&&(y0||st.from)){scrollTo(0,y0);const a=st.from&&[...M.querySelectorAll("a")].find(z=>z.getAttribute("href")===st.from);a?.focus({preventScroll:true})}
  else if(fromLink&&type)M.querySelector("h2")?.focus({preventScroll:true});
  if(big)need(type);if(st.q.trim())need(...BIG);else if(!big)setTimeout(()=>{if(!gone&&L.late.items!=="lost")need("items")},400);
  return()=>{gone=true;clearTimeout(tm);io?.disconnect();ctl.abort()};
}
