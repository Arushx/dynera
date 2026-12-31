// Shared pieces for every character page: escaping, dialogs, side panel, icons and rules cards. Nothing here touches the DOM on import.
const ESC={"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"},LET={ð:"d",þ:"th",æ:"ae",ø:"o",œ:"oe",ß:"ss",ł:"l"};
export const h=s=>String(s??"").replace(/[&<>"']/g,c=>ESC[c]);
export const fold=s=>String(s??"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[ðþæøœßł]/g,c=>LET[c]).replace(/[’']/g,"").trim();
export const sign=n=>{n=Number(n)||0;return n<0?"\u2212"+Math.abs(n):"+"+n};
export const cap=s=>{s=String(s??"");return s.charAt(0).toUpperCase()+s.slice(1)};
export const plural=(n,w,ws)=>`${n} ${n===1?w:ws||w+"s"}`;

/** Adds a stylesheet once. Resolves when it is ready, so a page can wait and not flash unstyled. */
export function css(href){
  const old=[...document.querySelectorAll("link[rel=stylesheet]")].find(l=>l.getAttribute("href")===href);
  if(old)return old._ready||Promise.resolve();
  const l=document.createElement("link");l.rel="stylesheet";l.href=href;
  l._ready=new Promise(r=>{l.onload=l.onerror=()=>r();setTimeout(r,4000)});document.head.append(l);return l._ready;
}

const OK=new Set("p strong b em i u ul ol li table thead tbody tr th td h3 h4 br hr blockquote".split(" ")),SWAP={h1:"h3",h2:"h3",h5:"h4",h6:"h4",div:"p"},DROP=new Set("script style iframe object embed template svg math noscript textarea select button form input title head link meta".split(" "));
/** Keeps plain formatting and drops everything else, attributes included. For homebrew text. */
export function cleanHTML(html){
  const s=String(html??"");if(!s)return"";
  if(typeof DOMParser==="undefined")return h(s).replace(/&lt;(\/?)(p|strong|b|em|i|u|ul|ol|li|table|thead|tbody|tr|th|td|h3|h4|br|hr|blockquote)\s*\/?&gt;/gi,"<$1$2>").replace(/&amp;(#?\w+;)/g,"&$1");
  const doc=new DOMParser().parseFromString("<body>"+s,"text/html");
  const walk=n=>{let o="";for(const c of n.childNodes){
    if(c.nodeType===3){o+=h(c.data);continue}if(c.nodeType!==1)continue;
    const raw=c.localName;if(DROP.has(raw))continue;const t=SWAP[raw]||raw,inner=walk(c);
    if(!OK.has(t)){o+=inner;continue}
    if(t==="br"||t==="hr"){o+=`<${t}>`;continue}
    const n=v=>Math.min(20,Math.max(1,parseInt(c.getAttribute(v))||1)),span=t==="td"||t==="th"?["colspan","rowspan"].map(a=>n(a)>1?` ${a}="${n(a)}"`:"").join(""):"";
    o+=`<${t}${span}>${inner}</${t}>`}return o};
  const out=walk(doc.body);return/<(p|ul|ol|table|h3|h4|blockquote)\b/.test(out)?out:out.trim()?`<p>${out.trim().replace(/\n{2,}/g,"</p><p>").replace(/\n/g,"<br>")}</p>`:"";
}

const P={
  d20:'<path d="M12 2l8.7 5v10L12 22l-8.7-5V7z"/><path d="M12 7l5 8.5H7zM12 2v5M20.7 7L17 15.500M3.300 7L7 15.500M12 22l-5-6.500M12 22l5-6.500"/>',
  chart:'<path d="M4 4v16h16"/><path d="M7.500 15.500l4-5 3.500 2.500 4.500-6.500"/>',
  image:'<rect x="3" y="4.500" width="18" height="15" rx="1.500"/><circle cx="8.500" cy="9.500" r="1.700"/><path d="M3.500 17.500l5.500-5 4 3.500 3-2.500 4.500 4"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
  moon:'<path d="M20 14.500A8.500 8.500 0 1 1 9.500 4 7 7 0 0 0 20 14.500z"/>',
  heart:'<path d="M12 20.500C5 15.500 3 12 3 8.700A4.700 4.700 0 0 1 12 6.700a4.700 4.700 0 0 1 9 2c0 3.300-2 6.800-9 11.800z"/>',
  shield:'<path d="M12 2.500l8 3V12c0 5-3.500 8-8 9.500C7.500 20 4 17 4 12V5.500z"/>',
  sword:'<path d="M20.500 3.500l-1 5L9 19l-4-4L15.500 4.500zM4 13l7 7M6.500 17.500l-3 3"/>',
  wand:'<path d="M4 20L15 9M17 3v4M15 5h4M20 11v3M18.500 12.500h3M9 3v3M7.500 4.500h3"/>',
  bag:'<path d="M6 9h12l1.500 11.500h-15zM9 9V7a3 3 0 0 1 6 0v2M9 13.500h6"/>',
  star:'<path d="M12 3l2.700 5.700 6.300.8-4.600 4.300 1.200 6.200L12 17l-5.600 3 1.200-6.200L3 9.500l6.300-.8z"/>',
  book:'<path d="M12 6.500C10 5 7 4.500 3.500 4.500v14C7 18.500 10 19 12 20.500c2-1.500 5-2 8.500-2v-14C17 4.500 14 5 12 6.500zM12 6.500v14"/>',
  note:'<path d="M5 3.500h14v13l-4 4H5zM15 20.500v-4h4M8.500 8h7M8.500 12h7"/>',
  user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c.8-4.500 4-6.500 8-6.500s7.200 2 8 6.500"/>',
  users:'<circle cx="9" cy="8.500" r="3.500"/><path d="M2.500 20c.6-4 3-6 6.500-6s5.900 2 6.500 6M15.500 5.200a3.500 3.500 0 0 1 0 6.600M18 14.700c2 .8 3.200 2.500 3.500 5.300"/>',
  paw:'<path d="M12 12c-3 0-5.500 3-5.500 5.500 0 2 1.500 3 3 2.500 1.700-.6 3.300-.6 5 0 1.500.5 3-.5 3-2.500C17.500 15 15 12 12 12z"/><circle cx="5" cy="11.500" r="1.700"/><circle cx="9.200" cy="6.800" r="1.800"/><circle cx="14.800" cy="6.800" r="1.800"/><circle cx="19" cy="11.500" r="1.700"/>',
  print:'<path d="M7 8V3h10v5M7 17H4V8h16v9h-3M7 14h10v7H7z"/>',
  share:'<path d="M12 15V3M8 6.500L12 3l4 3.500M6 11H4.500v10h15V11H18"/>',
  download:'<path d="M12 3v12M8 11.500l4 3.500 4-3.500M4.500 16v5h15v-5"/>',upload:'<path d="M12 15V3M8 6.500L12 3l4 3.500M4.500 16v5h15v-5"/>',
  edit:'<path d="M4 20l1-4.500L16.500 4l3.500 3.500L8.500 19zM14 6.500l3.500 3.500"/>',
  search:'<circle cx="10.500" cy="10.500" r="6.500"/><path d="M15.500 15.500L21 21"/>',
  plus:'<path d="M12 4v16M4 12h16"/>',minus:'<path d="M4 12h16"/>',x:'<path d="M5 5l14 14M19 5L5 19"/>',check:'<path d="M4 12.500l5 5L20 6.500"/>',
  down:'<path d="M5 9l7 7 7-7"/>',right:'<path d="M9 5l7 7-7 7"/>',up:'<path d="M12 20V4M5 11l7-7 7 7"/>',back:'<path d="M15 5l-7 7 7 7"/>',
  gear:'<circle cx="12" cy="12" r="3"/><path d="M12 2.500l1 3 2.400 1 2.900-1.400 1.600 1.600-1.400 2.900 1 2.400 3 1-3 1-1 2.400 1.400 2.900-1.600 1.600-2.900-1.400-2.400 1-1 3-1-3-2.400-1-2.900 1.400-1.600-1.600 1.400-2.900-1-2.400-3-1 3-1 1-2.400L4.100 6.700l1.600-1.600 2.900 1.400 2.400-1z"/>',
  undo:'<path d="M8 4L3.500 8.500 8 13M3.500 8.500H14a6 6 0 0 1 0 12h-4"/>',
  eye:'<path d="M2.500 12C5 7.500 8 5.500 12 5.500s7 2 9.500 6.500c-2.500 4.500-5.500 6.500-9.500 6.500S5 16.500 2.500 12z"/><circle cx="12" cy="12" r="2.800"/>',
  flame:'<path d="M12 21.500c-4 0-6.500-2.700-6.500-6.300C5.500 11 10 9 10 2.500c4 2 5 5 5 7.500 1-.5 1.500-1.500 1.600-2.500 1.300 2 1.900 4.700 1.900 7.200 0 4-2.500 6.800-6.500 6.800z"/>',
  bolt:'<path d="M13.500 2.500L5 13.500h6l-1 8 8.500-11h-6z"/>',foot:'<path d="M8 3h5v9l6 3.500V20H4v-4c2.500-1 4-3 4-6z"/>',
  trash:'<path d="M4 6.500h16M9 6.500V3.500h6v3M6 6.500l1 14h10l1-14M10 10.500v6M14 10.500v6"/>',more:'<circle cx="5" cy="12" r="1.200"/><circle cx="12" cy="12" r="1.200"/><circle cx="19" cy="12" r="1.200"/>',
  skull:'<path d="M12 3c-5 0-8 3.300-8 7.500 0 2.800 1.300 4.600 3 5.500v4.500h10V16c1.700-.9 3-2.700 3-5.500C20 6.300 17 3 12 3z"/><circle cx="9" cy="11" r="1.500"/><circle cx="15" cy="11" r="1.500"/><path d="M10.500 20.500V18M13.500 20.500V18"/>',
  cloud:'<path d="M7 19a4.500 4.500 0 0 1-.6-9A6 6 0 0 1 18 9.500a4.800 4.800 0 0 1-1 9.500z"/>',device:'<rect x="6.500" y="2.500" width="11" height="19" rx="2"/><path d="M11 18.500h2"/>',link:'<path d="M10 14l4-4M8.500 11L6 13.500a3.500 3.500 0 0 0 5 5L13.500 16M10.500 8L13 5.500a3.500 3.500 0 0 1 5 5L15.500 13"/>',copy:'<path d="M8 8h12v12H8zM16 8V4H4v12h4"/>',warn:'<path d="M12 3.500l9.500 17h-19zM12 10v5M12 17.500v.5"/>'
};
/* Damage types, drawn small. */
const DM={slashing:'<path d="M4 20C6 11 12 5 20 4M9 20c2-5 6-9 11-10"/>',piercing:'<path d="M4 20L18 6M11 5l8-1-1 8"/>',bludgeoning:'<path d="M5 4h10v7H5zM10 11l8 9"/>',fire:P.flame,cold:'<path d="M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9M9.500 4.500L12 7l2.500-2.500M9.500 19.500L12 17l2.500 2.500"/>',lightning:P.bolt,thunder:'<path d="M5 9v6h3l5 4V5L8 9zM16 9c1.500 2 1.500 4 0 6M18.500 6.500c3 3.500 3 7.500 0 11"/>',acid:'<path d="M12 3c4 5.500 6 8.500 6 11.500a6 6 0 0 1-12 0C6 11.500 8 8.500 12 3zM9.500 15a2.500 2.500 0 0 0 2.500 2.500"/>',poison:P.skull,necrotic:P.moon,radiant:P.sun,force:'<path d="M12 3l3 6 6 3-6 3-3 6-3-6-6-3 6-3z"/>',psychic:P.eye};
/** The picture for a damage type, with its name for screen readers and on hover. */
export const dmgIcon=t=>{const k=String(t||"").toLowerCase();return k?DM[k]?`<svg class="pc-i pc-dt" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="${h(k)}"><title>${h(cap(k))}</title>${DM[k]}</svg>`:` <i>${h(k)}</i>`:""};
const GLASS={barbarian:"#a8472a",bard:"#a0397c",cleric:"#8a6d14",druid:"#4a7a2a",fighter:"#9a3d2e",monk:"#1b7f86",paladin:"#a06a08",ranger:"#23734a",rogue:"#55636e",sorcerer:"#b02f45",warlock:"#6d45a3",wizard:"#2c5fae"};
/** The colour a class gives to the edges of its cards. Takes a slug, or a line like "Level 6 Human Fighter 5 / Ranger 1". */
export const glassOf=t=>{const s=String(t||"").toLowerCase();let best=null,at=1e9;for(const k in GLASS){const m=new RegExp(`\\b${k}\\b`).exec(s);if(m&&m.index<at){at=m.index;best=k}}return best?GLASS[best]:"#0f6f86"};
export const icon=(name,label)=>`<svg class="pc-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" ${label?`role="img" aria-label="${h(label)}"`:'aria-hidden="true"'}>${P[name]||P.star}</svg>`;

const fill=(el,b)=>{if(b instanceof Node)el.replaceChildren(b);else el.innerHTML=b??""};
let n=0;
function dialog(kind,{title,body,wide,onClose,foot}){
  css("/css/pc.css");
  const d=document.createElement("dialog"),id="pc-t"+ ++n,from=document.activeElement;d.className=`pc-dlg pc-${kind}${wide?" pc-wide":""}`;d.setAttribute("aria-labelledby",id);
  d.innerHTML=`<div class="pc-dbox"><header class="pc-dhead"><h2 id="${id}" tabindex="-1">${h(title)}</h2><button type="button" class="pc-ib pc-dx" aria-label="Close">${icon("x")}</button></header><div class="pc-dbody"></div>${foot?`<footer class="pc-dfoot"></footer>`:""}</div>`;
  const B=d.querySelector(".pc-dbody");fill(B,body);if(foot)fill(d.querySelector(".pc-dfoot"),foot);
  let shut=false,down=null;
  const close=v=>{if(shut)return;shut=true;removeEventListener("hashchange",gone);if(d.open)d.close();const t=d.querySelector(".pc-toast");if(t)([...document.querySelectorAll("dialog[open]")].pop()||document.body).append(t);d.remove();onClose?.(v);if(from?.isConnected)from.focus({preventScroll:true})},gone=()=>close();
  d.addEventListener("cancel",e=>{if(e.target!==d)return;e.preventDefault();close()});d.addEventListener("close",e=>{if(e.target===d&&!d.open&&!d._parked)close()});
  d.addEventListener("pointerdown",e=>{down=e.target});d.addEventListener("click",e=>{if(e.target===d&&down===d||e.target.closest(".pc-dx"))close()});
  addEventListener("hashchange",gone);document.body.append(d);d.showModal();
  const first=B.querySelector("[autofocus]");(first||d.querySelector("h2")).focus({preventScroll:true});
  return{el:d,body:B,close,title:t=>{d.querySelector(".pc-dhead h2").textContent=t}};
}
/** Puts every open dialog aside so something can play over the page. Call the returned function to bring them back where they were. */
export function parkDialogs(){const L=[...document.querySelectorAll("dialog.pc-dlg[open]")].map(d=>({d,at:d.contains(document.activeElement)?document.activeElement:null,tops:[...d.querySelectorAll("*")].filter(e=>e.scrollTop||e.scrollLeft).map(e=>[e,e.scrollTop,e.scrollLeft])}));
  for(const{d}of[...L].reverse()){d._parked=true;d.close()}
  return()=>{for(const{d,at,tops}of L){if(!d.isConnected)continue;d.style.animation="none";d.showModal();d._parked=false;for(const[e,t,l]of tops){e.scrollTop=t;e.scrollLeft=l}if(at?.isConnected)at.focus({preventScroll:true})}}}
/** Centred dialog. `body` is HTML or a node. Returns {el, body, close, title(text)}. Escape, the X and a click outside all close it. */
export const modal=o=>dialog("modal",o);
/** The same thing as a side panel, or a sheet from the bottom on a phone. */
export const panel=o=>dialog("panel",o);
/** Yes or no question. Resolves true or false. */
export const ask=({title,text="",ok="Yes",no="Cancel",danger})=>new Promise(r=>{let v=false;const m=modal({title,body:text?`<p>${h(text)}</p>`:"",foot:`<button type="button" class="btn ghost" data-no>${h(no)}</button><button type="button" class="btn${danger?" pc-danger":""}" data-ok>${h(ok)}</button>`,onClose:()=>r(v)});m.el.querySelector("[data-no]").onclick=()=>m.close();const b=m.el.querySelector("[data-ok]");b.onclick=()=>{v=true;m.close()};b.focus()});

let tt;
/** Short message at the bottom. Optional button: toast("Removed",{act:"Undo",go:fn}). */
export function toast(text,{act,go,ms=4200}={}){
  css("/css/pc.css");let t=document.querySelector(".pc-toast");if(!t){t=document.createElement("div");t.className="pc-toast";t.setAttribute("role","status")}
  // An open dialog covers the page, so the message has to sit inside it to be seen.
  const host=[...document.querySelectorAll("dialog[open]")].pop()||document.body;if(t.parentNode!==host)host.append(t);
  t.innerHTML=`<span>${h(text)}</span>${act?`<button type="button" class="linkish">${h(act)}</button>`:""}`;if(act)t.querySelector("button").onclick=()=>{t.remove();go?.()};
  clearTimeout(tt);tt=setTimeout(()=>t.remove(),ms);
}

/* Rules cards */
export const ABIL={str:"Strength",dex:"Dexterity",con:"Constitution",int:"Intelligence",wis:"Wisdom",cha:"Charisma"};
const SCHOOL={abj:"Abjuration",con:"Conjuration",div:"Divination",enc:"Enchantment",evo:"Evocation",ill:"Illusion",nec:"Necromancy",trs:"Transmutation"},SIZE={tiny:"Tiny",sm:"Small",med:"Medium",lg:"Large",huge:"Huge",grg:"Gargantuan"};
const PROP={ada:"Adamantine",amm:"Ammunition",fin:"Finesse",fir:"Firearm",foc:"Focus",hvy:"Heavy",lgt:"Light",lod:"Loading",mgc:"Magical",rch:"Reach",rel:"Reload",ret:"Returning",sil:"Silvered",spc:"Special",thr:"Thrown",two:"Two-Handed",ver:"Versatile"},PER={sr:"short rest",lr:"long rest",day:"day",dawn:"day",dusk:"day",charges:"charges",round:"round",turn:"turn"};
export const schoolName=s=>SCHOOL[s]||cap(s),sizeName=s=>SIZE[s]||cap(s),propName=s=>PROP[s]||cap(s),perName=s=>PER[s]||s||"";
export const levelName=l=>l?["","1st","2nd","3rd"][l]||l+"th":"Cantrip";
export const damageText=d=>d?`${d.n?`${d.n}d${d.d}`:""}${d.bonus?(d.n?" + ":"")+d.bonus:""}${d.type?" "+[].concat(d.type).join(" or "):""}`.trim():"";
export const cost=v=>{v=Number(v)||0;return!v?"":v>=1?`${Math.round(v*100)/100} gp`.replace(/\B(?=(\d{3})+(?!\d))/g,","):v>=.1?`${Math.round(v*10)} sp`:`${Math.round(v*100)} cp`};
export const speedText=s=>typeof s==="string"?s:Object.entries(s||{}).filter(([,v])=>Number(v)).map(([k,v])=>k==="walk"?`${v} ft`:`${k} ${v} ft`).join(", ");
const facts=a=>{a=a.filter(x=>x&&x[1]!=null&&x[1]!=="");return a.length?`<dl class="pc-facts">${a.map(([k,v])=>`<div><dt>${h(k)}</dt><dd>${h(v)}</dd></div>`).join("")}</dl>`:""};
const prose=t=>t?`<div class="pc-prose">${cleanHTML(t)}</div>`:"",sub=t=>t?`<p class="pc-csub">${h(t)}</p>`:"";
const names=(refs,R)=>(refs||[]).map(r=>R?.get?.(r)?.name).filter(Boolean).join(", ");
const list=v=>Array.isArray(v)?v.map(x=>typeof x==="object"?x.name||x.text||"":x).join(", "):typeof v==="object"&&v?Object.entries(v).map(([k,x])=>x===true?cap(k):`${cap(k)} ${typeof x==="number"&&/^(str|dex|con|int|wis|cha|[a-z]{3})$/.test(k)?sign(x):x}`).join(", "):v??"";
/** What an item is, in a few words. */
export function itemKind(i,R){
  const S={simpleM:"Simple melee weapon",simpleR:"Simple ranged weapon",martialM:"Martial melee weapon",martialR:"Martial ranged weapon",natural:"Natural weapon",improv:"Improvised weapon"};
  if(i.kind==="weapon")return S[i.sub]||"Weapon";if(i.kind==="armor")return i.armor?.type?cap(i.armor.type)+" armor":"Armor";return({shield:"Shield",gear:"Adventuring gear",tool:"Tool",consumable:"Consumable",container:"Container",magic:"Magic item",ammo:"Ammunition"})[i.kind]||cap(i.kind);
}
const C={
  spell(e,R){return sub(`${e.level?`${levelName(e.level)}-level ${schoolName(e.school)}`:`${schoolName(e.school)} cantrip`}${e.ritual?", ritual":""}${e.conc?", concentration":""}`)+facts([["Casting time",e.time],["Range",e.range],["Area",e.area&&typeof e.area==="object"?`${e.area.size||e.area.value||""} ft ${e.area.type||e.area.shape||""}`.trim():e.area],["Components",[e.v&&"V",e.s&&"S",e.m&&`M (${e.m})`].filter(Boolean).join(", ")],["Duration",e.dur],["Classes",(e.classes||[]).map(cap).join(", ")]])+prose(e.desc)},
  item(e,R){const a=e.armor,m=e.mastery&&R?.misc?.masteries?.[e.mastery];
    return sub([itemKind(e,R),e.rarity&&cap(e.rarity),e.attune&&"needs attunement"].filter(Boolean).join(", "))+facts([["Damage",damageText(e.dmg)],["Two hands",e.vers&&`${e.vers.n||1}d${e.vers.d}`],["Range",e.range?.near?`${e.range.near}${e.range.far?"/"+e.range.far:""} ft`:e.range?.reach?`Reach ${e.range.reach} ft`:""],["Armor class",a&&(a.type==="shield"?`+${a.ac}`:`${a.ac}${a.dex===0?"":a.dex===2?" + Dex (max 2)":" + Dex"}`)],["Magic bonus",(e.magic||a?.magic)&&sign(e.magic||a.magic)],["Strength needed",a?.str||""],["Stealth",a?.stealthDis&&"Disadvantage"],["Properties",(e.props||[]).filter(p=>p!=="mgc").map(p=>R?.misc?.props?.[p]?.name||(typeof R?.misc?.props?.[p]==="string"?R.misc.props[p]:propName(p))).join(", ")],["Mastery",e.mastery&&(m?.name||cap(e.mastery))],["Uses",e.uses?.max&&`${e.uses.max}${e.uses.per?` per ${perName(e.uses.per)}`:""}`],["Weight",e.weight&&`${e.weight} lb`],["Cost",cost(e.cost)]])+prose(e.desc)+(e.pack?.length?`<h4>Inside</h4><ul>${e.pack.map(p=>`<li>${h(R?.get?.(p.ref)?.name||p.name||"Item")}${p.qty>1?` × ${p.qty}`:""}</li>`).join("")}</ul>`:"")+(m?`<div class="pc-prose pc-mastery"><p><strong>${h(m.name)}.</strong></p>${cleanHTML(m.desc)}</div>`:"")},
  feature(e,R){const of=typeof e.of==="string"?e.of:"";return sub([cap(of.replace(/-/g," ")),e.kind&&cap(e.kind.replace(/-/g," ")),e.level&&`Level ${e.level}`].filter(Boolean).join(", "))+prose(e.desc)},
  feat(e){const K={origin:"Origin feat",general:"General feat",fightingStyle:"Fighting style",epicBoon:"Epic boon"};return sub([K[e.cat]||"Feat",e.repeat&&"can be taken more than once"].filter(Boolean).join(", "))+facts([["Needs",[e.level>1&&`Level ${e.level}`,e.prereq].filter(Boolean).join(", ")]])+prose(e.desc)},
  species(e,R){return facts([["Size",[].concat(e.size||[]).map(sizeName).join(" or ")],["Speed",speedText(e.speed)],["Darkvision",e.darkvision&&`${e.darkvision} ft`]])+prose(e.desc)},
  background(e,R){return facts([["Abilities",(e.abilities||[]).map(a=>ABIL[a]||a).join(", ")],["Feat",names([e.feat],R)],["Skills",(e.skills||[]).map(s=>R?.misc?.skills?.[s]?.name||s).join(", ")],["Tools",(e.tools||[]).join(", ")]])+prose(e.desc)},
  class(e,R){const A={lgt:"light",med:"medium",hvy:"heavy",shl:"shields"},W={sim:"simple",mar:"martial"};return facts([["Hit die",e.hd&&"d"+e.hd],["Main ability",(e.primary||[]).map(a=>ABIL[a]||a).join(" or ")],["Saves",(e.saves||[]).map(a=>ABIL[a]||a).join(", ")],["Armor",(e.armor||[]).map(a=>A[a]||a).join(", ")||"None"],["Weapons",(e.weapons||[]).map(a=>W[a]||a).join(", ")]])+prose(e.desc)},
  subclass(e){return sub(cap(e.cls)+" subclass")+prose(e.desc)},
  condition(e){return prose(e.desc)},
  creature(e){const sec=(t,a)=>a?.length?`<h4>${t}</h4>${a.map(x=>`<div class="pc-prose"><p><strong>${h(x.name)}.</strong></p>${cleanHTML(x.desc)}</div>`).join("")}`:"",ab=v=>typeof v==="object"?v?.value??v?.score:v;
    return sub(`${sizeName(e.size)} ${cap(typeof e.type==="object"?e.type?.value:e.type)}, CR ${({.125:"1/8",.25:"1/4",.5:"1/2"})[e.cr]||e.cr}`)+facts([["Armor class",e.ac],["Hit points",`${e.hp}${e.hpf?` (${e.hpf})`:""}`],["Speed",speedText(e.speed)]])+`<div class="pc-cab">${Object.keys(ABIL).map(k=>{const v=ab(e.abilities?.[k])??10;return`<div><b>${k}</b><span>${v}</span><small>${sign(Math.floor((v-10)/2))}</small></div>`}).join("")}</div>`+facts([["Saves",list(e.saves)],["Skills",list(e.skills)],["Senses",list(e.senses)],["Languages",list(e.languages)]])+sec("Traits",e.traits)+sec("Actions",e.actions)+sec("Bonus actions",e.bonus)+sec("Reactions",e.reactions)+sec("Legendary actions",e.legendary)}
};
const ONE={spells:"spell",items:"item",features:"feature",feats:"feat",classes:"class",subclasses:"subclass",backgrounds:"background",conditions:"condition",creatures:"creature",mastery:"condition",action:"condition",text:"condition"};
/** HTML for the details of any rules or homebrew entry. The name is not included: put it in the dialog title. */
export function card(entry,type,R){if(!entry)return"";const f=C[ONE[type]||type]||C.condition,own=String(entry.id||"").startsWith("hb-")?`<p class="pc-own">Homebrew</p>`:"";return`<div class="pc-card">${own}${f(entry,R)}</div>`}
/** Opens the side panel for one entry. `more` is extra HTML shown above the text. */
export const show=(entry,type,R,more="")=>panel({title:entry?.name||"Details",body:more+card(entry,type,R)});
