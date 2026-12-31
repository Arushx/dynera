// Damage per round. Pure maths, no page code: exact chances, no simulated rolls. Works in the browser and in node.
//   options(D,R,set)     every way this character can deal damage, from derive()
//   evaluate(L,set,ac)   the average for a round, with the steps that add up to it
//   curve, rank, usage   the same maths over many Armor Classes, for each option alone, and what the round costs
// set = {ac, save, mode:-1|0|1, targets, round:{optionId:times}, riders:{id:value}, slots:{optionId:spell level}, resist:{type:0|.5|1|2}, vex}
// riders: "" is off, "1" is on, another number is the spell slot level used. "<id>:x" adds a rider's extra dice.
import {scaled,spellRiders} from "./engine.js";

const arr=v=>Array.isArray(v)?v:[],MAXDICE=400;

/* ---------- dice as exact chances: Map of total -> chance ---------- */
const one=v=>new Map([[v,1]]),put=(m,v,p)=>{if(p>0)m.set(v,(m.get(v)||0)+p)};
const join=(a,b,f)=>{const o=new Map();for(const[x,p]of a)for(const[y,q]of b)put(o,f(x,y),p*q);return o};
const add=(a,b)=>a.size===1&&a.has(0)?b:b.size===1&&b.has(0)?a:join(a,b,(x,y)=>x+y);
const remap=(a,f)=>{const o=new Map();for(const[v,p]of a)put(o,f(v),p);return o};
const mean=(a,f=v=>v)=>{let t=0;for(const[v,p]of a)t+=f(v)*p;return t};
/** The better of two rolls of the same thing. */
const best2=a=>{const L=[...a].sort((x,y)=>x[0]-y[0]),o=new Map();let c=0;for(const[v,p]of L){put(o,v,p*(2*c+p));c+=p}return o};
const choose=(n,k)=>{let r=1;for(let i=1;i<=k;i++)r=r*(n-k+i)/i;return r};
/** n dice of one kind, keeping the k highest (or lowest). */
function keepSome(die,n,k,low){const F=[...die].sort((a,b)=>low?a[0]-b[0]:b[0]-a[0]);let S=new Map([["0|0",1]]),rest=1;
  for(const[v,p]of F){const q=rest>1e-12?Math.min(1,p/rest):1,N=new Map();for(const[key,w]of S){const[used,sum]=key.split("|").map(Number),left=n-used;for(let m=0;m<=left;m++){const c=choose(left,m)*q**m*(1-q)**(left-m);if(c)put(N,`${used+m}|${sum+v*Math.max(0,Math.min(m,k-used))}`,w*c)}}S=N;rest-=p}
  const o=new Map();for(const[key,w]of S){const[used,sum]=key.split("|").map(Number);if(used===n)put(o,sum,w)}return o}
