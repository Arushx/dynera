// Moves characters between this site and Foundry VTT (dnd5e system 6, Foundry 14), and reads our own files back.
// toActor builds the whole actor the way Foundry stores it: every item embedded, and each advancement told what was
// already chosen, so Foundry doesn't ask or grant anything twice. No DOM apart from the small download helper.
import * as E from "./engine.js";
import {book,bookOf,books,whole} from "./books.js";

export const CORE="14.367",SYS="6.1.2";
const PACKS=["classes24","origins24","feats24","spells24","equipment24"],AB=["str","dex","con","int","wis","cha"],COIN=["pp","gp","ep","sp","cp"];
const MAXFILE=6e6,MAXTEXT=30000;
const copy=v=>v===undefined?v:JSON.parse(JSON.stringify(v)),arr=v=>Array.isArray(v)?v:v==null?[]:typeof v==="object"?Object.values(v):[v],obj=v=>v&&typeof v==="object"&&!Array.isArray(v)?v:{},uniq=a=>[...new Set(a)];
const int=(v,d=0,lo=-1e9,hi=1e9)=>{v=v===null||v===""?NaN:Math.round(Number(v));return Number.isFinite(v)?Math.min(hi,Math.max(lo,v)):d},numb=(v,d=0,lo=0,hi=1e9)=>{v=Number(v);return Number.isFinite(v)?Math.min(hi,Math.max(lo,v)):d},text=(v,n=300)=>typeof v==="string"||typeof v==="number"?String(v).slice(0,n):"";
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"})[c]);
export const slugOf=s=>String(s??"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f'’]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,60);
const AZ="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
/** A 16 letter id that is always the same for the same text. Foundry ids are kept as they are. */
export function fid(s){s=String(s);if(/^[A-Za-z0-9]{16}$/.test(s))return s;let o="",a=0x811c9dc5,b=0x1b873593;for(let i=0;i<s.length;i++){a=Math.imul(a^s.charCodeAt(i),0x01000193);b=Math.imul(b^s.charCodeAt(i),0x5bd1e995);b^=b>>>13}for(let i=0;i<16;i++){a=Math.imul(a^(b>>>7)^i,0x01000193)>>>0;b=Math.imul(b^(a>>>11),0x5bd1e995)>>>0;o+=AZ[((a^b)>>>5)%62]}return o}
const uuidOf=(id,pack)=>pack?`Compendium.dnd5e.${pack}.Item.${id}`:`Item.${fid(id)}`;
const stats=src=>({coreVersion:CORE,systemId:"dnd5e",systemVersion:SYS,createdTime:null,modifiedTime:null,lastModifiedBy:null,compendiumSource:src||null,duplicateSource:null,exportSource:null});
const LANG={standard:"common draconic dwarvish elvish giant gnomish goblin halfling orc sign".split(" "),exotic:"aarakocra abyssal cant celestial deep druidic gith gnoll infernal primordial sylvan undercommon".split(" "),primordial:["aquan","auran","ignan","terran"]};
const DTYPE=new Set("acid bludgeoning cold fire force lightning necrotic piercing poison psychic radiant slashing thunder healing temphp".split(" "));
const last=k=>String(k).split(":").pop();

/** The original compendium entries, only fetched when someone exports. */
let rawP;export const loadRaw=(get=async p=>{const r=await fetch(p);if(!r.ok)throw Error("The Foundry data could not be loaded. Check your connection.");return r.json()})=>rawP??=Promise.all(PACKS.map(p=>get(`/rules/raw/${p}.json`))).then(a=>Object.fromEntries(PACKS.map((p,i)=>[p,a[i]]))).catch(e=>{rawP=null;throw e});

/* ---------- homebrew -> Foundry items ---------- */
/** "2d6+3" -> Foundry's damage parts. Anything unusual is kept as a written formula. */
function damage(d){
  const f=String(d?.f??"").trim().replace(/\s+/g," ").slice(0,200),m=f.match(/^(\d+)d(\d+)(?:\s*([+-])\s*(.+))?$/i),types=uniq(arr(d?.types??d?.type).filter(t=>DTYPE.has(t))),plain=!m&&/^[^d]*$/i.test(f.replace(/@[\w.-]+/g,""));
  const o={number:null,denomination:null,bonus:"",types,custom:{enabled:false,formula:""},scaling:{mode:"",number:null,formula:""}};
  if(m){o.number=+m[1];o.denomination=+m[2];if(m[4])o.bonus=(m[3]==="-"?"-":"")+m[4].trim()}else if(plain)o.bonus=f;else o.custom={enabled:true,formula:f};
  if(d?.up?.f){const u=String(d.up.f).trim(),n=u.match(/^(\d+)d(\d+)$/i);o.scaling=n&&(!m||+n[2]===+m[2])?{mode:d.up.every===2?"half":"whole",number:+n[1],formula:""}:{mode:d.up.every===2?"half":"whole",number:null,formula:u.slice(0,100)}}
  return o;
}
const usesOut=u=>{const max=u?.max==null?"":String(u.max).slice(0,100);if(!max)return{max:"",spent:0,recovery:[]};const per=u.per==="charges"?"dawn":u.per;return{max,spent:0,recovery:per?[u.recover?{period:per,type:"formula",formula:String(u.recover).slice(0,100)}:{period:per,type:"recoverAll"}]:[]}};
const TIME=new Set("action bonus reaction minute hour day special legendary encounter turnStart turnEnd longRest shortRest".split(" "));
function activity(a,i,{key,weapon,spell,limited,refUuid,effects=[]}={}){
  const type=(["attack","save","damage","heal","utility","check"].includes(a.type)||a.type==="cast"&&a.spell)?a.type:"utility",id=fid(key+":act:"+(a.id||i)),parts=arr(a.dmg).filter(d=>d?.f).map(damage),ab=AB.includes(a.ability)?a.ability:"";
  const o={_id:id,type,name:text(a.name,120),sort:i*1e5,activation:{type:TIME.has(a.time)?a.time:"action",value:null,condition:"",override:false},
    consumption:{scaling:{allowed:false,max:""},spellSlot:true,targets:limited&&a.use!==0?[{type:"itemUses",target:"",value:String(int(a.use,1,1,99)),scaling:{mode:"",formula:""}}]:[]},
    description:{chatFlavor:""},duration:{units:"inst",concentration:false,override:false},range:{units:"self",override:false},target:{template:{contiguous:false,units:"ft"},affects:{choice:false},prompt:true,override:false},uses:{spent:0,recovery:[],max:""},
    effects:effects.map(e=>({_id:e,level:{min:null,max:null},...(type==="save"?{onSave:false}:{})}))};
  if(type==="attack"){const k=a.kind||(spell?"rspell":"melee"),sp=spell||/spell/.test(k)||a.ability==="spell";
    o.attack={ability:sp&&!ab?(spell?"":"spellcasting"):ab,bonus:a.bonus?String(a.bonus).slice(0,60):"",critical:{threshold:null},flat:false,type:{value:/^m/.test(k)?"melee":"ranged",classification:sp?"spell":"weapon"}};o.damage={critical:{bonus:""},includeBase:!!weapon,parts}}
  else if(type==="save"){const d=obj(a.dc),calc=d.calc==="flat"||d.calc==="formula"?"":AB.includes(d.calc)?d.calc:"spellcasting";
    o.save={ability:arr(d.ability).filter(x=>AB.includes(x)),bonus:"",dc:{calculation:calc,formula:calc?"":d.calc==="formula"?String(d.f||"10").slice(0,100):String(int(d.flat,10,1,40))},visible:true};o.damage={onSave:a.half?"half":"none",parts}}
  else if(type==="damage")o.damage={critical:{allow:false,bonus:""},parts};
  else if(type==="heal")o.healing=parts[0]?{...parts[0],types:parts[0].types.includes("temphp")?["temphp"]:["healing"]}:damage({f:"1d4",types:["healing"]});
  else if(type==="check")o.check={ability:ab,associated:arr(a.skills).map(String).slice(0,20),bonus:"",dc:{calculation:"",formula:a.dc?.flat?String(a.dc.flat):""},visible:true};
  else if(type==="cast"){o.spell={uuid:refUuid?.(a.spell)||null,level:a.level?int(a.level,0,0,9):null,ability:"",challenge:{attack:"",save:a.dcFlat?String(a.dcFlat):"",override:!!a.dcFlat},properties:["vocal","somatic","material"],spellbook:true};delete o.effects}
  else o.roll={formula:a.roll?String(a.roll).slice(0,200):arr(a.dmg)[0]?.f?String(a.dmg[0].f).slice(0,200):"",name:"",prompt:false,visible:false};
  return o;
}
const activities=(list,o)=>Object.fromEntries(arr(list).map((a,i)=>activity(obj(a),i,o)).map(a=>[a._id,a]));
const CH=new Set(["dnd5e.advantage","dnd5e.bonus","dnd5e.maximum","dnd5e.minimum","add","subtract","override","upgrade","downgrade","multiply","custom"]);
/** The full Foundry key for one of ours ("ac" -> "system.attributes.ac.bonus"). */
export const fullKey=k=>{k=String(k||"").trim().slice(0,120);if(/^(system|flags|activities|name|img|token)\b/.test(k))return k;k=E.fxKey(k);return k.startsWith("flags.")?k.replace("flags.","flags.dnd5e."):"system."+k};
/** Bonuses become active effects, one always on and one for each thing the player switches on. */
function effects(fx,{key,name,img,magic}){
  const sort=arr(fx).filter(f=>f?.key),w=uniq(sort.filter(f=>f.off).map(f=>f.when||"")),g=[sort.filter(f=>!f.off),...w.map(x=>sort.filter(f=>f.off&&(f.when||"")===x))].filter(a=>a.length);
  return g.map((a,i)=>({_id:fid(key+":fx:"+i),name:text(a[0].when,80)||name,img:img||"icons/svg/aura.svg",type:"base",system:{changes:a.map((f,j)=>({_id:fid(`${key}:ch:${i}:${j}`),key:fullKey(f.key),type:CH.has(f.mode)?f.mode:"add",value:typeof f.value==="boolean"?String(f.value):f.value??"",phase:"initial",priority:null})),magical:!!magic},
    disabled:!!a[0].off,transfer:true,duration:{value:null,units:"seconds",expiry:null,expired:false},description:a[0].when?`<p>${esc(a[0].when)}</p>`:"",origin:null,tint:"#ffffff",statuses:[],sort:0,flags:{},start:null,showIcon:1,folder:null}));
}
const poolKey=k=>{const p=String(k).split(":");return p[0]==="languages"&&p.length===2?p[1]==="*"?["languages:standard:*","languages:exotic:*"]:[langKey(p[1])]:[k]};
const langKey=l=>LANG.standard.includes(l)?`languages:standard:${l}`:LANG.primordial.includes(l)?`languages:exotic:primordial:${l}`:LANG.exotic.includes(l)?`languages:exotic:${l}`:`languages:${l}`;
/** Our own ADV rows -> Foundry advancements. Choices that run over many levels become one ItemChoice. */
function advOut(list,{key,refUuid,R}){
  const out={},put=a=>out[a._id]={flags:{},hint:"",name:"",value:{},...a},multi=new Map;
  for(const a of arr(list)){const _id=fid(key+":adv:"+a.id),b={_id,level:int(a.level,0,0,20),name:text(a.title,120),hint:a.hint?`<p>${esc(text(a.hint,600))}</p>`:"",...(a.only?{classRestriction:a.only==="secondary"?"secondary":"primary"}:{})};
    if(a.type==="hp"){const{level,...x}=b;put({...x,type:"HitPoints",configuration:{}})}
    else if(a.type==="grant")put({...b,type:"ItemGrant",configuration:{items:arr(a.refs).map(r=>refUuid(typeof r==="string"?r:r.ref)).filter(Boolean).map(uuid=>({uuid,optional:false,sort:0})),optional:false,spell:a.spell?spellCfg(a.spell):null,sorting:"m"}});
    else if(a.type==="choice"){const k=a.group||a.title||a.id,had=multi.get(k);if(had){had.configuration.choices[b.level]={count:int(a.count,1,0,20),replacement:!!a.replace};continue}
      const from=Array.isArray(a.from)?a.from:[],flt=obj(a.filter||(Array.isArray(a.from)?null:a.from)),{level,...x}=b;const sp=flt.kind==="spell"||flt.spellLevel!=null||arr(flt.list).length>0,ft=flt.featCat;
      multi.set(k,put({...x,type:"ItemChoice",configuration:{allowDrops:true,choices:{[level]:{count:int(a.count,1,0,20),replacement:!!a.replace}},pool:from.map(r=>refUuid(r)).filter(Boolean).map(uuid=>({uuid,sort:0})),restriction:sp?{level:flt.spellLevel==null?"":String(flt.spellLevel),list:arr(flt.list).length?arr(flt.list).map(l=>`class:${l}`):[],school:arr(flt.school),subtype:"",type:""}:ft?{type:"feat",subtype:ft,level:"",list:[],school:[]}:{type:"",subtype:"",level:"",list:[],school:[]},sorting:"a",spell:a.spell?spellCfg(a.spell):null,type:sp||from.some(r=>R.get?.(r)?.school)?"spell":"feat"},value:{added:{},replaced:{}}}))}
    else if(a.type==="trait")put({...b,type:"Trait",configuration:{mode:a.mode||"default",allowReplacements:false,grants:arr(a.fixed).flatMap(poolKey),choices:arr(a.pick).map(p=>({count:int(p.count,1,1,20),pool:uniq(arr(p.from).flatMap(poolKey))}))}});
    else if(a.type==="asi")put({...b,type:"AbilityScoreImprovement",configuration:{points:int(a.points,2,0,20),cap:int(a.cap,2,1,20),max:a.max?int(a.max,20,1,30):null,fixed:Object.fromEntries(AB.map(k=>[k,int(a.fixed?.[k],0)])),locked:arr(a.locked).filter(k=>AB.includes(k)),recommendation:null},value:{type:"asi"}});
    else if(a.type==="scale"){const{level,...x}=b,k=["number","cr","dice","distance"].includes(a.kind)?a.kind:"string";put({...x,type:"ScaleValue",configuration:{identifier:slugOf(a.slug||a.title),type:k,distance:{units:k==="distance"?"ft":""},scale:Object.fromEntries(Object.entries(obj(a.values)).map(([l,v])=>{const m=String(v).match(/^(\d*)d(\d+)/);return[l,k==="dice"?{number:m?.[1]?+m[1]:null,faces:m?+m[2]:6}:k==="string"?{value:String(v)}:{value:Number(v)||0}]}))}})}
    else if(a.type==="size")put({...b,type:"Size",configuration:{sizes:arr(a.from).length?arr(a.from):["med"]}});
    else if(a.type==="subclass")put({...b,type:"Subclass",configuration:{}});
  }
  return out;
}
const spellCfg=s=>({ability:arr(s.ability).filter(x=>AB.includes(x)),method:s.method||"spell",prepared:s.prepared??2,uses:{max:s.uses?.max?String(s.uses.max):"",per:s.uses?.per||"",requireSlot:!!(s.slot||s.uses?.requireSlot)}});
const describe=e=>({value:text(e.desc,MAXTEXT),chat:""}),source=e=>{const b=bookOf(e);return{custom:b?book(b)?.name||b:"Homebrew",rules:"2024",revision:1,license:b?book(b)?.licence||"":"",book:"",page:""}};
const RAR={common:"common",uncommon:"uncommon",rare:"rare",veryrare:"veryRare",legendary:"legendary",artifact:"artifact"},rarity=r=>{const k=RAR[String(r||"").toLowerCase().replace(/[^a-z]/g,"")];return k?[k]:[]};
const price=v=>{v=numb(v);return v&&v<1?v*10%1===0||v>=.1?{value:Math.round(v*10),denomination:"sp"}:{value:Math.round(v*100),denomination:"cp"}:{value:v,denomination:"gp"}};
const ICON={weapon:"icons/svg/sword.svg",armor:"icons/svg/shield.svg",shield:"icons/svg/shield.svg",spell:"icons/svg/daze.svg",feat:"icons/svg/upgrade.svg",item:"icons/svg/item-bag.svg"};
const WPROP=new Set("ada amm fin fir foc hvy lgt lod mgc rch rel ret sil spc thr two ver".split(" "));
const itemType=e=>({weapon:"weapon",armor:"equipment",shield:"equipment",magic:e.dmg?"weapon":"equipment",tool:"tool",consumable:"consumable",ammo:"consumable",container:"container"})[e.kind]||"loot";

const BUILD={
  item(e,{R,refUuid}){
    const key=e.id||e.name,type=itemType(e),mg=int(e.magic??e.armor?.magic,0,0,10),img=ICON[e.kind]||ICON.item,fx=effects(e.fx,{key,name:e.name,img,magic:true});
    const s={description:describe(e),source:source(e),identifier:slugOf(e.slug||e.name),identified:true,unidentified:{name:"",description:""},container:null,quantity:1,weight:{value:numb(e.weight),units:"lb"},price:price(e.cost),rarities:rarity(e.rarity)};
    if(type!=="loot")Object.assign(s,type==="container"?{}:{activities:{},uses:usesOut(e.uses)},{attunement:e.attune?"required":"",attuned:false,equipped:false});
    const mgc=mg||e.rarity||e.attune||e.kind==="magic"?["mgc"]:[];
    if(type==="weapon"){const r=obj(e.range),far=!!r.near,acts=arr(e.act),d=obj(e.dmg);
      const part=(n,f,b,t)=>({number:int(n,1,0,50)||null,denomination:int(f,0,0,100)||null,bonus:b?String(b):"",types:arr(t).filter(x=>DTYPE.has(x)),custom:{enabled:false,formula:""},scaling:{mode:"",number:null,formula:""}});
      Object.assign(s,{type:{value:/^(simple|martial)[MR]$|^natural$|^improv$|^siege$/.test(e.sub)?e.sub:far&&!(e.props||[]).includes("thr")?"simpleR":"simpleM",baseItem:text(e.base,40)},damage:{base:part(d.n??1,d.d??4,d.bonus,d.type),versatile:e.vers?part(e.vers.n??1,e.vers.d,"",[]):part(0,0,"",[])},magicalBonus:mg?String(mg):"",mastery:text(e.mastery,30),properties:uniq([...arr(e.props).filter(p=>WPROP.has(p)),...mgc]),proficient:null,range:{value:far?numb(r.near):null,long:r.far?numb(r.far):null,reach:r.reach&&r.reach!==5?numb(r.reach):null,units:"ft"},ammunition:{},armor:{value:null}});
      s.activities=activities(acts.some(a=>a.type==="attack")?acts:[{id:"hit",type:"attack",kind:/R$/.test(s.type.value)?"ranged":"melee",use:0},...acts],{key,refUuid,weapon:true,limited:!!e.uses?.max})}
    else if(type==="equipment"){const a=e.armor;Object.assign(s,{type:{value:a?({light:"light",medium:"medium",heavy:"heavy",shield:"shield"})[a.type]||"light":"wondrous",baseItem:a?text(e.base,40):""},armor:{value:a?int(a.ac,10,0,40):null,magicalBonus:mg&&a?String(mg):"",dex:a?a.type==="heavy"?0:a.dex??(a.type==="medium"?2:null):null},strength:a?.str?int(a.str):null,proficient:null,properties:uniq([...mgc,...(a?.stealthDis?["stealthDisadvantage"]:[])])});s.activities=activities(e.act,{key,refUuid,limited:!!e.uses?.max})}
    else if(type==="tool"){Object.assign(s,{type:{value:text(e.sub,20),baseItem:text(e.base,40)},ability:"",bonus:"",chatFlavor:"",proficient:null,properties:mgc});s.activities=activities(arr(e.act).length?e.act:[{id:"use",type:"check"}],{key,refUuid,limited:!!e.uses?.max})}
    else if(type==="consumable"){const am=e.kind==="ammo";Object.assign(s,{type:{value:am?"ammo":["potion","poison","food","scroll","rod","wand","trinket"].includes(e.sub)?e.sub:"trinket",subtype:""},magicalBonus:mg?String(mg):"",damage:{base:damage({}),replace:false},properties:mgc});s.uses={...s.uses,autoDestroy:!am};s.activities=activities(e.act,{key,refUuid,limited:!!e.uses?.max})}
    else if(type==="container"){Object.assign(s,{capacity:{count:null,volume:{value:null,units:"cubicFoot"},weight:{value:numb(e.capacity)||null,units:"lb"}},currency:Object.fromEntries(COIN.map(c=>[c,0])),properties:mgc})}
    else Object.assign(s,{type:{value:"gear",subtype:""},properties:mgc});
    return{name:e.name,type,img,system:s,effects:fx};
  },
  spell(e){
    const key=e.id||e.name,m=String(e.range||"").match(/(\d+)\s*(feet|foot|ft|mile)/i),low=String(e.range||"").toLowerCase(),t=["action","bonus","reaction","minute","hour"].includes(e.timeType)?e.timeType:"action",n=String(e.time||"").match(/\d+/);
    const dm=String(e.dur||"").match(/(\d+)\s*(round|turn|minute|hour|day)/i),area=typeof e.area==="object"&&e.area?e.area:null,shape=String(area?.type||area?.shape||"").toLowerCase(),fx=effects(e.fx,{key,name:e.name,img:ICON.spell,magic:true}).map(x=>({...x,transfer:false}));
    const acts=arr(e.act).length?e.act:[{id:"cast",type:"utility"}];
    return{name:e.name,type:"spell",img:ICON.spell,effects:fx,system:{description:describe(e),source:source(e),identifier:slugOf(e.slug||e.name),level:int(e.level,0,0,9),school:["abj","con","div","enc","evo","ill","nec","trs"].includes(e.school)?e.school:"evo",ability:"",method:"spell",prepared:0,sourceItem:"",
      activation:{type:t,value:/minute|hour/.test(t)?int(n?.[0],1,1,1000):null,condition:""},duration:dm?{value:dm[1],units:dm[2].toLowerCase()}:/until|perm/i.test(e.dur||"")?{value:"",units:"perm"}:{value:"",units:"inst"},
      range:m?{value:m[1],units:/mile/i.test(m[2])?"mi":"ft",special:""}:{value:"",units:/touch/.test(low)?"touch":/self/.test(low)||!low?"self":/sight|special|unlimited/.test(low)?"spec":"self",special:/sight|special/.test(low)?text(e.range,80):""},
      target:{template:{count:"",contiguous:false,stationary:false,type:["cone","cube","cylinder","line","radius","sphere","square","circle"].includes(shape)?shape:"",size:area?.size||area?.value?String(area.size||area.value):"",width:shape==="line"?String(area.width||5):"",height:"",units:"ft"},affects:{count:"",type:area?"":"creature",choice:false,special:""}},
      materials:{value:text(e.m,300),consumed:!!e.consumed,cost:int(e.cost,0,0),supply:0},properties:[e.v&&"vocal",e.s&&"somatic",e.m&&"material",e.conc&&"concentration",e.ritual&&"ritual"].filter(Boolean),uses:usesOut(null),
      activities:activities(acts.map((a,i)=>({...a,time:"action"})),{key,spell:true,effects:fx.map(x=>x._id)})}};
  },
  feature(e,o){return BUILD.feat(e,o,"class")},
  feat(e,{refUuid,R},kind){
    const key=e.id||e.name,isFeat=!kind&&!e.src,sub={invocation:"eldritchInvocation",metamagic:"metamagic",maneuver:"maneuver","fighting-style":"fightingStyle"}[e.kind]||"",img=ICON.feat;
    return{name:e.name,type:"feat",img,effects:effects(e.fx,{key,name:e.name,img}),system:{description:describe(e),source:source(e),identifier:slugOf(e.slug||e.name),type:isFeat||e.src==="feat"?{value:"feat",subtype:["origin","general","fightingStyle","epicBoon"].includes(e.cat)?e.cat:"general"}:{value:({species:"race",background:"background"})[e.src]||"class",subtype:sub},
      requirements:text(e.prereq,200),prerequisites:{items:[],level:int(e.level,0,0,20)||null,repeatable:!!e.repeat},properties:[],uses:usesOut(e.uses),enchant:{max:"",period:""},advancement:advOut(e.adv,{key,refUuid,R}),activities:activities(e.rider?.f?[...arr(e.act),{id:"rider",type:"damage",time:"special",name:e.rider.when||"Extra damage",dmg:[{f:e.rider.f,types:e.rider.type?[e.rider.type]:[]}],use:e.rider.uses?1:0}]:e.act,{key,refUuid,limited:!!e.uses?.max})}};
  },
  species(e,{refUuid,R}){const key=e.id||e.name,sp=typeof e.speed==="number"?{walk:e.speed}:obj(e.speed),adv=advOut(e.adv,{key,refUuid,R});
    if(!Object.values(adv).some(a=>a.type==="Size")){const _id=fid(key+":adv:size");adv[_id]={_id,type:"Size",level:0,name:"",hint:"",flags:{},value:{},configuration:{sizes:arr(e.size).length?arr(e.size):["med"]}}}
    return{name:e.name,type:"race",img:"icons/svg/mystery-man.svg",effects:[],system:{description:describe(e),source:source(e),identifier:slugOf(e.slug||e.name),advancement:adv,movement:{speeds:Object.fromEntries(["walk","fly","swim","climb","burrow"].filter(k=>Number(sp[k])).map(k=>[k,String(int(sp[k],0,0,500))])),units:null,hover:!!sp.hover,ignoredDifficultTerrain:[]},senses:{ranges:{darkvision:int(e.darkvision,0,0,1000)||null,blindsight:null,tremorsense:null,truesight:null},units:null,special:""},type:{value:text(e.kind,20)||"humanoid",subtype:e.name,custom:""}}}},
  background(e,{refUuid,R}){const key=e.id||e.name;let list=arr(e.adv);
    // A background made in the editor only lists its abilities, skills, tools and feat; Foundry wants them as advancements.
    if(!list.some(a=>a.type==="asi"))list=[...list,{id:"asi",level:0,type:"asi",points:3,cap:2,locked:AB.filter(a=>arr(e.abilities).length&&!e.abilities.includes(a)),title:"Background Ability Score Improvement"}];
    if(!list.some(a=>a.type==="trait"))list=[...list,{id:"prof",level:0,type:"trait",fixed:[...arr(e.skills).map(s=>s.includes(":")?s:"skills:"+s),...arr(e.tools).filter(t=>/^[a-z:]+$/.test(t)).map(t=>t.startsWith("tool:")?t:"tool:"+t)],title:"Background Proficiencies"}];
    if(e.feat&&!list.some(a=>a.type==="grant"))list=[...list,{id:"feat",level:0,type:"grant",refs:[e.feat],title:"Background Feat"}];
    return{name:e.name,type:"background",img:"icons/svg/book.svg",effects:[],system:{description:describe(e),source:source(e),identifier:slugOf(e.slug||e.name),advancement:advOut(list,{key,refUuid,R}),startingEquipment:[],wealth:""}}},
  class(e,{refUuid,R}){const key=e.id||e.name;let list=arr(e.adv);const need=(t,a)=>{if(!list.some(t))list=[...list,a]};
    need(a=>a.type==="hp",{id:"hp",type:"hp"});need(a=>a.type==="subclass",{id:"sub",level:e.subLevel||3,type:"subclass"});
    need(a=>a.type==="trait"&&arr(a.fixed).some(x=>/^saves/.test(x)),{id:"saves",level:1,type:"trait",only:"primary",fixed:arr(e.saves).map(s=>"saves:"+s),title:"Saving Throw Proficiencies"});
    need(a=>a.type==="trait"&&arr(a.fixed).some(x=>/^(armor|weapon)/.test(x)),{id:"gear",level:1,type:"trait",only:"primary",fixed:[...arr(e.armor).map(x=>"armor:"+x),...arr(e.weapons).map(x=>"weapon:"+x)],title:"Armor and Weapon Training"});
    return{name:e.name,type:"class",img:"icons/svg/statue.svg",effects:[],system:{description:describe(e),source:source(e),identifier:slugOf(e.slug||e.name),levels:1,hd:{denomination:"d"+int(e.hd,8,4,20),spent:0,additional:""},primaryAbility:{value:arr(e.primary).filter(a=>AB.includes(a)),all:false},properties:[],startingEquipment:[],wealth:"",spellcasting:{progression:e.caster||"none",ability:e.ability||"",preparation:{formula:e.prepared?String(e.prepared):""}},advancement:advOut(list,{key,refUuid,R})}}},
  subclass(e,{refUuid,R}){const key=e.id||e.name;return{name:e.name,type:"subclass",img:"icons/svg/statue.svg",effects:[],system:{description:describe(e),source:source(e),identifier:slugOf(e.slug||e.name),classIdentifier:slugOf(e.cls),spellcasting:{progression:e.caster||"none",ability:e.ability||"",preparation:{formula:e.prepared?String(e.prepared):""}},advancement:advOut(e.adv,{key,refUuid,R})}}}
};
const KIND={features:"feature",feats:"feat",species:"species",backgrounds:"background",classes:"class",subclasses:"subclass",spells:"spell",items:"item"};
const kindOf=(e,R)=>{for(const k in KIND)if(arr(R[k]).includes(e)||arr(R[k]).some(x=>x.id===e.id))return KIND[k];return"dmg"in e||"kind"in e&&"weight"in e?"item":"feature"};
const packOf=(id,raw)=>PACKS.find(p=>raw[p]?.[id]);
/** One homebrew entry as a Foundry item file. */
export function toItem(e,type,R,raw={}){const refUuid=r=>R.get?.(r)||packOf(r,raw)?uuidOf(r,packOf(r,raw)):null,x=BUILD[KIND[type]||type](e,{R,refUuid});return{_id:fid(e.id||e.name),...x,sort:0,folder:null,ownership:{default:0},flags:{},_stats:stats()}}

/* The unarmed strikes Foundry hands to every barbarian and monk aren't in the open text, so they are written out here. */
const strike=(bonus,custom,finesse)=>({name:"Unarmed Strike",type:"weapon",img:"icons/skills/melee/unarmed-punch-fist-white.webp",effects:[],flags:{},system:{...BUILD.item({id:"unarmed",name:"Unarmed Strike",kind:"weapon",sub:"natural",desc:"",dmg:{n:0,d:0,type:"bludgeoning"},props:finesse?["fin"]:[]},{R:{}}).system,proficient:1}});
const STRIKES={phbUnarmedStrike:["equipment24","1 + @mod",""],phbmnkUnarmedStr:["classes24","","@scale.monk.die + @mod"]};
function strikeFor(id){const[pack,bonus,formula]=STRIKES[id],s=strike(bonus,formula,!!formula),b=s.system.damage.base,a=Object.values(s.system.activities)[0],g=fid(id+"grapple");b.bonus=bonus;if(formula)b.custom={enabled:true,formula};a.attack.type.classification="unarmed";
  s.system.activities[g]=activity({id:g,type:"save",name:"Grapple/Shove",dc:{ability:["str","dex"],calc:formula?"formula":"str",f:"max(@abilities.str.dc, @abilities.dex.dc)"}},1,{key:id});return{...s,uuid:uuidOf(id,pack),pack}}
/** Small slips in the compendium entries that Foundry would mend on its own, mended here so the file is clean. */
const STRAY={equipment:["currency","capacity","damage","magicalBonus","ammunition","range","mastery"],consumable:["armor","cover","hp","strength","proficient","currency","capacity","speed","crew"]};
export function neat(s){
  const y=s.system,box=t=>{if(t?.template?.units==="")t.template.units="ft";if(t&&"units"in t&&t.units==="")delete t.units},str=(o,k)=>{if(o&&k in o)o[k]=o[k]==null?"":String(o[k])},part=d=>{if(d&&typeof d.denomination==="string")d.denomination=Number(d.denomination)||null};
  for(const k of STRAY[s.type]||[])delete y[k];delete y.crewed;str(y,"magicalBonus");if(s.type==="equipment"){str(y.armor,"magicalBonus");delete y.type?.subtype}else delete y.armor?.magicalBonus;if(s.type==="consumable")delete y.type?.baseItem;else if(y.uses)delete y.uses.autoDestroy;
  for(const m of[y.movement,y.movement?.speeds])if(m)delete m.jump;if(y.range?.units==="")y.range.units=s.type==="weapon"?"ft":"self";box(y.target);if(y.uses?.spent)y.uses.spent=0;
  const cp=y.capacity;if(cp&&"value"in cp){if(cp.type==="items")cp.count=int(cp.value)||null;else cp.weight={value:numb(cp.value)||null,units:"lb"};delete cp.type;delete cp.value}
  for(const a of Object.values(obj(y.activities))){delete a.appliedEffects;delete a.summon?.identifier;delete a.enchant?.identifier;box(a.target);box(a.range);box(a.duration);str(a.spell?.challenge,"attack");str(a.spell?.challenge,"save");if(typeof a.spell?.level==="string")a.spell.level=a.spell.level===""?null:Number(a.spell.level);
    arr(a.damage?.parts).forEach(part);part(a.healing);if(a.check&&typeof a.check.associated==="string")a.check.associated=a.check.associated?[a.check.associated]:[]}
  for(const e of arr(s.effects))if(e.system?.changes)e.system.changes=e.system.changes.filter(c=>c.key);
  for(const a of Object.values(obj(y.advancement)))a.value={...(a.type==="AbilityScoreImprovement"?{type:"asi"}:{})};return s}

/* ---------- creatures <-> Foundry NPCs ---------- */
const SIZES={tiny:"Tiny",sm:"Small",med:"Medium",lg:"Large",huge:"Huge",grg:"Gargantuan"},sizeKey=v=>Object.keys(SIZES).find(k=>k===v||SIZES[k].toLowerCase()===String(v||"").toLowerCase())||"med";
const KINDS=new Set("aberration beast celestial construct dragon elemental fey fiend giant humanoid monstrosity ooze plant undead".split(" ")),SKAB={acr:"dex",ani:"wis",arc:"int",ath:"str",dec:"cha",his:"int",ins:"wis",itm:"cha",inv:"int",med:"wis",nat:"int",prc:"wis",prf:"cha",per:"cha",rel:"int",slt:"dex",ste:"dex",sur:"wis"};
const crProf=cr=>2+Math.max(0,Math.floor((Math.max(1,numb(cr))-1)/4)),amod=v=>Math.floor((int(v,10,0,99)-10)/2),MOVE=["walk","burrow","climb","fly","swim"],SENSE=["darkvision","blindsight","tremorsense","truesight"],ucf=s=>String(s).charAt(0).toUpperCase()+String(s).slice(1);
const LANGNAME={cant:"Thieves' Cant",deep:"Deep Speech",sign:"Common Sign Language",gith:"Gith"},langName=k=>LANGNAME[k]||ucf(k),LANGS=[...LANG.standard,...LANG.exotic,...LANG.primordial];
const COND5=new Set("blinded charmed deafened exhaustion frightened grappled incapacitated invisible paralyzed petrified poisoned prone restrained stunned unconscious diseased".split(" "));
/** One of our creatures as a Foundry NPC. */
export function toNpc(e,R){
  const key=e.id||e.name,pb=crProf(e.cr),M=Object.fromEntries(AB.map(k=>[k,amod(e.abilities?.[k]??10)])),sp=String(typeof e.speed==="number"?e.speed+" ft.":e.speed||"30 ft."),speeds={};
  for(const m of sp.matchAll(/(?:(walk|burrow|climb|fly|swim)\w*\s*)?(\d+)\s*(?:ft|feet)/gi))speeds[(m[1]||"walk").toLowerCase()]??=m[2];
  const sense={},spec=[];for(const x of String(e.senses||"").split(/[,;]/)){const m=x.match(/(darkvision|blindsight|tremorsense|truesight)\s+(\d+)/i);if(m){sense[m[1].toLowerCase()]=+m[2];const t=x.slice(m.index+m[0].length).replace(/^\s*(ft\.?|feet)\s*/i,"").trim();if(t)spec.push(t)}else if(x.trim()&&!/passive perception/i.test(x))spec.push(x.trim())}
  const langs=[],own=[],com={},LT=String(e.languages||"").trim();if(LT&&!/^none$/i.test(LT)){if(/understand|speak|plus|\bor\b|know/i.test(LT))own.push(LT);else for(const x of LT.split(/[,;]/).map(x=>x.trim()).filter(Boolean)){const m=x.match(/^telepathy\s+(\d+)\s*(ft|feet|mi|miles?)\.?$/i),k=LANGS.find(k=>langName(k).toLowerCase()===x.toLowerCase()||k===x.toLowerCase());if(m)com.telepathy={units:/mi/i.test(m[2])?"mi":"ft",value:+m[1]};else if(k)langs.push(k);else own.push(x)}}
  const roll=n=>({roll:{min:null,max:null,mode:0,...(n?{bonus:String(n)}:{})}}),save=(k,t)=>{if(t===undefined||t===null||t==="")return[0,0];const d=int(t)-M[k];return[1,d-pb]};
  const trait=(k,ok)=>{const v=arr(e[k]).map(x=>String(x).toLowerCase());return{value:v.filter(x=>ok.has(x)),custom:v.filter(x=>!ok.has(x)).join("; "),...(k==="ci"?{}:{bypasses:[]})}};
  const items=[],leg=arr(e.legendary);let sort=0;
  for(const[list,time]of[["traits",null],["actions","action"],["bonus","bonus"],["reactions","reaction"],["legendary","legendary"]])arr(e[list]).forEach((x,i)=>{
    const k=`${key}:${list}:${i}`,rc=/\s*\(Recharge (\d)(?:\s*[-\u2013]\s*6)?\)\s*$/i.exec(x.name||""),dy=/\s*\((\d+)\/(Day|Short Rest|Long Rest)\)\s*$/i.exec(x.name||""),name=text(x.name,200).replace((rc||dy)?.[0]??"\0","")||"Unnamed";
    const uses=rc?{max:"1",spent:0,recovery:[{period:"recharge",type:"recoverAll",formula:rc[1]}]}:dy?{max:dy[1],spent:0,recovery:[{period:/short/i.test(dy[2])?"sr":/long/i.test(dy[2])?"lr":"day",type:"recoverAll"}]}:{max:"",spent:0,recovery:[]};
    const acts=arr(x.act).length?x.act:time?[{id:"use",type:"utility"}]:[],o=activities(acts.map((a,n)=>({...a,time:n?a.time&&a.time!=="action"?a.time:"special":time||a.time||"special",use:n?a.use??0:1})),{key:k,limited:!!(rc||dy),refUuid:r=>R?.get?.(r)?uuidOf(r,"spells24"):null});
    Object.values(o).forEach((a,n)=>{const m=acts[n];if(a.type==="attack"&&m.hit!==undefined&&m.hit!==null&&m.hit!==""){a.attack.flat=true;a.attack.bonus=String(int(m.hit))}if(a.activation.type==="legendary")a.activation.value=1});
    items.push({_id:fid(k),name,type:"feat",img:ICON.feat,system:{description:{value:text(x.desc,MAXTEXT),chat:""},source:source(e),identifier:slugOf(name),type:{value:"monster",subtype:""},requirements:"",prerequisites:{items:[],level:null,repeatable:false},properties:time?[]:["trait"],uses,enchant:{},advancement:{},activities:o},effects:[],folder:null,sort:++sort*1e5,ownership:{default:0},flags:{},_stats:stats()})});
  const size=sizeKey(e.size),w={tiny:.5,lg:2,huge:3,grg:4}[size]||1,kind=String(typeof e.type==="object"?e.type?.value:e.type||"").toLowerCase().trim(),lr=arr(e.traits).map(x=>/^Legendary Resistance.*?(\d+)\/Day/i.exec(x.name||"")).find(Boolean);
  return{name:text(e.name,200)||"Unnamed",type:"npc",img:"icons/svg/mystery-man.svg",folder:null,sort:0,ownership:{default:0},effects:[],items,flags:{dynera:{v:1,creature:text(e.id,64)}},_stats:stats(),
    prototypeToken:{name:text(e.name,200)||"Unnamed",actorLink:false,disposition:-1,displayName:20,displayBars:20,width:w,height:w,bar1:{attribute:"attributes.hp"},bar2:{attribute:null},sight:{enabled:false,range:0,visionMode:"basic"},texture:{src:"icons/svg/mystery-man.svg"}},
    system:{identifier:slugOf(e.name),currency:Object.fromEntries(COIN.map(k=>[k,0])),
      abilities:Object.fromEntries(AB.map(k=>{const[p,n]=save(k,e.saves?.[k]);return[k,{value:int(e.abilities?.[k],10,0,99),proficient:p,max:null,check:roll(),save:roll(n)}]})),
      skills:Object.fromEntries(Object.entries(SKAB).map(([k,a])=>{const t=e.skills?.[k],d=t===undefined||t===null||t===""?0:int(t)-M[a],v=t===undefined||t===null||t===""?0:d===pb*2?2:1;return[k,{ability:a,value:v,bonuses:{passive:""},...roll(v?d-pb*v:0)}]})),tools:{},
      attributes:{ac:{flat:null,override:int(e.ac,10,0,99)},hp:{value:int(e.hp,1,0),max:int(e.hp,1,0),temp:null,tempmax:null,formula:String(e.hpf||"").replace(/[^\dd+\- ]/g,"").trim()},movement:{speeds,units:null,hover:/hover/i.test(sp),ignoredDifficultTerrain:[]},senses:{ranges:{darkvision:null,blindsight:null,tremorsense:null,truesight:null,...sense},units:null,special:spec.join("; ")},spellcasting:"",exhaustion:0,hd:{spent:0},death:{success:0,failure:0},price:{value:null,denomination:"gp"},spell:{level:0}},
      details:{biography:{value:text(e.desc,MAXTEXT),public:""},alignment:text(e.align,100),type:{value:KINDS.has(kind)?kind:"custom",subtype:"",swarm:"",custom:KINDS.has(kind)?"":ucf(kind)},cr:e.cr===null?null:numb(e.cr),habitat:{value:[],custom:""},treasure:{value:[]}},
      resources:{legact:{max:leg.length?3:0,spent:0},legres:{max:lr?int(lr[1]):0,spent:0},lair:{value:false,initiative:null,inside:false}},source:source(e),
      traits:{size,di:trait("di",DTYPE),dr:trait("dr",DTYPE),dv:trait("dv",DTYPE),ci:trait("ci",COND5),languages:{value:langs,custom:own.join("; "),communication:com},important:!!leg.length}}};
}
/** A small sum such as "8 + 3 + 2", after the names in it are filled in. Null when it has anything else in it. */
const sum=(f,v)=>{let t=String(f??"").replace(/@[\w.-]+/g,m=>v(m.slice(1))??m).replace(/\s+/g,"");if(t==="")return 0;if(!/^[+-]?\d+([+-]+\d+)*$/.test(t))return null;return(t.replace(/--/g,"+").replace(/\+-|-\+/g,"-").match(/[+-]?\d+/g)||[]).reduce((a,x)=>a+Number(x),0)};
const average=f=>{let n=0;for(const m of String(f).replace(/\s+/g,"").matchAll(/([+-]?)(\d+)(?:d(\d+))?/g))n+=(m[1]==="-"?-1:1)*(m[3]?+m[2]*(+m[3]+1)/2:+m[2]);return Math.floor(n)};
/** A Foundry NPC as one of our creatures. */
export function fromNpc(a){
  const S=obj(a.system),at=obj(S.attributes),cr=S.details?.cr??0,pb=crProf(cr),score=Object.fromEntries(AB.map(k=>[k,int(S.abilities?.[k]?.value,10,0,99)])),M=Object.fromEntries(AB.map(k=>[k,amod(score[k])])),sc=AB.includes(at.spellcasting)?at.spellcasting:"int",items=arr(a.items).filter(i=>i&&typeof i==="object"&&i.system&&typeof i.system==="object").slice(0,400);
  const vars=k=>{if(k==="prof"||k==="attributes.prof")return pb;const m=/^abilities\.(\w{3})\.(mod|value|dc)$/.exec(k);if(m&&AB.includes(m[1]))return m[2]==="mod"?M[m[1]]:m[2]==="dc"?8+pb+M[m[1]]:score[m[1]];if(k==="attributes.spell.dc"||k==="attributes.spelldc")return 8+pb+M[sc];if(k==="attributes.spell.mod")return M[sc];if(k==="details.cr")return numb(cr);return null},S1=f=>sum(f,vars)??0;
  const skill=k=>{const x=obj(S.skills?.[k]),ab=AB.includes(x.ability)?x.ability:SKAB[k];return M[ab]+Math.floor(pb*numb(x.value))+S1(x.roll?.bonus||x.bonuses?.check)},saves={},skills={};
  for(const k of AB){const x=obj(S.abilities?.[k]);if(+x.proficient||+x.value&&S1(x.save?.roll?.bonus||x.bonuses?.save))saves[k]=M[k]+(+x.proficient?pb:0)+S1(x.save?.roll?.bonus||x.bonuses?.save)}
  for(const k in SKAB){const x=obj(S.skills?.[k]);if(+x.value||S1(x.roll?.bonus||x.bonuses?.check))skills[k]=skill(k)}
  let ac=at.ac?.override??at.ac?.flat;if(ac===null||ac===undefined||at.ac?.override==null&&/^(unarmored|mage|draconic)/.test(at.ac?.calc||"")){let b=(at.ac?.calc==="mage"||arr(at.ac?.calcs).includes("mage")?13:10)+M.dex,sh=0;for(const i of items){const v=numb(i.system.armor?.value),t=i.system.type?.value;if(!v||!i.system.equipped)continue;if(t==="shield")sh=v;else b=v+(t==="light"?M.dex:t==="medium"?Math.min(2,M.dex):t==="heavy"?0:-99)}ac=Math.max(b,0)+sh}
  const mv=obj(at.movement?.speeds||at.movement),sn=obj(at.senses?.ranges||at.senses),L=obj(S.traits?.languages);
  const speed=MOVE.filter(k=>k==="walk"||numb(mv[k])).map(k=>`${k==="walk"?"":ucf(k)+" "}${numb(mv[k])} ft.${k==="fly"&&at.movement?.hover?" (hover)":""}`).join(", ");
  const plain=t=>strip(t).replace(/<[^>]*>/g,"").trim();
  const e={id:hid(a,"npc"),slug:slugOf(a.name),name:text(a.name,200)||"Unnamed",desc:strip(S.details?.biography?.value),cr:cr===null?0:numb(cr),type:text(S.details?.type?.value==="custom"?S.details.type.custom:S.details?.type?.value,60).toLowerCase(),size:SIZES[sizeKey(S.traits?.size)],align:text(S.details?.alignment,100),ac:int(ac,10,0,99),hp:int(at.hp?.max??at.hp?.value,1,0),hpf:/@/.test(at.hp?.formula||"")?"":text(at.hp?.formula,60),speed,abilities:score,saves,skills,
    senses:[...SENSE.filter(k=>numb(sn[k])).map(k=>`${ucf(k)} ${numb(sn[k])} ft.`),...plain(at.senses?.special).split(";").map(x=>x.trim()).filter(Boolean),`Passive Perception ${10+skill("prc")+S1(S.skills?.prc?.bonuses?.passive)}`].join(", "),
    languages:[...arr(L.value).map(k=>k==="ALL"?"All languages":langName(last(k))),...plain(L.custom).split(";").map(x=>x.trim()).filter(Boolean),...Object.entries(obj(L.communication)).filter(x=>numb(x[1]?.value)).map(([k,v])=>`${k} ${v.value} ${v.units==="mi"?"mi.":"ft."}`)].join(", ")||"None",traits:[],actions:[],bonus:[],reactions:[],legendary:[]};
  for(const k of["dr","di","dv","ci"]){const v=[...arr(S.traits?.[k]?.value).map(String),...plain(S.traits?.[k]?.custom).split(";").map(x=>x.trim().toLowerCase()).filter(Boolean)];if(v.length)e[k]=v}
  for(const i of items.sort((x,y)=>numb(x.sort)-numb(y.sort))){if(!["feat","weapon"].includes(i.type))continue;const s=i.system,raws=Object.values(obj(s.activities)).filter(x=>x&&typeof x==="object"&&x.type!=="forward"),t=propsIn(s.properties).includes("trait")?null:raws.map(x=>x.activation?.type).find(Boolean)||s.activation?.type;
    const w=i.type==="weapon",P=propsIn(s.properties),ranged=/R$/.test(s.type?.value||""),abOf=q=>{const x=q.attack?.ability;if(AB.includes(x))return x;if(x==="none")return null;if(x==="spellcasting"||q.attack?.type?.classification==="spell")return sc;return P.includes("fin")?M.dex>M.str?"dex":"str":ranged||q.attack?.type?.value==="ranged"?"dex":"str"};
    const at1=x=>k=>k==="mod"?(m=>m===null?0:M[m])(x):vars(k),fill=(f,x)=>{const g=String(f).replace(/@[\w.-]+/g,m=>at1(x)(m.slice(1))??m).replace(/\s*([+-])\s*/g," $1 ").replace(/\+ -\s*/g,"- ").trim(),d=g.match(/^(\d+d\d+)((?: [+-] \d+)+)$/);if(!d)return g;const n=sum(d[2],()=>null);return d[1]+(n?n<0?` - ${-n}`:` + ${n}`:"")};
    const act=[];actsIn(i).forEach((o,n)=>{const q=raws[n];if(!q||!["attack","save","damage","heal"].includes(o.type))return;const m=q.type==="attack"?abOf(q):AB.includes(q.save?.dc?.calculation)?q.save.dc.calculation:sc;
      const parts=(q.type==="heal"?[q.healing]:[...(w&&q.type==="attack"&&q.damage?.includeBase!==false&&(s.damage?.base?.denomination||s.damage?.base?.bonus||s.damage?.base?.custom?.enabled)?[{...s.damage.base,bonus:[s.damage.base.bonus,m&&s.damage.base.denomination&&!s.damage.base.custom?.enabled&&!/@mod/.test(s.damage.base.bonus||"")?String(M[m]):"",numb(s.magicalBonus)?String(numb(s.magicalBonus)):""].filter(x=>x&&x!=="0").join(" + ")}]:[]),...arr(q.damage?.parts)]).map(dmgIn).filter(Boolean).map(d=>({f:fill(d.f,m),types:d.types}));
      delete o.dmg;if(parts.length)o.dmg=parts;if(o.type==="attack"){o.ability=AB.includes(q.attack?.ability)?q.attack.ability:"";if(w&&!q.attack?.type?.value)o.kind=ranged?"ranged":"melee";o.hit=q.attack?.flat?S1(q.attack.bonus):(m?M[m]:0)+pb+numb(s.magicalBonus)+S1(q.attack?.bonus);delete o.bonus}
      if(o.type==="save"){const c=q.save?.dc?.calculation;o.dc={ability:arr(o.dc?.ability),calc:"flat",flat:AB.includes(c)||c==="spellcasting"?8+pb+M[m]:sum(q.save?.dc?.formula,k=>k==="mod"?w?M[abOf(q)]:0:vars(k))||10}}act.push(o)});
    // Foundry writes the numbers into the text when it shows it. Ours has to say them.
    const A=act.find(x=>x.type==="attack"),D=A||act[0],V=act.find(x=>x.type==="save"),dm=(D?.dmg||[]).map(d=>`${average(d.f)}${/d/.test(d.f)?` (${d.f})`:""} ${d.types.map(ucf).join(" or ")}`.trim()).join(" plus "),reach=s.range?.reach||(P.includes("rch")?10:5),name=String(a.name||"creature").toLowerCase();
    const lookup=(m,k,b)=>{const id=/activity=(\w+)/.exec(k)?.[1],q=raws.find(x=>x._id===id)||raws.find(x=>x.save)||raws[0],p=k.replace(/activity=\w+/,"").trim().split(/\s+/)[0].replace(/^@/,"");if(p==="name")return b&&b!=="monster"?b:name;if(p==="save.dc.value")return String(V?.dc.flat??b??"");const sk=/^skills\.(\w+)\.passive$/.exec(p);if(sk&&SKAB[sk[1]])return String(10+skill(sk[1]));const n=vars(p);if(n!==null)return String(n);const v=p.split(".").reduce((o,x)=>o?.[x],q)??p.split(".").reduce((o,x)=>o?.[x],s);return typeof v==="string"||typeof v==="number"?String(v):b||""};
    const desc=strip(text(s.description?.value,MAXTEXT).replace(/\[\[lookup\s+([^\]]*)\]\](?:\{([^}]*)\})?/g,lookup).replace(/\[\[\/attack([^\]]*)\]\](?:\{[^}]*\})?/g,()=>A?`<em>${A.kind==="ranged"||A.kind==="rspell"?"Ranged":"Melee"} Attack Roll:</em> ${A.hit<0?"-":"+"}${Math.abs(A.hit)}, ${/^r/.test(A.kind)?`range ${s.range?.value||60}${s.range?.long?"/"+s.range.long:""} ft`:`reach ${reach} ft`}`:"").replace(/\[\[\/damage([^\]]*)\]\](?:\{([^}]*)\})?/g,(m,k,b)=>{if(/\d/.test(k.replace(/activity=\w+/,"")))return b||k.replace(/(average|extended|type=\w+)/g,"").trim();const id=/activity=(\w+)/.exec(k)?.[1],y=id&&act.find(x=>x.id===fid(id)),t=y?(y.dmg||[]).map(d=>`${average(d.f)} (${d.f}) ${d.types.map(ucf).join(" or ")}`).join(" plus "):dm;return(/extended/.test(k)?"<em>Hit:</em> ":"")+t+" damage"}).replace(/\[\[\/save([^\]]*)\]\](?:\{([^}]*)\})?/g,(m,k,b)=>b||(V?`DC ${V.dc.flat} ${V.dc.ability.map(ucf).join(" or ")} save`:"")).replace(/\[\[\/item\s+([^\]]*)\]\](?:\{([^}]*)\})?/g,(m,k,b)=>{const x=k.replace(/activity=\w+/,"").trim();return b||items.find(y=>x.startsWith(".")&&y._id===x.slice(1))?.name||x.replace(/^\./,"")}).replace(/\[\[\/(?:check|skill|tool|concentration)\s+([^\]]*)\]\](?:\{([^}]*)\})?/g,(m,k,b)=>{if(b)return b;const g=n=>new RegExp(`${n}=([\\w@.]+)`).exec(k)?.[1],dc=g("dc"),n=dc&&sum(dc,vars),ab=g("ability");return[n?`DC ${n}`:"",ab?ucf(ab):"",g("skill")?`(${ucf(g("skill"))})`:"","check"].filter(Boolean).join(" ")}).replace(/\bdamage damage\b/gi,"damage"));
    const u=obj(s.uses),r=arr(u.recovery)[0],mx=sum(u.max,vars);let nm=text(i.name,160)||"Unnamed";if(!/\/(Day|Short|Long)|Recharge/i.test(nm)){if(r?.period==="recharge")nm+=` (Recharge ${r.formula&&String(r.formula)!=="6"?`${int(r.formula,6,1,6)}-6`:6})`;else if(mx&&r)nm+=` (${mx}/${r.period==="sr"?"Short Rest":"Day"})`}
    (e[{action:"actions",bonus:"bonus",reaction:"reactions",legendary:"legendary"}[t]]||e.traits).push({name:nm,desc,...(act.length?{act}:{})})}
  const spells=items.filter(i=>i.type==="spell"&&!i.flags?.dnd5e?.cachedFor);if(spells.length&&!e.actions.concat(e.traits).some(x=>/spellcasting/i.test(x.name)))e.traits.push({name:"Spellcasting",desc:`<p>Spell save DC ${8+pb+M[sc]}, +${pb+M[sc]} to hit. ${esc(spells.map(i=>i.name).join(", "))}.</p>`});
  return e;
}

