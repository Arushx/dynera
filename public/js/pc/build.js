// Character creator, editor and level-up. The engine lists the choices (check), this file only draws them and writes the answers (choose).
import * as E from "./engine.js";
import {bookOf,bookTag,books,coreFirst,whole} from "./books.js";
import * as S from "./store.js";
import {roll} from "./dice.js";
import {css,h,fold,sign,cap,plural,card,show,toast,modal,cleanHTML,schoolName,sizeName,levelName,cost,speedText,itemKind} from "./ui.js";

const AB=E.ABIL,ABN=E.ABIL_NAME,SHORT=a=>ABN[a].slice(0,3);
const STEPS=[["start","Start"],["class","Class"],["background","Background"],["species","Species"],["abilities","Abilities"],["equipment","Equipment"],["details","Details"],["review","Review"]];
const LEDE={start:"Give them a name, or let the site make a full character for you to change.",class:"What they do best. Pick a class, set the level, and make the choices each level brings.",background:"What they did before adventuring. It raises ability scores and gives two skills, a tool and a feat.",species:"Who their people are, and what that gives them.",abilities:"Six scores that sit behind every roll. Bonuses from your background and feats are added for you.",equipment:"Take the starting kit or the gold, then buy anything else you need.",details:"Who they are when nobody is rolling dice. All of it can wait, apart from languages.",review:"A last look before you play."};
const ARRAY=[15,14,13,12,10,8],COST={8:0,9:1,10:2,11:3,12:4,13:5,14:7,15:9};
// Scores, best first, and what a quick build picks for each class.
const SUIT={
 barbarian:{o:"str con dex wis cha int",bg:"soldier",sp:"goliath",sk:"ath prc sur",w:"greataxe handaxe"},
 bard:{o:"cha dex con wis int str",bg:"acolyte",sp:"halfling",sk:"per prf dec ins",x:"per",sl:"vicious-mockery minor-illusion mage-hand healing-word dissonant-whispers faerie-fire charm-person suggestion shatter hold-person hypnotic-pattern dispel-magic fear polymorph"},
 cleric:{o:"wis str con cha int dex",bg:"acolyte",sp:"dwarf",sk:"med per",sl:"sacred-flame guidance light thaumaturgy healing-word guiding-bolt bless shield-of-faith spiritual-weapon lesser-restoration aid spirit-guardians revivify dispel-magic banishment"},
 druid:{o:"wis con dex int cha str",bg:"sage",sp:"elf",sk:"nat prc sur",sl:"produce-flame guidance shillelagh entangle healing-word faerie-fire goodberry moonbeam pass-without-trace call-lightning conjure-animals polymorph"},
 fighter:{o:"str con dex wis cha int",bg:"soldier",sp:"human",sk:"prc sur",f:"defense",w:"greatsword flail javelin longsword longbow"},
 monk:{o:"dex wis con str int cha",bg:"criminal",sp:"human",sk:"acr ins",f:"two-weapon-fighting"},
 paladin:{o:"str cha con wis dex int",bg:"soldier",sp:"dragonborn",sk:"per rel ins",f:"defense",w:"longsword javelin",sl:"divine-smite bless cure-wounds shield-of-faith find-steed aid lesser-restoration revivify"},
 ranger:{o:"dex wis con str int cha",bg:"criminal",sp:"elf",sk:"prc sur nat",f:"archery",w:"longbow shortsword",sl:"hunters-mark cure-wounds goodberry ensnaring-strike pass-without-trace spike-growth conjure-animals"},
 rogue:{o:"dex con int wis cha str",bg:"criminal",sp:"halfling",sk:"acr prc inv dec",x:"ste slt prc",w:"shortsword dagger shortbow"},
 sorcerer:{o:"cha con dex wis int str",bg:"acolyte",sp:"tiefling",sk:"per itm",mm:"quickened-spell twinned-spell subtle-spell",sl:"fire-bolt light prestidigitation sorcerous-burst mage-hand shield chromatic-orb burning-hands mage-armor scorching-ray misty-step mirror-image fireball haste counterspell"},
 warlock:{o:"cha con dex wis int str",bg:"criminal",sp:"tiefling",sk:"arc dec",iv:"agonizing-blast pact-of-the-tome devils-sight repelling-blast armor-of-shadows",sl:"eldritch-blast minor-illusion mage-hand hex hellish-rebuke charm-person misty-step hold-person invisibility hypnotic-pattern counterspell fly"},
 wizard:{o:"int con dex wis cha str",bg:"sage",sp:"gnome",sk:"inv ins",x:"arc",sl:"fire-bolt mage-hand light minor-illusion prestidigitation ray-of-frost shield magic-missile mage-armor detect-magic find-familiar sleep thunderwave misty-step web mirror-image scorching-ray invisibility fireball counterspell fly haste"}};
const LINE={barbarian:"Hits hard, shrugs off pain, and runs on fury.",bard:"Music and words that bend minds and mend friends.",cleric:"Carries a god's power to heal, guard and smite.",druid:"Speaks for the wild, and can become it.",fighter:"Best with every weapon, and never out of tricks with them.",monk:"Fast fists, faster feet, and calm underneath.",paladin:"An oath in heavy armor, with holy light to back it up.",ranger:"Tracks, shoots and survives where others get lost.",rogue:"One precise strike, and gone before it lands.",sorcerer:"Born with magic, and able to twist it.",warlock:"Bargained for power, and got it, on terms.",wizard:"Learned every spell the hard way, and wrote them all down."};
// Glass emblems: one colour and one simple shape per class, drawn for this site.
const GLASS={barbarian:"#a83a24",bard:"#8a3a86",cleric:"#8a6a12",druid:"#4b6d2a",fighter:"#7a4a2c",monk:"#1f6f78",paladin:"#7d6620",ranger:"#2f6b45",rogue:"#47505e",sorcerer:"#a02f4d",warlock:"#5b3c92",wizard:"#2d569e"};
const GLYPH={barbarian:"M6 21L15 4M12.500 3.500c5-1.500 9 2.500 8 8.500-3-2.500-7-3.500-11.500-2z",bard:"M8 4c-3 9 0 16 4 16s7-7 4-16M8 7h8M10 7v12M14 7v12",cleric:"M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2 2M16.4 16.4l2 2M5.6 18.4l2-2M16.4 7.6l2-2",druid:"M5 19C5 9 11 5 20 4c0 9-4 15-12 14M5 21c1-6 5-9 9-11",fighter:"M5 4l12 13M19 4L7 17M4 14l6 6M20 14l-6 6",monk:"M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 3a4.500 4.500 0 0 1 0 9 4.500 4.500 0 0 0 0 9",paladin:"M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM12 7v9M8.500 10.500h7",ranger:"M5 4c9 0 15 6 15 15M5 4l15 15M4 20L15 9M15 9h-4M15 9v4",rogue:"M12 3l2.500 4v8h-5V7zM7 15h10M12 15v6",sorcerer:"M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 2-6 2 1 3 2 3 4 1-2 2-5 1-9",warlock:"M3 12c4-6 14-6 18 0-4 6-14 6-18 0M12 9.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5",wizard:"M12 3l2.400 6.200L21 9.600l-5.100 4.100L17.600 20 12 16.400 6.400 20l1.700-6.300L3 9.600l6.600-.4z"};
const emblem=(x,small)=>{const c=GLASS[x?.slug]||"#4a5a62";return`<svg class="pc-bu-em${small?" pc-bu-em-s":""}" viewBox="0 0 24 24" aria-hidden="true"><path d="M0 0h24v24H0z" fill="${c}"/><path d="M0 0h13L0 17zM24 24H9L24 6z" fill="#fff" opacity=".13"/><path d="${GLYPH[x?.slug]||"M12 4l7 8-7 8-7-8zM12 4v16M5 12h14"}" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`};
const ALIGN=["Lawful good","Neutral good","Chaotic good","Lawful neutral","Neutral","Chaotic neutral","Lawful evil","Neutral evil","Chaotic evil"];
const pick=a=>a[Math.floor(Math.random()*a.length)];
const SYL=[["Ar","Bel","Cor","Dav","El","Fen","Gal","Hes","Il","Jor","Kel","Lun","Mar","Nim","Or","Per","Quil","Ros","Sar","Tam","Ul","Ves","Wyn","Yor","Zeph"],["a","e","i","o","an","en","ar","il","or","ia"],["bryn","dar","dis","fin","gorn","la","lith","mir","na","nor","rel","ric","ris","sa","th","van","wen","x"],["Ash","Bright","Cinder","Dusk","Ember","Frost","Gale","Hollow","Iron","Lark","Moss","Night","Raven","Salt","Thorn","Winter"],["bell","brook","field","glass","hand","mantle","mere","song","step","ward","water","wick"]];
const randomName=()=>`${pick(SYL[0])}${pick(SYL[1])}${pick(SYL[2])} ${pick(SYL[3])}${pick(SYL[4])}`;
const RAND={age:()=>String(18+Math.floor(Math.random()*40)),eyes:()=>pick(["Grey","Green","Dark brown","Amber","One blue, one brown","Almost black"]),hair:()=>pick(["Black, braided","Copper curls","Cropped short","Silver at the temples","Long and never brushed","None at all"]),
 look:()=>pick(["Always a little too well dressed for the weather.","Ink on every finger, and a coat with nine pockets.","Moves quietly, as if someone is asleep nearby.","A burn scar shaped like a leaf on one hand.","Stands like a soldier even when sitting down."]),
 trait:()=>pick(["I name every tool I own.","I answer questions with better questions.","I can't leave a locked door alone.","I laugh at the worst possible time.","I write everything down, even the embarrassing parts."]),
 ideal:()=>pick(["Mercy. Everyone gets one more chance.","Truth. A kind lie is still a lie.","Freedom. No one should be owned.","Duty. I said I would, so I will.","Wonder. The world is stranger than we think."]),
 bond:()=>pick(["Someone paid my debt once. I'm still looking for them.","I carry a letter I've promised not to open.","My old teacher vanished, and I have the last thing they wrote.","My town thinks I'm dead. It's safer that way."]),
 flaw:()=>pick(["I never turn down a wager.","I hide it when I'm hurt.","I trust anyone who feeds me.","I hold a grudge for years.","I'd rather be lost than ask the way."]),
 alignment:()=>pick(ALIGN.slice(0,6))};

const arr=x=>Array.isArray(x)?x:[],num=x=>Number(x)||0,strip=t=>String(t||"").replace(/<[^>]*>/g," ").replace(/&nbsp;/g," ").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&#39;/g,"'").replace(/&quot;/g,'"').replace(/&amp;/g,"&").replace(/\s+/g," ").trim();
const cut=(t,n=120)=>{t=strip(t);if(t.length<=n)return t;const s=t.slice(0,n);return s.slice(0,Math.max(s.lastIndexOf(" "),n-25)).replace(/[,;:.]$/,"")+"…"};
const got=e=>{const v=e.value;return v==null?[]:Array.isArray(v)?v:typeof v==="string"?[v]:v.feat?[v.feat]:arr(v.list)};
const hb=e=>e&&(e.brew||String(e.id||e.value||"").startsWith("hb-"))?`<span class="pc-bu-tag">Custom</span>`:bookTag(e,"pc-bu-tag pc-bu-book");