const memo=new Map();
/** Exact chances for a formula such as "2d6min3 + 4". A critical doubles every die except d20s. Null when it can't be read. */
export function dist(src,crit=false){const s=String(src??"").toLowerCase().replace(/[−–]/g,"-").replace(/×/g,"*").replace(/\[[^\]]*\]/g,"").replace(/\s+/g,""),key=(crit?"!":"")+s;if(memo.has(key))return memo.get(key);if(memo.size>4000)memo.clear();
  let i=0,count=0;const fail=()=>{throw Error("unread")},num=()=>{const m=/^\d+(\.\d+)?/.exec(s.slice(i));if(!m)return null;i+=m[0].length;return+m[0]};
  function pool(n){const d=s[i]==="%"?(i++,100):num();if(!d||d%1||d>1000||n%1||n<0)fail();let keep=null,m,boom=false;const mods=[];
    for(;;){const r=s.slice(i);if(m=/^(kh|kl|dh|dl|k)(\d*)/.exec(r))keep=[m[1]==="k"?"kh":m[1],m[2]===""?1:+m[2]];else if(m=/^(rr|r)(<=|>=|<|>|=)?(\d+)/.exec(r))mods.push([m[1],m[2]||"=",+m[3]]);else if(m=/^!/.exec(r))boom=true;else if(m=/^(min|max)(\d+)/.exec(r))mods.push([m[1],"",+m[2]]);else break;i+=m[0].length}
    if(crit&&d!==20){n*=2;if(keep)keep[1]*=2}if((count+=n)>MAXDICE)fail();let die=new Map(Array.from({length:d},(_,k)=>[k+1,1/d]));const hit=(op,x,v)=>op==="="?v===x:op==="<"?v<x:op===">"?v>x:op==="<="?v<=x:v>=x;
    for(const[k,op,x]of mods)if(k==="r"||k==="rr"){const bad=[...die].filter(([v])=>hit(op,x,v)).reduce((a,[,p])=>a+p,0);if(bad>=1&&k==="rr")continue;const o=new Map();for(const[v,p]of die)k==="r"?(hit(op,x,v)?0:put(o,v,p),put(o,v,bad/d)):hit(op,x,v)||put(o,v,p/(1-bad));die=o}
    for(const[k,,x]of mods)if(k==="min"||k==="max")die=remap(die,v=>k==="min"?Math.max(v,x):Math.min(v,x));
    if(boom&&d>1){const base=die;let tail=die;for(let k=0;k<8;k++){const o=new Map();for(const[v,p]of base)if(v!==d)put(o,v,p);else for(const[w,q]of tail)put(o,v+w,p*q);tail=o}die=tail}
    if(keep){const[how,q]=keep,k=how==="kh"||how==="kl"?q:n-q;return keepSome(die,n,Math.max(0,Math.min(n,k)),how==="kl"||how==="dh")}
    let o=one(0);for(let k=0;k<n;k++)o=add(o,die);return o}
  const FN={min:Math.min,max:Math.max};
  function atom(){if(s[i]==="-"){i++;return remap(atom(),v=>-v)}if(s[i]==="+"){i++;return atom()}let l;
    if(s[i]==="("){i++;l=sum();if(s[i++]!==")")fail()}else if(s[i]==="d"&&/^d[\d%]/.test(s.slice(i))){i++;return pool(1)}
    else{const f=/^(min|max|floor|ceil|round|abs)\(/.exec(s.slice(i));if(f){i+=f[0].length;l=sum();while(s[i]===","){i++;const b=sum();l=join(l,b,FN[f[1]]||fail())}if(s[i++]!==")")fail();if(!FN[f[1]])l=remap(l,Math[f[1]])}else{const n=num();if(n==null)fail();l=one(n)}}
    if(s[i]==="d"&&/^d[\d%]/.test(s.slice(i))){if(l.size!==1)fail();i++;return pool([...l.keys()][0])}return l}
  function product(){let a=atom();while(s[i]==="*"||s[i]==="/"){const op=s[i++],b=atom();a=join(a,b,(x,y)=>op==="*"?x*y:y?x/y:0)}return a}
  function sum(){let a=product();while(s[i]==="+"||s[i]==="-"){const op=s[i++],b=product();a=op==="+"?add(a,b):join(a,b,(x,y)=>x-y)}return a}
  let r=null;try{if(s){r=sum();if(i<s.length)r=null;else r=remap(r,v=>Math.floor(v+1e-9))}}catch{r=null}memo.set(key,r);return r}
export const average=(f,crit)=>{const d=dist(f,crit);return d?mean(d):0};

/* ---------- to hit and saves ---------- */
/** Chances for one attack roll: {hit, crit}. `hit` counts criticals too. A 1 always misses, a 20 always hits. */
export function toHit(bonus,ac,{mode=0,crit=20,dice=[]}={}){let B=one(0);for(const d of arr(dice)){const t=String(typeof d==="object"?d.f||d.value:d).replace(/^\+/,""),m=/^-(.*)/.exec(t),x=dist(m?m[1]:t);if(x)B=add(B,m?remap(x,v=>-v):x)}
  let hit=0,cr=0;for(let r=2;r<=20;r++){const p=mode>0?(2*r-1)/400:mode<0?(41-2*r)/400:.05;for(const[b,q]of B)if(r===20||r+bonus+b>=ac){hit+=p*q;if(r>=crit)cr+=p*q}}return{hit,crit:cr}}
