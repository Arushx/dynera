import {randomBytes} from "node:crypto";import {change,read,home} from "./session.js";import {text} from "./clean.js";
import {DAY,MAX,TRADE_DAYS,MARKET,Stop,fresh,claim,open,tradeUp,equip,pick,take,add,sell,buyCase,putUp,sale,purse,shelfDay,median} from "../public/js/pc/caserules.js";import {SKINS,skin} from "../public/js/pc/skins.js";
// Dice skins for signed-in people. Everything is in one private file that is only ever swapped whole, so a trade or a sale happens completely or not at all:
// the die, the buyer's marks and the seller's marks are all in that one write, so there is no halfway to recover from.
// A user id is never sent to anyone. Other people see `p`, a random handle, and the trade name the person typed for this purpose.
// The account's own name may be a real Discord name, so it is never read or stored here.
export const FILE="skins.json";export {Stop};
const USERS=400,SIZE=6e6,LOG=200;
const newId=()=>randomBytes(9).toString("base64url"),rng=()=>randomBytes(6).readUIntBE(0,6)/2**48,dice=now=>({rng,newId,now}),own=(o,k)=>typeof k==="string"&&Object.hasOwn(o,k)?o[k]:null;
const blank=()=>({p:newId(),name:"",show:true,...fresh()}),same=s=>s.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu,"");
const byP=(d,p)=>typeof p==="string"?Object.entries(d.users).find(([,u])=>u.p===p)||null:null,seen=u=>!!u.name&&u.show&&u.opened>0;
const bits=(u,ids)=>ids.map(i=>u?.items.find(x=>x.u===i)).filter(Boolean).map(i=>[i.s,i.sh]);
function shut(d,t,state,now,give,want){d.trades=d.trades.filter(x=>x!==t);d.log=[{id:t.id,from:t.from,to:t.to,give:give||bits(own(d.users,t.from),t.give),want:want||bits(own(d.users,t.to),t.want),at:t.at,end:now,state},...d.log].slice(0,LOG)}
// A listing holds the die itself, so while it's on the market it can't be anywhere else.
const obj=x=>x&&typeof x==="object"&&!Array.isArray(x),arr=x=>Array.isArray(x)?x:[],held=(d,uid)=>d.market.filter(m=>m.by===uid).length,okItem=i=>obj(i)&&typeof i.u==="string"&&SKINS.some(s=>s.id===i.s&&s.id!=="standard")&&Number.isFinite(i.sh)&&i.sh>=0&&i.sh<=1;
const tell=(u,n)=>{u.news=[n,...arr(u.news)].slice(0,MARKET.news)};
function giveBack(d,m,k,now){d.market=d.market.filter(x=>x!==m);const u=own(d.users,m.by);if(!u)return;if(!u.items.some(i=>i.u===m.item.u))d.users[m.by]={...u,items:[...u.items,m.item]};if(k)tell(d.users[m.by],{id:m.id,k,s:m.item.s,sh:m.item.sh,price:m.price,at:now})}
// Works on a copy, so a write that loses a race can simply be worked out again from the newer file.
function load(d,now){d=d?structuredClone(d):{};d.users??={};d.trades??=[];d.log??=[];d.market=arr(d.market);if(!obj(d.sales))d.sales={};
  // Damaged boxes are put right. A box from before marks existed gets the starting marks, once, with the first change that's saved.
  for(const u of Object.values(d.users)){u.coins=purse(u.coins);u.items=arr(u.items);if(!obj(u.claims))u.claims={};if(!Array.isArray(u.found))u.found=[...new Set(u.items.map(i=>i?.s))];u.bought=shelfDay(u.bought);if(!Number.isInteger(u.cases)||u.cases<0)u.cases=0;if(u.items.some(i=>!okItem(i)))u.items=u.items.filter(okItem)}
  d.market=d.market.filter(m=>obj(m)&&typeof m.id==="string"&&own(d.users,m.by)&&okItem(m.item));
  for(const m of d.market){const bad=!Number.isInteger(m.price)||m.price<MARKET.min||m.price>MARKET.top||!Number.isFinite(m.at);if(bad||now-m.at>=MARKET.days*DAY)giveBack(d,m,bad?null:"back",now)}
  for(const t of d.trades.filter(t=>now-t.at>=TRADE_DAYS*DAY))shut(d,t,"expired",now);return d}

