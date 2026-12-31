import {J} from "../lib/auth.js";import {site} from "../lib/session.js";
export const maxDuration=15;
// Fetches one public character sheet for its player, so the browser can turn it into a character here.
// Only a number is accepted and the address is fixed. Account names, pictures, the campaign and everyone else in it are left out of the answer.
const HOST="https://character-service.dndbeyond.com/character/v5/character/",MAX=3145728,WAIT=8000;
const bad=(m,s=400,why)=>{const r=J({error:m,final:s<500&&s!==429,why},s);r.headers.set("cache-control","no-store");return r};
const PRIVATE="That sheet is private. On D&D Beyond, open the character, go to its settings, set the character's privacy to Public, save, then try again.";

// A light limit. Each running copy of the server counts for itself.
const hits=new Map();
function fast(who,max){const t=Math.floor(Date.now()/6e4);if(hits.size>1000)hits.clear();const h=hits.get(who);if(!h||h.t!==t){hits.set(who,{t,n:1});return false}return++h.n>max}
// Only this site's own pages may use it. Browsers don't send Origin on a plain GET, so the other two headers decide.
function own(req){const s=site(req);if(!s)return false;const o=req.headers.get("origin"),f=req.headers.get("sec-fetch-site"),r=req.headers.get("referer");if(o&&o!==s.origin)return false;if(f)return f==="same-origin";if(o)return true;try{return new URL(r).origin===s.origin}catch{return false}}

/* ---------- what is kept ---------- */
const KEEP=["name","gender","faith","age","hair","eyes","skin","height","weight","inspiration","baseHitPoints","bonusHitPoints","overrideHitPoints","removedHitPoints","temporaryHitPoints","currentXp","alignmentId","stats","bonusStats","overrideStats","background","race","notes","traits","inventory","currencies","classes","feats","customDefenseAdjustments","customSenses","customSpeeds","customProficiencies","customActions","characterValues","conditions","deathSaves","adjustmentXp","spellSlots","pactMagic","spells","options","actions","modifiers","classSpells","customItems","creatures"];
const DROP=/url|avatar|^(userId|username|campaign|campaignSetting|decorations|sources|slug|creatureRules|infusionRules|prerequisites|prerequisiteMappings|spellListIds|tagConstraints|displayConfiguration|color|classFantasy|iconicGear|highlights|tagline|complexity|cardDescription|cardEyebrow|cardHeading|subclassFlavorText|subclassTagline|wealthDice|dmUserId|dmUsername|diceRoll|categories|groupIds|environments|displayOrder|sourceId|sourcePageNumber|affectedFeatureDefinitionKeys|suggestedCharacteristicsDescription)$/i;
function tidy(v,deep=0){if(deep>14)return null;if(Array.isArray(v))return v.slice(0,600).map(x=>tidy(x,deep+1));if(v&&typeof v==="object"){const o={};for(const k of Object.keys(v))if(!DROP.test(k)&&v[k]!==null&&v[k]!=="")o[k]=tidy(v[k],deep+1);return o}return typeof v==="string"?v.slice(0,20000):v}
export function trim(d){
  const o={};for(const k of KEEP)if(d[k]!==undefined&&d[k]!==null)o[k]=d[k];
  if(o.background?.definition){const{personalityTraits,ideals,bonds,flaws,...rest}=o.background.definition;o.background={...o.background,definition:rest}}
  // The class text appears twice; the copy with the choices in it is enough.
  if(Array.isArray(o.classes))o.classes=o.classes.map(c=>c?.definition&&Array.isArray(c.classFeatures)&&c.classFeatures.length?{...c,definition:{...c.definition,classFeatures:undefined}}:c);
  if(Array.isArray(o.creatures))o.creatures=o.creatures.slice(0,30).map(c=>({name:c?.name,removedHitPoints:c?.removedHitPoints,definition:{name:c?.definition?.name,averageHitPoints:c?.definition?.averageHitPoints}}));
  const ch=d.choices;if(ch&&typeof ch==="object"){const picked=new Set();o.choices={};
    for(const k of ["race","class","background","feat","item"])o.choices[k]=(Array.isArray(ch[k])?ch[k]:[]).map(({componentId,componentTypeId,id,type,subType,optionValue,label,parentChoiceId})=>{if(optionValue!=null)picked.add(optionValue);return{componentId,componentTypeId,id,type,subType,optionValue,label,parentChoiceId}});
    o.choices.choiceDefinitions=(Array.isArray(ch.choiceDefinitions)?ch.choiceDefinitions:[]).map(c=>({id:c?.id,options:(c?.options||[]).filter(x=>picked.has(x?.id)).map(({id,label,description})=>({id,label,description}))}))}
  return tidy(o)}

async function read(r){if(+r.headers.get("content-length")>MAX)throw Error("big");const bits=[];let n=0;if(r.body)for await(const b of r.body){n+=b.length;if(n>MAX)throw Error("big");bits.push(b)}return Buffer.concat(bits).toString("utf8")}
export async function GET(req){
  if(!own(req))return bad("That request came from another site, so it was refused.",403);
  const q=new URL(req.url,site(req).origin).searchParams,id=q.get("id")||"";
  if([...q.keys()].length!==1||!/^\d{6,12}$/.test(id))return bad("Paste the link to your character, or its number.");
  const ip=(req.headers.get("x-real-ip")||req.headers.get("x-forwarded-for")||"?").split(",")[0].trim();
  if(fast("ip "+ip,10)||fast("all",60))return bad("Too many tries. Wait a minute.",429);
  const down=()=>bad("D&D Beyond is not answering right now. Try again later, or import the sheet from a file.",502,"down");
  let r,body;try{r=await fetch(HOST+id,{headers:{accept:"application/json"},redirect:"error",signal:AbortSignal.timeout(WAIT)});body=await read(r)}
  catch(e){console.error("ddb",e.name,e.message==="big"?"big":"");return e.message==="big"?bad("That sheet is too big to import.",413):down()}
  let j=null;try{j=JSON.parse(body)}catch{}
  // The service answers private and missing sheets with a short JSON message; a web page instead means it refused the server.
  if(r.status===404)return bad("There is no character with that number. Check the link.",404,"missing");
  if(j&&(r.status===401||r.status===403))return bad(PRIVATE,403,"private");
  if(!r.ok||!j||typeof j!=="object")return down();
  const d=j.data;if(j.success===false||!d||typeof d!=="object")return /unauthor|private|permission|forbid/i.test(j.message||"")?bad(PRIVATE,403,"private"):bad("There is no character with that number. Check the link.",404,"missing");
  if(!Array.isArray(d.classes)||!Array.isArray(d.stats))return down();
  const out=J({ok:true,data:trim(d)});out.headers.set("cache-control","no-store");out.headers.set("cross-origin-resource-policy","same-origin");return out}