/** Chance that the enemy fails a save. */
export const failSave=(dc,save)=>Math.min(1,Math.max(0,(dc-save-1)/20));

/** A usual Armor Class and save bonus for enemies at this level. */
export const typicalAC=l=>l<4?13:l<5?14:l<8?15:l<10?16:l<13?17:l<17?18:19;
export const typicalSave=l=>l<5?2:l<9?4:l<13?5:l<17?6:8;

/* ---------- what this character can do ---------- */
const NOT=new Set(["divine-smite","searing-smite","shining-smite","hex","hunters-mark","alter-self","meld-into-stone","dimension-door","revivify","glyph-of-warding","forbiddance","power-word-kill","fire-shield","conjure-minor-elementals","spike-growth","phantasmal-force","prismatic-wall","control-water"]);
const NOTE={"spirit-guardians":"Each turn an enemy is in it","moonbeam":"Each turn an enemy is in it","ice-storm":"","chain-lightning":"Up to 4 targets"};
/** Riders in one shape. `per` says how often: every hit, once a round, or once a casting. */
function riderOf(x,castOnly){const L=Object.entries(x.levels||{});return{id:x.id,name:x.name,when:x.when||"",auto:!!x.auto,dmg:arr(x.dmg),reroll:!!x.reroll,adv:!!x.adv,
  per:castOnly&&/^One /.test(x.when||"")?"cast":x.once||x.cost?.kind==="slot"?"round":"hit",max:x.cost?.kind==="use"?Math.max(1,x.left||0):Infinity,
  flat:x.id==="brutal-strike",clean:x.id==="sneak-attack",bonus:/^Bonus action/.test(x.when||""),...(L.length>1?{levels:Object.fromEntries(L)}:L.length?{only:L[0][1]}:{}),...(x.extra?{extra:x.extra}:{}),
  left:x.left??null}}