async function act(uid,fn,now,rid,name){let out,made;await change(FILE,was=>{const d=load(was,now);made=!own(d.users,uid);if(made){if(Object.keys(d.users).length>=USERS)throw new Stop("No more people can join the dice cases right now.");d.users[uid]=blank()}
    // The same request sent again gets the same answer and does nothing twice.
    const u=d.users[uid],done=rid&&arr(u.did).find(x=>x?.r===rid);if(done){if(done.step!==name)throw new Stop("That could not be read.");out={d,...(done.got!==undefined?{got:done.got}:{}),...(done.fail?{fail:done.fail}:{}),still:true};return}
    out={d,...fn(d,{...u,held:held(d,uid)})};if(out.still)return;if(rid){const me=d.users[uid];me.did=[{r:rid,step:name,...(out.got!==undefined?{got:Array.isArray(out.got)?out.got.map(view):out.got}:{}),...(out.fail?{fail:out.fail}:{})},...arr(me.did)].slice(0,12)}const n=JSON.stringify(d).length;if(n>SIZE&&n>JSON.stringify(was||{}).length)throw new Stop("The dice store is full right now.");return d});
  // Someone may have deleted their account in another tab while this was being saved.
  if(made&&!out.still&&!(await read(home(uid))).data){await forget(uid);throw new Stop("This account was deleted.")}
  return out}

const put=(d,uid,{held,...b})=>{d.users[uid]={...d.users[uid],...b}},view=i=>({u:i.u,s:i.s,sh:i.sh,at:i.at});
const listing=(d,m,viewer)=>{const r=skin(m.item.s).rarity,me=!!viewer&&m.by===viewer,known=me||!secretTo(d,m.item.s,viewer);return{id:m.id,s:known?m.item.s:null,r,sh:m.item.sh,price:m.price,at:m.at,ends:m.at+MARKET.days*DAY,seller:viewer?own(d.users,m.by).name||"Someone":"",mine:me}};
const secretTo=(d,s,viewer)=>skin(s).rarity==="secret"&&!own(d.users,viewer||"")?.found.includes(s);
/** Everything one person may see. */
export function state(d,uid,now){const me=own(d.users,uid)||blank(),name=u=>own(d.users,u)?.name||"Someone",side=(owner,ids)=>ids.map(i=>{const x=own(d.users,owner)?.items.find(x=>x.u===i);return x?view(x):{u:i,gone:true}});
  return{day:Math.floor(now/DAY),box:{cases:me.cases,opened:me.opened,items:me.items.map(view),on:me.on,found:me.found,claims:me.claims,coins:me.coins,bought:me.bought},market:{mine:d.market.filter(m=>m.by===uid).sort((a,b)=>b.at-a.at).map(m=>listing(d,m,uid)),news:arr(me.news)},name:me.name,show:me.show,
    people:Object.entries(d.users).filter(([k,u])=>k!==uid&&seen(u)).map(([,u])=>({p:u.p,name:u.name,n:u.items.length})).sort((a,b)=>a.name.localeCompare(b.name)),
    trades:d.trades.filter(t=>t.from===uid||t.to===uid).map(t=>{const sent=t.from===uid,o=sent?t.to:t.from;return{id:t.id,sent,who:{p:own(d.users,o)?.p,name:name(o)},give:side(t.from,t.give),want:side(t.to,t.want),at:t.at,ends:t.at+TRADE_DAYS*DAY}}).sort((a,b)=>b.at-a.at),
    recent:d.log.filter(t=>t.from===uid||t.to===uid).slice(0,30).map(t=>({id:t.id,sent:t.from===uid,who:name(t.from===uid?t.to:t.from),give:t.give,want:t.want,end:t.end,state:t.state}))}}
export async function look(uid,now=Date.now()){return state(load((await read(FILE)).data,now),uid,now)}
const past=(d,s)=>arr(own(d.sales,s)).filter(x=>Array.isArray(x)&&x.length===3&&x.every(Number.isFinite)),low=(d,s)=>{const p=d.market.filter(m=>m.item.s===s).map(m=>m.price);return p.length?Math.min(...p):null},usual=(d,s)=>median(past(d,s).map(x=>x[1]));
/** The market as one person, or someone who isn't signed in (null), sees it. */
export async function browse(viewer,q={},now=Date.now()){const d=load((await read(FILE)).data,now),num=(v,lo,hi,no)=>{const n=v===undefined||v===null||v===""?NaN:Number(v);return Number.isFinite(n)?Math.min(hi,Math.max(lo,n)):no};
  const min=num(q.shine,0,1,0),max=num(q.max,0,MARKET.top,MARKET.top);let L=d.market.filter(m=>m.item.sh>=min&&m.price<=max&&(!q.rarity||skin(m.item.s).rarity===q.rarity)&&(!q.skin||(m.item.s===q.skin&&(m.by===viewer||!secretTo(d,m.item.s,viewer)))));
  const by={cheap:(a,b)=>a.price-b.price,shiny:(a,b)=>b.item.sh-a.item.sh,new:()=>0};L.sort((a,b)=>(own(by,q.sort)||by.new)(a,b)||b.at-a.at||(a.id<b.id?-1:1));
  const total=L.length,pages=Math.max(1,Math.ceil(total/MARKET.page)),page=Math.min(pages-1,Math.floor(num(q.page,0,1e6,0)));L=L.slice(page*MARKET.page,(page+1)*MARKET.page).map(m=>listing(d,m,viewer));
  return{listings:L,total,page,pages,prices:Object.fromEntries([...new Set(L.map(m=>m.s).filter(Boolean))].map(s=>[s,{usual:usual(d,s),low:low(d,s)}]))}}
