// What the small daily games share: the day's number, saved progress, streaks, and the button that copies a result.
export const store={get(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};
export const DAY1=20817,today=()=>Math.floor(Date.now()/864e5),nth=(list,day)=>list[((day-DAY1)%list.length+list.length)%list.length];
export const left=day=>Math.max(1,Math.ceil(((day+1)*864e5-Date.now())/36e5));
export const clock=s=>`${Math.floor(s/60)}:${String(s%60).padStart(2,"0")}`;
export function tally(key,day,won,more){const s=store.get(key)||{played:0,won:0,streak:0,best:0,last:0};if(s.last===day)return s;s.played++;s.streak=won?(s.last===day-1?s.streak:0)+1:0;if(won)s.won++;s.best=Math.max(s.best,s.streak);s.last=day;more?.(s);store.set(key,s);return s}
export const statsHTML=(s,...extra)=>`<p class="stats"><span><b>${s.played}</b> played</span><span><b>${Math.round(s.won/s.played*100)}%</b> won</span><span><b>${s.streak}</b> streak</span>${extra.map(([v,l])=>`<span><b>${v}</b> ${l}</span>`).join("")}</p>`;
export async function copy(b,text){const was="Copy for Discord";try{await navigator.clipboard.writeText(text);b.textContent="Copied"}catch{b.textContent="Copy blocked by browser"}setTimeout(()=>b.isConnected&&(b.textContent=was),1800)}
export const typing=e=>e.ctrlKey||e.metaKey||e.altKey||e.target.closest?.("input,textarea,select,dialog,[contenteditable]")||document.querySelector("dialog[open]");
// What each dive score is called.
export const RANK=[[0,"Still on the dock"],[80,"Got your boots wet"],[180,"Kelp-tangled"],[290,"Friend of whales"],[400,"Lilac-touched"],[510,"Walker of drowned streets"],[620,"Citizen of Lethe"]];
// One line per finished daily game, by day. The logs above only keep totals; this keeps the days themselves.
const GAMES={dynerle:["dynerle-log","dynerle-day"],mini:["mini-log","mini-day"],strings:["strings-log","strings-day"],dive:["dive-lore-log","dive-lore-day"]},HIST="game-history",KEEP=400;
const obj=x=>x&&typeof x==="object"&&!Array.isArray(x)?x:null,int=(x,max=1e5)=>Number.isFinite(x)?Math.min(max,Math.max(0,Math.floor(x))):0,isDay=d=>Number.isInteger(d)&&d>=2e4&&d<=today()+1,strs=(a,n)=>Array.isArray(a)&&a.length<=n&&a.every(x=>typeof x==="string"&&x.length<200);
// Results can come from an account or another browser, so everything is checked before it's used.
const ENTRY={dynerle:e=>int(e.n)>=1?{won:!!e.won,n:int(e.n,6),hint:int(e.hint,2),hard:!!e.hard}:null,mini:e=>Number.isFinite(e.secs)&&e.secs>=0?{secs:int(e.secs,1e6),help:!!e.help}:null,strings:e=>Number.isFinite(e.miss)?{won:!!e.won,miss:int(e.miss,4)}:null,dive:e=>Number.isFinite(e.score)?{score:int(e.score,700)}:null};
const cleanHist=h=>Object.fromEntries(Object.keys(GAMES).map(g=>[g,Object.fromEntries(Object.entries(obj(obj(h)?.[g])||{}).filter(([d,e])=>isDay(+d)&&obj(e)).map(([d,e])=>[+d,ENTRY[g](e)]).filter(([,e])=>e))]));
function cleanLog(g,l){if(!obj(l))return null;const o={played:int(l.played),streak:int(l.streak),best:int(l.best),last:isDay(l.last)?l.last:0};if(!o.last)o.streak=0;if(g!=="dive")o.won=Math.min(o.played,int(l.won));if(g==="dynerle")o.dist=Array.from({length:6},(_,i)=>int(l.dist?.[i]));if(g==="mini"&&Number.isFinite(l.fast)&&l.fast>0)o.fast=int(l.fast,1e6);if(g==="strings")o.clean=int(l.clean);return o}
function cleanDay(g,s){if(!obj(s)||!isDay(s.day))return null;
  if(g==="dynerle")return strs(s.rows,6)&&s.rows.every(r=>/^[a-z]{5}$/.test(r))?{day:s.day,rows:s.rows,hint:int(+s.hint,2),hard:!!s.hard}:null;
  if(g==="mini")return obj(s.in)?{day:s.day,in:Object.fromEntries(Object.entries(s.in).filter(([i,c])=>+i>=0&&+i<25&&/^[A-Z]$/.test(c))),secs:int(s.secs,1e6),done:!!s.done,help:!!s.help,seen:Array.isArray(s.seen)?s.seen.filter(i=>Number.isInteger(i)&&i>=0&&i<25):[]}:null;
  if(g==="strings")return Array.isArray(s.tries)&&s.tries.length<=7&&s.tries.every(t=>strs(t,4)&&t.length===4)&&strs(s.order,16)&&s.order.length===16?{day:s.day,tries:s.tries,order:s.order}:null;
  return Array.isArray(s.marks)&&s.marks.length<=7&&s.marks.every(Number.isFinite)&&strs(s.said,7)&&strs(s.ids,7)?{day:s.day,marks:s.marks,said:s.said,ids:s.ids,done:s.marks.length===7}:null}
// The result a saved day adds up to, or null while it's still being played. A lost game leaves its streak at 0.
function resultOf(g,s,log){if(!s)return null;if(g==="mini")return s.done?{secs:s.secs,help:s.help}:null;if(g==="dive")return s.done?{score:Math.max(0,s.marks.reduce((a,b)=>a+b,0))}:null;if(log?.last!==s.day)return null;const won=log.streak>0;return g==="dynerle"?s.rows.length?{won,n:s.rows.length,hint:s.hint,hard:s.hard}:null:{won,miss:won?Math.max(0,s.tries.length-4):4}}
const trim=(h,from)=>Object.fromEntries(Object.entries(h).filter(([d])=>+d>=from)),newest=h=>Math.max(0,...Object.keys(h).map(Number));
function filled(all){const h=cleanHist(all[HIST]);for(const g in GAMES){const[lk,dk]=GAMES[g],s=cleanDay(g,all[dk]),r=resultOf(g,s,cleanLog(g,all[lk]));if(r&&!h[g][s.day])h[g][s.day]=r;h[g]=trim(h[g],newest(h[g])-KEEP+1)}return h}
const raw=()=>Object.fromEntries([HIST,...Object.values(GAMES).flat()].map(k=>[k,store.get(k)]).filter(([,v])=>v));
// Everything finished so far, with the latest day filled in from its saved game if that was played before this was kept.
export function history(){const h=filled(raw()),t=JSON.stringify(h);if(JSON.stringify(store.get(HIST))!==t&&Object.values(h).some(x=>newest(x)))store.set(HIST,h);return h}
// Call this last, once the game's own log and day are saved.
export function record(g,day,result){const h=filled(raw()),had=JSON.stringify(store.get(HIST)?.[g]?.[day]);h[g][day]??=ENTRY[g](result);if(had)return;store.set(HIST,h);globalThis.window?.dispatchEvent(new Event("game-saved"))}
export const allStats=()=>{const h=history(),o=raw();if(Object.values(h).some(x=>newest(x)))o[HIST]=h;return o};
const wins=(g,e)=>g==="mini"||g==="dive"||e.won;
// Of two results for one day, the better one. Whatever's left is settled by the text, so the order never matters.
const cmp=(a,b)=>{for(let i=0;i<a.length;i++)if(a[i]!==b[i])return a[i]>b[i]?1:-1;return 0};
const worth=(g,e)=>e?[1,g==="dive"?e.score:g==="mini"?(e.help?0:1):+e.won,-(g==="mini"?e.secs:g==="strings"?e.miss:g==="dynerle"?e.n:0),JSON.stringify(e)]:[0,0,0,""];
const progress=(g,s)=>g==="dynerle"?s.rows.length:g==="mini"?Object.keys(s.in).length*1e6+s.secs:g==="strings"?s.tries.length:s.marks.length;
// The longest run of days, and the run that ends on the last one. `on` says whether a day counts.
export function runs(days,on,last){let best=0,run=0,was=0;for(const d of[...days].sort((a,b)=>a-b)){run=d===was+1?run+1:1;was=d;best=Math.max(best,run)}let now=0;while(last&&on(last-now))now++;return{best:Math.max(best,now),now}}
// Joins two sets of results. Days are matched one by one. Totals from before days were kept can't be told apart,
// so the larger is used, never the sum. Joining the same results again changes nothing.
export function mergeStats(a,b){a=obj(a)||{};b=obj(b)||{};const ha=filled(a),hb=filled(b),out={[HIST]:{}};
  for(const g in GAMES){const[lk,dk]=GAMES[g],from=Math.max(newest(ha[g]),newest(hb[g]))-KEEP+1,S=[[a,ha[g]],[b,hb[g]]].map(([x,h])=>({h:trim(h,from),log:cleanLog(g,x[lk]),day:cleanDay(g,x[dk])})),h={};
    for(const s of S)for(const d in s.h)if(!h[d]||cmp(worth(g,s.h[d]),worth(g,h[d]))>0)h[d]=s.h[d];out[HIST][g]=h;
    const count=x=>{const E=Object.values(x);return{played:E.length,won:E.filter(e=>wins(g,e)).length,clean:E.filter(e=>e.won&&e.miss===0).length,dist:[1,2,3,4,5,6].map(n=>E.filter(e=>e.won&&e.n===n).length)}},all=count(h),logs=S.filter(s=>s.log);
    // What each log knows beyond the days it has. Days inside its running streak are ones it has already counted.
    const old=S.map(s=>{const L=s.log||{},own={...s.h};for(const d in h)if(!own[d]&&s.log&&d<=L.last&&d>=Math.min(L.last,L.last-L.streak+1))own[d]=L.streak?h[d]:{...h[d],won:false};const c=count(own),k=f=>Math.max(0,(L[f]||0)-c[f]);return{played:k("played"),won:g==="dive"?k("played"):k("won"),clean:k("clean"),dist:c.dist.map((n,i)=>Math.max(0,(L.dist?.[i]||0)-n))}}),top=f=>Math.max(old[0][f],old[1][f]);
    if(logs.length||all.played){const sum=o=>o.dist.reduce((p,q)=>p+q,0),dist=cmp([sum(old[0]),old[0].dist.join()],[sum(old[1]),old[1].dist.join()])>=0?old[0].dist:old[1].dist,last=Math.max(newest(h),...logs.map(s=>s.log.last)),won=new Set(Object.keys(h).filter(d=>wins(g,h[d])).map(Number)),r=runs(won,d=>won.has(d)||logs.some(({log:L})=>d<=L.last&&d>L.last-L.streak),last);
      const run=Math.max(r.best,...(g==="dive"?[]:logs.map(s=>s.log.best))),o={played:Math.max(top("played")+all.played,run),streak:r.now,last};
      if(g==="dive")o.best=Math.max(0,...logs.map(s=>s.log.best),...Object.values(h).map(e=>e.score));else{o.won=Math.max(top("won")+all.won,run);o.best=run;o.played=Math.max(o.played,o.won)}
      if(g==="dynerle")o.dist=dist.map((n,i)=>n+all.dist[i]);if(g==="strings")o.clean=top("clean")+all.clean;
      if(g==="mini"){const f=Math.min(...logs.map(s=>s.log.fast||1/0),...Object.values(h).filter(e=>!e.help&&e.secs).map(e=>e.secs));if(f<1/0)o.fast=f}out[lk]=o}
    const D=S.filter(s=>s.day).map(s=>({s:s.day,w:[s.day.day,...worth(g,resultOf(g,s.day,s.log)),progress(g,s.day),JSON.stringify(s.day)]})).sort((p,q)=>cmp(q.w,p.w))[0];if(D)out[dk]=D.s}
  return out}
// Saves joined results over what's here. To avoid losing a game in progress: putStats(mergeStats(allStats(),theirs)).
export function putStats(o){if(!obj(o))return;const c=mergeStats(o,{});for(const k of[HIST,...Object.values(GAMES).flat()])if(c[k])store.set(k,c[k]);globalThis.window?.dispatchEvent(new Event("stats-synced"))}
// The end of every daily game: finishing it (won or lost) earns a dice case, once a day per game. Practice rounds never call this.
const CHEST=`<svg viewBox="0 0 60 60" aria-hidden="true"><g class="pc-cw-ray" fill="#ffdf8a"><path d="M30 26 22 2h6zM30 26 34 1h6zM30 26 6 10l5-4zM30 26 54 10l-5-4z" opacity=".75"/></g><g class="pc-cw-lid"><path d="M7 28V22Q30 6 53 22v6z" fill="#8a5a30" stroke="#1a0e05" stroke-width="2.5" stroke-linejoin="round"/><path d="M16 28V17M44 28V17" stroke="#d9a84a" stroke-width="4"/></g><path d="M7 30h46v22H7z" fill="#6f4524" stroke="#1a0e05" stroke-width="2.5" stroke-linejoin="round"/><path d="M16 30v22M44 30v22" stroke="#d9a84a" stroke-width="4"/><path d="M25 27h10v11H25z" fill="#f6bf3c" stroke="#1a0e05" stroke-width="2"/></svg>`;
/** Puts the case card just before `spot`. `game` is dive, dynerle, mini or strings. */
export async function earned(spot,game,day){if(!spot||day<today()-1)return;const el=document.createElement("div");el.className="pc-cw";el.setAttribute("role","status");el.hidden=true;spot.before(el);
  const say=(cls,title,text,go)=>{el.className="pc-cw "+cls;el.innerHTML=`${CHEST}<p><b>${title}</b>${text}</p><a class="btn${cls?"":" ghost"}" href="#/cases">${go}</a>`;el.hidden=false};
  try{const[{css},box]=await Promise.all([import("./pc/ui.js"),import("./pc/casebox.js")]);await css("/css/pc-cases.css");let s;try{s=await box.load()}catch{return say("","A case is waiting","You're offline. It will be there when you're back.","Dice cases")}
    let got=0;if(!box.claimed(s.box,{game,day}))try{got=(await box.act("claim",{done:[{game,day}]})).got}catch{return say("is-new","You earned a case","Collect it on the cases page.","Get it")}if(!el.isConnected)return;const n=box.now().box.cases;
    if(got)say("is-new","You earned a case and 25 marks","There's a die inside. Marks buy dice on the market.","Open it");else if(n)say("","Case waiting",n===1?"You have 1 case to open.":`You have ${n} cases to open.`,"Open it");else say("","Case opened","Another game today earns another one.","Your dice")}
  catch(e){console.warn("Dice case",e);el.remove()}}