export function options(D,R,set={}){const O=[],prof=D.prof||2;let per=1;
  for(const a of arr(D.attacks)){if(!arr(a.dmg).length||!a.dmg.some(p=>dist(p.f)&&mean(dist(p.f))>0))continue;const riders=arr(a.riders).filter(x=>!x.needs&&(x.reroll||arr(x.dmg).length)).map(x=>riderOf(x,a.spell)),notes=arr(a.notes),mod=D.abilities?.[a.ability]?.mod||0,bonus=notes.some(n=>/^Bonus action/.test(n)),nick=notes.some(n=>/^Nick/.test(n));
    const o={id:a.id,src:a.id,name:a.name,range:a.range||"",parts:arr(a.dmg),riders,crit:a.crit||20,adv:!!a.adv,dis:!!a.dis,count:Math.max(1,a.count||1),shots:1,notes};
    if(a.save){const s=R.get?.(a.ref);Object.assign(o,{kind:"save",save:a.save,area:!!s?.area,half:notes.some(n=>/^Half damage/.test(n)),group:"spell",count:1})}
    else{Object.assign(o,{kind:"attack",hit:a.hit||0,hitDice:arr(a.hitDice)});
      if(a.spell){Object.assign(o,{group:"spell",shots:o.count,count:1,missHalf:notes.some(n=>/^Half damage/.test(n))})}
      else{o.group=a.strike?"strike":a.offhand?"extra":a.form?"form":"weapon";if(o.group==="weapon")per=Math.max(per,o.count);if(a.masteryOn&&a.mastery==="graze"&&mod>0)o.graze=mod;if(a.masteryOn&&a.mastery==="vex")o.vex=true;o.light=arr(a.props).includes("lgt")}}
    o.time=bonus?"bonus":notes.includes("Reaction")?"reaction":nick?"free":"action";o.item=a.item;o.weapon=!!a.weapon;o.awkward=notes.some(n=>/^Needs two hands/.test(n));
    if(arr(a.vers).length){O.push({...o,name:`${a.name}, one hand`,awkward:!!a.hands2},{...o,id:a.id+":2h",name:`${a.name}, two hands`,parts:a.vers,awkward:!a.hands2,light:false})}else O.push(o)}
  O.sort((a,b)=>["weapon","form","strike","extra","spell"].indexOf(a.group)-["weapon","form","strike","extra","spell"].indexOf(b.group));   // the extra Light attack comes after the main ones
  const marks=["hunters-mark","hex"].map(id=>O.flatMap(o=>o.riders).find(r=>r.id===id)).filter(Boolean),seen=new Set(),slots=D.slots||{},innate=arr(D.toggles).some(t=>t.name==="Innate Sorcery"&&t.on);
  for(const cs of arr(D.casting))for(const q of arr(cs.known)){const s=R.get?.(q.ref);if(!s?.level||seen.has(q.ref)||NOT.has(s.slug)||!(q.prepared||q.always||q.atWill||q.free))continue;if(!["action","bonus","reaction"].includes(s.timeType))continue;
    const act=arr(s.act).find(x=>arr(x.dmg).length&&(x.type==="attack"||x.type==="save"||x.type==="damage"));if(!act)continue;
    const lv=new Set(Object.keys(slots).map(Number).filter(l=>l>=s.level&&(slots[l].max||0)>0));if(D.pact?.max&&D.pact.level>=s.level)lv.add(D.pact.level);if(q.free||q.atWill)lv.add(s.level);const levels=[...lv].sort((a,b)=>a-b);if(!levels.length)continue;
    const id="cast:"+q.ref,at=levels.includes(+set.slots?.[id])?+set.slots[id]:levels[0],parts=scaled(act,D,{slot:at,base:s.level,mod:cs.mod});if(!parts.length||parts.some(p=>!dist(p.f)))continue;seen.add(q.ref);
    const shots=act.shots?(+act.shots.n||1)+(act.shots.per==="slot"?at-s.level:0):1,riders=arr(spellRiders(D,R,q.ref,cs.cls)).filter(x=>x.auto&&x.id!=="disciple-of-life").map(x=>riderOf(x,true));
    if(act.type==="attack")for(const m of marks)riders.push(m);
    const dc=act.dc||{},c=dc.calc,DC=!c||c==="spellcasting"?dc.flat||cs.dc:c==="flat"?dc.flat||cs.dc:D.abilities?.[c]?8+prof+D.abilities[c].mod:cs.dc;
    O.push({id,src:id,name:s.name,range:s.range||"",parts,riders,crit:20,adv:innate&&R.get?.(cs.cls)?.slug==="sorcerer",dis:false,count:1,shots,notes:[...(NOTE[s.slug]?[NOTE[s.slug]]:[]),...(s.conc?["Needs concentration"]:[])],group:"spell",time:act.time==="bonus"&&s.timeType==="bonus"?"bonus":s.timeType,levels,level:at,base:s.level,
      ...(act.type==="attack"?{kind:"attack",hit:cs.atk||0,hitDice:arr(cs.atkDice)}:act.type==="save"?{kind:"save",save:{ability:arr(dc.ability),dc:DC},half:!!act.half,area:!!s.area||s.slug==="chain-lightning",cap:s.slug==="chain-lightning"?4:99}:{kind:"sure"})})}
  O.per=per;return O}

/** The riders the round can use, each once, for switches. */
export function riderList(L){const m=new Map();for(const o of L)for(const r of o.riders)if(!m.has(r.id))m.set(r.id,r);return[...m.values()]}
export const riderOn=(r,set)=>{const v=set.riders?.[r.id];return v===undefined?r.auto||r.id==="sneak-attack"||r.id==="savage-attacker"?"1":"":v===true?"1":v?String(v):""};
export const typesOf=(L,set)=>{const s=new Set();for(const o of L)if(set.round?.[o.id]){for(const p of o.parts)for(const t of p.types||[p.type])if(t)s.add(t);for(const r of o.riders)if(riderOn(r,set)){for(const p of r.dmg)for(const t of p.types||[p.type])if(t)s.add(t);if(r.extra&&set.riders?.[r.id+":x"]&&r.extra.type)s.add(r.extra.type)}}return[...s].sort()};