/** What one kind of die has sold for lately. No names are kept. */
export async function prices(viewer,s,now=Date.now()){const d=load((await read(FILE)).data,now);if(!SKINS.some(x=>x.id===s&&s!=="standard"))throw new Stop("That die could not be found.");if(secretTo(d,s,viewer))return{skin:s,sales:[],usual:null,low:null};return{skin:s,sales:past(d,s).map(([day,price,sh])=>({day,price,sh})),usual:usual(d,s),low:low(d,s)}}
/** Another person's dice: only if they're on the trade list, or there is an open offer between the two. */
export async function shelf(uid,p,now=Date.now()){const d=load((await read(FILE)).data,now),o=byP(d,p);if(!o||o[0]===uid||!(seen(o[1])||d.trades.some(t=>(t.from===uid&&t.to===o[0])||(t.to===uid&&t.from===o[0]))))throw new Stop("That person isn't trading right now.");return{p,name:o[1].name||"Someone",items:o[1].items.map(view)}}

const gone="That offer is no longer open.",named=u=>{if(!u.name)throw new Stop("Pick a trade name first.")};
const STEPS={
  claim(d,u,b,uid,now){const r=claim(u,b.done,Math.floor(now/DAY));if(!r.got)return{still:true,got:0};put(d,uid,r.box);return{got:r.got}},
  open(d,u,b,uid,now){const r=open(u,b.case,b.n??1,dice(now));put(d,uid,r.box);return{got:r.got}},
  up(d,u,b,uid,now){const r=tradeUp(u,b.items,dice(now));put(d,uid,r.box);return{got:r.got}},
  equip(d,u,b,uid){if(b.item!==null&&typeof b.item!=="string")throw new Stop("That could not be read.");put(d,uid,equip(u,b.item))},
  name(d,u,b,uid){const raw=typeof b.name==="string"?b.name.normalize("NFKC").replace(/\p{C}/gu,"").replace(/\s+/g," ").trim():"",n=raw&&(text(raw,24)||"");if(!n||[...n].length<2||n.length>24||same(n).length<2)throw new Stop("Enter a trade name of 2 to 24 characters.");
    if(Object.entries(d.users).some(([k,x])=>k!==uid&&x.name&&same(x.name)===same(n)))throw new Stop("Someone already uses that name.");put(d,uid,{name:n})},
  show(d,u,b,uid){if(typeof b.on!=="boolean")throw new Stop("That could not be read.");put(d,uid,{show:b.on})},
  offer(d,u,b,uid,now){named(u);const old=b.counter!=null?d.trades.find(t=>t.id===b.counter&&t.to===uid):null;if(b.counter!=null&&!old)throw new Stop(gone);
    const o=byP(d,b.to);if(o&&o[0]===uid)throw new Stop("You can't trade with yourself.");if(!o||(old?o[0]!==old.from:!seen(o[1])))throw new Stop("That person isn't trading right now.");
    const them=o[1].name||"That person",give=pick(u,b.give,MAX.side,"One of your dice isn't yours any more."),want=pick(o[1],b.want,MAX.side,`${them} no longer has one of those dice.`);if(!give.length&&!want.length)throw new Stop("Pick at least one die.");
    if(old)shut(d,old,"countered",now);const mine=d.trades.filter(t=>t.from===uid);if(mine.length>=MAX.offers)throw new Stop(`You can have ${MAX.offers} open offers. Cancel one first.`);if(mine.filter(t=>t.to===o[0]).length>=MAX.pair)throw new Stop(`You already have ${MAX.pair} open offers with ${them}.`);if(d.trades.filter(t=>t.to===o[0]).length>=MAX.incoming)throw new Stop("That person has too many offers waiting.");
    d.trades.push({id:newId(),from:uid,to:o[0],give:give.map(i=>i.u),want:want.map(i=>i.u),at:now,state:"open"})},
  accept(d,u,b,uid,now){const t=d.trades.find(t=>t.id===b.id&&t.to===uid);if(!t)throw new Stop(gone);const a=own(d.users,t.from)&&{...own(d.users,t.from),held:held(d,t.from)};let give,want;
    try{if(!a)throw new Stop("");give=pick(a,t.give,MAX.side,"moved");want=pick(u,t.want,MAX.side,"moved")}catch(e){if(!(e instanceof Stop))throw e;shut(d,t,"void",now);return{fail:"Some of these dice have moved since the offer was made, so it was called off. Nothing changed hands."}}
    if(a.items.length+a.held-give.length+want.length>MAX.items||u.items.length+u.held-want.length+give.length>MAX.items)throw new Stop(`This would put someone over ${MAX.items} dice.`);
    const L=x=>x.map(i=>[i.s,i.sh]);put(d,t.from,add(take(a,t.give),want.map(i=>({...i,at:now}))));put(d,uid,add(take(u,t.want),give.map(i=>({...i,at:now}))));shut(d,t,"done",now,L(give),L(want));return{got:give.map(i=>({...i,at:now}))}},
  sell(d,u,b,uid){const r=sell(u,b.items);put(d,uid,r.box);return{got:r.got}},
  buycase(d,u,b,uid,now){const r=buyCase(u,Math.floor(now/DAY));put(d,uid,r.box);return{got:r.got}},
  list(d,u,b,uid,now){named(u);const r=putUp(u,b.item,b.price),m={id:newId(),by:uid,item:r.item,price:b.price,at:now};put(d,uid,r.box);d.market.push(m);return{got:listing(d,m,uid)}},
  unlist(d,u,b,uid){const m=d.market.find(m=>m.id===b.id&&m.by===uid);if(!m)throw new Stop("That listing is no longer yours to take down.");giveBack(d,m,null);return{got:[m.item]}},
  buy(d,u,b,uid,now){const m=d.market.find(m=>m.id===b.id);if(!m)throw new Stop("That die has just been sold or taken down. You weren't charged.");if(m.by===uid)throw new Stop("That's your own die.");if(b.price!==m.price)throw new Stop("That price has changed. Look again before you buy. You weren't charged.");
    const r=sale(u,own(d.users,m.by),m.item,m.price,now);d.market=d.market.filter(x=>x!==m);put(d,uid,r.buyer);put(d,m.by,r.seller);tell(d.users[m.by],{id:m.id,k:"sold",s:m.item.s,sh:m.item.sh,price:m.price,at:now});
    d.sales[m.item.s]=[[Math.floor(now/DAY),m.price,m.item.sh],...past(d,m.item.s)].slice(0,MARKET.sales);return{got:[{...m.item,at:now}]}},
  decline(d,u,b,uid,now){const t=d.trades.find(t=>t.id===b.id&&t.to===uid);if(!t)throw new Stop(gone);shut(d,t,"declined",now)},
  cancel(d,u,b,uid,now){const t=d.trades.find(t=>t.id===b.id&&t.from===uid);if(!t)throw new Stop(gone);shut(d,t,"cancelled",now)}};