/* ---------- character -> actor ---------- */
export function toActor(c0,R0,raw){
  // Foundry puts a beast on its own actor, so a shape-shifted character is written in its own body. The shape stays in our flag.
  const c=E.mend(copy(c0)),R=E.withBrew(R0,c.brew),D=E.derive(E.unshift(c),R),items=[],used=new Set,byRef=new Map,warn=[];let n=0;
  const refUuid=r=>packOf(r,raw)||R.get(r)?uuidOf(r,packOf(r,raw)):null;
  const idFor=k=>{let i=0,x;do x=fid(`${c.id}|${k}|${i++}`);while(used.has(x));used.add(x);return x};
  const make=(ref,type)=>{const p=packOf(ref,raw);if(p){const s=neat(copy(raw[p][ref]));return{...s,uuid:uuidOf(ref,p),pack:p}}if(STRIKES[ref])return strikeFor(ref);const e=R.get(ref);if(!e)return null;const b=BUILD[type||kindOf(e,R)](e,{R,refUuid});return{...copy(b),uuid:uuidOf(ref),pack:null}};
  const embed=(ref,src,{origin,root,key}={})=>{
    const{uuid,pack,_id,folder,_key,_stats,...s}=src;if(!pack){const e=R.get(ref)||arr(c.items).find(x=>x.custom&&(x.custom.id===ref||x.uid===ref))?.custom;if(/^(Compendium\.[\w.-]{5,150}|Item\.\w{16})$/.test(e?.from||""))s.from=e.from}const d={...obj(s.flags).dnd5e};if(pack)d.sourceId=uuid;if(origin){d.advancementOrigin=origin;d.advancementRoot=root||origin}
    const it={...s,_id:idFor(key||origin+":"+ref),system:s.system,effects:arr(s.effects).map(e=>{const{_key,...x}=e;return{...x,_stats:stats()}}),flags:{...obj(s.flags),dnd5e:d,...(pack?{}:{dynera:{ref}})},sort:++n*1e5,folder:null,ownership:{default:0},_stats:stats(pack?uuid:s.from||null)};delete it.from;
    if(it.system.advancement)it.system.advancement=Object.fromEntries((Array.isArray(it.system.advancement)?it.system.advancement:Object.values(it.system.advancement)).map(a=>{const{title,icon,...x}=a;return[a._id,{...x,name:x.name||title||"",...(icon&&!x.img?{img:icon}:{})}]}));
    items.push(it);(byRef.get(ref)||byRef.set(ref,[]).get(ref)).push(it);return it};
  const drop=it=>{const i=items.indexOf(it);if(i>=0)items.splice(i,1)};

  /* what the advancements add up to */
  const score=Object.fromEntries(AB.map(a=>[a,int(c.base?.[a],10,1,30)])),traits=[],asi=(as,max=20)=>{for(const[k,v]of Object.entries(as))if(v&&AB.includes(k))score[k]=Math.max(score[k],Math.min(max,score[k]+v))};
  let size=null;
  const pick=(owner,a,l)=>{const p=c.picks||{};for(const k of[`${owner}:${a._id}:${l}`,`${owner}:${a._id}`])if(p[k]!==undefined)return p[k];const e=R.get(owner.split("#")[0]),x=arr(e?.adv).find(x=>fid(e.id+":adv:"+x.id)===a._id&&(a.type!=="ItemChoice"||int(x.level)===+l))||(a.type==="ItemChoice"&&arr(e?.adv).find(x=>x.type==="choice"&&int(x.level)===+l&&advSame(x,a)));return x?p[`${owner}:${x.id}:${l}`]:undefined};
  const advId=(owner,a,l)=>{const e=R.get(owner.split("#")[0]);if(!e||arr(e.adv).some(x=>x.id===a._id))return a._id;return arr(e.adv).find(x=>fid(e.id+":adv:"+x.id)===a._id&&(a.type!=="ItemChoice"||int(x.level)===+l))?.id||a._id};
  const advOf=(owner,a,l)=>{const e=R.get(owner.split("#")[0]),i=advId(owner,a,l);return arr(e?.adv).find(x=>x.id===i)};
  const advSame=(x,a)=>(x.title||"")===(a.name||"")||String(x.id).startsWith(a._id);
  const toolKey=t=>{const k=last(t),i=toolBase().get(k);return i?i.type==="other"?`tool:${k}`:`tool:${i.type}:${k}`:t.startsWith("tool:")?t:`tool:${t}`};
  let tb;const toolBase=()=>{if(!tb){tb=new Map;for(const x of Object.values(raw.equipment24||{}))if(x.type==="tool"&&x.system.type?.baseItem)tb.set(x.system.type.baseItem,{type:["art","game","music"].includes(x.system.type.value)?x.system.type.value:"other",ability:x.system.ability})}return tb};
  let wb;const weaponKey=w=>{if(!wb){wb=new Map;for(const x of Object.values(raw.equipment24||{}))if(x.type==="weapon"&&x.system.type?.baseItem)wb.set(x.system.type.baseItem,/^martial/.test(x.system.type.value)?"mar":"sim")}const k=last(w);return wb.has(k)?`weapon:${wb.get(k)}:${k}`:w};
  const canon=k=>{k=String(k);return k.startsWith("languages:")?langKey(last(k)):k.startsWith("tool")?toolKey(k):k.startsWith("weapon:")?weaponKey(k):k};
  const wild=k=>/\*$/.test(k);
  const spellAs=(it,cfg,ability,owner)=>{if(!cfg)return;const s=it.system,ab=arr(cfg.ability);const a=ab.length?ab.includes(ability)?ability:ab[0]:null;if(a)s.ability=a;if(cfg.method){s.method=cfg.method;s.prepared=int(cfg.prepared,0,0,2)}else if(!s.method){s.method="spell";s.prepared=2}s.sourceItem=`${owner.type}:${owner.system.identifier||slugOf(owner.name)}`;
    if(cfg.uses?.max&&cfg.uses?.per)freeCast(it,String(cfg.uses.max),cfg.uses.per,cfg.uses.requireSlot)};
  const freeCast=(it,max,per,needSlot)=>{const s=it.system;s.uses={spent:0,...obj(s.uses),max,recovery:[...arr(s.uses?.recovery),{period:per,type:"recoverAll"}]};const slot=!needSlot&&["spell","pact"].includes(s.method)&&s.level>0;
    for(const a of Object.values(obj(s.activities))){if(a.consumption?.spellSlot===false)continue;a.consumption??={};const t={type:"itemUses",target:"",value:"1",scaling:{mode:"",formula:""}};if(slot){const id=fid(it._id+":free:"+a._id);s.activities[id]={_id:id,type:"forward",name:`${a.name||"Cast"} (free casting)`,sort:int(a.sort)+1,activity:{id:a._id},consumption:{targets:[t],scaling:{allowed:false,max:""},spellSlot:true},activation:{type:"action",override:false},uses:{spent:0,recovery:[],max:""}}}else(a.consumption.targets??=[]).push(t)}};
  const mainAbility=()=>D.casting?.[0]?.ability||AB.slice(3).reduce((a,b)=>score[b]>score[a]?b:a);
  const abilityPick=(owner,a,l)=>{const p=(c.picks||{})[`${owner}:ability`];if(AB.includes(p))return p;const n=R.get(owner.split("#")[0])?.name;return D.casting?.find(z=>z.other&&z.name===n)?.ability||mainAbility()};
  const paths=arr(D._walk?.owned).map(o=>({...o})),pathOf=(ref,by)=>{const i=Math.max(paths.findIndex(o=>o.ref===ref&&o.by===by),-1),j=i<0?paths.findIndex(o=>o.ref===ref):i;return j<0?ref:paths.splice(j,1)[0].path},setPath=(it,p)=>{if(!byPath.has(p))byPath.set(p,it);return p},byPath=new Map;
  /** Goes through an item's advancements up to a level, embeds what it grants and notes what was chosen. */
  function walk(it,ref,limit,{root,primary=true,sub}={}){
    const rows=Object.values(obj(it.system.advancement)).sort((a,b)=>int(a.level)-int(b.level)||String(a._id).localeCompare(b._id));
    for(const a of rows){const cfg=obj(a.configuration),lv=int(a.level),org=`${it._id}.${a._id}`,rt=root||org;
      if(a.type==="ScaleValue"||a.type==="HitPoints")continue;
      if(a.type!=="ItemChoice"&&lv>limit)continue;
      if(a.classRestriction&&(a.classRestriction==="primary")!==primary){if(a.type==="Trait")a.value={chosen:[]};continue}
      const add=(r,type)=>{const src=make(r,type);if(!src){warn.push(`${R.get(r)?.name||"Something"} is not in the open rules, so it was left out. Add it by hand in Foundry.`);return null}const e=embed(r,src,{origin:org,root:rt});if(cfg.spell&&e.type==="spell")spellAs(e,cfg.spell,a.value?.ability,it);return{e,uuid:src.uuid}};
      if(a.type==="ItemGrant"){a.value={added:{}};if(cfg.spell&&arr(cfg.spell.ability).length){const ab=arr(cfg.spell.ability),w=abilityPick(ref,a,lv);a.value.ability=ab.includes(w)?w:ab[0]}
        const p=pick(ref,a,lv),only=cfg.optional&&p!==undefined?new Set(arr(p.list??p)):null;
        for(const g of arr(cfg.items)){const r=fromUuid(typeof g==="string"?g:g.uuid);if(only&&!only.has(r))continue;const x=add(r);if(x){a.value.added[x.e._id]=x.uuid;walk(x.e,setPath(x.e,pathOf(r,`${ref}:${advId(ref,a,lv)}:${lv}`)),limit,{root:rt,primary})}}}
      else if(a.type==="ItemChoice"){a.value={added:{},replaced:{},...(cfg.spell&&arr(cfg.spell.ability).length?{ability:abilityPick(ref,a,0)}:{})};if(a.value.ability&&!arr(cfg.spell.ability).includes(a.value.ability))a.value.ability=cfg.spell.ability[0];const have=new Map;
        for(const l of Object.keys(obj(cfg.choices)).map(Number).sort((x,y)=>x-y)){if(l>limit)break;const p=pick(ref,a,l);if(p===undefined||p===null)continue;const list=arr(p.list??(p.drop?[]:p)).filter(x=>typeof x==="string"),got={};let lastIt=null;
          for(const r of list){const x=add(r);if(!x)continue;got[x.e._id]=x.uuid;lastIt=x.e;have.set(r,{e:x.e,l});walk(x.e,setPath(x.e,pathOf(r,`${ref}:${advId(ref,a,l)}:${l}`)),limit,{root:rt,primary})}
          a.value.added[l]=got;const o=p.drop&&have.get(p.drop);if(o&&lastIt){a.value.replaced[l]={level:o.l,original:o.e._id,replacement:lastIt._id};purge(o.e);have.delete(p.drop)}}}
      else if(a.type==="Trait"){const mode=cfg.mode||"default",fixed=arr(cfg.grants).filter(k=>!wild(k)),got=arr(pick(ref,a,lv)).filter(x=>typeof x==="string").map(canon),ch=uniq([...fixed,...got]);a.value={chosen:ch};ch.forEach(k=>traits.push([k,mode]))}
      else if(a.type==="AbilityScoreImprovement"){const max=int(advOf(ref,a,lv)?.max??cfg.max,20,1,30)||20;if(it.type==="background"){const as=Object.fromEntries(Object.entries(obj(c.bgBonus)).filter(([k,v])=>AB.includes(k)&&v));a.value=Object.keys(as).length?{type:"asi",assignments:as}:{type:"asi"};asi(as,max);continue}
        const p=pick(ref,a,lv),fx=Object.fromEntries(Object.entries(obj(cfg.fixed)).filter(([,v])=>v));
        if(p?.feat){const src=make(p.feat,R.feats.some?.(x=>x.id===p.feat)?"feat":undefined);if(src){const e=embed(p.feat,src,{origin:org,root:rt});a.value={type:"feat",feat:{[e._id]:src.uuid}};walk(e,setPath(e,pathOf(p.feat,`${ref}:${advId(ref,a,lv)}:${lv}`)),lvl,{root:rt})}}
        else{const as={...fx};for(const[k,v]of Object.entries(obj(p?.asi??(p&&!p.feat?p:{}))))if(AB.includes(k)&&v)as[k]=(as[k]||0)+int(v,0,0,20);a.value=Object.keys(as).length?{type:"asi",assignments:as}:{type:"asi"};asi(as,max)}}
      else if(a.type==="Size"){const p=pick(ref,a,lv),z=arr(cfg.sizes),v=[].concat(p)[0],s=z.includes(v)?v:z.includes(D.size)?D.size:z[0]||"med";a.value={size:s};size=s}
      else if(a.type==="Subclass"&&sub)a.value={document:sub._id,uuid:sub._stats.compendiumSource||`Item.${fid(sub.flags.dynera?.ref||sub._id)}`};
    }
  }
  const purge=it=>{for(const x of items.filter(x=>x.flags.dnd5e?.advancementOrigin?.startsWith(it._id+".")))purge(x);drop(it)};
  const rawIds=new Map;for(const p of PACKS)for(const id of Object.keys(raw[p]||{}))rawIds.set(id,p);
  const brewIds=new Map(Object.values(obj(c.brew)).flatMap(arr).map(e=>[fid(e.id),e.id]));
  const fromUuid=u=>{const i=String(u).split(".").pop();return rawIds.has(i)?i:brewIds.get(i)||i};

  const lvl=arr(c.classes).reduce((s,x)=>s+int(x.level),0);let bg=null,race=null,first=null;
  if(c.background){const s=make(c.background,"background");if(s){bg=embed(c.background,s,{key:"background"});walk(bg,c.background,lvl)}}
  if(c.species){const s=make(c.species,"species");if(s){race=embed(c.species,s,{key:"species"});walk(race,c.species,lvl)}}
  const clsItem=new Map;
  arr(c.classes).forEach((x,i)=>{const s=make(x.cls,"class");if(!s)return;const it=embed(x.cls,s,{key:"class:"+x.cls}),L=int(x.level,1,1,20);first??=it;clsItem.set(x.cls,it);
    it.system.levels=L;it.system.hd={additional:"",...obj(it.system.hd),spent:int(c.now?.hd?.[x.cls],0,0,L)};
    for(const a of Object.values(it.system.advancement))if(a.type==="HitPoints")a.value=Object.fromEntries(Array.from({length:L},(_,k)=>{const v=x.hp?.[k];return[k+1,!i&&!k?"max":v==="max"||v==="avg"?v:Number(v)>0?int(v):"avg"]}));
    let sub=null;if(x.sub){const z=make(x.sub,"subclass");if(z){sub=embed(x.sub,z,{key:"subclass:"+x.sub})}}
    walk(it,x.cls,L,{primary:!i,sub});if(sub)walk(sub,x.sub,L,{primary:!i})});
  for(const r of arr(c.extraFeats)){const s=make(r);if(s){const e=embed(r,s,{key:"feat:"+r});walk(e,setPath(e,pathOf(r,"extraFeats")),lvl)}}

  /* spells */
  const have=new Set(items.filter(x=>x.type==="spell").map(x=>x.system.identifier));
  const spell=(ref,set,key)=>{const s=make(ref,"spell");if(!s||s.type!=="spell")return null;const it=embed(ref,s,{key});Object.assign(it.system,set);return it};
  for(const x of arr(c.classes)){const S=obj(c.spells?.[x.cls]),k=clsItem.get(x.cls);if(!k)continue;const e=R.get(x.cls),pact=e?.caster==="pact",src=`class:${k.system.identifier}`,ab=e?.ability||(x.sub&&R.get(x.sub)?.ability)||"",base={method:pact?"pact":"spell",sourceItem:src,...(!e?.ability&&ab?{ability:ab}:{})};
    const prep=new Set(arr(S.prepared)),all=uniq([...arr(S.cantrips),...arr(S.prepared),...arr(S.book)]);
    for(const r of all){const sp=R.get(r);if(!sp||have.has(x.cls+r))continue;have.add(x.cls+r);spell(r,{...base,prepared:sp.level===0||prep.has(r)?1:0},`spell:${x.cls}:${r}`)}}
  arr(c.spells?.extra).forEach((x,i)=>{const it=spell(x.ref,{method:"spell",prepared:2,...(AB.includes(x.ability)?{ability:x.ability}:{})},`extra:${i}:${x.ref}`);if(it&&x.free)freeCast(it,"1",typeof x.free==="string"?x.free:"lr")});

  /* inventory */
  const bag=new Map;
  arr(c.items).forEach((x,i)=>{// Some things are in Foundry's lists twice (a Potion of Healing): keep the one the file had.
    let ref=x.ref;const twin=/^\w{16}$/.test(x.src||"")&&raw.equipment24?.[x.src];if(twin&&NAME(twin.name)===NAME(R.get(ref)?.name))ref=x.src;let s=ref&&make(ref,"item");const e=ref?R.get(ref)||R.get(x.ref):x.custom;if(!s){if(!e)return;ref=e.id||x.uid;s={...copy(BUILD.item({...e,id:ref},{R,refUuid})),uuid:null,pack:null}}
    if(x.over&&Object.keys(x.over).length){const m={...e,...x.over};for(const k of["dmg","armor","range","vers"])if(obj(x.over[k])===x.over[k]&&e?.[k])m[k]={...e[k],...x.over[k]};tweak(s,x.over,m,{R,refUuid})}
    const it=embed(ref,s,{key:"item:"+(x.uid||i)});if(x.name)it.name=text(x.name,200);const y=it.system;it.flags.dynera={...it.flags.dynera,uid:x.uid};
    y.quantity=it.type==="container"?1:int(x.qty,1,0,1e6);if("equipped"in y||["weapon","equipment"].includes(it.type))y.equipped=!!x.equipped;if("attunement"in y)y.attuned=!!x.attuned&&!!y.attunement;
    if(x.notes)y.description={...obj(y.description),value:`${y.description?.value||""}<p><em>${esc(text(x.notes,2000))}</em></p>`};
    const sp=int(x.spent??c.now?.uses?.[x.uid],0,0,9999);if(sp&&y.uses)y.uses={...y.uses,spent:sp};bag.set(x.uid,it)});
  for(const x of arr(c.items))if(x.in&&bag.has(x.in)&&bag.get(x.in).type==="container"&&x.in!==x.uid&&bag.has(x.uid))bag.get(x.uid).system.container=bag.get(x.in)._id;

  /* things used up, and effects switched on */
  const live=[],turnOn=(it,on)=>{const l=it.effects.filter(e=>e.disabled||e.transfer===false).filter(e=>e.type!=="enchantment"),e=typeof on==="string"?l.find(e=>e.name===on):l[0];if(!e)return;if(e.transfer!==false)e.disabled=false;else live.push({...copy(e),_id:idFor("live:"+it._id+e._id),disabled:false,transfer:false,origin:null})};
  for(const[k,v]of Object.entries(obj(c.now?.uses))){const sp=int(v,0,0,9999);if(!sp||bag.has(k))continue;
    const it=k.startsWith("free:")?(byRef.get(k.slice(5))||[]).find(x=>x.system.uses?.max):byPath.get(k)||(byRef.get(k)||[])[0];if(it?.system.uses)it.system.uses={...it.system.uses,spent:sp}}
  for(const[k,v]of Object.entries(obj(c.fxOn))){if(!v)continue;const it=bag.get(k)||(byRef.get(k)||[])[0];if(it)turnOn(it,v);else if(R.type?.(k)==="spell"||R.get(k)?.school){const m=make(k,"spell");if(m)turnOn({_id:k,effects:arr(m.effects)},v)}}

  /* proficiencies: trained first, then the ones that build on it */
  const T={skills:{},tools:{},saves:new Set,armor:new Set,weapon:new Set,mastery:new Set,languages:new Set,dr:new Set,di:new Set,dv:new Set,ci:new Set},rank={default:0,mastery:0,upgrade:1,expertise:2};
  for(const[k,m]of traits.sort((a,b)=>rank[a[1]]-rank[b[1]])){const t=k.split(":")[0],v=last(k);if(v==="*")continue;
    if(t==="skills"||t==="tool"){const o=t==="tool"?T.tools:T.skills;o[v]=m==="expertise"?2:m==="upgrade"?(o[v]?2:1):Math.max(o[v]||0,1)}
    else if(t==="weapon")(m==="mastery"?T.mastery:T.weapon).add(v);else if(T[t]instanceof Set)T[t].add(v)}
  const over=obj(c.over),ov=(...k)=>{for(const x of k)if(over[x]!==undefined&&over[x]!==""&&over[x]!==null&&Number.isFinite(+over[x]))return int(over[x])};
  for(const a of AB){const v=ov(`abilities.${a}.score`,`abilities.${a}`);if(v!==undefined)score[a]=Math.max(0,v)}
  const cp=c.now||{},dt=obj(c.details),P=(t,v)=>v?`<h3>${t}</h3>${String(v).slice(0,20000).split(/\n{2,}/).map(p=>`<p>${esc(p).replace(/\n/g,"<br>")}</p>`).join("")}`:"";
  // Training that came from Foundry goes back where it was, not into an effect.
  const into={"traits.languages.value":T.languages,"traits.weaponProf.value":T.weapon,"traits.armorProf.value":T.armor,"traits.dr.value":T.dr,"traits.di.value":T.di,"traits.dv.value":T.dv,"traits.ci.value":T.ci};
  const bonus=arr(c.bonus).filter(b=>{if(!b?.key||b.value===undefined||b.value==="")return false;const set=b.label==="From Foundry"&&into[b.key];if(set)set.add(String(b.value));return!set}),act=[];
  if(bonus.length)act.push(...bonus.flatMap((b,i)=>effects([{key:b.key,mode:b.mode||"add",value:b.value}],{key:`${c.id}:bonus:${i}`,name:text(b.label,100)||"Bonus"})));
  act.push(...live);
  const COND={exhaustion:0};for(const s of uniq(arr(cp.conditions)))if(/^[a-z]+$/.test(s)&&!(s in COND))act.push({_id:`dnd5e${s}`.slice(0,16).padEnd(16,"0"),name:s[0].toUpperCase()+s.slice(1),img:`systems/dnd5e/icons/svg/statuses/${s}.svg`,type:"condition",system:{changes:[],type:s,level:null},disabled:false,transfer:false,statuses:[s],duration:{value:null,units:"seconds",expiry:null,expired:false},description:"",origin:null,tint:"#ffffff",sort:0,flags:{},start:null,showIcon:2});
  act.forEach(e=>e._stats=stats());
  const speed=Object.fromEntries(["walk","fly","swim","climb","burrow"].map(k=>[k,ov(`speed.${k}`)]).filter(x=>x[1]!==undefined).map(([k,v])=>[k,String(Math.max(0,v))])),acOver=ov("ac","ac.value"),hpOver=ov("hp.max","hp"),dv=int(D.senses?.darkvision,0,0,2000);
  const spells=Object.fromEntries(Array.from({length:9},(_,i)=>{const s=D.slots?.[i+1];return[`spell${i+1}`,{value:s?int(s.left??s.max,0,0,99):0,override:null}]}));spells.pact={value:D.pact?int(D.pact.left,0,0,99):0,override:null};
  const skillAb={acr:"dex",ani:"wis",arc:"int",ath:"str",dec:"cha",his:"int",ins:"wis",itm:"cha",inv:"int",med:"wis",nat:"int",prc:"wis",prf:"cha",per:"cha",rel:"int",slt:"dex",ste:"dex",sur:"wis"};
  const portrait=/^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(dt.portrait||"")&&dt.portrait.length<2e5?dt.portrait:"";
  const {log,brew,id,details,...keep}=c,wide={lg:2,huge:3,grg:4}[size||D.size]||1;
  const actor={
    _id:fid("actor|"+c.id),name:text(c.name,200)||"Unnamed",type:"character",img:"systems/dnd5e/icons/svg/actors/character.svg",
    system:{
      abilities:Object.fromEntries(AB.map(a=>[a,{value:score[a],proficient:T.saves.has(a)?1:0,max:null}])),
      attributes:{ac:{flat:null,override:acOver??null},hp:{value:int(D.hp?.now,0,0),max:hpOver??null,temp:int(D.hp?.temp,0,0),tempmax:0,bonuses:{level:"",overall:""}},death:{success:int(cp.death?.ok,0,0,3),failure:int(cp.death?.bad,0,0,3)},exhaustion:int(cp.exhaustion,0,0,6),inspiration:!!cp.inspiration,spellcasting:D.casting?.find(x=>x.cls)?.ability||"",attunement:{max:int(D.attune?.max,3,0,20)},movement:{speeds:speed,units:null,hover:false,ignoredDifficultTerrain:[]},senses:{ranges:{darkvision:null,blindsight:null,tremorsense:null,truesight:null},units:null,special:""},concentration:{ability:"",limit:1}},
      details:{biography:{value:P("Story",dt.story)+P("Allies",dt.allies)+P("Notes",dt.notes),public:""},race:race?race._id:"",background:bg?bg._id:"",originalClass:first?first._id:"",xp:{value:int(dt.xp,0,0,1e7)},appearance:text(dt.look,5000),trait:text(dt.trait,5000),ideal:text(dt.ideal,5000),bond:text(dt.bond,5000),flaw:text(dt.flaw,5000),...Object.fromEntries(["alignment","gender","eyes","height","faith","hair","skin","age","weight"].map(k=>[k,text(dt[k],200)]))},
      traits:{size:size||D.size||"med",...Object.fromEntries(["di","dr","dv"].map(k=>[k,{value:[...T[k]],custom:"",bypasses:[]}])),ci:{value:[...T.ci],custom:""},languages:{value:[...T.languages],custom:"",communication:{}},weaponProf:{value:[...T.weapon],custom:"",mastery:{value:[...T.mastery],bonus:[]}},armorProf:{value:[...T.armor],custom:""}},
      currency:Object.fromEntries(COIN.map(k=>[k,int(c.coin?.[k],0,0)])),
      skills:Object.fromEntries(Object.entries(skillAb).map(([k,ability])=>[k,{ability,value:T.skills[k]||0}])),
      tools:Object.fromEntries(Object.entries(T.tools).map(([k,value])=>[k,{value,ability:toolBase().get(k)?.ability||"int"}])),
      spells,bonuses:{spell:{dc:""}},resources:Object.fromEntries(["primary","secondary","tertiary"].map(k=>[k,{value:0,max:0,sr:false,lr:false,label:""}])),favorites:[]
    },
    prototypeToken:{name:text(c.name,200)||"Unnamed",displayName:20,displayBars:20,actorLink:true,disposition:1,width:wide,height:wide,texture:{src:"systems/dnd5e/icons/svg/actors/character.svg"},bar1:{attribute:"attributes.hp"},bar2:{attribute:null},sight:{enabled:true,range:dv,angle:360,visionMode:dv?"darkvision":"basic",...(dv?{saturation:-1}:{})}},
    items,effects:act,folder:null,sort:0,ownership:{default:0},
    // Kept so the same file can come back here without losing anything. Foundry ignores flags it doesn't know.
    flags:{dnd5e:{},dynera:{v:1,id:c.id,build:copy({...keep,details:undefined}),brew:copy(brew),portrait}},_stats:stats()
  };
  if(c.details?.portrait)warn.push("The portrait can't travel in the file. Set the picture by hand in Foundry.");
  if(c.now?.wild)warn.push(`${c.name||"This character"} is in the shape of a ${R.get(c.now.wild)?.name||"creature"}. The file has their own body.`);
  if(arr(c.extras).length)warn.push("Companions aren't in this file. Add them to Foundry as their own actors.");
  Object.defineProperty(actor,"warnings",{value:uniq(warn),enumerable:false});return actor;
}
/** Changes a player made to one of their items. */
function tweak(s,over,e,o){
  const y=s.system,has=k=>over[k]!==undefined;if(over.name)s.name=text(over.name,200);if(has("desc"))y.description={...obj(y.description),value:text(over.desc,MAXTEXT)};if(has("weight"))y.weight={value:numb(over.weight),units:"lb"};if(has("cost"))y.price=price(over.cost);if(has("rarity")){delete y.rarity;y.rarities=rarity(over.rarity)}if(has("attune"))y.attunement=over.attune?"required":"";
  const b=["dmg","vers","range","props","mastery","armor","magic","uses","act","fx","sub","base"].some(has)?BUILD.item(e,o):null;if(!b||b.type!==s.type)return;const z=b.system;
  if(has("dmg")||has("vers"))y.damage=z.damage;if(has("range"))y.range=z.range;if(has("props"))y.properties=z.properties;if(has("mastery"))y.mastery=z.mastery;if(has("armor"))Object.assign(y,{armor:z.armor,strength:z.strength,properties:z.properties});if(has("magic")){if(s.type==="equipment")y.armor={...obj(y.armor),magicalBonus:z.armor.magicalBonus};else y.magicalBonus=z.magicalBonus;if(+over.magic)y.properties=uniq([...arr(y.properties),"mgc"])}
  if(has("uses"))y.uses=z.uses;if(has("sub")||has("base"))y.type={...obj(y.type),...z.type};if(has("act"))y.activities=z.activities;if(has("fx"))s.effects=b.effects;
}