/* ---------- a round ---------- */
/** Average damage of some parts together. Same types are added before resistance rounds them down. `flag.approx` is set when rounding can't be exact. */
function hurt(parts,set,{crit=false,twice=false,half=false}={},flag={}){const G=new Map(),mult=t=>{const m=set.resist?.[t];return m===undefined?1:+m};
  parts.forEach((p,i)=>{let d=dist(p.f,crit);if(!d)return;if(twice&&!i)d=best2(d);if([...d.keys()].some(v=>v<0))d=remap(d,v=>Math.max(0,v));const T=p.types?.length?[...p.types].sort((a,b)=>mult(b)-mult(a))[0]:p.type||"";G.set(T,G.has(T)?add(G.get(T),d):d)});
  const L=[...G];if(half&&L.length>1){if(L.every(([t])=>mult(t)===1))return mean(L.reduce((a,[,d])=>add(a,d),one(0)),v=>Math.floor(v/2));if(L.some(([t])=>mult(t)))flag.approx=true}
  return L.reduce((a,[t,d])=>a+mean(d,v=>Math.floor((half?Math.floor(v/2):v)*mult(t))),0)}
const partsFor=(r,v,set)=>{const f=r.levels?.[v]||r.only;return[...r.dmg.map(p=>({...p,f:f||p.f})),...(r.extra&&set.riders?.[r.id+":x"]?[{f:r.extra.f,type:r.extra.type||r.dmg[0]?.type||""}]:[])]};