/** Does one thing for one signed-in person and returns their new state. Throws Stop with a plain message when it isn't allowed. */
export async function step(uid,b,now=Date.now()){const f=own(STEPS,b?.step);if(!f)throw new Stop("Unknown step.");if(b.rid!==undefined&&!(typeof b.rid==="string"&&/^[A-Za-z0-9_-]{8,40}$/.test(b.rid)))throw new Stop("That could not be read.");const r=await act(uid,(d,u)=>f(d,u,b,uid,now)||{},now,b.rid,b.step);return{...state(r.d,uid,now),...(r.got!==undefined?{got:Array.isArray(r.got)?r.got.map(view):r.got}:{}),...(r.fail?{fail:r.fail}:{})}}
/** Removes every trace of a person. Safe to run more than once. */
export async function forget(uid){await change(FILE,d=>{if(!d)return;const mine=t=>t.from===uid||t.to===uid;if(!own(d.users||{},uid)&&!(d.trades||[]).some(mine)&&!(d.log||[]).some(mine)&&!arr(d.market).some(m=>m?.by===uid))return;const users={...d.users};delete users[uid];return{...d,users,market:arr(d.market).filter(m=>m?.by!==uid),trades:(d.trades||[]).filter(t=>!mine(t)),log:(d.log||[]).filter(t=>!mine(t))}})}