/** Shrinks a picture to a small portrait, under 60 KB as saved text. */
async function shrink(file){
  if(!/^image\//.test(file.type))throw Error("That file isn't a picture.");
  let b;try{b=await createImageBitmap(file)}catch{throw Error("This browser can't read that picture. Try a JPEG or PNG.")}
  for(const w of[384,320,256,192,128]){const H=Math.round(w*4/3),c=document.createElement("canvas");c.width=w;c.height=H;const k=Math.max(w/b.width,H/b.height),x=c.getContext("2d");
    x.fillStyle="#142026";x.fillRect(0,0,w,H);x.drawImage(b,(w-b.width*k)/2,(H-b.height*k)*.3,b.width*k,b.height*k);
    for(const q of[.86,.75,.6,.45]){let u=c.toDataURL("image/webp",q);if(!u.startsWith("data:image/webp"))u=c.toDataURL("image/jpeg",q);if(u.length<60000){b.close?.();return u}}}
  throw Error("That picture couldn't be made small enough.");
}

export async function build(root,{id}){
  const ready=css("/css/pc-build.css");css("/css/pc.css");
  root.innerHTML=`<p class="loading">Opening the workshop…</p>`;
  let dead=false,R0,brews=[],c;
  const fail=(t,more="")=>{root.innerHTML=`<div class="wrap"><h1>${t}</h1>${more}<p><a class="btn" href="#/characters">All characters</a></p></div>`;return()=>{}};
  if(/^party-/.test(id||""))return fail("This is a shared copy",`<p class="lede">Only its owner can change it.</p>`);
  try{[R0,brews,c]=await Promise.all([E.loadRules(),S.brewList().catch(()=>[]),id&&id!=="new"?S.get(id):null,ready,books()])}
  catch(e){console.warn(e);return fail("The rules didn't load",`<p class="lede">Check your connection and open this page again.</p>`)}
  const fresh=!id||id==="new";
  if(!fresh&&!c)return fail("That character isn't here",`<p class="lede">It may be on another device, or it was removed.</p>`);
  if(!fresh)try{await whole(c,R0)}catch(e){return fail("This character didn't open",`<p class="lede">${h(e.message)} Nothing was lost.</p>`)}
  if(!root.isConnected)return()=>{};
  if(fresh){c=E.blank("");if(S.newId)c.id=S.newId()}else c=E.absorb(E.mend(c),R0);

  // ---- state that isn't saved
  const open=new Map(),reading=new Set(),query=new Map(),filter=new Map(),asiMode=new Map(),rows=new Map(),tabs=new Map(),stash={},keep={},tried=new Set();
  let step="start",sideOpen=false,hpOpen=false,adding=false,swapping=false,custom=null,shop={q:"",kind:"",n:40},R,D,all,kids,saved=!fresh,timer=0,note="";
  const ctl=new AbortController(),KEY="pc-build:"+c.id;
  try{const s=sessionStorage.getItem(KEY);if(STEPS.some(x=>x[0]===s))step=s;else if(!fresh&&c.classes.length)step="class"}catch{}

  // ---- rules, with the player's homebrew on top
  const rules=()=>{const b={};if(c.opts.brew!==false)for(const e of brews){const d=e.data&&{...e.data,id:e.data.id||e.id};if(d)(b[e.type]||=[]).push(d)}return E.withBrew(c.opts.core?coreOnly():R0,b)};
  /** The core rules, plus anything else this character already uses. */
  const coreOnly=()=>{const{log,details,...rest}=c,used=JSON.stringify(rest),X={...R0};for(const t of["classes","subclasses","species","backgrounds","feats","spells","items"])X[t]=R0[t].filter(e=>!bookOf(e)||used.includes(e.id));return X};
  let R1=rules();
  /** The extra items and creatures come in the first time a list needs them. */
  const extra={};
  const bring=(k,must)=>{if(extra[k]||c.opts.core&&!must)return;extra[k]="wait";E.loadMore(R0,k).then(ok=>{if(dead)return;extra[k]=ok?"here":"lost";if(ok)R1=rules();compute();draw()})};
  const lateHTML=(k,what)=>c.opts.core?"":extra[k]==="wait"?`<p class="pc-bu-note" role="status">Loading ${what} from the other books…</p>`:extra[k]==="lost"?`<p class="pc-bu-warn" role="alert">The ${what} from the other books didn't load. ${btn("bring","Try again",k,what)}</p>`:"";
  /** Keeps a copy in the character of every homebrew entry it uses, and no others. */
  const keepBrew=()=>{const pool=new Map();for(const t in c.brew)for(const e of c.brew[t])pool.set(e.id,[t,e]);for(const b of brews)if(b.data)pool.set(b.data.id||b.id,[b.type,{...b.data,id:b.data.id||b.id}]);if(!pool.size)return;
    const {brew,log,details,...rest}=c;let text=JSON.stringify(rest);const out={};for(let more=true;more;){more=false;for(const[i,[t,e]]of pool)if(text.includes(`"${i}`)){pool.delete(i);(out[t]||=[]).push(e);text+=JSON.stringify(e);more=true}}
    c={...c,brew:Object.fromEntries([...new Set([...Object.keys(c.brew),...Object.keys(out)])].map(t=>[t,out[t]||[]]))}};
  const isLang=e=>e.type==="trait"&&(e.what==="language"||/^languages/.test(arr(e.adv?.pick)[0]?.from?.[0]||""));
  const stepOf=e=>isLang(e)?"details":{class:"class",level:"class",spells:"class"}[e.step]||e.step;
  function compute(){
    for(const k of E.needsMore(c,R0))bring(k,true);
    keepBrew();R=E.withBrew(R1,c.brew);D=E.derive(c,R1);all=E.check(c,R1).filter(e=>e.type!=="swap"||e.when==="level");kids=new Map();
    for(const e of all){if(isLang(e)||!e.owner||["spells","hp","bgBonus","equipment","subclass","swap"].includes(e.type))continue;
      const[ref,n]=e.owner.split("#"),ps=all.filter(p=>p!==e&&["choice","asi"].includes(p.type)&&got(p).includes(ref)),p=ps[(n||1)-1]||ps.at(-1);
      if(p){e.parent=p;if(!kids.has(p.key))kids.set(p.key,[]);kids.get(p.key).push(e)}}
    for(const e of all){let p=e,g=0;while(p.parent&&g++<9)p=p.parent;e.at=isLang(e)?"details":stepOf(p);e.root=p}
  }
  const spent=()=>AB.reduce((s,a)=>s+(COST[c.base[a]]??99),0);
  function todo(s){
    const t=all.filter(e=>!e.done&&e.at===s&&!e.optional).map(e=>({key:e.key,text:label(e),from:e.ownerName&&!e.text.includes(e.ownerName)?e.ownerName+(e.level>1&&e.cls?`, level ${e.level}`:""):""}));
    if(s==="start"&&!c.name.trim())t.push({key:"name",text:"Give them a name"});
    if(s==="abilities"&&c.method==="points"&&spent()<27&&!t.length)t.push({key:"base",text:`Spend ${plural(27-spent(),"more point")}`});
    return t}
  const touched=()=>["alignment","age","look","trait","ideal","bond","flaw","story"].some(k=>c.details[k]);
  const allTodo=()=>STEPS.flatMap(([s])=>s==="review"?[]:todo(s).map(t=>({...t,step:s})));
  const lit=s=>s==="review"?!allTodo().length:s==="details"?!!c.background&&!todo(s).length&&touched():s==="equipment"?!!(c.classes.length||c.background)&&!todo(s).length:!todo(s).length;

  // ---- saving
  const stamp=t=>{note=t;const x=root.querySelector(".pc-bu-saved");if(x)x.textContent=t};
  let saving=Promise.resolve();
  const flush=()=>{if(!timer)return saving;clearTimeout(timer);timer=0;return saving=saving.then(()=>{const doc=c;return S.put(doc)}).then(r=>{if(r?.saved)c.saved=Math.max(c.saved||0,r.saved);stamp(timer?"Saving…":"Saved")}).catch(e=>{console.warn(e);stamp("Not saved: "+(e?.message||"this browser wouldn't store it"))})};
  const save=()=>{if(!saved){saved=true;history.replaceState(history.state,"","#/build/"+c.id)}stamp("Saving…");clearTimeout(timer);timer=setTimeout(flush,350)};
  function set(n,{undo}={}){const old=c;c=giveBack(n);compute();save();draw();if(undo)toast(undo,{act:"Undo",go:()=>{if(dead)return;c={...old,saved:c.saved};compute();save();draw()}})}

  // ---- starting equipment: remembers exactly what each option added, so switching takes it back
  function undoGiven(n,owner){const g=n.given?.[owner];delete n.picks["equip:"+owner];if(!g)return;
    for(const{uid,qty}of g.items){const it=n.items.find(x=>x.uid===uid);if(!it)continue;it.qty-=qty;if(it.qty<=0)n.items=n.items.filter(x=>x!==it)}
    for(const x of n.items)if(x.in&&!n.items.some(y=>y.uid===x.in))delete x.in;
    n.coin=payFrom(n.coin,Math.round(num(g.gp)*100),true);delete n.given[owner]}
  function giveBack(n){const own=new Set([n.classes[0]?.cls,n.background]),gone=Object.keys(n.given||{}).filter(o=>!own.has(o));if(!gone.length)return n;n=structuredClone(n);for(const o of gone)undoGiven(n,o);return n}
  function take(n,owner,lab){n=structuredClone(n);undoGiven(n,owner);if(!lab)return n;const was=new Map(n.items.map(i=>[i.uid,i.qty])),gp=n.coin.gp;n=E.takeEquipment(n,R1,owner,lab);
    (n.given||={})[owner]={gp:n.coin.gp-gp,items:n.items.filter(i=>i.qty>(was.get(i.uid)||0)).map(i=>({uid:i.uid,qty:i.qty-(was.get(i.uid)||0)}))};return n}
  const worth=o=>Math.round((num(o.pp)*10+num(o.gp)+num(o.ep)/2+num(o.sp)/10+num(o.cp)/100)*100);
  /** Coins left after paying cp copper, or null when there isn't enough. `soft` stops at nothing left. */
  function payFrom(coin,cp,soft){const o={...coin},t=worth(o);if(cp>t)return soft?{cp:0,sp:0,ep:0,gp:0,pp:0}:null;if(cp%100===0&&o.gp*100>=cp){o.gp-=cp/100;return o}let r=t-cp;const pp=Math.min(num(o.pp),Math.floor(r/1000));r-=pp*1000;const gp=Math.floor(r/100);r-=gp*100;return{pp,ep:0,gp,sp:Math.floor(r/10),cp:r%10}}

  // ---- small pieces of HTML. data-do names the action, data-f keeps focus across a redraw
  const act=(d,k,v)=>`data-do="${d}"${k!=null?` data-k="${h(k)}"`:""}${v!=null?` data-v="${h(v)}"`:""} data-f="${h([d,k,v].join("|"))}"`;
  const btn=(d,text,k,v,cls="pc-bu-mini",more="")=>`<button type="button" class="${cls}" ${act(d,k,v)}${more}>${text}</button>`;
  const tally=(n,m)=>n<m?n?`${n} of ${m}, pick ${m-n} more`:`Pick ${m}`:`${n} of ${m}`;
  // Things they already have from elsewhere, so it's clear why those are greyed out.
  const alsoHTML=e=>{if(e.settled)return`<p class="pc-bu-note pc-bu-also">Your imported sheet has nothing more for this, so it's fine as it is. You can still pick something.</p>`;const a=(e.also||[]);if(e.done||!a.length)return"";const l=a.slice(0,4).map(x=>h(x.label)+(x.from?` (${h(x.from)})`:""));return`<p class="pc-bu-note pc-bu-also">Already yours: ${l.join(", ")}${a.length>4?` and ${a.length-4} more`:""}. ${a.length>1?"Those came":"That came"} from somewhere else, so this pick is for something new.</p>`};
  const label=e=>e.type==="spells"&&!e.key.endsWith(":book")&&e.have>e.count?`Take off ${plural(e.have-e.count,`${e.ownerName} ${e.key.endsWith(":cantrips")?"cantrip":"spell"}`)}`:e.type==="bgBonus"?"Raise your scores: +2 and +1, or +1 to three":e.text.replace(/^Choose /,"").replace(/^(.+?): pick (\d+)$/,(m,a,n)=>+n>1?`${a}: pick ${n}`:a);
  const nameOf=(e,v)=>R.get(v)?.name||[...e.options,...arr(e.feats)].find(o=>o.value===v)?.label||v;
  const brewLink=t=>c.opts.brew===false?"":`<p class="pc-bu-note">Want something that isn't here? <a href="#/homebrew">Make your own ${t}</a> and it will show up in this list.</p>`;
  const metas=new WeakMap(),meta=v=>{const x=R.get(v);if(!x)return"";let m=metas.get(x);if(m==null)metas.set(x,m=metaNow(v));return m};
  function metaNow(v){
    const t=R.type(v),x=R.get(v);if(!x)return"";
    if(t==="spell")return[schoolName(x.school),x.time,x.range,x.conc&&"concentration",x.ritual&&"ritual"].filter(Boolean).join(", ");
    if(t==="species")return[arr(x.size).map(sizeName).join(" or "),speedText(x.speed),x.darkvision&&`darkvision ${x.darkvision} ft`].filter(Boolean).join(", ");
    if(t==="background")return`Raises ${arr(x.abilities).map(a=>ABN[a]).join(", ")||"any three"}. ${arr(x.skills).map(s=>R.misc.skills?.[s]?.name||s).join(" and ")}.${R.get(x.feat)?` ${R.get(x.feat).name}.`:""}`;
    const d=strip(x.desc).replace(/^[\w ]{0,40}\((?:Prerequisite|Prerequisites)[^)]*\)\.?\s*/i,"").replace(/^(Origin|General|Fighting Style|Epic Boon) (Feat|feature)\.?\s*/i,"").replace(/^Prerequisite:[^.]*\.?\s*(?=[A-Z])/,"");
    return(t==="feat"&&x.prereq&&!/Fighting Style/.test(x.prereq)?`Needs ${x.prereq.replace(/^Level/,"level")}. `:"")+cut(d)}
  const info=(e,v)=>{const x=R.get(v);return x?card(x,R.type(v),R):cleanHTML([...e.options,...arr(e.feats)].find(o=>o.value===v)?.desc||"")};

  /** Long lists: search, a level filter for spells, and a description under any row. */
  const PAGE=80,pages=new Map();
  function listHTML(e,options,{verb="opt",value=got(e),multi=e.count>1}={}){
    const k=e.key,words=fold(query.get(k)||"").split(/\s+/).filter(Boolean),spells=R.type(options[0]?.value)==="spell",lv=filter.get(k)??"",levels=spells?[...new Set(options.map(o=>R.get(o.value).level))].sort((a,b)=>a-b):[];
    let os=options.filter(o=>(!words.length||words.every(w=>fold(o.label+" "+(meta(o.value)||strip(o.desc))).includes(w)))&&(lv===""||R.get(o.value)?.level===+lv)),last=null;os=coreFirst(os,o=>R.get(o.value));
    if(e.epic)os=[...os].sort((a,b)=>(R.get(b.value)?.cat==="epicBoon")-(R.get(a.value)?.cat==="epicBoon"));else if(levels.length>1)os=[...os].sort((a,b)=>R.get(a.value).level-R.get(b.value).level);else if(e.type!=="spells")os=[...os].sort((a,b)=>(!!a.off&&!value.includes(a.value))-(!!b.off&&!value.includes(b.value)));
    const many=os.length>PAGE+20,cap=many?pages.get(k)||PAGE:os.length;const rows=os.slice(0,cap).map(o=>{const on=value.includes(o.value),rk=k+"|"+o.value,rd=reading.has(rk),x=R.get(o.value),off=o.off&&!on;let head="";
      if(levels.length>1&&x.level!==last){last=x.level;head=`<li class="pc-bu-group" role="presentation">${x.level?`${levelName(x.level)} level`:"Cantrips"}</li>`}
      return`${head}<li role="presentation"><div class="pc-bu-row"><button type="button" class="pc-bu-pick" role="${multi?"checkbox":"radio"}" aria-checked="${on}"${off?` aria-disabled="true"`:""} ${act(verb,k,o.value)}><span>${h(o.label)}${hb(x)}<small>${h(meta(o.value)||cut(o.desc))}</small>${o.off?`<small class="pc-bu-why">${h(o.off)}</small>`:""}</span></button><button type="button" class="pc-bu-read" aria-expanded="${rd}" aria-label="${rd?"Close":"Read about"} ${h(o.label)}" ${act("read",rk)}>${rd?"Close":"Read"}</button></div>${rd?`<div class="pc-bu-desc">${info(e,o.value)}</div>`:""}</li>`}).join("");
    return`<div class="pc-bu-opts">${options.length>8?`<div class="pc-bu-bar">${searchBox(k,options.length)}${levels.length>1?`<select class="pc-bu-sel" aria-label="Spell level" data-in="lv" data-k="${h(k)}" data-f="lv|${h(k)}"><option value="">All levels</option>${levels.map(l=>`<option value="${l}"${String(l)===lv?" selected":""}>${l?levelName(l)+" level":"Cantrips"}</option>`).join("")}</select>`:""}</div>`:""}<ul class="pc-bu-list" data-scroll="${h(k)}" role="${multi?"group":"radiogroup"}" aria-label="${h(label(e))}">${rows||`<li class="pc-bu-none">Nothing matches. Try fewer letters.</li>`}${os.length>cap?`<li>${btn("page",`Show more, ${os.length-cap} left`,k,"","pc-bu-pick pc-bu-plain")}</li>`:""}</ul></div>`}
  const searchBox=(k,n)=>`<input class="pc-bu-q" type="search" placeholder="Search ${n}" aria-label="Search this list" value="${h(query.get(k)||"")}" data-in="q" data-k="${h(k)}" data-f="q|${h(k)}">`;
  const flatHTML=(e,options,value,multi,g="")=>`<div class="pc-bu-flat" role="${multi?"group":"radiogroup"}" aria-label="${h(label(e))}">${options.map(o=>{const on=value.includes(o.value);return`<button type="button" role="${multi?"checkbox":"radio"}" aria-checked="${on}"${o.off&&!on?` aria-disabled="true"`:""} ${act("opt",e.key,o.value)}${g!==""?` data-g="${g}"`:""}>${h(o.label)}${o.off||o.desc?`<small>${h(o.off||strip(o.desc))}</small>`:""}</button>`}).join("")}</div>`;
  const stepper=(verb,k,v,val,{less,more,name})=>`<span class="pc-bu-step"><button type="button" ${act(verb+"-",k,v)} aria-label="Lower ${h(name)}"${less?"":" disabled"}>−</button><output>${val}</output><button type="button" ${act(verb+"+",k,v)} aria-label="Raise ${h(name)}"${more?"":" disabled"}>+</button></span>`;
  function scoresHTML(e,cur){const left=e.points-AB.reduce((s,a)=>s+num(cur[a]),0);
    return`<p class="pc-bu-count">${left>0?`${plural(left,"point")} left`:"All points placed"}</p><div class="pc-bu-ab">${e.options.filter(o=>!o.off||cur[o.value]).map(o=>{const a=o.value,n=num(cur[a]);return`<div${n?" data-main":""}><h4>${ABN[a]}</h4><strong>${D.abilities[a].score}</strong><span>${n?"+"+n:"&nbsp;"}</span>${stepper("asi",e.key,a,n,{less:n>0,more:left>0&&n<(e.cap||2)&&D.abilities[a].score<(e.max||20),name:ABN[a]})}</div>`}).join("")}</div>`}

  /** Picks that stopped being allowed, for example a skill the background now gives. */
  const staleOf=e=>["trait","choice"].includes(e.type)&&!(e.groups?.length>1)?got(e).filter(v=>{const o=e.options.find(o=>o.value===v);return!o||o.off}):[];
  /** Level-up lets you trade one old pick for a new one. */
  const dropped=new Map();
  function swapHTML(e){const up=open.get(e.key),d=dropped.get(e.key)||"",v=e.value,name=x=>h(R.get(x)?.name||[...e.from,...e.options].find(o=>o.value===x)?.label||x),t=e.text.replace(/^Choose /,"").replace(/ at level \d+$/,"");
    return`<div class="pc-bu-ch" data-state="done" data-key="${h(e.key)}"><header><h4>${h(t)}</h4>${v?btn("unswap","Take it back",e.key):btn("toggle",up?"Close":"Swap",e.key,"","pc-bu-mini",` aria-expanded="${!!up}" aria-label="${up?"Close":"Swap"}: ${h(t)}"`)}</header>${v?`<p class="pc-bu-note">${name(v.drop)} became ${name(v.add)}.</p>`:up?`<label class="pc-bu-f">Give up<select data-in="drop" data-k="${h(e.key)}" data-f="drop|${h(e.key)}"><option value="">Pick one</option>${e.from.map(o=>`<option value="${h(o.value)}"${d===o.value?" selected":""}>${h(o.label)}</option>`).join("")}</select></label>${d?`<p class="pc-bu-count" style="margin:.8rem 0 0">And take</p>${listHTML(e,e.options,{verb:"swapin",value:[],multi:false})}`:""}`:""}</div>`}
  const scoresOf=e=>e.type==="bgBonus"?e.value:e.type==="asi"?e.value?.asi:null;
  /** One choice, answered or not, with anything it leads to underneath. */
  const isOpen=(e,force)=>{if(open.has(e.key))return open.get(e.key);if(e.done)return false;const flat=!["choice","subclass","species","background","spells"].includes(e.type);return flat&&e.options.length<=20||!!force||e===all.find(x=>!x.done&&x.at===step&&!x.optional&&x.type!=="hp")};
  function choiceHTML(e,o={}){
    const v=got(e),many=e.count>1,ks=(kids.get(e.key)||[]).map(x=>choiceHTML(x)).join("");
    if(e.type==="swap")return swapHTML(e);const stale=staleOf(e);
    if(e.type==="hp"||e.type==="spells"&&!e.options.length&&!e.bad)return ks;if(e.empty)return`<p class="pc-bu-note">${h(e.text)}</p>`;
    const flat=!["choice","subclass","species","background","spells"].includes(e.type),up=isOpen(e,o.open),have=e.type==="spells"?e.have:v.length;let body="";const beasts=up&&e.sub==="forms";if(beasts)bring("creatures");
    if(up){
      if(e.type==="asi"){const m=asiMode.get(e.key)||(e.value?.feat||e.epic&&e.feats?"feat":"asi");
        body=`${e.feats?`<div class="pc-bu-flat" role="radiogroup" aria-label="Scores or a feat"><button type="button" role="radio" aria-checked="${m==="asi"}" ${act("mode",e.key,"asi")}>Raise scores</button><button type="button" role="radio" aria-checked="${m==="feat"}" ${act("mode",e.key,"feat")}>${e.epic?"Epic boon or feat":"Take a feat"}</button></div>`:""}${m==="feat"&&e.feats?listHTML(e,e.feats,{verb:"feat",value:e.value?.feat?[e.value.feat]:[],multi:false}):scoresHTML(e,e.value?.asi||{})}`}
      else if(e.type==="bgBonus")body=scoresHTML(e,e.value||{});
      else if(e.groups?.length>1)body=e.groups.map((g,i)=>{const wait=i&&!e.groups[i-1].done;return`<p class="pc-bu-count">${wait?"Finish the one above first":tally(g.value.length,g.count)}</p>${flatHTML(e,wait?g.options.map(x=>({...x,off:"Finish the one above first"})):g.options,g.value,g.count>1,i)}`}).join("");
      else if(flat){const f=fold(query.get(e.key)||"");body=`${e.options.length>20?`<div class="pc-bu-bar">${searchBox(e.key,e.options.length)}</div>`:""}${flatHTML(e,e.options.filter(x=>!f||fold(x.label+" "+(x.desc||"")).includes(f)||v.includes(x.value)),v,many)}`}
      else body=listHTML(e,e.options);
    }
    const scores=scoresOf(e);
    const long=e.options.length>PAGE+20,chips=(!up||long&&!scoresOf(e))&&(v.length||scores&&e.done)?`<div class="pc-bu-have">${scores?Object.entries(scores).filter(([,n])=>n).map(([a,n])=>btn("toggle",`${ABN[a]} +${n}`,e.key,a,"")).join(""):v.map(x=>R.get(x)?btn("show",h(nameOf(e,x))+hb(R.get(x)),x,e.key,""):btn("toggle",h(nameOf(e,x)),e.key,x,"")).join("")}</div>`:"";
    const count=many||e.type==="spells"?`<span class="pc-bu-count">${e.settled?"Kept from your sheet":tally(e.have??have,e.count)}</span>`:!e.done?`<span class="pc-bu-count">${e.settled?"Kept from your sheet":"Still to choose"}</span>`:"";
    const src=e.owner&&R.get(e.owner.split("#")[0]),about=up&&src&&["feature","feat"].includes(R.type(src.id))?" "+btn("show",`Read all of ${h(src.name)}`,src.id,"about"+e.key,"link"):"",tip=up&&e.adv?.hint&&!["asi","subclass","size"].includes(e.type)?`<p class="pc-bu-note">${h(cut(e.adv.hint,260))}${about}</p>`:about?`<p class="pc-bu-note">${about}</p>`:"";
    return`<div class="pc-bu-ch" data-state="${e.done||e.settled?"done":"todo"}" data-key="${h(e.key)}"><header><h4>${h(o.title||label(e))}</h4>${count}${btn("toggle",up?"Close":e.done?e.optional&&!v.length?"Swap":"Change":"Choose",e.key,"","pc-bu-mini",` aria-expanded="${up}" aria-label="${up?"Close":e.done?"Change":"Choose"}: ${h(o.title||label(e))}"`)}</header>${tip}${up?alsoHTML(e):""}${stale.length?`<p class="pc-bu-warn">${h(stale.map(x=>{const o=e.options.find(o=>o.value===x);return`${nameOf(e,x)}: ${(o?.off||"Not on this list any more").replace(/^./,x=>x.toLowerCase())}`}).join(". "))}. Pick something else instead.</p>`:""}${e.schoolMin&&e.schoolHave<e.schoolMin?`<p class="pc-bu-warn">At least ${e.schoolMin} must be ${h(schoolName(e.school).toLowerCase())}. You have ${e.schoolHave}.</p>`:""}${e.bad?`<p class="pc-bu-warn">${h(e.bad.map(r=>R.get(r)?.name||"Something").join(", "))} can't be used right now. ${btn("clean","Take off",e.key)}</p>`:""}${chips}${beasts?lateHTML("creatures","creatures"):""}${body}${ks}</div>`}
  /** A tidy row that opens. Needs an answer: it says so, and the first such row starts open. */
  let firstRow=null;
  const rowHTML=(k,title,{sub="",n=0,body="",def,lv="",head=""}={})=>{if(n&&!firstRow)firstRow=k;const up=rows.get(k)??(def||n>0&&firstRow===k);
    return`<div class="pc-bu-r"${n?" data-todo":""}${lv?` data-lv="${h(lv)}"`:""}>${head}<h4><button type="button" aria-expanded="${up}" ${act("row",k)}><i class="pc-bu-mark" aria-hidden="true">${n?"!":""}</i><span><b>${h(title)}</b>${sub?`<small>${h(sub)}</small>`:""}</span>${n?`<em>${n} to choose</em>`:""}<svg class="pc-bu-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button></h4>${up?`<div class="pc-bu-in">${body}</div>`:""}</div>`};
  const tree=e=>[e,...(kids.get(e.key)||[]).flatMap(tree)],undone=es=>es.flatMap(tree).filter(e=>!e.done&&!e.optional).reduce((n,e)=>n+(e.left||1),0);
  const bare=e=>e.owner&&["feature","feat"].includes(R.type(e.owner.split("#")[0]));
  /** The row a choice lives in. */
  const rowKey=e=>e.type==="swap"?`${e.cls}:swap:${e.level}`:`${e.cls||"x"}:${bare(e)?e.owner:e.key}`;
  const answer=es=>es.flatMap(e=>e.type==="swap"?[]:e.type==="bgBonus"||e.type==="asi"&&e.value?.asi?Object.entries(e.value?.asi||e.value||{}).filter(([,n])=>n).map(([a,n])=>`${ABN[a]} +${n}`):got(e).map(v=>nameOf(e,v))).join(", ");
  const TITLE=e=>e.type==="subclass"?`${e.ownerName} subclass`:e.type==="asi"?e.epic?"Epic boon":"Ability scores or a feat":e.type==="bgBonus"?"Ability scores":e.type==="size"?"Size":e.type==="trait"?{skill:"Skills",tool:"Tools","weapon to master":"Weapon mastery","skill for expertise":"Expertise"}[e.what]||label(e):label(e);
  /** Features and their choices as one list of rows, in level order. */
  function featureRows(fs,es,cls){const m=new Map(),put=(k,o)=>{if(!m.has(k))m.set(k,{...o,es:[]});return m.get(k)};
    const chosen=new Set(all.flatMap(got));
    for(const e of es)if(!bare(e))put(rowKey(e),{t:e.type==="swap"?"Trade an old pick for a new one":TITLE(e),lv:Math.max(1,e.level)}).es.push(e);
    for(const f of fs)if(!chosen.has(f.ref))put(`${f.cls&&cls?cls:"x"}:${f.key}`,{t:f.name,lv:Math.max(cls?1:0,f.level),desc:f.desc});
    for(const e of es)if(bare(e)){const x=R.get(e.owner.split("#")[0]);put(rowKey(e),{t:x?.name||e.ownerName,lv:Math.max(cls?1:0,e.level),desc:x?.desc}).es.push(e)}
    return[...m].sort((a,b)=>a[1].lv-b[1].lv).map(([k,o])=>rowHTML(k,o.t,{lv:cls?cls+":"+o.lv:"",sub:[cls?`Level ${o.lv}`:o.lv>1?`From level ${o.lv}`:"",answer(o.es)].filter(Boolean).join(". "),n:undone(o.es),body:`${o.es.map(e=>choiceHTML(e)).join("")}${o.desc?`<div class="pc-bu-desc">${cleanHTML(o.desc)}</div>`:""}`})).join("")}
  const faceHTML=()=>{const p=c.details.portrait;return`<section class="pc-bu-id"><button type="button" class="pc-bu-face" aria-label="${p?"Change picture":"Add a picture"}" ${act("pickface")}>${p?`<img src="${h(p)}" alt="">`:`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>`}</button><input type="file" id="pc-bu-file" accept="image/*" hidden data-in="face" aria-label="Portrait picture"><div><label class="pc-bu-f">Character name<input data-in="name" maxlength="80" autocomplete="off" value="${h(c.name)}" data-f="name"></label><div class="pc-bu-line">${btn("rname","Suggest a name")}${p?btn("noface","Remove picture"):""}</div></div></section>`};
  const go1=(t,s)=>btn("go",t,s,"link");

  // ---- the steps
  const V={
    start(){const m=E.level(c);
      return`${faceHTML()}
      <section class="pc-bu-box"><h3>Quick build</h3><p class="pc-bu-note">A complete character with sensible picks. Change anything afterwards.${m?" This replaces the choices you've made so far.":""}</p><div class="pc-bu-line pc-bu-end"><label class="pc-bu-f pc-bu-grow">Class<select data-keep="qc" data-f="qc">${coreFirst(R.classes).map(x=>`<option value="${h(x.id)}"${(keep.qc||c.classes[0]?.cls)===x.id?" selected":""}>${h(x.name)}</option>`).join("")}</select></label><label class="pc-bu-f pc-bu-lv">Level<input type="number" inputmode="numeric" min="1" max="20" value="${h(keep.ql||m||1)}" data-keep="ql" data-f="ql"></label>${btn("quick","Build it","","","btn")}</div></section>
      <section class="pc-bu-sec"><h3>How you like to play</h3><p>You can change these at any time.</p>${hpMode()}<div style="margin-top:.8rem">${[["feats","Allow feats"],["multi","Allow more than one class"],["brew","Show homebrew in the lists"],["core","Core rules only"]].map(([k,t])=>`<label class="pc-bu-tick"><input type="checkbox" data-in="opt" data-k="${k}" data-f="opt|${k}"${(k==="brew"?c.opts.brew!==false:c.opts[k])?" checked":""}>${t}</label>`).join("")}</div></section>`},

    class(){const e0=all.find(e=>e.type==="class"),multi=all.find(e=>e.type==="multiclass"),first=c.classes[0],L=E.level(c);
      const list=(e,verb)=>`<ul class="pc-bu-classes">${coreFirst(e.options,o=>R.get(o.value)).map(o=>{const x=R.get(o.value),on=verb==="class"&&got(e).includes(o.value);return`<li${on?" data-on":""}>${emblem(x)}<div><h4>${h(x.name)}${hb(x)}</h4><p>${h(LINE[x.slug]||cut(x.desc,90))}</p><p><small>Hit die d${x.hd}. Leans on ${arr(x.primary).map(a=>ABN[a]).join(", ")||"nothing in particular"}.</small></p>${o.off?`<p class="pc-bu-warn">${h(o.off)}</p>`:""}</div><span>${btn("aboutc","Read",x.id,"","pc-bu-mini",` aria-label="Read about ${h(x.name)}"`)}${btn(verb,on?"Your class":"Choose","",x.id,"btn"+(on||o.off?" ghost":""),`${o.off?' aria-disabled="true"':""} aria-label="Choose ${h(x.name)}"`)}</span></li>`}).join("")}</ul>`;
      if(!first||swapping)return`${faceHTML()}<section class="pc-bu-sec"><h3>${swapping?"Change class":"Choose a class"}</h3>${swapping?`<p>Your level stays the same. Choices from the old class are cleared. ${btn("swapc","Keep what I have","","","link")}</p>`:""}<div class="pc-bu-line">${btn("compare","Compare them all")}<a class="pc-bu-mini" href="#/homebrew">Make your own class</a></div>${list(e0,"class")}</section>`;
      const blocks=c.classes.map((k,i)=>{const x=R.get(k.cls);if(!x)return`<section class="pc-bu-cls"><p class="pc-bu-warn">A class this character used is missing.</p>${btn("dropc","Remove it",k.cls)}</section>`;
        const mine=all.filter(e=>e.cls===k.cls&&!e.parent&&e.at==="class"),spells=mine.filter(e=>e.type==="spells"),es=mine.filter(e=>e.type!=="spells"&&e.type!=="hp"),sub=R.get(k.sub),nf=undone(es),ns=undone(spells),tab=tabs.has(k.cls)?tabs.get(k.cls):nf?"features":ns?"spells":"",room=20-(L-k.level);
        const tb=(t,name,n)=>`<button type="button" aria-expanded="${tab===t}" ${act("tab",k.cls,t)}>${name}${n?`<i class="pc-bu-mark" title="${n} to choose">!</i><span class="pc-bu-sr">, ${n} to choose</span>`:""}<svg class="pc-bu-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>`;
        return`<section class="pc-bu-cls" style="--glass:${GLASS[x.slug]||"#4a5a62"}"><div class="pc-bu-ch0">${emblem(x)}<div class="pc-bu-grow">${sub?`<small>${h(sub.name)}</small>`:""}<h3>${h(x.name)}${hb(x)}</h3></div>${i===0&&c.classes.length>1?`<small class="pc-bu-first">Starting class</small>`:""}<label class="pc-bu-lvsel">Level <select data-in="setlv" data-k="${h(k.cls)}" data-f="setlv|${h(k.cls)}" aria-label="${h(x.name)} level">${Array.from({length:room},(_,j)=>`<option${j+1===k.level?" selected":""}>${j+1}</option>`).join("")}</select></label><button type="button" class="pc-bu-x" aria-label="${c.classes.length>1?"Remove":"Change"} ${h(x.name)}" title="${c.classes.length>1?"Remove":"Change class"}" ${act(c.classes.length>1?"dropc":"swapc",k.cls)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
        <div class="pc-bu-tabs">${tb("features","Class features",nf)}${spells.length?tb("spells","Spells",ns):""}${btn("aboutc","About",k.cls,"","pc-bu-mini",` aria-label="About ${h(x.name)}"`)}${i===0?btn("swapc","Change class"):""}</div>
        ${tab==="features"?`<div class="pc-bu-rows">${featureRows(D.features.filter(f=>f.cls===k.cls),es,k.cls)}</div>`:tab==="spells"?`<div class="pc-bu-pad">${spells.map(e=>choiceHTML(e)).join("")}</div>`:""}</section>`}).join("");
      const dice=D.hd.map(x=>`${x.total}d${x.die}`).join(" + "),hpN=all.filter(e=>e.type==="hp"&&!e.done).length,loose=all.filter(e=>e.at==="class"&&!e.cls&&!e.parent&&!["class","multiclass"].includes(e.type));
      return`${faceHTML()}<div class="pc-bu-level"><div><h3>Character level: ${L}</h3>${btn("up",L<20?`Level up to ${L+1}`:"Level 20, the top","","","btn",L<20?"":" disabled")}</div><div class="pc-bu-hpbox"><p><b>Max hit points:</b> ${D.hp.max}</p><p><b>Hit dice:</b> ${dice}</p>${btn("hpopen",hpOpen?"Close":"Manage HP","","","btn"+(hpOpen?" ghost":""),` aria-expanded="${hpOpen}"`)}${hpN?`<i class="pc-bu-mark" title="${hpN} to fill in">!</i>`:""}</div></div>${hpOpen?hpHTML():""}
      ${blocks}${loose.length?`<section class="pc-bu-cls"><h3>Other choices</h3><div class="pc-bu-rows">${featureRows([],loose,"")}</div></section>`:""}
      ${multi&&L<20?adding?`<section class="pc-bu-sec"><h3>Add another class</h3><p>You need 13 or more in the main ability of both classes. ${btn("adding","Never mind","","","link")}</p>${list(multi,"multi")}</section>`:`<p>${btn("adding","+ Add another class","","","pc-bu-addc")}</p>`:""}`},

    background(){if(custom)return customHTML();const bg=R.get(c.background),es=all.filter(e=>e.at==="background"&&!e.parent),e0=es.find(e=>e.type==="background"),up=!bg||open.get("background");
      if(up)return`<section class="pc-bu-sec"><h3>${bg?"Change background":"Choose a background"}</h3><div class="pc-bu-line">${btn("custom","Make a custom background","","","btn ghost")}${bg?btn("toggle","Keep "+h(bg.name),"background"):""}</div>${listHTML(e0,e0.options)}</section>${brewLink("background")}`;
      const own=String(bg.id).startsWith("hb-"),rest=es.filter(e=>e!==e0),feats=D.features.filter(f=>f.from===bg.name&&!f.cls);
      return`${chosenHTML(bg,"background",own?btn("custom","Edit",bg.id):"")}<div class="pc-bu-rows">${featureRows(feats,rest,"")}${rowHTML("x:prof","Skills and tools",{sub:[...arr(bg.skills).map(s=>R.misc.skills?.[s]?.name||s),...arr(bg.tools).map(toolName)].join(", "),body:`<p class="pc-bu-note">You're proficient with all of these.</p>`})}${rowHTML("x:about","About this background",{body:`<div class="pc-bu-desc">${cleanHTML(bg.desc)||"No description."}</div>`})}</div><div class="pc-bu-line" style="margin-top:1rem">${btn("custom","Make a custom background","","","btn ghost")}</div>`},

    species(){const es=all.filter(e=>e.at==="species"&&!e.parent),e0=es.find(e=>e.type==="species"),sp=R.get(c.species);
      if(!sp||open.get("species"))return`<section class="pc-bu-sec"><h3>${sp?"Change species":"Choose a species"}</h3>${sp?btn("toggle","Keep "+h(sp.name),"species"):""}${listHTML(e0,e0.options)}</section>${brewLink("species")}`;
      return`${chosenHTML(sp,"species")}<div class="pc-bu-rows">${featureRows(D.features.filter(f=>f.type==="species"),es.filter(e=>e!==e0),"")}${rowHTML("x:about","About this species",{body:`<div class="pc-bu-desc">${cleanHTML(sp.desc)||"No description."}</div>`})}</div>`},

    abilities(){const m=c.method,b=c.base,cls=R.get(c.classes[0]?.cls),o=order(),std=[...AB.map(a=>b[a])].sort((x,y)=>y-x).join()===ARRAY.join(),rolls=arr(c.rolls),at=c.rollAt||{},left=27-spent(),who=cls?`for a ${h(cls.name)}`:"";let top="";
      const intro={standard:"Six fixed numbers: 15, 14, 13, 12, 10 and 8. Put each one where you like. Picking a number that's in use swaps the two.",points:"Every score starts at 8. Spend 27 points, with 15 as the most you can buy.",roll:"Roll four dice for each score and drop the lowest.",manual:"Type any scores your table has agreed on."}[m];
      if(m==="standard")top=std?btn("suggest",cls?`Arrange them ${who}`:"Highest to lowest"):`<div class="pc-bu-line">${btn("suggest",cls?`Arrange them ${who}`:"Lay them out","","","btn")}${cls?btn("inorder","Highest to lowest, I'll swap them"):""}</div>`;
      if(m==="points")top=`<p class="pc-bu-pool" role="status"><b>${left}</b> of 27 points left</p>${btn("suggest",cls?`Spend them ${who}`:"Spend them for me")}${btn("clear8","Start again")}`;
      if(m==="roll")top=rolls.length?`<ul class="pc-bu-rolls">${rolls.map(r=>{const low=r.indexOf(Math.min(...r));return`<li><b>${sum4(r)}</b>${r.map((d,j)=>`<span class="pc-bu-die"${j===low?" data-low":""}>${d}</span>`).join("")}</li>`}).join("")}</ul><div class="pc-bu-line">${btn("roll6","Roll again","","","btn ghost")}${btn("suggest",cls?`Arrange them ${who}`:"Highest to lowest")}</div>`:btn("roll6","Roll six scores","","","btn");
      const sel=(a,vals,cur)=>`<select aria-label="${ABN[a]}" data-in="swap" data-k="${a}" data-f="swap|${a}">${vals.map(([v,t])=>`<option value="${v}"${String(v)===String(cur)?" selected":""}>${t}</option>`).join("")}</select>`;
      const cell=a=>m==="standard"?std?sel(a,ARRAY.map(n=>[n,n]),b[a]):"":m==="roll"?rolls.length?sel(a,rolls.map((r,i)=>[i,sum4(r)]),at[a]):"":m==="points"?stepper("pt",a,"",b[a],{less:b[a]>8,more:b[a]<15&&COST[b[a]+1]-COST[b[a]]<=left,name:ABN[a]}):`<input type="number" inputmode="numeric" min="1" max="30" aria-label="${ABN[a]}" value="${b[a]}" data-in="score" data-k="${a}" data-f="score|${a}">`;
      const unset=m==="standard"&&!std||m==="roll"&&!rolls.length;
      return`<div class="pc-bu-flat" role="radiogroup" aria-label="How to set scores">${[["standard","Standard set"],["points","Buy with points"],["roll","Roll dice"],["manual","Type them in"]].map(([v,t])=>`<button type="button" role="radio" aria-checked="${m===v}" ${act("method",v)}>${t}</button>`).join("")}</div><p class="pc-bu-note" style="margin-top:.8rem">${intro}</p>${top}
      <div class="pc-bu-ab" data-key="base">${AB.map(a=>{const A=D.abilities[a],more=A.score-b[a];return`<div${arr(cls?.primary).includes(a)?" data-main":""}><h4>${ABN[a]}</h4><strong>${unset?"–":A.score}</strong><span>${unset?"&nbsp;":sign(A.mod)}</span>${cell(a)}<small>${unset?"":more?`${b[a]} ${more<0?"−":"+"} ${Math.abs(more)} bonus`:"No bonus"}</small></div>`}).join("")}</div>
      ${cls?`<p class="pc-bu-note">A ${h(cls.name)} leans on ${o.slice(0,2).map(a=>ABN[a]).join(" and ")}.</p>`:`<p class="pc-bu-note">${go1("Pick a class","class")} and this page can suggest where the high numbers go.</p>`}${!all.find(e=>e.type==="bgBonus")?.done?`<p class="pc-bu-note">Your background still has bonuses to give. ${go1("Go to background","background")}</p>`:""}`},

    equipment(){bring("items");const es=all.filter(e=>e.type==="equipment"),gp=worth(c.coin)/100;
      const kinds=[["","Everything"],["weapon","Weapons"],["armor","Armor and shields"],["gear","Gear and packs"],["tool","Tools"],["consumable","Potions and supplies"],["ammo","Ammunition"],["magic","Magic items"]],q=fold(shop.q).split(/\s+/).filter(Boolean);
      const fits=i=>!shop.kind||(shop.kind==="magic"?i.kind==="magic"||i.rarity:!i.rarity&&(shop.kind==="armor"?/armor|shield/.test(i.kind):shop.kind==="gear"?/gear|container/.test(i.kind):i.kind===shop.kind));
      const pool=R.items.filter(i=>fits(i)&&q.every(w=>fold(i.name+" "+itemKind(i,R)).includes(w))).sort((a,b)=>(!!bookOf(a)-!!bookOf(b))||(!!a.rarity-!!b.rarity)||a.name.localeCompare(b.name));
      const coins=["pp","gp","ep","sp","cp"].filter(k=>c.coin[k]).map(k=>`${Math.round(c.coin[k]*100)/100} ${k}`).join(", ")||"No coins";
      const items=c.items.filter(i=>!i.in);return`<div class="pc-bu-rows">${rowHTML("q:kit","Starting equipment",{n:undone(es),def:!es.length||undone(es)>0,sub:es.map(e=>{const o=e.options.find(o=>o.value===e.value);return`${e.ownerName}: ${!e.value?"not chosen":!o?"skipped":o.items.length?"kit "+o.label:"gold"}`}).join(". "),body:es.length?es.map(e=>`<div class="pc-bu-kit" data-key="${h(e.key)}"><h5>From ${h(e.ownerName)}</h5><div class="pc-bu-packs" role="radiogroup" aria-label="Starting equipment from ${h(e.ownerName)}">${e.options.map(o=>`<button type="button" role="radio" aria-checked="${e.value===o.value}" ${act("kit",e.owner,o.value)}><b>${o.items.length?`Kit ${h(o.label)}`:"Just the gold"}</b>${h(o.desc)}</button>`).join("")}</div>${e.value==="none"?`<p class="pc-bu-note">Skipped.</p>`:!e.value?btn("kit","Skip this",e.owner,"none"):""}</div>`).join(""):`<p class="pc-bu-note">Starting kits come from your class and background. ${go1("Pick a class first","class")}</p>`})}
      ${rowHTML("q:inv",`What you're carrying (${items.length})`,{def:!undone(es)&&items.length>0,sub:`${coins}. ${Math.round(D.weight.now)} of ${D.weight.max} lb`,body:`${c.items.length?`<ul class="pc-bu-inv">${c.items.filter(i=>!i.in).map(i=>{const x=i.custom||R.get(i.ref)||{},base=i.over?.base&&R.items.find(z=>z.base===i.over.base&&!z.rarity)?.name,n=(i.name||x.name||"Item")+(base?` (${base}${i.over.magic?` +${i.over.magic}`:""})`:""),wear=["weapon","armor","shield","magic"].includes(x.kind),held=x.kind==="weapon"||x.needsBase&&x.needsBase!=="armor",ins=c.items.filter(z=>z.in===i.uid).length;return`<li><span>${h(n)}${i.qty>1?` × ${i.qty}`:""}${ins?` <small class="pc-bu-count">holds ${plural(ins,"thing")}</small>`:""}</span>${x.needsBase?btn("kind",base?"Change kind":"Choose its kind",i.uid):""}${wear?`<label class="pc-bu-tick"><input type="checkbox" data-in="wear" data-k="${h(i.uid)}" data-f="wear|${h(i.uid)}" aria-label="${held?"Hold":"Wear"} ${h(n)}"${i.equipped?" checked":""}>${held?"In hand":"Wearing"}</label>`:""}${i.ref&&x.id?btn("show","Read",x.id,"inv"+i.uid,"pc-bu-mini",` aria-label="Read about ${h(n)}"`):""}${btn("toss","Remove",i.uid,"","pc-bu-mini",` aria-label="Remove ${h(n)}"`)}</li>`}).join("")}</ul>`:`<p class="pc-bu-note">Nothing yet.</p>`}`})}
      ${rowHTML("q:shop","Add items",{def:!undone(es),sub:"Search everything, buy it or take it for free",body:`<div class="pc-bu-bar"><input class="pc-bu-q" type="search" placeholder="Search items" aria-label="Search items" value="${h(shop.q)}" data-in="shopq" data-f="shopq"><select class="pc-bu-sel" aria-label="Kind of item" data-in="shopk" data-f="shopk">${kinds.map(([v,t])=>`<option value="${v}"${shop.kind===v?" selected":""}>${t}</option>`).join("")}</select></div>
      ${lateHTML("items","items")}<ul class="pc-bu-list" data-scroll="shop">${pool.slice(0,shop.n).map(i=>{const rk="shop|"+i.id,rd=reading.has(rk);return`<li><div class="pc-bu-row"><button type="button" class="pc-bu-pick pc-bu-plain" aria-expanded="${rd}" ${act("read",rk)}><span>${h(i.name)}${hb(i)}<small>${h([itemKind(i,R),i.rarity&&cap(i.rarity),cost(i.cost)].filter(Boolean).join(", "))}</small></span></button><span class="pc-bu-buy">${num(i.cost)&&!i.rarity?`<button type="button" ${act("buy",i.id)}${num(i.cost)>gp?' aria-disabled="true"':""} aria-label="Buy ${h(i.name)}">Buy</button>`:""}<button type="button" ${act("free",i.id)} aria-label="Add ${h(i.name)} without paying">Add</button></span></div>${rd?`<div class="pc-bu-desc">${card(i,"item",R)}</div>`:""}</li>`}).join("")||`<li class="pc-bu-none">Nothing matches. Try fewer letters.</li>`}${pool.length>shop.n?`<li>${btn("morei",`Show more, ${pool.length-shop.n} left`,"","","pc-bu-pick pc-bu-plain")}</li>`:""}</ul><p class="pc-bu-note">Buy takes the coins. Add is free, for gifts and loot.</p>`})}</div>`},

    details(){const d=c.details,F=(k,t)=>`<label class="pc-bu-f">${t}<input data-in="d" data-k="${k}" data-f="d|${k}" maxlength="200" autocomplete="off" value="${h(d[k])}"></label>`,T=(k,t)=>`<label class="pc-bu-f">${t}<textarea data-in="d" data-k="${k}" data-f="d|${k}" rows="3">${h(d[k])}</textarea></label>`,ls=all.filter(e=>e.at==="details"),lang=x=>arr(R.misc.languages).find(l=>l.slug.split(":").pop()===x)?.name||cap(x);
      const some=(...k)=>k.map(x=>d[x]).filter(Boolean).map(x=>cut(x,40)).join(", ")||"Nothing written yet";
      return`<div class="pc-bu-rows">${rowHTML("d:lang","Languages",{n:undone(ls),def:true,sub:D.profs.languages.map(lang).join(", ")||"None yet",body:ls.map(e=>choiceHTML(e)).join("")||`<p class="pc-bu-note">${c.background?"No choices to make.":`Languages come with a background. ${go1("Pick one","background")}`}</p>`})}
      ${rowHTML("d:look","Looks",{def:true,sub:some("alignment","age","hair"),body:`<div class="pc-bu-grid"><label class="pc-bu-f">Alignment<select data-in="d" data-k="alignment" data-f="d|alignment"><option value="">Not decided</option>${[...new Set([...ALIGN,...(d.alignment?[d.alignment]:[])])].map(x=>`<option${d.alignment===x?" selected":""}>${h(x)}</option>`).join("")}</select></label>${F("gender","Gender")}${F("age","Age")}${F("height","Height")}${F("weight","Weight")}${F("eyes","Eyes")}${F("hair","Hair")}${F("skin","Skin")}${F("faith","Faith")}</div><div style="margin-top:1rem">${T("look","What people notice first")}</div>`})}
      ${rowHTML("d:self","Personality",{sub:some("trait","ideal"),body:`<div class="pc-bu-grid pc-bu-wide">${T("trait","Traits")}${T("ideal","Ideals")}${T("bond","Bonds")}${T("flaw","Flaws")}</div>`})}
      ${rowHTML("d:story","Story",{sub:some("story"),body:`${T("story","Where they come from")}<div class="pc-bu-grid pc-bu-wide" style="margin-top:1rem">${T("allies","Friends and enemies")}${T("notes","Notes")}</div>`})}</div><p>${btn("rdet","Fill the blanks at random")}</p>`},

    review(){const t=allTodo(),w=arr(D.warnings);
      return`${t.length?`<section class="pc-bu-sec"><h3>Still to choose</h3><p>You can play without these, but the sheet will be missing something.</p>${STEPS.filter(([s])=>t.some(x=>x.step===s)).map(([s,n])=>`<h4 class="pc-bu-sub">${n}</h4>${todoHTML(t.filter(x=>x.step===s))}`).join("")}<p>${btn("fill","Choose the rest for me","","","btn ghost")}</p></section>`:`<section class="pc-bu-sec"><h3>${h(c.name||"Your character")} is ready</h3><p>Every choice is made.</p></section>`}
      ${w.length?`<section class="pc-bu-sec"><h3>Worth a look</h3><ul>${w.map(x=>`<li>${h(x)}</li>`).join("")}</ul></section>`:""}
      <section class="pc-bu-sec"><h3>At a glance</h3><p>${h(summary())}</p>${numsHTML()}<h3 class="pc-bu-h" style="margin-top:1.6rem">Attacks</h3><ul class="pc-bu-inv">${D.attacks.map(a=>`<li><span>${h(a.name)}</span><b>${a.save?`DC ${h(a.save.dc)}`:sign(a.hit)}</b><small class="pc-bu-count">${h(arr(a.dmg).map(x=>`${x.f} ${x.type||""}`.trim()).join(", "))}</small></li>`).join("")}</ul><h3 class="pc-bu-h" style="margin-top:1.2rem">Skills</h3><p>${h(Object.entries(D.skills).filter(([,s])=>s.prof>=1).map(([k,s])=>`${R.misc.skills?.[k]?.name||k} ${sign(s.mod)}`).join(", ")||"None yet")}</p></section>`}
  };
  const toolName=t=>arr(R.misc.tools).find(x=>(x.key||"tool:"+x.slug).split(":").pop()===String(t).split(":").pop())?.name||({game:"a gaming set",music:"an instrument",art:"artisan's tools"})[String(t).split(":").pop()]||cap(String(t).split(":").pop());
  const chosenHTML=(x,k,more="")=>`<section class="pc-bu-cls"><div class="pc-bu-ch0"><div class="pc-bu-grow"><h3>${h(x.name)}${hb(x)}</h3><p>${h(meta(x.id))}</p></div>${more}${btn("toggle","Change",k,"","btn ghost",` aria-label="Change ${k}"`)}</div></section>`;
  const hpMode=()=>`<label class="pc-bu-f">Hit points when you level up<select data-in="hpMode" data-f="hpMode">${[["avg","Take the average"],["roll","Roll for them"],["manual","Type them in"]].map(([v,t])=>`<option value="${v}"${c.hpMode===v?" selected":""}>${t}</option>`).join("")}</select></label>`;
  /** Every level's hit points in one place. */
  function hpHTML(){const con=D.abilities.con.mod;return`<section class="pc-bu-box">${hpMode()}<p class="pc-bu-note" style="margin-top:.8rem">Each level also adds your Constitution modifier, ${sign(con)}.</p><ul class="pc-bu-hp">${c.classes.flatMap((k,i)=>{const x=R.get(k.cls);if(!x)return[];return Array.from({length:k.level},(_,j)=>{const n=j+1,v=k.hp[j],avg=x.hd/2+1,top=i===0&&n===1,hp=top?x.hd:c.hpMode==="avg"||v==="avg"?avg:v==="max"?x.hd:v,hk=`hp:${k.cls}:${n}`;
      return`<li${hp==null?" data-todo":""}><span>${h(x.name)} ${n}</span>${top||c.hpMode==="avg"?`<b>${hp}</b><small>${top?"the most a d"+x.hd+" can give":"average of a d"+x.hd}</small>`:`<input type="number" inputmode="numeric" min="1" max="${x.hd}" value="${hp??""}" aria-label="Hit points for ${h(x.name)} level ${n}" data-in="hp" data-k="${h(hk)}" data-f="hp|${h(hk)}">${btn("hproll",`Roll d${x.hd}`,hk,x.hd)}${btn("hpavg",`Average, ${avg}`,hk)}`}</li>`})}).join("")}</ul></section>`}
  const sum4=r=>r.reduce((a,b)=>a+b,0)-Math.min(...r);
  const order=()=>{const x=R.get(c.classes[0]?.cls);return SUIT[x?.slug]?.o.split(" ")||[...new Set([...arr(x?.primary),...(x?.ability?[x.ability]:[]),"con","dex","wis","str","cha","int"])]};
  const summary=()=>[R.get(c.species)?.name,c.classes.map(k=>`${R.get(k.cls)?.name||"Unknown"} ${k.level}`).join(", "),R.get(c.background)?.name].filter(Boolean).join(", ")||"Nothing chosen yet";
  const numsHTML=()=>{const cs=D.casting.filter(x=>x.cls);return`<dl class="pc-bu-nums">${[["Hit points",c.classes.length?D.hp.max:"–"],["Armor class",D.ac.value],["Initiative",sign(D.init)],["Speed",D.speed.walk??0],["Proficiency",sign(D.prof)],["Passive perception",D.skills.prc?.passive??10],...cs.flatMap(x=>[[cs.length>1?`${x.name} spell DC`:"Spell DC",x.dc],[cs.length>1?`${x.name} spell attack`:"Spell attack",sign(x.atk)]])].map(([a,b])=>`<div><dt>${h(a)}</dt><dd>${h(b)}</dd></div>`).join("")}</dl>`};
  const todoHTML=(t,n=99)=>`<ul class="pc-bu-todo">${t.slice(0,n).map(x=>`<li><button type="button" ${act("jump",x.key,x.step)}>${h(x.text)}${x.from?`<small>${h(x.from)}</small>`:""}</button></li>`).join("")}</ul>`;

  function customHTML(){const x=custom,sk=Object.entries(R.misc.skills||{}),feats=R.feats.filter(f=>f.cat==="origin"),S1=(k,i,opts,none)=>`<select data-in="cu" data-k="${k}" data-v="${i}" data-f="cu|${k}|${i}" aria-label="${{abilities:"Ability",skills:"Skill"}[k]} ${i+1}"><option value="">${none}</option>${opts.map(([v,t])=>`<option value="${h(v)}"${x[k][i]===v?" selected":""}${x[k].includes(v)&&x[k][i]!==v?" disabled":""}>${h(t)}</option>`).join("")}</select>`;
    return`<section class="pc-bu-sec"><h3>${x.id?"Edit your background":"A background of your own"}</h3><p>The same shape as the others: three abilities, two skills, a tool and an origin feat. You also get two languages and 50 gp.</p><label class="pc-bu-f">Name<input data-in="cu" data-k="name" data-f="cu|name" maxlength="80" autocomplete="off" value="${h(x.name)}"></label>
    <div class="pc-bu-grid pc-bu-wide" style="margin-top:1rem"><div class="pc-bu-f" role="group" aria-label="Abilities"><span>Three abilities it can raise</span>${[0,1,2].map(i=>S1("abilities",i,AB.map(a=>[a,ABN[a]]),"Pick an ability")).join("")}</div><div class="pc-bu-f" role="group" aria-label="Skills"><span>Two skills</span>${[0,1].map(i=>S1("skills",i,sk.map(([k,s])=>[k,s.name]),"Pick a skill")).join("")}</div>
    <div><label class="pc-bu-f">Tool<select data-in="cu" data-k="tool" data-f="cu|tool"><option value="">Pick a tool</option>${arr(R.misc.tools).map(t=>{const v=t.key||"tool:"+t.slug;return`<option value="${h(v)}"${x.tool===v?" selected":""}>${h(t.name)}</option>`}).join("")}</select></label><label class="pc-bu-f" style="margin-top:.8rem">Origin feat<select data-in="cu" data-k="feat" data-f="cu|feat"><option value="">Pick a feat</option>${feats.map(f=>`<option value="${h(f.id)}"${x.feat===f.id?" selected":""}>${h(f.name)}</option>`).join("")}</select></label>${x.feat&&R.get(x.feat)?btn("show","Read about it",x.feat,"cu"):""}</div></div>
    <label class="pc-bu-f" style="margin-top:1rem">The story behind it, if you like<textarea data-in="cu" data-k="desc" data-f="cu|desc" rows="3">${h(x.desc)}</textarea></label><label class="pc-bu-tick"><input type="checkbox" data-in="cu" data-k="keep" data-f="cu|keep"${x.keep?" checked":""}>Save it to my homebrew for other characters</label>${x.err?`<p class="pc-bu-warn" role="alert">${h(x.err)}</p>`:""}<div class="pc-bu-line">${btn("cusave","Use this background","","","btn")}${btn("cuno","Cancel","","","btn ghost")}</div></section>`}

  // ---- drawing
  // Leaving a text box redraws the page. If that happens because a button is being pressed, wait, or the press would be lost.
  let held=false,late=false;
  function draw({top}={}){
    if(dead)return;if(held&&!top){late=true;return}late=false;const F=document.activeElement,fk=root.contains(F)?F.dataset?.f:null,y0=fk?F.getBoundingClientRect().top:0,sel=fk&&/^(text|search|textarea)$/.test(F.type)?[F.selectionStart,F.selectionEnd]:null,sc=new Map([...root.querySelectorAll("[data-scroll]")].map(x=>[x.dataset.scroll,x.scrollTop])),sideY=root.querySelector(".pc-bu-side")?.scrollTop||0,winY=scrollY;
    const nx=root.querySelector(".pc-bu-steps")?.scrollLeft||0,i=STEPS.findIndex(x=>x[0]===step),[s,name]=STEPS[i],t=allTodo(),face=c.name||"New character",cs=D.casting.find(x=>x.cls),p=c.details.portrait;firstRow=null;
    const arrow=(d,k,n)=>`<button type="button" class="pc-bu-arrow pc-bu-${d}" aria-label="${d==="prev"?"Previous":"Next"}: ${n}" title="${n}" ${act("go",k,d)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d==="prev"?"M15 5l-7 7 7 7":"M9 5l7 7-7 7"}"/></svg></button>`;
    root.innerHTML=`<div class="pc-bu"><header class="pc-bu-bar0"><div class="pc-bu-who"><span class="pc-bu-pic">${p?`<img src="${h(p)}" alt="">`:h(face[0].toUpperCase())}</span><div><h1>Character builder</h1><p><b class="pc-bu-nm">${h(face)}</b> <span class="pc-bu-saved" role="status">${h(note)}</span></p></div></div>
    <ol class="pc-bu-steps" aria-label="Steps">${STEPS.map(([k,n],j)=>{const l=lit(k),q=k==="review"?0:todo(k).length;return`<li><button type="button"${k===s?' aria-current="step"':""} aria-label="${n}, ${l?"done":q?`${q} still to choose`:k==="review"?"last look":"optional"}" ${act("go",k)}>${j&&j<7?j+". ":""}${n}${l&&k!=="review"?`<i class="pc-bu-ok" aria-hidden="true">✓</i>`:q?`<i class="pc-bu-mark" aria-hidden="true">!</i>`:""}</button></li>`}).join("")}</ol>${btn("finish","Open sheet","nav","","pc-bu-sheet")}</header>
    <div class="pc-bu-page pc-lt"><div class="pc-bu-cols">${i?arrow("prev",STEPS[i-1][0],STEPS[i-1][1]):`<span class="pc-bu-prev"></span>`}<section class="pc-bu-main" aria-labelledby="pc-bu-h"><header><h2 tabindex="-1" id="pc-bu-h">${name}</h2><p>${LEDE[s]}</p></header>${V[s]()}<div class="pc-bu-foot">${i?btn("go",`Previous: ${STEPS[i-1][1].toLowerCase()}`,STEPS[i-1][0],"back","btn ghost"):"<span></span>"}${i<7?btn("go",`Next: ${STEPS[i+1][1].toLowerCase()}`,STEPS[i+1][0],"next","btn"):btn("finish","Open the character sheet","","","btn")}</div></section>
    <aside class="pc-bu-side" aria-label="Your character so far"${sideOpen?" data-open":""}><button type="button" class="pc-bu-peek" aria-expanded="${sideOpen}" ${act("side")}><span><b>${c.classes.length?D.hp.max:"–"}</b> HP</span><span><b>${D.ac.value}</b> AC</span>${cs?`<span><b>${cs.dc}</b> DC</span>`:""}<em>${sideOpen?"Close":t.length?`${t.length} to choose`:"All done"}</em></button><div class="pc-bu-full"><p>${h(summary())}</p>${numsHTML()}<div class="pc-bu-abs">${AB.map(a=>`<span>${SHORT(a)}<b>${sign(D.abilities[a].mod)}</b>${D.abilities[a].score}</span>`).join("")}</div>${t.length?`<h3>${plural(t.length,"thing")} to choose</h3>${todoHTML(t,6)}${t.length>6?btn("go",`See all ${t.length}`,"review","more"):""}`:`<h3>Every choice is made</h3>`}</div></aside>${i<7?arrow("next",STEPS[i+1][0],STEPS[i+1][1]):`<span class="pc-bu-next"></span>`}</div></div></div>`;
    const nav=root.querySelector(".pc-bu-steps"),cur=nav.querySelector("[aria-current]");nav.scrollLeft=nx;if(nav.scrollWidth>nav.clientWidth){const a=cur.offsetLeft-nav.offsetLeft;if(top||!fk||a<nav.scrollLeft||a+cur.offsetWidth>nav.scrollLeft+nav.clientWidth)nav.scrollLeft=a-(nav.clientWidth-cur.offsetWidth)/2}
    for(const x of root.querySelectorAll("[data-scroll]"))if(sc.has(x.dataset.scroll))x.scrollTop=sc.get(x.dataset.scroll);const sd=root.querySelector(".pc-bu-side");if(sd)sd.scrollTop=sideY;
    if(top){scrollTo(0,0);root.querySelector("#pc-bu-h")?.focus({preventScroll:true});return}
    scrollTo(0,winY);
    if(fk){const n=[...root.querySelectorAll("[data-f]")].find(x=>x.dataset.f===fk);if(n){if(!n.closest(".pc-bu-side")){const d=n.getBoundingClientRect().top-y0;if(Math.abs(d)>1)scrollBy(0,d)}n.focus({preventScroll:true});if(sel)try{n.setSelectionRange(...sel)}catch{}}else{const k=fk.split("|")[1],t=k&&[...root.querySelectorAll(".pc-bu-main [data-f]")].find(x=>x.dataset.f===`toggle|${k}|`||x.dataset.k===k);(t||root.querySelector("#pc-bu-h"))?.focus({preventScroll:true})}}
  }
  function go(s,k){step=s;sideOpen=false;custom=null;adding=swapping=false;try{sessionStorage.setItem(KEY,s)}catch{}
    const e=k&&all.find(x=>x.key===k);if(e){for(let p=e;p;p=p.parent)open.set(p.key,true);const r=e.root;if(e.type==="hp")hpOpen=true;else if(r.at==="details")rows.set("d:lang",true);else if(r.type==="equipment")rows.set("q:kit",true);else{rows.set(rowKey(r),true);if(r.cls)tabs.set(r.cls,r.type==="spells"?"spells":"features")}}
    draw({top:true});if(!k)return;
    const x=[...root.querySelectorAll("[data-key]")].find(x=>x.dataset.key===k)||root.querySelector(k==="name"?"[data-in=name]":k.startsWith("hp:")?`[data-in=hp][data-k="${CSS.escape(k)}"]`:"#pc-bu-h");
    if(x){scrollBy(0,x.getBoundingClientRect().top-innerHeight*.2);(x.matches("input")?x:x.querySelector("button:not([aria-disabled=true]),input,select"))?.focus({preventScroll:true})}}

  // ---- answers
  const find=k=>all.find(e=>e.key===k),full=n=>toast(`You have all ${n}. Take one off first.`);
  function toggle(e,v,g){
    const o=e.options.find(x=>x.value===v),bad=staleOf(e),cur=got(e).filter(x=>x===v||!bad.includes(x)),on=cur.includes(v),big=["species","background","subclass"].includes(e.type);
    if(o?.off&&!on)return toast(`${o.label}: ${o.off}.`);
    open.set(e.key,!big);
    if(big||["size","ability"].includes(e.type)){if(on)return draw();return set(E.choose(c,R1,e.key,v),e.value&&big?{undo:`Changed to ${o?.label||"another"}. Its choices start fresh.`}:{})}
    const put=l=>set(E.choose(c,R1,e.key,e.type==="choice"&&e.drop?{list:l,drop:e.drop}:l));
    if(e.groups?.length>1&&g!=null){const parts=e.groups.map(x=>[...x.value]),p=parts[g],G=e.groups[g];
      if(p.includes(v)){parts[g]=p.filter(x=>x!==v);for(let i=+g+1;i<parts.length;i++)parts[i]=[]}else if(G.count===1)parts[g]=[v];else if(p.length>=G.count)return full(G.count);else p.push(v);return put(parts.flat())}
    if(on)return put(cur.filter(x=>x!==v));
    if(e.count===1)return put([v]);
    if((e.type==="spells"?e.have:cur.length)>=e.count&&!e.key.endsWith(":book"))return full(e.count);
    put([...cur,v])}
  function bump(e,a,n){const isBg=e.type==="bgBonus",cur={...(isBg?e.value:e.value?.asi)};cur[a]=Math.max(0,num(cur[a])+n);if(!cur[a])delete cur[a];open.set(e.key,true);
    if(isBg){const x=structuredClone(c);x.bgBonus=cur;return set(x)}set(E.choose(c,R1,e.key,Object.keys(cur).length?{asi:cur}:null))}
  function levelTo(cls,n){const was=c.classes.find(x=>x.cls===cls)?.level||0,x=E.setLevel(c,R1,cls,n);if(n>was&&was)tabs.set(cls,"features");else if(n>was)tabs.delete(cls);
    set(x,n<was?{undo:`${R.get(cls)?.name||"Class"} is ${n?"now level "+n:"gone"}. Its later choices were cleared.`}:{})}
  function suggest(){const o=order(),x=structuredClone(c);
    if(x.method==="roll"&&x.rolls?.length){const s=x.rolls.map((r,i)=>[sum4(r),i]).sort((a,b)=>b[0]-a[0]);x.rollAt={};o.forEach((a,i)=>{x.rollAt[a]=s[i][1];x.base[a]=s[i][0]})}
    else o.forEach((a,i)=>x.base[a]=ARRAY[i]);set(x)}

  /** Fills every open choice, using the class's usual picks first and the engine's own for whatever is left. */
  function fillIn(n){
    // The core rules come first, as long as they have enough to choose from. Earlier picks stay.
    const enough=(l,had,want)=>{const core=l.filter(o=>!R0.more?.has(o.value)||had.includes(o.value));return core.length>=want?core:l};
    const w=SUIT[R.get(n.classes[0]?.cls)?.slug]||{},list=k=>(w[k]||"").split(" ").filter(Boolean),ord=list("o").length?list("o"):order();tried.clear();
    const like=[...list("f"),...list("iv"),...list("mm"),...list("sl")],rank=(o,l)=>{const i=l.indexOf(R.get(o.value)?.slug||String(o.value).split(":").pop());return i<0?999:i},id=e=>e.key+JSON.stringify(e.value);
    for(let pass=0;pass<300;pass++){const e=E.check(n,R1).find(e=>!e.done&&!e.optional&&!tried.has(id(e)));if(!e)break;tried.add(id(e));
      const every=e.options.filter(o=>!o.off),had=got(e).filter(x=>every.some(o=>o.value===x)),free=enough(every,had,e.count||1);let v;
      if(e.type==="equipment"){n=take(n,e.owner,free[0]?.value);continue}
      if(e.type==="class")v=pick(free)?.value;
      else if(e.type==="species"||e.type==="background"){const s=w[e.type==="species"?"sp":"bg"];v=(free.find(o=>R.get(o.value)?.slug===s)||pick(free))?.value}
      else if(e.type==="bgBonus"){const l=ord.filter(a=>free.some(o=>o.value===a));n=structuredClone(n);n.bgBonus={[l[0]]:2,[l[1]]:1};continue}
      else if(e.type==="abilities"){n=structuredClone(n);n.method="standard";ord.forEach((a,i)=>n.base[a]=ARRAY[i]);continue}
      else if(e.type==="asi"){const d=E.derive(n,R1),boon=e.epic&&coreFirst(e.feats||[],o=>R.get(o.value)).find(o=>!o.off&&R.get(o.value)?.cat==="epicBoon");if(boon)v={feat:boon.value};else{const s={};let left=e.points;for(const a of ord.filter(a=>free.some(o=>o.value===a))){const k=Math.min(left,e.cap||2,(e.max||20)-d.abilities[a].score);if(k>0){s[a]=k;left-=k}}if(left)continue;v={asi:s}}}
      else if(e.type==="ability"||e.type==="size")v=(ord.map(a=>free.find(o=>o.value===a)).find(Boolean)||free.find(o=>o.value==="med")||free[0])?.value;
      else if(e.type==="hp")v=n.hpMode==="roll"?roll("1d"+e.die).total:"avg";
      else if(e.type==="subclass")v=free[0]?.value;
      else if(e.type==="trait"&&e.groups?.length===1){const l=e.what==="skill for expertise"?[...list("x"),...list("sk")]:e.what==="skill"?[...list("sk"),"prc","ins","ste","per","ath","inv"]:list("w"),cur=e.groups[0].value.filter(x=>free.some(o=>o.value===x));v=[...cur,...[...free].sort((a,b)=>rank(a,l)-rank(b,l)).map(o=>o.value).filter(x=>!cur.includes(x))].slice(0,e.count)}
      else if(e.type==="choice"||e.type==="spells"){const cur=got(e).filter(x=>free.some(o=>o.value===x)),rest=free.filter(o=>!cur.includes(o.value)),good=rest.filter(o=>rank(o,like)<999).sort((a,b)=>rank(a,like)-rank(b,like)),other=rest.filter(o=>rank(o,like)===999);
        // Spread leftover spells over the levels instead of taking the first letters of the alphabet.
        if(e.type==="spells"){const by={};for(const o of other)(by[o.spell]||=[]).push(o);const lv=Object.keys(by).sort((a,b)=>b-a);other.length=0;while(lv.some(l=>by[l].length))for(const l of lv)if(by[l].length)other.push(by[l].shift());
          if(e.key.endsWith(":prepared"))good.sort((a,b)=>b.spell-a.spell);if(e.schoolMin){const is=o=>R.get(o.value)?.school===e.school;good.unshift(...[...good,...other].filter(is).slice(0,Math.max(0,e.schoolMin-(e.schoolHave||0))))}}
        v=[...new Set([...cur,...[...good,...other].map(o=>o.value)])].slice(0,e.count);if(e.drop)v={list:v,drop:e.drop}}
      if(v!=null)n=E.choose(n,R1,e.key,v)}
    for(let i=0;i<4&&E.check(n,R1).some(e=>!e.done&&!e.optional);i++)n=E.autofill(n,R1);
    return n}
  function quick(cls,lv){const old=c,had=E.level(old);let n={...E.blank(c.name||randomName()),id:c.id,made:c.made,saved:c.saved,brew:c.brew,details:c.details,opts:c.opts,hpMode:c.hpMode,extras:c.extras,log:c.log};
    n=fillIn(E.setLevel(E.choose(n,R1,"class",cls),R1,cls,lv));open.clear();rows.clear();tabs.clear();set(n,had?{undo:"Built. The old choices were replaced."}:{});go("review")}

  function about(cls){const x=R.get(cls);if(!x)return;const by=new Map(),add=(l,n)=>{l=Math.max(1,num(l));if(n&&!by.get(l)?.includes(n))by.set(l,[...(by.get(l)||[]),n])};
    for(const a of arr(x.adv)){if(a.type==="grant")for(const r of arr(a.refs))add(a.level,R.get(r?.ref||r)?.name);if(a.type==="asi")add(a.level,a.level>=19?"Epic boon":"Scores or a feat");if(a.type==="subclass")add(a.level||3,"Subclass")}
    show(x,"class",R,`<p>${h(LINE[x.slug]||"")}</p><h3>Level by level</h3><ul>${[...by].sort((a,b)=>a[0]-b[0]).map(([l,n])=>`<li><strong>${l}</strong> ${h(n.join(", "))}</li>`).join("")}</ul>${R.subclasses.filter(s=>s.cls===x.slug||s.cls===x.id).map(s=>`<details class="pc-bu-feat"><summary>${h(s.name)} (subclass)</summary><div class="pc-bu-desc">${cleanHTML(s.desc)}</div></details>`).join("")}`)}
  function compare(){const A={lgt:"light",med:"medium",hvy:"heavy",shl:"shields"},K={full:"Full magic",half:"Some magic",pact:"Pact magic",third:"A little magic"};
    modal({title:"All the classes",wide:true,body:`<div class="pc-bu-tbl"><table><thead><tr><th>Class</th><th>Hit die</th><th>Leans on</th><th>Saves</th><th>Armor</th><th>Magic</th></tr></thead><tbody>${R.classes.map(x=>`<tr><th>${h(x.name)}${hb(x)}</th><td>d${x.hd}</td><td>${arr(x.primary).map(a=>ABN[a]).join(", ")}</td><td>${arr(x.saves).map(a=>ABN[a]).join(", ")}</td><td>${arr(x.armor).map(a=>A[a]||a).join(", ")||"none"}</td><td>${K[x.caster]||"No magic"}</td></tr>`).join("")}</tbody></table></div>`})}
  /** "+1, +2 or +3" and "any sword" magic items need to know what they are. */
  function askKind(uid){const it=c.items.find(i=>i.uid===uid),x=it&&R.get(it.ref);if(!x?.needsBase)return;const n=x.needsBase,L=Array.isArray(n)?n:null,seen=new Set(),bases=R.items.filter(i=>i.base&&!i.rarity&&!i.magic&&(L?L.includes(i.base)||L.includes(i.id):i.kind===(/armor|shield/.exec(String(n))?.[0]||"weapon"))&&!seen.has(i.base)&&seen.add(i.base)).sort((a,b)=>a.name.localeCompare(b.name)),plus=/\+1.*\+2/.test(x.name);
    const m=modal({title:x.name,body:`<label class="pc-bu-f">What kind is it?<select data-b autofocus>${bases.map(b=>`<option value="${h(b.base)}"${it.over?.base===b.base?" selected":""}>${h(b.name)}</option>`).join("")}</select></label>${plus?`<label class="pc-bu-f" style="margin-top:1rem">Bonus<select data-m>${[1,2,3].map(v=>`<option value="${v}"${it.over?.magic===v?" selected":""}>+${v}</option>`).join("")}</select></label>`:""}`,foot:`<button type="button" class="btn" data-ok>Done</button>`});
    m.el.querySelector("[data-ok]").onclick=()=>{const b=m.el.querySelector("[data-b]").value,p=m.el.querySelector("[data-m]")?.value;m.close();const y=structuredClone(c),i=y.items.find(z=>z.uid===uid);if(i){i.over={...i.over,base:b,...(p?{magic:+p}:{})};set(y)}}}
  const gain=(n,k)=>{const was=new Set(c.items.map(i=>i.uid)),x=R.get(k),added=n.items.find(i=>!was.has(i.uid)&&i.ref===k);set(n);if(x?.needsBase&&added)askKind(added.uid)};

  async function saveCustom(){const x=custom,ab=x.abilities.filter(Boolean),sk=x.skills.filter(Boolean),miss=!x.name.trim()?"Give it a name.":ab.length<3?"Pick three abilities.":sk.length<2?"Pick two skills.":!x.tool?"Pick a tool.":!x.feat?"Pick an origin feat.":"";
    if(miss){x.err=miss;return draw()}
    const id=x.id||E.uid("hb-").slice(0,11),lang=R0.backgrounds.flatMap(b=>arr(b.adv)).find(a=>a.type==="trait"&&/^languages/.test(arr(a.pick)[0]?.from?.[0]||"")),desc=x.desc.trim().split(/\n+/).filter(Boolean).map(p=>`<p>${h(p)}</p>`).join("");
    const e={id,slug:fold(x.name).replace(/[^a-z0-9]+/g,"-")||id,name:x.name.trim(),desc,abilities:ab,feat:x.feat,skills:sk,tools:[x.tool],equip:[{label:"A",items:[],gp:50}],
      adv:[{id:"bgasi",level:0,type:"asi",title:"Background ability scores",points:3,cap:2,fixed:{},locked:AB.filter(a=>!ab.includes(a)),feat:false,max:20},{id:"bgprof",level:0,type:"trait",title:"Background proficiencies",mode:"default",fixed:[...sk.map(s=>"skills:"+s),x.tool],pick:[]},{id:"bgfeat",level:0,type:"grant",title:"Background feat",refs:[x.feat]},...(lang?[{...structuredClone(lang),id:"bglang"}]:[])]};
    const n=structuredClone(c),mine=b=>(b.data?.id||b.id)===id;n.brew.backgrounds=[...arr(n.brew.backgrounds).filter(b=>b.id!==id),e];
    if(n.background===id&&Object.keys(n.bgBonus).some(a=>!ab.includes(a)))n.bgBonus={};
    if(x.keep){brews=[...brews.filter(b=>!mine(b)),{id,type:"backgrounds",data:e}]}else brews=brews.map(b=>mine(b)?{...b,data:e}:b);
    custom=null;R1=rules();open.set("background",false);set(E.choose(n,R1,"background",id));root.querySelector("#pc-bu-h")?.focus({preventScroll:true});scrollTo(0,0);
    if(x.keep)try{await S.brewPut({id,type:"backgrounds",data:e})}catch(err){console.warn(err);toast("It's on this character, but couldn't be saved to your homebrew.")}}

  const change=f=>{const x=structuredClone(c);f(x);set(x)};
  const DO={
    go:k=>go(k),jump:(k,s)=>go(s,k),side(){sideOpen=!sideOpen;draw()},async finish(){await flush();if(!saved){save();await flush()}location.hash="#/characters/"+c.id},
    toggle(k,_,b){const e=find(k);if(!e)return;if(k==="species"||k==="background"){open.set(k,!open.get(k));draw();scrollTo(0,0);return root.querySelector("#pc-bu-h")?.focus({preventScroll:true})}const up=root.querySelector(`.pc-bu-ch[data-key="${CSS.escape(k)}"]>header [aria-expanded]`)?.getAttribute("aria-expanded")==="true";open.set(k,!up);draw()},
    read(k){reading.has(k)?reading.delete(k):reading.add(k);draw()},show(k){const x=R.get(k);if(x)show(x,R.type(k),R)},
    page(k){pages.set(k,(pages.get(k)||PAGE)+PAGE);draw()},bring(k){delete extra[k];bring(k);draw()},
    opt(k,v,b){const e=find(k);if(e)toggle(e,v,b.dataset.g)},feat(k,v){const e=find(k),o=e?.feats?.find(x=>x.value===v);if(!o)return;if(o.off&&e.value?.feat!==v)return toast(`${o.label}: ${o.off}.`);open.set(k,true);asiMode.set(k,"feat");set(E.choose(c,R1,k,e.value?.feat===v?null:{feat:v}))},
    swapin(k,v){const e=find(k),o=e?.options.find(x=>x.value===v);if(!o)return;if(o.off)return toast(`${o.label}: ${o.off}.`);const d=dropped.get(k);dropped.delete(k);open.delete(k);set(E.choose(c,R1,k,{drop:d,add:v}))},unswap(k){set(E.choose(c,R1,k,null))},
    mode(k,v){asiMode.set(k,v);open.set(k,true);draw()},"asi+"(k,v){bump(find(k),v,1)},"asi-"(k,v){bump(find(k),v,-1)},clean(k){const e=find(k);set(E.choose(c,R1,k,got(e).filter(x=>!e.bad.includes(x))))},
    row(k,_,b){rows.set(k,b.getAttribute("aria-expanded")!=="true");draw()},tab(k,v,b){tabs.set(k,b.getAttribute("aria-expanded")==="true"?"":v);draw()},hpopen(){hpOpen=!hpOpen;draw()},up(){if(c.classes.length>1)return whichClass();const k=c.classes[0],n=k.level+1;levelTo(k.cls,n);jumpLevel(k.cls,n)},
    class(_,v){swapping=false;const e=find("class");if(e.value===v)return draw();rows.clear();tabs.clear();set(E.choose(c,R1,"class",v),e.value?{undo:`Changed to ${R.get(v).name}.`}:{});scrollTo(0,0);root.querySelector("#pc-bu-h")?.focus({preventScroll:true})},
    multi(_,v){const o=find("multiclass")?.options.find(x=>x.value===v);if(o?.off)return toast(`${o.label}: ${o.off}.`);adding=false;levelTo(v,1);jumpLevel(v,1)},adding(){adding=!adding;draw()},swapc(){swapping=!swapping;adding=false;draw();if(swapping)scrollTo(0,0)},dropc(k){levelTo(k,0)},aboutc:k=>about(k),compare,
    hproll(k,d){const r=roll("1d"+d).total;set(E.choose(c,R1,k,r));toast(`Rolled ${r} on a d${d}.`)},hpavg(k){set(E.choose(c,R1,k,"avg"))},
    method(k){if(k===c.method)return;stash[c.method]={...c.base};change(x=>{x.method=k;const all1=n=>{for(const a of AB)x.base[a]=n},tot=AB.reduce((s,a)=>s+(COST[x.base[a]]??99),0);
      if(stash[k])x.base=stash[k];else if(k==="points"){if(tot>27||AB.every(a=>x.base[a]===10))all1(8)}else if(k==="roll"){if(x.rolls?.length&&x.rollAt)for(const a of AB)x.base[a]=sum4(x.rolls[x.rollAt[a]]);else all1(10)}else if(k==="standard"&&[...AB.map(a=>x.base[a])].sort((p,q)=>q-p).join()!==ARRAY.join())all1(10)})},
    suggest,inorder(){change(x=>AB.forEach((a,i)=>x.base[a]=ARRAY[i]))},clear8(){change(x=>{for(const a of AB)x.base[a]=8})},"pt+"(a){change(x=>x.base[a]++)},"pt-"(a){change(x=>x.base[a]--)},
    roll6(){change(x=>{x.rolls=AB.map(()=>Array.from({length:4},()=>roll("1d6").total));x.rollAt={};AB.forEach((a,i)=>{x.rollAt[a]=i;x.base[a]=sum4(x.rolls[i])})})},
    kit(o,v){if(v==="none"){const x=take(c,o,null);x.picks["equip:"+o]="none";return set(x)}if(find("equip:"+o)?.value!==v)set(take(c,o,v))},
    toss(k){set(E.removeItem(c,k),{undo:"Removed."})},kind:askKind,
    buy(k){const i=R.get(k),left=payFrom(c.coin,Math.round(num(i.cost)*100));if(!left)return toast(`${i.name} costs ${cost(i.cost)}. You have ${worth(c.coin)/100} gp.`);const n=E.addItem(c,R1,k,1);n.coin=left;gain(n,k);toast(`Bought ${i.name}.`)},free(k){gain(E.addItem(c,R1,k,1),k);toast(`Added ${R.get(k).name}.`)},morei(){shop.n+=60;draw()},
    rname(){set({...c,name:randomName()})},pickface(){root.querySelector("#pc-bu-file").click()},noface(){set({...c,details:{...c.details,portrait:""}})},rdet(){const d={...c.details};for(const k in RAND)if(!d[k])d[k]=RAND[k]();set({...c,details:d})},
    quick(){quick(root.querySelector("[data-keep=qc]").value,Math.max(1,Math.min(20,Math.round(num(root.querySelector("[data-keep=ql]").value))||1)))},fill(){const n=fillIn(c);set(n.name.trim()?n:{...n,name:randomName()},{undo:"Filled in."})},
    custom(k){const b=k?R.get(k):null,tail=t=>String(t).split(":").pop();custom=b?{id:b.id,name:b.name,desc:String(b.desc||"").split(/<\/p>/).map(strip).filter(Boolean).join("\n"),abilities:[...arr(b.abilities)],skills:arr(b.skills).map(tail),tool:arr(R.misc.tools).map(t=>t.key||"tool:"+t.slug).find(t=>arr(b.tools).some(x=>tail(x)===tail(t)))||"",feat:b.feat||"",keep:brews.some(x=>(x.data?.id||x.id)===b.id)}:{name:"",desc:"",abilities:[],skills:[],tool:"",feat:"",keep:true};draw();root.querySelector('[data-f="cu|name"]')?.focus()},cuno(){custom=null;draw()},cusave:saveCustom
  };
  function jumpLevel(cls,n){const l=[...root.querySelectorAll(`[data-lv="${CSS.escape(cls+":"+n)}"]`)],f=(l.find(x=>x.dataset.todo!=null)||l[0])?.querySelector("button");if(!f)return;const r=f.getBoundingClientRect();if(r.top<130||r.top>innerHeight*.6)scrollBy({top:r.top-150});f.focus({preventScroll:true})}
  function whichClass(){const m=modal({title:"Which class gains a level?",body:`<div class="pc-bu-packs">${c.classes.map(k=>`<button type="button" class="btn ghost" data-c="${h(k.cls)}">${h(R.get(k.cls)?.name||"Unknown")} to level ${k.level+1}</button>`).join("")}</div>`});m.el.addEventListener("click",e=>{const b=e.target.closest("[data-c]");if(!b)return;m.close();const k=b.dataset.c,n=c.classes.find(x=>x.cls===k).level+1;levelTo(k,n);jumpLevel(k,n)})}

  // Typing never redraws the box being typed in, only what depends on it.
  const IN={
    name(b){c={...c,name:b.value};save();for(const x of root.querySelectorAll(".pc-bu-nm"))x.textContent=c.name||"New character"},d(b){c={...c,details:{...c.details,[b.dataset.k]:b.value}};save()},q(b){query.set(b.dataset.k,b.value);pages.delete(b.dataset.k);draw()},shopq(b){shop.q=b.value;shop.n=40;draw()},
    cu(b){if(b.type==="checkbox")custom.keep=b.checked;else if(b.dataset.v!=null){custom[b.dataset.k][b.dataset.v]=b.value;draw()}else{custom[b.dataset.k]=b.value;if(b.matches("select"))draw()}}
  };
  const CH={
    name:()=>draw(),d:()=>draw(),lv(b){filter.set(b.dataset.k,b.value);pages.delete(b.dataset.k);draw()},shopk(b){shop.kind=b.value;shop.n=40;draw()},hpMode(b){change(x=>{x.hpMode=b.value;if(b.value==="avg")for(const k of x.classes)while(k.hp.length<k.level)k.hp.push("avg")})},opt(b){c={...c,opts:{...c.opts,[b.dataset.k]:b.checked}};R1=rules();set(c)},
    async face(b){const f=b.files?.[0];if(!f)return;try{const p=await shrink(f);if(!dead)set({...c,details:{...c.details,portrait:p}})}catch(e){toast(e.message)}},
    setlv(b){levelTo(b.dataset.k,+b.value)},hp(b){const v=Math.round(num(b.value)),d=+b.max;if(v<1||v>d){toast(`Type a number from 1 to ${d}.`);return draw()}set(E.choose(c,R1,b.dataset.k,v))},
    drop(b){dropped.set(b.dataset.k,b.value);draw()},
    swap(b){change(x=>{const a=b.dataset.k,v=+b.value;if(x.method==="roll"){const o=AB.find(z=>x.rollAt[z]===v),was=x.rollAt[a];x.rollAt[a]=v;if(o&&o!==a)x.rollAt[o]=was;for(const z of AB)x.base[z]=sum4(x.rolls[x.rollAt[z]])}else{const o=AB.find(z=>x.base[z]===v);if(o)x.base[o]=x.base[a];x.base[a]=v}})},
    score(b){change(x=>{x.base[b.dataset.k]=Math.max(1,Math.min(30,Math.round(num(b.value))||10))})},wear(b){change(x=>{const i=x.items.find(z=>z.uid===b.dataset.k);if(i)i.equipped=b.checked})}
  };
  const on=(t,f,more)=>root.addEventListener(t,f,{signal:ctl.signal,...more});
  on("pointerdown",()=>{held=true},{capture:true});for(const t of["pointerup","pointercancel"])addEventListener(t,()=>setTimeout(()=>{held=false;if(late)draw()},0),{signal:ctl.signal});
  on("click",e=>{held=false;const b=e.target.closest("[data-do]");if(b&&root.contains(b))DO[b.dataset.do]?.(b.dataset.k,b.dataset.v,b)});
  on("input",e=>{const b=e.target;if(b.dataset.keep)keep[b.dataset.keep]=b.value;IN[b.dataset.in]?.(b)});
  on("change",e=>CH[e.target.dataset.in]?.(e.target));
  on("toggle",e=>{const d=e.target.dataset?.d;if(d!=null)e.target.open?reading.add("d"+d):reading.delete("d"+d)},{capture:true});
  on("keydown",e=>{const b=e.target,box=b.closest(".pc-bu-list,.pc-bu-flat,.pc-bu-packs,.pc-bu-steps");if(!box||!/^Arrow/.test(e.key)||b.matches("input,select,textarea"))return;
    const q=box.matches(".pc-bu-list")?b.matches(".pc-bu-read")?".pc-bu-read":".pc-bu-pick":"button",l=[...box.querySelectorAll(q)],i=l.indexOf(b),n=l[i+(/Down|Right/.test(e.key)?1:-1)];if(i>=0&&n){e.preventDefault();n.focus()}});
  document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden")flush()},{signal:ctl.signal});addEventListener("pagehide",()=>flush(),{signal:ctl.signal});

  compute();draw();
  return()=>{dead=true;ctl.abort();flush()};
}