/** Works out the round. `all` = pretend every attack hits and every save fails, with no criticals. */
export function evaluate(L,set,ac=set.ac,{all=false}={}){const flag={},lines=[],extra=new Map(),units=[];
  for(const o of L){const n=Math.max(0,Math.min(20,Math.floor(+set.round?.[o.id]||0)));if(!n)continue;const line={id:o.id,name:o.name,kind:o.kind,n,rolls:o.kind==="attack"?n*o.shots:n,shots:o.shots,hits:0,crits:0,misses:0,hitAvg:0,critAvg:0,missAvg:0,total:0};lines.push(line);
    line.on=o.riders.map(r=>({r,v:riderOn(r,set)})).filter(x=>x.v).map(x=>({...x,parts:partsFor(x.r,x.v,set)}));for(let k=0;k<n;k++)for(let j=0;j<(o.kind==="attack"?o.shots:1);j++)units.push({o,line,cast:k,first:!j})}
  const tally=(r,p,avg,cr)=>{const e=extra.get(r.id)||{id:r.id,name:r.name,per:r.per,times:0,total:0,hits:0,crits:0,hitSum:0,critSum:0};e.times+=p;e.total+=p*avg;e[cr?"crits":"hits"]+=p;e[cr?"critSum":"hitSum"]+=p*avg;extra.set(r.id,e)},cache=new Map();
  /** Damage of a hit split into the attack itself and what each rider adds. */
  const split=(o,use,crit)=>{const key=o.id+(crit?"!":"")+use.map(x=>x.r.id).join();let q=cache.get(key);if(q)return q;let P=[...o.parts],twice=false,was=hurt(P,set,{crit},flag);q=[was];for(const x of use){if(x.r.reroll)twice=true;P=[...P,...x.parts];const now=hurt(P,set,{crit,twice},flag);q.push(now-was);was=now}cache.set(key,q);return q};
  const HIT=new Map(),chance=(o,mode)=>{if(all)return{hit:1,crit:0};const k=o.id+mode;if(!HIT.has(k))HIT.set(k,toHit(o.hit,ac,{mode,crit:o.crit,dice:o.hitDice}));return HIT.get(k)};
  // Attacks happen in order. A state is what is still unused (once-a-round dice) and whether the last hit gives advantage.
  let S=new Map([["",{p:1,none:1,clean:1,used:{},vex:false}]]),rolls=0,hits=0,fails=0,saves=0;
  for(const u of units){const{o,line}=u;
    if(o.kind!=="attack"){const pf=all||o.kind==="sure"?1:failSave(o.save.dc,+set.save||0),n=o.area?Math.max(1,Math.min(o.cap||99,Math.floor(+set.targets||1))):1,sh=o.kind==="sure"?o.shots:1;
      let full=0,half=0;const each=use=>{const q=split(o,use,false);full+=q[0];return q};if(o.kind==="sure"){for(let j=0;j<sh;j++){const q=each(line.on.filter(x=>x.r.per!=="cast"||!j));q.slice(1).forEach((v,i)=>tally(line.on.filter(x=>x.r.per!=="cast"||!j)[i].r,1,v))}line.hitAvg=full/sh;line.hits+=sh;line.total+=full;continue}
      const q=each(line.on);if(o.half){half=hurt([...o.parts,...line.on.flatMap(x=>x.parts)],set,{half:true},flag)}const sumQ=q.reduce((a,b)=>a+b,0);saves++;fails+=pf;line.save=true;line.targets=n;line.p=pf;line.hitAvg=sumQ;line.missAvg=half;line.hits+=pf*n;line.misses+=(1-pf)*n;line.total+=n*(pf*sumQ+(1-pf)*half);continue}
    const N=new Map(),go=(st,p,used,vex,none,clean)=>{if(p<=0)return;const k=Object.entries(used).sort().map(e=>e.join(":")).join()+(vex?"v":""),e=N.get(k);if(e){e.p+=p;e.none+=none;e.clean+=clean}else N.set(k,{p,none,clean,used,vex})};
    for(const st of S.values()){let used=st.used;if(u.first&&line.on.some(x=>x.r.per==="cast")){used={...used};for(const x of line.on)if(x.r.per==="cast")delete used[x.r.id]}
      const free=x=>(used[x.r.id]||0)<(x.r.per==="hit"?x.r.max:1);let ready=line.on.filter(free);
      const up=+set.mode>0||o.adv||st.vex||ready.some(x=>x.r.adv),dn=+set.mode<0||o.dis,flat=ready.find(x=>x.r.flat&&!dn),mode=flat?(dn?-1:0):(up?1:0)-(dn?1:0);ready=ready.filter(x=>x.r.flat?x===flat:!(x.r.clean&&mode<0));
      const{hit,crit}=chance(o,mode),w=st.p,md=(line.modes??={})[mode]??={mode,rolls:0,hit,crit};md.rolls+=w;const ph=hit-crit,next={...used};if(flat)next[flat.r.id]=1;const after={...next};for(const x of ready)if(x.r.per!=="hit"||x.r.max<Infinity)after[x.r.id]=x===flat?1:(after[x.r.id]||0)+1;
      const vex=!!o.vex&&set.vex!==false;rolls+=w;hits+=w*hit;
      for(const[cr,p]of[[false,ph],[true,crit]])if(p>0){const q=split(o,ready,cr);line[cr?"crits":"hits"]+=w*p;line[cr?"critAvg":"hitAvg"]=q[0];line.total+=w*p*q[0];ready.forEach((x,i)=>tally(x.r,w*p,q[i+1],cr))}
      const miss=o.graze?hurt([{f:String(o.graze),type:o.parts[0].type,types:o.parts[0].types}],set,{},flag):o.missHalf?hurt(o.parts,set,{half:true},flag):0;line.misses+=w*(1-hit);line.missAvg=miss;line.total+=w*(1-hit)*miss;
      go(st,w*ph,after,vex,0,st.clean*ph);go(st,w*crit,after,vex,0,0);go(st,w*(1-hit),next,false,st.none*(1-hit),st.clean*(1-hit))}
    S=N}
  let none=0,clean=0;for(const s of S.values()){none+=s.none;clean+=s.clean}const E=[...extra.values()].filter(e=>e.total>1e-9||e.times);
  // Save spells already include their riders, so only attack riders are listed apart.
  const total=lines.reduce((a,l)=>a+l.total,0)+E.reduce((a,e)=>a+e.total,0);
  return{dpr:total,lines,riders:E,rolls,hit:rolls?hits/rolls:null,any:rolls?1-none:null,crit:rolls?1-clean:null,fail:saves?fails/saves:null,approx:!!flag.approx}}