/* ---------- files ---------- */
const fileName=n=>(String(n||"Character").replace(/[\\/:*?"<>|\u0000-\u001f]+/g," ").replace(/\s+/g," ").trim().slice(0,80)||"Character");
/** Saves text as a file. The only thing here that needs a page. */
export function save(name,data){const a=document.createElement("a"),u=URL.createObjectURL(new Blob([typeof data==="string"?data:JSON.stringify(data,null,1)],{type:"application/json"}));a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),2e4)}
/** Downloads the actor for Foundry. Resolves to {warnings}: sentences to show as they are, the portrait included. */
export async function exportFoundry(c,R){R??=await E.loadRules();await Promise.all([whole(c,R),books()]);const a=toActor(c,R,await loadRaw());save(`${fileName(c.name)} - Foundry.json`,a);return{warnings:a.warnings}}
export const ourFile=c=>({kind:"dynera-character",v:1,character:copy(c)});
export function exportFile(c){save(`${fileName(c.name)}.dynera.json`,ourFile(c))}

/* ---------- reading files back ---------- */
/** Cuts anything from a file down to plain data: known depth, length and count, and no odd keys. */
export function tame(v,d=0){
  if(v===null||typeof v==="boolean")return v;if(typeof v==="number")return Number.isFinite(v)?v:0;if(typeof v==="string")return v.length>MAXTEXT&&!v.startsWith("data:image/")?v.slice(0,MAXTEXT):v.slice(0,3e5);
  if(typeof v!=="object"||d>24)return null;if(Array.isArray(v))return v.slice(0,3000).map(x=>tame(x,d+1));
  const o={};let n=0;for(const k of Object.keys(v)){if(k==="__proto__"||k==="constructor"||k==="prototype"||k.length>200)continue;if(++n>5000)break;o[k]=tame(v[k],d+1)}return o;
}
const okPic=p=>typeof p==="string"&&p.length<2e5&&/^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(p)?p:"";
const freshId=()=>"c"+Array.from(globalThis.crypto.getRandomValues(new Uint8Array(17)),x=>(x%36).toString(36)).join("");
const BREW=["features","species","backgrounds","feats","classes","subclasses","spells","items","creatures"];
export const cleanBrew=b=>Object.fromEntries(BREW.map(k=>[k,arr(b?.[k]).filter(e=>e&&typeof e==="object"&&typeof e.name==="string"&&/^[\w-]{3,64}$/.test(e.id||"")).slice(0,300).map(e=>({...e,name:e.name.slice(0,200)}))]));
/** Reads one of our files or a Foundry character. Throws an Error with a message that can be shown as it is. The character gets a new id. */
export async function readFile(txt,R){
  if(typeof txt!=="string")txt=await txt?.text?.()??"";if(txt.length>MAXFILE)throw Error("That file is too big to be a character.");
  let d;try{d=JSON.parse(txt.replace(/^\uFEFF/,""))}catch{throw Error("That file could not be read. Pick the .json file you exported.")}
  d=tame(d);if(!d||typeof d!=="object"||Array.isArray(d))throw Error("That file isn't a character.");
  const own=d.kind==="dynera-character"?d.character:d.v===1&&Array.isArray(d.classes)&&d.base?d:null;
  if(own){if(typeof own!=="object"||!Array.isArray(own.classes))throw Error("That file isn't a character.");own.brew=cleanBrew(own.brew);const c=E.mend(own);c.id=freshId();c.name=text(c.name,200)||"Unnamed";c.details={...obj(c.details),portrait:okPic(c.details?.portrait)};c.saved=Date.now();return{kind:"dynera",character:c}}
  if(d.system&&(d.type==="character"||d.type===undefined&&d.system.abilities)){R??=await E.loadRules();const need=k=>new RegExp(`"x${k}[a-z0-9]{14}"`).test(txt);await Promise.all([need("i")&&E.loadMore(R,"items"),need("c")&&E.loadMore(R,"creatures")]);return{kind:"foundry",character:fromActor(d,R)}}
  if(d.type&&d.system)throw Error(d.type==="npc"?"That is a Foundry monster or NPC. Import it on the Homebrew page instead.":"That is a Foundry item. Only player characters can be read here.");
  throw Error("That file isn't a character from here or from Foundry.");
}

const NAME=s=>slugOf(String(s||"").replace(/\s*\((legacy|2014|2024)\)\s*/gi," "));
// Names that changed between the 2014 and 2024 rules.
const ALIAS={"the-fiend":"fiend-patron","draconic-bloodline":"draconic-sorcery","school-of-evocation":"evoker","way-of-the-open-hand":"warrior-of-the-open-hand","hempen-rope":"rope","silk-rope":"rope","arrow":"arrows","crossbow-bolt":"bolts","sling-bullet":"bullets-sling","ink-bottle":"ink","oil-flask":"oil","map-or-scroll-case":"case-map-or-scroll","scroll-case":"case-map-or-scroll","piton":"iron-spike","half-orc":"orc","stick-of-incense":"incense"};
const strip=s=>text(s,MAXTEXT).replace(/@(?:UUID|Compendium|Item)\[[^\]]*\]\{([^}]*)\}/g,"$1").replace(/@\w+\[[^\]]*\](?:\{([^}]*)\})?/g,"$1").replace(/\[\[\/?(?:r|roll|damage|heal)?\s*([^\]]*)\]\](?:\{([^}]*)\})?/g,(m,a,b)=>b||a).replace(/&(?:amp;)?Reference\[([^\]=]*)(?:=[^\]]*)?\](?:\{([^}]*)\})?/g,(m,a,b)=>b||a);
const secs=o=>obj(o);
/* Foundry items that aren't in the open rules -> homebrew in our own shape. */
const dmgIn=d=>{if(Array.isArray(d))return{f:String(d[0]||"").replace(/\[[^\]]*\]/g,""),types:d[1]?[d[1]]:[]};if(!d)return null;const f=d.custom?.enabled?d.custom.formula:`${d.number&&d.denomination?`${d.number}d${d.denomination}`:""}${d.bonus?(d.number&&d.denomination?/^\s*-/.test(d.bonus)?"":"+":"")+d.bonus:""}`;if(!f)return null;const sc=d.scaling||{},up=sc.mode&&(sc.formula||sc.number&&d.denomination&&`${sc.number}d${d.denomination}`);return{f:String(f),types:arr(d.types).filter(x=>DTYPE.has(x)),...(up?{up:{per:"slot",f:String(up),...(sc.mode==="half"?{every:2}:{})}}:{})}};
function actsIn(i){
  const s=i.system,list=Object.values(obj(s.activities));
  if(list.length)return list.filter(a=>a&&a.type!=="forward").slice(0,20).map(a=>{const T={attack:"attack",save:"save",damage:"damage",heal:"heal",check:"check"}[a.type]||"utility",o={id:fid(a._id||a.type),type:T,time:(i.type==="spell"&&!a.activation?.override?s.activation?.type:a.activation?.type)||"special"};if(a.name)o.name=text(a.name,120);
    if(T==="attack"){const sp=a.attack?.type?.classification==="spell",m=a.attack?.type?.value!=="ranged";o.ability=sp&&!AB.includes(a.attack?.ability)?"spell":text(a.attack?.ability,3);o.kind=sp?m?"mspell":"rspell":m?"melee":"ranged";if(a.attack?.bonus)o.bonus=text(a.attack.bonus,60)}
    if(T==="save"){const c=a.save?.dc?.calculation,n=Number(a.save?.dc?.formula);o.dc={ability:arr(a.save?.ability).filter(x=>AB.includes(x)),calc:AB.includes(c)?c:c?"spellcasting":Number.isFinite(n)&&n?"flat":"spellcasting"};if(o.dc.calc==="flat")o.dc.flat=n;o.half=a.damage?.onSave==="half"}
    const D=(T==="heal"?[a.healing]:arr(a.damage?.parts)).map(dmgIn).filter(Boolean);if(D.length)o.dmg=D;if(i.type==="spell"&&s.level===0)D.forEach(x=>{if(x.up)x.up.per="cantrip"});const t=arr(a.consumption?.targets).find(x=>x?.type==="itemUses");if(t)o.use=int(t.value,1,0,99);return o});
  // Before version 4 an item had one action written straight on it.
  const k=s.actionType;if(!k)return[];const o={id:"main",time:s.activation?.type||"action",type:/ak$/.test(k)?"attack":k==="save"?"save":k==="heal"?"heal":arr(s.damage?.parts).length?"damage":"utility"};if(o.type==="attack"){o.kind=({mwak:"melee",rwak:"ranged",msak:"mspell",rsak:"rspell"})[k];o.ability=/sak/.test(k)?"spell":text(s.ability,3)}
  if(o.type==="save"){o.dc={ability:[s.save?.ability].filter(x=>AB.includes(x)),calc:s.save?.scaling==="flat"?"flat":"spellcasting",...(s.save?.scaling==="flat"?{flat:int(s.save.dc,10)}:{})};o.half=/half/i.test(s.description?.value||"")}
  const D=arr(s.damage?.parts).map(dmgIn).filter(x=>x?.f);if(D.length&&i.type!=="weapon")o.dmg=D;return[o]}
const fxIn=i=>arr(i.effects).filter(e=>e&&e.type!=="enchantment").flatMap(e=>arr(e.system?.changes||e.changes).filter(c=>c?.key&&/^(system|flags\.dnd5e)\./.test(c.key)).map(c=>({key:text(c.key,120),mode:typeof c.type==="string"?c.type:["custom","multiply","add","downgrade","upgrade","override"][c.mode]||"add",value:typeof c.value==="object"?"":c.value,...(e.disabled||e.transfer===false?{off:true,when:text(e.name,80)}:{})}))).slice(0,60);
const usesIn=u=>{const max=u?.max;if(max===undefined||max===null||max===""||max===0)return null;const r=arr(u.recovery)[0],per=r?.period||(typeof u.per==="string"?u.per:"");return{max:String(max),per:({sr:"sr",lr:"lr",dawn:"day",dusk:"day",day:"day",daily:"day"})[per]||"charges",...(r?.type==="formula"&&r.formula?{recover:String(r.formula)}:{})}};
const gp=p=>typeof p==="object"&&p?numb(p.value)*({pp:10,gp:1,ep:.5,sp:.1,cp:.01}[p.denomination]||1):numb(p);
const hid=(i,t)=>"hb-"+fid(`${t}|${i.name}|${i._id}`).slice(0,8).toLowerCase();
const propsIn=p=>Array.isArray(p)?p.map(String):Object.entries(obj(p)).filter(x=>x[1]).map(x=>x[0]);
const IN={
  item(i){const s=i.system,t=s.type?.value??s.weaponType??s.armor?.type??s.consumableType??"",P=propsIn(s.properties).filter(x=>WPROP.has(x)),w=i.type==="weapon",a=i.type==="equipment"&&["light","medium","heavy","shield"].includes(t),b=s.damage?.base||(arr(s.damage?.parts)[0]&&(()=>{const d=dmgIn(arr(s.damage.parts)[0]),m=d.f.match(/(\d+)d(\d+)/);return m&&{number:+m[1],denomination:+m[2],types:d.types}})()),v=s.damage?.versatile,vm=typeof v==="string"?v.match(/(\d+)d(\d+)/):null,mg=int(s.magicalBonus??s.attackBonus??s.armor?.magicalBonus,0,0,10);
    return{kind:w?"weapon":a?t==="shield"?"shield":"armor":i.type==="tool"?"tool":i.type==="consumable"?t==="ammo"?"ammo":"consumable":i.type==="container"||i.type==="backpack"?"container":i.type==="equipment"?"magic":"gear",sub:text(t,20),base:text(s.type?.baseItem??s.baseItem,40),weight:numb(typeof s.weight==="object"?s.weight?.value:s.weight),cost:gp(s.price),rarity:text(arr(s.rarities)[0]??s.rarity,20),attune:s.attunement==="required"||s.attunement===1||s.attunement===2,
      dmg:w&&b?.denomination?{n:int(b.number,1,0,50),d:int(b.denomination,6,0,100),type:arr(b.types)[0]||"slashing",...(b.bonus&&!/@/.test(b.bonus)?{bonus:b.bonus}:{})}:null,vers:P.includes("ver")&&(v?.denomination||vm)?{n:int(v?.number??vm?.[1],1),d:int(v?.denomination??vm?.[2],8)}:null,range:w?{...(s.range?.value&&/R$/.test(t)|P.includes("thr")?{near:numb(s.range.value),far:numb(s.range.long)}:{}),...(P.includes("rch")?{reach:10}:{})}:null,props:P,mastery:text(s.mastery,20)||null,
      armor:a?{ac:int(s.armor?.value,10,0,40),dex:t==="heavy"||t==="shield"?0:t==="medium"?2:null,type:t,str:int(s.strength),stealthDis:propsIn(s.properties).includes("stealthDisadvantage")||!!s.stealth,magic:mg}:null,magic:mg,uses:usesIn(s.uses),act:w?actsIn(i).filter(a=>a.type!=="attack"):actsIn(i),fx:fxIn(i)}},
  spell(i){const s=i.system,P=propsIn(s.properties).concat(Object.entries(obj(s.components)).filter(x=>x[1]===true).map(x=>({vocal:"vocal",somatic:"somatic",material:"material",ritual:"ritual",concentration:"concentration"})[x[0]])),t=s.activation?.type||"action",u=s.duration?.units,N={inst:"Instantaneous",perm:"Until dispelled",spec:"Special",turn:"turn",round:"round",minute:"minute",hour:"hour",day:"day"},n=s.duration?.value,r=s.range||{},z=s.target?.template?.type?{type:s.target.template.type,size:+s.target.template.size||0}:null,T={action:"Action",bonus:"Bonus Action",reaction:"Reaction"};
    return{level:int(s.level,0,0,9),school:["abj","con","div","enc","evo","ill","nec","trs"].includes(s.school)?s.school:"evo",time:T[t]||`${s.activation?.value||s.activation?.cost||1} ${t}`,timeType:t,range:r.units==="ft"||r.units==="mi"?`${r.value} ${r.units==="mi"?"miles":"feet"}`:({touch:"Touch",self:"Self",spec:r.special||"Special",any:"Unlimited"})[r.units]||"Self",...(z?{area:z}:{}),v:P.includes("vocal"),s:P.includes("somatic"),m:P.includes("material")?text(s.materials?.value,300)||"a component":"",cost:int(s.materials?.cost,0,0),consumed:!!s.materials?.consumed,dur:N[u]&&n?`${n} ${N[u]}${+n===1?"":"s"}`:N[u]||"Instantaneous",conc:P.includes("concentration"),ritual:P.includes("ritual"),act:actsIn(i),classes:[]}},
  feat(i){return{cat:({origin:"origin",fightingStyle:"fightingStyle",epicBoon:"epicBoon"})[i.system.type?.subtype]||"general",level:0,prereq:text(i.system.requirements,200),repeat:true,adv:[],uses:usesIn(i.system.uses),act:actsIn(i),fx:fxIn(i)}}
};
const shell=(i,t)=>({id:hid(i,t),slug:text(i.system.identifier,60)||slugOf(i.name),name:text(i.name,200)||"Unnamed",desc:strip(i.system.description?.value),...(/^(Compendium\.[\w.-]{5,150}|Item\.\w{16})$/.test(i._stats?.compendiumSource||i.flags?.dnd5e?.sourceId||"")?{from:i._stats?.compendiumSource||i.flags.dnd5e.sourceId}:{})});
/** A Foundry advancement in our ADV shape. `ref` turns a compendium link into one of our ids (or null). */
function advIn(list,ref){const out=[];for(const a of Array.isArray(list)?list:Object.values(obj(list))){if(!a||typeof a!=="object")continue;const c=obj(a.configuration),b={id:fid(a._id||a.type+a.level),level:int(a.level,0,0,20),title:text(a.name||a.title,120)};
  if(a.type==="HitPoints")out.push({...b,level:1,type:"hp"});else if(a.type==="Subclass")out.push({...b,type:"subclass"});else if(a.type==="Size")out.push({...b,type:"size",from:arr(c.sizes)});
  else if(a.type==="ItemGrant"){const refs=arr(c.items).map(x=>ref(typeof x==="string"?x:x?.uuid)).filter(Boolean);if(refs.length)out.push({...b,type:"grant",refs})}
  else if(a.type==="AbilityScoreImprovement")out.push({...b,type:"asi",points:int(c.points,2),cap:int(c.cap,2),fixed:Object.fromEntries(Object.entries(obj(c.fixed)).filter(x=>x[1])),locked:arr(c.locked),feat:true,max:20});
  else if(a.type==="Trait"){const K=k=>{const p=String(k).split(":");return["languages","weapon"].includes(p[0])?`${p[0]}:${p.at(-1)}`:k};out.push({...b,type:"trait",fixed:arr(c.grants).map(K),pick:arr(c.choices).map(x=>({count:int(x?.count,1),from:arr(x?.pool).map(K)})),mode:c.mode||"default",...(a.classRestriction?{only:a.classRestriction}:{})})}
  else if(a.type==="ScaleValue"){const v={};for(const[l,x]of Object.entries(obj(c.scale)))v[l]=c.type==="dice"?`${x?.number??x?.n??""}d${x?.faces??x?.die??6}`:x?.value;out.push({...b,type:"scale",slug:slugOf(c.identifier||b.title),kind:c.type==="numeric"?"number":c.type||"string",values:v})}
  else if(a.type==="ItemChoice"){const from=arr(c.pool).map(x=>ref(typeof x==="string"?x:x?.uuid)).filter(Boolean);for(const[l,x]of Object.entries(obj(c.choices)))if(from.length&&(x?.count??x))out.push({...b,level:int(l),type:"choice",from,count:int(x?.count??x,1),replace:!!x?.replacement})}}
  return out.sort((x,y)=>x.level-y.level)}