/** The dice in a formula and what they average, on a hit and on a critical. */
const DOUBLE=f=>String(f).replace(/(\d*)d(\d+)/gi,(m,n,d)=>+d===20?m:(+(n||1)*2)+"d"+d);
export const averages=parts=>parts.map(p=>({f:String(p.f),type:p.type||"",avg:average(p.f),critF:DOUBLE(p.f),critAvg:average(p.f,true)}));
/** The working behind one line of evaluate(): the roll needed, the chances for each kind of roll, and the averages. */
export function explain(o,set,ac,line){const out={parts:averages(o.parts),resist:[...new Set(o.parts.flatMap(p=>p.types?.length?p.types:[p.type]))].filter(t=>t&&set.resist?.[t]!==undefined&&+set.resist[t]!==1).map(t=>({type:t,by:+set.resist[t]}))};
  if(o.kind==="attack"){out.bonus=o.hit;out.raw=ac-o.hit;out.need=Math.min(20,Math.max(2,out.raw));out.crit=o.crit;out.dice=o.hitDice;out.modes=Object.values(line.modes||{}).sort((a,b)=>b.rolls-a.rolls)}
  if(o.kind==="save"){out.dc=o.save.dc;out.save=+set.save||0;out.need=o.save.dc-out.save;out.fail=line.p}return out}
/** What each rider rolls. */
export const riderDice=(L,set,id)=>{for(const o of L)if(set.round?.[o.id]){const r=o.riders.find(r=>r.id===id);if(r){const v=riderOn(r,set);if(v)return{reroll:!!r.reroll,parts:averages(partsFor(r,v,set))}}}return null};

export const curve=(L,set,from=10,to=25)=>Array.from({length:to-from+1},(_,i)=>({ac:from+i,dpr:evaluate(L,set,from+i).dpr}));
/** Every option on its own, best first: a full set of attacks with that weapon, or one casting. */
export const rank=(L,set)=>L.map(o=>({o,n:o.count,dpr:evaluate(L,{...set,round:{[o.id]:o.count}}).dpr})).sort((a,b)=>b.dpr-a.dpr);

/** What the round costs, and a plain note when it is more than a turn usually allows. */
export function usage(L,set){let attacks=0,cast=0,bonus=0,strike=0,form=0,reaction=0;for(const o of L){const n=+set.round?.[o.id]||0;if(!n)continue;if(o.time==="bonus")bonus+=n;else if(o.time==="reaction")reaction+=n;else if(o.time==="free")continue;else if(o.group==="weapon")attacks+=n;else if(o.group==="form")form=1;else cast+=n}
  for(const r of riderList(L.filter(o=>set.round?.[o.id])))if(r.bonus&&riderOn(r,set))bonus++;const acts=(attacks?Math.ceil(attacks/(L.per||1)):0)+cast+strike+form,notes=[];
  if(acts>1)notes.push(`This uses ${acts} actions. Most turns have one, unless something like Action Surge gives you another.`);if(bonus>1)notes.push(`This uses ${bonus} bonus actions. You normally have one.`);if(reaction>1)notes.push("You only have one reaction each round.");return{actions:acts,bonus,reaction,notes}}

/** A sensible round to start with: the best free action, plus the extra Light attack when it's allowed. */
export function startRound(L,set){let best=[{},-1];const ok=L.filter(o=>!o.levels&&!o.awkward&&o.time==="action"),pool=ok.length?ok:L.filter(o=>o.time==="action").length?L.filter(o=>o.time==="action"):L;
  for(const o of pool){const T=[{[o.id]:o.count}];if(o.group==="weapon"&&o.light)for(const x of L)if(x.group==="extra"&&x.item!==o.item)T.push({[o.id]:o.count,[x.id]:1});for(const round of T){const v=evaluate(L,{...set,round}).dpr;if(v>best[1]+1e-9)best=[round,v]}}return best[0]}