/** A Foundry character (2014 or 2024 rules) as one of ours. Known things are matched by id, then name; the rest becomes homebrew. */
export function fromActor(a,R0){
  const S=obj(a.system),mine=obj(a.flags?.dynera),kept=mine.v===1&&mine.build&&typeof mine.build==="object"?mine.build:null,items=arr(a.items).filter(i=>i&&typeof i==="object"&&i.type&&i.system&&typeof i.system==="object").slice(0,1500).map(i=>({...i,name:text(i.name,200)||"Unnamed",_id:String(i._id||"")}));
  const c=E.blank(text(a.name,200)||"Unnamed"),oldBrew=kept?cleanBrew(mine.brew):cleanBrew(null);c.brew=oldBrew;let R=E.withBrew(R0,c.brew);const at=id=>items.find(i=>i._id===id);
  const LIST={class:"classes",subclass:"subclasses",race:"species",background:"backgrounds",spell:"spells",feat:"feats"},idx={};const index=k=>{if(!idx[k]){idx[k]=new Map;for(const e of arr(R[k])){for(const n of[e.slug,NAME(e.name)])if(n&&!idx[k].has(n))idx[k].set(n,e.id)}}return idx[k]};
  const idOf=u=>{const i=String(u||"").split(".").pop();if(R.get(i))return i;for(const k of BREW)for(const e of arr(c.brew[k]))if(fid(e.id)===i)return e.id;return null};
  const refs=new Map,match=i=>{if(refs.has(i))return refs.get(i);let r=i.flags?.dynera?.ref;r=r&&R.get(r)?r:null;r||=[i._stats?.compendiumSource,i.flags?.dnd5e?.sourceId,i.flags?.core?.sourceId].map(u=>u&&/24\.|^Item\./.test(u)?idOf(u):null).find(Boolean)||null;
    if(!r){const ks=i.type==="feat"?["features","feats"]:[LIST[i.type]||"items"],ns=[i.system.identifier,NAME(i.name),NAME(i.name).replace(/^(.+)-of-the-(.+)$/,"$2"),NAME(i.name.split(/[:(]/)[0]),NAME(i.name.split(",").reverse().join(" "))];
      if(i.type==="race")ns.push(...NAME(i.name).split("-").reverse());ns.push(...ns.map(n=>ALIAS[n]).filter(Boolean));for(const n of ns){for(const k of ks)if(n&&index(k).has(n)){r=index(k).get(n);break}if(r)break}}refs.set(i,r);return r};
  const brew=(k,e)=>{if(!c.brew[k].some(x=>x.id===e.id))c.brew[k].push(e);R=E.withBrew(R0,c.brew);for(const x in idx)delete idx[x];return e.id};
  const featRef=i=>match(i)||brew("feats",{...shell(i,"feat"),...IN.feat(i)});
  const linked=new Map;for(const i of items)for(const v of Object.values(obj(i.system.advancement))){const ad=obj(v?.value?.added);for(const[k,u]of Object.entries(ad))for(const[id,x]of typeof u==="string"?[[k,u]]:Object.entries(obj(u)))if(at(id))linked.set(String(x).split(".").pop(),at(id))}
  const linkRef=u=>{const r=idOf(u);if(r)return r;const id=String(u||"").split(".").pop(),i=linked.get(id)||items.find(x=>[x._stats?.compendiumSource,x.flags?.dnd5e?.sourceId,x.flags?.core?.sourceId].some(s=>s&&String(s).endsWith("."+id)));if(!i)return null;if(match(i))return match(i);const x=brew("features",{...shell(i,"feature"),src:"class",of:"",uses:usesIn(i.system.uses),act:actsIn(i),fx:fxIn(i),adv:[]});refs.set(i,x);return x};

  /* who they are */
  const O=[];const one=(t,k,mk)=>{const i=items.find(x=>x.type===t);if(!i)return null;let r=match(i);if(!r){r=brew(k,{...shell(i,t),...mk(i)});refs.set(i,r)}O.push([i,r]);return r};
  c.species=one("race","species",i=>({size:[S.traits?.size||"med"],speed:Object.fromEntries(Object.entries(obj(i.system.movement?.speeds||i.system.movement)).filter(([k,v])=>["walk","fly","swim","climb","burrow"].includes(k)&&+v).map(([k,v])=>[k,+v])),darkvision:int(i.system.senses?.ranges?.darkvision??i.system.senses?.darkvision),adv:advIn(i.system.advancement,linkRef).filter(x=>x.type!=="asi")}));
  c.background=one("background","backgrounds",i=>{const A=advIn(i.system.advancement,linkRef);return{abilities:AB,feat:null,skills:A.filter(x=>x.type==="trait").flatMap(x=>x.fixed).filter(k=>/^skills/.test(k)).map(last),tools:[],adv:A}});
  if(!c.species&&typeof S.details?.race==="string"){const n=NAME(S.details.race);c.species=index("species").get(n)||null}if(!c.background&&typeof S.details?.background==="string")c.background=index("backgrounds").get(NAME(S.details.background))||null;
  const cl=items.filter(i=>i.type==="class").sort((x,y)=>(y._id===S.details?.originalClass)-(x._id===S.details?.originalClass)).slice(0,12);
  c.classes=cl.map((i,n)=>{let r=match(i);const s=i.system,die=int(String(s.hd?.denomination||s.hitDice||"d8").replace(/\D/g,""),8);
    if(!r){r=brew("classes",{...shell(i,"class"),hd:die,primary:arr(s.primaryAbility?.value),saves:arr(s.saves),armor:[],weapons:[],caster:["full","half","pact","third"].includes(s.spellcasting?.progression)?s.spellcasting.progression:"none",ability:AB.includes(s.spellcasting?.ability)?s.spellcasting.ability:null,prepared:null,subLevel:3,equip:[],multi:{abilities:[],armor:[],weapons:[],skills:0},adv:advIn(s.advancement,linkRef),spells:[]});refs.set(i,r)}
    O.push([i,r]);const sub=items.find(x=>x.type==="subclass"&&(x.system.classIdentifier===(s.identifier||NAME(i.name))||cl.length===1));let sr=null;
    if(sub){sr=match(sub);if(!sr){sr=brew("subclasses",{...shell(sub,"subclass"),cls:R.get(r)?.slug||NAME(i.name),adv:advIn(sub.system.advancement,linkRef),...(sub.system.spellcasting?.progression&&sub.system.spellcasting.progression!=="none"?{caster:sub.system.spellcasting.progression,ability:sub.system.spellcasting.ability}:{})});refs.set(sub,sr)}O.push([sub,sr])}
    const L=int(s.levels,1,1,20),h=obj(Object.values(obj(s.advancement)).find(x=>x?.type==="HitPoints")?.value);c.now.hd[r]=int(s.hd?.spent??s.hitDiceUsed,0,0,L);
    return{cls:r,sub:sr,level:L,hp:Array.from({length:L},(_,k)=>!n&&!k?"max":h[k+1]==="max"||h[k+1]==="avg"?h[k+1]:+h[k+1]>0?int(h[k+1],1,1,die):"avg")}});
  let tot=0;c.classes=c.classes.filter(x=>(tot+=x.level)<=20);if(c.classes.some(x=>x.hp.some(v=>typeof v==="number")))c.hpMode="manual";
  items.filter(i=>i.type==="feat").forEach(i=>{const r=match(i);if(r)O.push([i,r])});

  /* what they chose */
  const score=Object.fromEntries(AB.map(k=>[k,int(S.abilities?.[k]?.value,10,1,30)])),used={},granted=new Set;
  const itemRef=(id,u)=>{const i=at(id);return i?i.type==="spell"?spellRef(i):featRef(i):idOf(u)},short=k=>{const p=String(k).split(":");return["languages","weapon"].includes(p[0])?`${p[0]}:${p.at(-1)}`:String(k)};
  function spellRef(i){return match(i)||(()=>{const r=brew("spells",{...shell(i,"spell"),...IN.spell(i)});refs.set(i,r);return r})()}
  for(const[i,owner]of O){const e=R.get(owner);if(!e)continue;for(const v of Object.values(obj(i.system.advancement))){if(!v||typeof v!=="object")continue;const mineAdv=arr(e.adv).filter(x=>x.id===v._id||fid(`${owner}:adv:${x.id}`)===v._id||fid(x.id)===v._id),val=obj(v.value),lv=int(v.level);
    for(const id of Object.keys(obj(val.added)))if(at(id))granted.add(id);if(v.type==="ItemChoice")for(const g of Object.values(obj(val.added)))for(const id of Object.keys(obj(g)))granted.add(id);if(val.feat)for(const id of Object.keys(obj(val.feat)))granted.add(id);
    if(v.type==="AbilityScoreImprovement"&&i.type==="background"&&val.assignments){for(const[k,n]of Object.entries(obj(val.assignments)))if(AB.includes(k)&&int(n)){c.bgBonus[k]=int(n);used[k]=(used[k]||0)+int(n)}continue}
    if(!mineAdv.length)continue;const x=mineAdv[0],key=`${owner}:${x.id}:${x.level??lv}`;
    if(v.type==="AbilityScoreImprovement"){if(val.type==="feat"&&val.feat){const[id,u]=Object.entries(obj(val.feat))[0]||[],r=id&&itemRef(id,u);if(r)c.picks[key]={feat:r}}else if(val.assignments){const as=Object.fromEntries(Object.entries(obj(val.assignments)).filter(([k,n])=>AB.includes(k)&&int(n)).map(([k,n])=>[k,int(n,0,0,10)]));if(Object.keys(as).length){for(const k in as)used[k]=(used[k]||0)+as[k];const free=Object.fromEntries(Object.entries(as).map(([k,n])=>[k,n-int(x.fixed?.[k])]).filter(y=>y[1]>0));if(Object.keys(free).length||x.points)c.picks[key]={asi:free}}}}
    else if(v.type==="Trait"){const fixed=new Set(arr(x.fixed).map(short)),g=arr(val.chosen).map(short).filter(k=>!fixed.has(k));if(g.length&&arr(x.pick).length)c.picks[key]=g.slice(0,arr(x.pick).reduce((s,p)=>s+int(p.count,1),0))}
    else if(v.type==="Size"&&val.size&&arr(x.from).length>1)c.picks[key]=val.size;
    else if(v.type==="ItemChoice")for(const[l,g]of Object.entries(obj(val.added))){const rp=obj(val.replaced)[l],list=Object.entries(obj(g)).map(([id,u])=>at(id)||idOf(u)?itemRef(id,u):null).filter(Boolean);if(!list.length)continue;let was=null;if(rp?.original){const u=Object.values(obj(val.added)).map(o=>o?.[rp.original]).find(Boolean);was=u&&idOf(u)}
      c.picks[`${owner}:${x.id}:${l}`]=was?{list,drop:was}:list}}}
  // Choices Foundry has no place for (option swaps, what a feature is tied to, ability and gear picks) come from our note.
  if(kept){const there=new Set(items.flatMap(i=>Object.keys(obj(i.system.advancement)))),word=v=>typeof v==="string"&&v.length<=200,okPick=v=>word(v)||typeof v==="number"||typeof v==="boolean"||v===null||Array.isArray(v)&&v.length<=400&&v.every(word)||v&&typeof v==="object"&&!Array.isArray(v)&&Object.keys(v).length<=12&&Object.values(v).every(x=>okPick(x)),set=v=>JSON.stringify(arr(Array.isArray(v)?v:v?.list).slice().sort());
    for(const[k,v]of Object.entries(obj(kept.picks)).slice(0,1500)){if(k.length>300||!okPick(v))continue;const p=k.split(":"),own=String(p[0]).split("#")[0],place=p.length>2&&(there.has(p[1])||there.has(fid(p[1]))||there.has(fid(`${own}:adv:${p[1]}`)));
      if(c.picks[k]===undefined){if(!place||p[0].includes("#")||/:v-|^swap:/.test(k))c.picks[k]=copy(v)}else if(v&&typeof v==="object"&&!v.asi&&!v.feat&&set(v)===set(c.picks[k]))c.picks[k]=copy(v)}}
  for(const k of AB)c.base[k]=Math.max(1,score[k]-(used[k]||0));c.method="manual";
  // Older characters have no record of each choice, so the open ones are answered from what they can do.
  const have=new Set([...Object.entries(obj(S.skills)).filter(x=>+x[1]?.value>=1).map(x=>"skills:"+x[0]),...Object.entries(obj(S.tools)).filter(x=>+x[1]?.value>=1).map(x=>"tool:"+x[0]),...arr(S.traits?.languages?.value).map(x=>"languages:"+x),...arr(S.traits?.weaponProf?.mastery?.value).map(x=>"weapon:"+x),...["dr","di"].flatMap(k=>arr(S.traits?.[k]?.value).map(x=>`${k}:${x}`))]),gives=v=>arr(R.get(v)?.adv).some(x=>x.type==="trait"&&arr(x.fixed).some(k=>/^d[ri]:/.test(k)&&have.has(k))),expert=new Set(Object.entries(obj(S.skills)).filter(x=>+x[1]?.value===2).map(x=>"skills:"+x[0])),owned=new Set(items.map(match).filter(Boolean)),norm=k=>{const p=String(k).split(":");return p[0]+":"+p.at(-1)},spent=new Set,auto=new Set,sure=new Set(items.filter(i=>i.type==="spell"&&(i.system.prepared===2||i.system.preparation?.mode==="always")&&!i.flags?.dnd5e?.advancementOrigin).map(match));
  for(let turn=0;turn<6;turn++){let moved=false;for(const q of E.check(c,R)){const was=c.picks[q.key];if(q.done||!q.key||!q.adv||was!==undefined&&!auto.has(q.key))continue;const T=q.adv.type,old=arr(was),opt=arr(q.options).filter(o=>!o.off&&!old.includes(o.value)),room=(q.count||1)-old.length;
      if(T==="trait"){const pool=q.adv.mode==="expertise"?expert:have,tag=q.adv.mode==="expertise"?"x":"",g=opt.map(o=>o.value).filter(v=>pool.has(norm(v))&&!spent.has(tag+norm(v))).slice(0,Math.max(0,room));if(g.length){c.picks[q.key]=[...old,...g];auto.add(q.key);g.forEach(v=>spent.add(tag+norm(v)));moved=true}}
      else if(T==="choice"){const free=opt.map(o=>o.value).filter(v=>!spent.has(v));let g=free.filter(v=>owned.has(v)).sort((a,b)=>sure.has(b)-sure.has(a));
        // Nothing in the file names the option, so go by what it gives: a resistance, or its spells (a druid's land).
        if(!g.length)g=free.filter(gives);if(!g.length){const n=v=>arr(R.get(v)?.adv).filter(x=>x.type==="grant").flatMap(x=>arr(x.refs)).filter(x=>owned.has(x)&&R.type(x)==="spell").length,best=free.map(v=>[n(v),v]).sort((a,b)=>b[0]-a[0]);if(best[0]?.[0]>1)g=[best[0][1]]}g=g.slice(0,Math.max(0,room));if(g.length){c.picks[q.key]=[...old,...g];auto.add(q.key);g.forEach(v=>spent.add(v));moved=true}}
      else if(T==="size"&&opt.some(o=>o.value===S.traits?.size)){c.picks[q.key]=S.traits.size;moved=true}}if(!moved)break}

  /* the rest: feats nobody granted, spells, gear, and the state of play */
  const D0=E.derive(c,R),got=new Set(arr(D0.features).map(f=>f.ref)),keptX=new Set(arr(kept?.extraFeats).map(f=>f?.ref||f));
  for(const i of items)if(i.type==="feat"&&!granted.has(i._id)&&!i.flags?.dnd5e?.advancementOrigin){const r=featRef(i);if(!got.has(r)||keptX.has(r)){const e=R.get(r);if(arr(R.feats).includes(e)||String(r).startsWith("hb-")||keptX.has(r)||arr(R.feats).some(x=>x.id===r))c.extraFeats.push(r)}}
  c.extraFeats=uniq(c.extraFeats);
  const always=new Set(arr(D0.casting).filter(x=>x.cls).flatMap(x=>arr(x.known).filter(k=>k.always).map(k=>k.ref))),casters=c.classes.filter(x=>{const e=R.get(x.cls),s=x.sub&&R.get(x.sub);return(e?.caster&&e.caster!=="none")||(s?.caster&&s.caster!=="none")}),bySlug=new Map(casters.map(x=>[R.get(x.cls).slug,x.cls]));
  for(const x of casters)c.spells[x.cls]={cantrips:[],book:[],prepared:[]};c.spells.extra=[];
  for(const i of items){if(i.type!=="spell"||granted.has(i._id)||i.flags?.dnd5e?.cachedFor||i.flags?.dnd5e?.advancementOrigin)continue;const r=spellRef(i);if(always.has(r))continue;const s=i.system,sp=R.get(r),mode=s.method||s.preparation?.mode||"spell",src=String(s.sourceItem||s.sourceClass||"").split(":").pop(),can=casters.filter(x=>{const e=R.get(x.cls);return arr(e.spells).includes(r)||arr(sp.classes).includes(e.slug)});
    const k=bySlug.get(src)||(["spell","pact","prepared","always",""].includes(mode)?(can[0]||casters[0])?.cls:null),prep=s.prepared!==undefined?s.prepared:s.preparation?.prepared||mode==="always"?1:0;
    if(!k||(prep===2&&!bySlug.has(src))){const free=s.uses?.max&&arr(s.uses.recovery)[0]?.period;c.spells.extra.push({ref:r,from:"Foundry",ability:AB.includes(s.ability)?s.ability:D0.casting?.[0]?.ability||"int",...(free?{free}:{})});continue}
    const b=c.spells[k],book=R.get(k).slug==="wizard"||arr(kept?.spells?.[k]?.book).length;if(sp.level===0)b.cantrips.push(r);else{
      // A cleric or druid's unprepared spells are remembered too, so they go back out with the character.
      if(book||prep!==undefined&&!+prep)b.book.push(r);if(+prep||!book&&prep===undefined||mode==="pact"||["bard","sorcerer","ranger","warlock"].includes(R.get(k).slug))b.prepared.push(r)}}
  if(kept){const here=new Set(items.filter(i=>i.type==="spell").map(match));for(const x of casters)for(const l of["cantrips","book","prepared"])for(const q of arr(kept.spells?.[x.cls]?.[l]))if(always.has(q)&&here.has(q)&&(l!=="book"||R.get(q)?.level))c.spells[x.cls][l].push(q)}
  for(const k in c.spells)if(k!=="extra")for(const l in c.spells[k])c.spells[k][l]=uniq(c.spells[k][l]);
  if(kept?.spells?.extra)c.spells.extra=c.spells.extra.map(x=>{const o=arr(kept.spells.extra).find(y=>y?.ref===x.ref);return o?{...x,from:text(o.from,80),...(o.free?{free:o.free}:{})}:x});
  const things=items.filter(i=>!(i.system.type?.value==="natural"&&/^unarmed/i.test(i.name))&&["weapon","equipment","consumable","tool","loot","container","backpack"].includes(i.type)),uids=new Map(things.map((i,n)=>[i._id,text(i.flags?.dynera?.uid,40)||"i"+fid(i._id+n).slice(0,8)])),oldItems=new Map(arr(kept?.items).map(x=>[x?.uid,x]));
  c.items=things.map(i=>{const s=i.system,r=match(i),old=oldItems.get(i.flags?.dynera?.uid),e=r&&R.get(r),isItem=e&&(old?old.ref===r||old.custom?.id===r:arr(R.items).some(x=>x.id===r));const o={uid:uids.get(i._id),ref:old?old.ref??null:isItem?r:null,custom:old?old.custom??null:null,qty:int(s.quantity,1,0,1e6),equipped:!!s.equipped,attuned:!!s.attuned||s.attunement===2};
    const sid=/\.equipment24\.Item\.(\w{16})$/.exec(i._stats?.compendiumSource||i.flags?.dnd5e?.sourceId||"")?.[1];if(o.ref&&sid&&sid!==o.ref)o.src=sid;
    if(!o.ref&&!o.custom)o.custom={...shell(i,"item"),...IN.item(i)};if(old?.over)o.over=old.over;if(old?.notes)o.notes=old.notes;const base=o.ref?R.get(o.ref)?.name:o.custom.name;if(i.name!==base&&(!old?.over?.name||old.name))o.name=i.name;const p=s.container&&uids.get(s.container);if(p)o.in=p;const sp=int(s.uses?.spent??(s.uses?.value!=null&&+s.uses.max?+s.uses.max-s.uses.value:0),0,0,9999);if(sp)o.spent=sp;return o});
  for(const k of COIN)c.coin[k]=int(S.currency?.[k],0,0,1e9);
  for(const[i,r]of O)if(i.type==="feat"){const sp=int(i.system.uses?.spent??(i.system.uses?.value!=null&&+i.system.uses.max?+i.system.uses.max-i.system.uses.value:0),0,0,9999);if(sp)c.now.uses[r]=sp}
  const A=obj(S.attributes),n=c.now,dt=obj(S.details),pl=h=>text(h,MAXTEXT).replace(/<\/(p|h\d|li|div)>/gi,"\n\n").replace(/<br\s*\/?>/gi,"\n").replace(/<[^>]*>/g,"").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&nbsp;/g," ").replace(/&amp;/g,"&").replace(/\n{3,}/g,"\n\n").trim();
  n.temp=int(A.hp?.temp,0,0);n.death={ok:int(A.death?.success,0,0,3),bad:int(A.death?.failure,0,0,3)};n.exhaustion=int(A.exhaustion,0,0,6);n.inspiration=!!A.inspiration;n.conditions=uniq(arr(a.effects).flatMap(e=>e?.disabled?[]:arr(e?.statuses)).filter(s=>arr(R.misc?.conditions).some(x=>x.slug===s)&&s!=="exhaustion"));
  c.details={...c.details,...Object.fromEntries(["alignment","gender","eyes","height","faith","hair","skin","age","weight","trait","ideal","bond","flaw"].map(k=>[k,text(dt[k],5000)])),look:text(dt.appearance,5000),xp:int(dt.xp?.value,0,0,1e7),portrait:okPic(mine.portrait)};
  const bio=pl(dt.biography?.value),cut=kept&&bio.match(/^(?:Story\n+([\s\S]*?))?(?:(?:^|\n\n)Allies\n+([\s\S]*?))?(?:(?:^|\n\n)Notes\n+([\s\S]*))?$/);if(cut&&bio)Object.assign(c.details,{story:cut[1]||"",allies:cut[2]||"",notes:cut[3]||""});else c.details.story=bio;
  // Things Foundry has no place for come back from the note we left in the file.
  if(kept){for(const k of["over","bonus","fxOn","opts","method","hpMode","made","extras"])if(kept[k]!==undefined)c[k]=kept[k];if(kept.base&&AB.every(k=>int(kept.base[k],-1)===c.base[k]||c.over?.[`abilities.${k}.score`]!==undefined))c.base=Object.fromEntries(AB.map(k=>[k,int(kept.base[k],10,1,30)]));if(kept.now?.conc)n.conc=kept.now.conc;
    if(R.type(kept.now?.wild)==="creature"){n.wild=kept.now.wild;if(typeof kept.now.wildBy==="string")n.wildBy=kept.now.wildBy.slice(0,40);if(/polymorph|shapechange/.test(n.wildBy||""))n.temp=Math.max(n.temp,int(kept.now.temp,0,0))}

    for(const x of c.classes){const o=arr(kept.classes).find(y=>y?.cls===x.cls);if(o&&o.level===x.level&&Array.isArray(o.hp))x.hp=o.hp}}
  else{const flat=A.ac?.override??(A.ac?.calc==="flat"?A.ac.flat:null);if(+flat)c.over.ac=int(flat);if(+A.hp?.max&&c.classes.length)c.over["hp.max"]=int(A.hp.max)}
  // Effects switched on or off in Foundry since.
  c.fxOn={...obj(c.fxOn)};for(const i of items){const ref=refs.get(i)||match(i),e=ref&&R.get(ref),L=arr(i.effects).filter(x=>x&&x.type!=="enchantment"&&x.transfer!==false);if(!e||!L.length)continue;const k=uids.get(i._id)||ref,was=c.fxOn[k]!==undefined?k:c.fxOn[ref]!==undefined?ref:null,off=arr(e.fx).filter(f=>f.off&&f.when!=="enchant");
    if(was&&off.length&&L.every(x=>x.disabled))delete c.fxOn[was];else if(!was&&off.length){const on=L.find(x=>!x.disabled&&off.some(f=>f.when===x.name));if(on)c.fxOn[k]=new Set(off.map(f=>f.when)).size>1?on.name:true}}
  // Training the 5.5e build doesn't give (2014 characters mostly) is kept as bonuses, so nothing is lost.
  {const X=E.derive(E.unshift(E.mend(c)),R),low=l=>new Set(arr(l).map(x=>last(x).toLowerCase())),plus=(key,value)=>{if(!c.bonus.some(b=>b.key===key&&String(b.value)===String(value)))c.bonus.push({key,value,mode:typeof value==="number"?"upgrade":"add",label:"From Foundry"})},lists=[["traits.languages.value",S.traits?.languages?.value,X.profs?.languages],["traits.weaponProf.value",S.traits?.weaponProf?.value,X.profs?.weapons],["traits.armorProf.value",S.traits?.armorProf?.value,X.profs?.armor],["traits.toolProf.value",Object.entries(obj(S.tools)).filter(x=>+x[1]?.value>=1).map(x=>x[0]),X.profs?.tools],...["dr","di","dv","ci"].map(k=>[`traits.${k}.value`,S.traits?.[k]?.value,X.defenses?.[k]])];
    for(const[k,v]of Object.entries(obj(S.skills)))if(X.skills?.[k]&&+v?.value>X.skills[k].prof&&+v.value>=1)plus(`skills.${k}.value`,int(v.value,1,1,2));for(const k of AB)if(S.abilities?.[k]?.proficient&&!X.abilities[k].saveProf)plus(`abilities.${k}.proficient`,1);
    for(const[k,want,got]of lists){const g=low(got);for(const v of arr(want))if(/^[A-Za-z]{2,30}$/.test(v)&&!g.has(v.toLowerCase()))plus(k,v)}}
  for(const k of BREW)c.brew[k]=c.brew[k].slice(0,300);
  let m=E.mend(c);const D=E.derive(m,R),sl=obj(S.spells);for(let l=1;l<=9;l++){const v=sl["spell"+l]?.value,mx=D.slots?.[l]?.max;if(mx&&v!==undefined&&v!==null)m.now.slots[l]=int(mx-v,0,0,mx)}if(D.pact&&sl.pact?.value!=null)m.now.pact=int(D.pact.max-sl.pact.value,0,0,D.pact.max);
  const hp=A.hp?.value;if(hp!=null)m.now.hp=int(hp)>=D.hp.max?null:int(hp,0,0);m.id=freshId();m.saved=Date.now();return m;
}
