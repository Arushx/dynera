// The rules of dice cases. The same code runs on the server for accounts and in the browser for people who aren't signed in. No DOM here.
import {CASES,SKINS,RARITY,skin,draw,upgrade} from "./skins.js";
export const DAY=864e5,START=1,SOURCES=["dive","dynerle","mini","strings"],MAX={items:300,cases:200,open:5,side:12,offers:20,pair:5,incoming:40},UP=5,TRADE_DAYS=7;
// Marks are play money. They can't be bought, sold or cashed in for anything real.
export const COINS={start:100,claim:25,case:150,perDay:3,max:1e6,shop:{common:5,uncommon:15,rare:40,epic:120,legendary:400,secret:2000}},MARKET={min:1,top:250000,open:10,days:14,page:24,sales:30,news:30};
/** A rule was broken. The message is written for the person playing. */
export class Stop extends Error{}
const RID=/^[A-Za-z0-9_-]{8,40}$/,obj=x=>x&&typeof x==="object"&&!Array.isArray(x);
export const rank=id=>RARITY.findIndex(r=>r.id===id);
export const fresh=()=>({cases:START,opened:0,items:[],on:null,found:[],claims:{},coins:COINS.start,bought:{day:0,n:0}});
const real=id=>typeof id==="string"&&SKINS.some(s=>s.id===id&&s.id!=="standard"),round=x=>Math.min(1,Math.max(0,Math.round(x*1e4)/1e4));
export const shopPrice=id=>real(id)?COINS.shop[skin(id).rarity]:0;
/** Marks as they should be: nothing saved yet means a new or old box, which gets the starting marks. Anything damaged counts as none. */
export const purse=v=>v===undefined?COINS.start:Number.isInteger(v)&&v>=0?Math.min(v,COINS.max):0;
export const shelfDay=x=>obj(x)&&Number.isInteger(x.day)&&x.day>=0&&Number.isInteger(x.n)&&x.n>=0?{day:x.day,n:Math.min(x.n,COINS.perDay)}:{day:0,n:0};
export const boughtToday=(b,day)=>b.bought?.day===day?b.bought.n:0;
// `held` = dice this person has on the market. They count, so there is always room for them to come back.
const room=b=>MAX.items-b.items.length-(b.held||0),full=()=>new Stop(`Your collection is full (${MAX.items} dice). Sell, trade up or trade some away first.`);
// Anything read back from storage is checked, so a damaged or edited file can't break the page.
export function mend(b){const o=fresh();if(!obj(b))return o;const n=(v,m)=>Number.isInteger(v)&&v>=0?Math.min(v,m):0,seen=new Set();
  o.cases=n(b.cases,MAX.cases);o.opened=n(b.opened,1e7);o.items=(Array.isArray(b.items)?b.items:[]).filter(i=>obj(i)&&RID.test(i.u)&&!seen.has(i.u)&&seen.add(i.u)&&real(i.s)&&Number.isFinite(i.sh)&&i.sh>=0&&i.sh<=1).slice(0,MAX.items).map(i=>({u:i.u,s:i.s,sh:i.sh,at:Number.isFinite(i.at)?i.at:0}));
  o.coins=purse(b.coins);o.bought=shelfDay(b.bought);
  o.on=o.items.some(i=>i.u===b.on)?b.on:null;o.found=[...new Set([...(Array.isArray(b.found)?b.found:[]).filter(real),...o.items.map(i=>i.s)])];
  if(obj(b.claims))for(const k of Object.keys(b.claims))if(/^\d{5}:[a-z]{3,8}$/.test(k))o.claims[k]=1;return o}
/** A game finished today or yesterday gives one case, once. Yesterday counts so a game that ends near midnight isn't lost. */
export function claim(b,list,day){if(!Array.isArray(list)||!list.length||list.length>8)throw new Stop("That could not be read.");let got=0;const claims=Object.fromEntries(Object.entries(b.claims).filter(([k])=>+k.split(":")[0]>=day-1));
  for(const x of list){if(!obj(x)||!SOURCES.includes(x.game)||(x.day!==day&&x.day!==day-1))continue;const k=x.day+":"+x.game;if(claims[k]||b.cases+got>=MAX.cases)continue;claims[k]=1;got++}
  return{box:{...b,claims,cases:b.cases+got,coins:Math.min(COINS.max,b.coins+got*COINS.claim)},got}}
export const add=(b,items)=>({...b,items:[...b.items,...items],found:[...new Set([...b.found,...items.map(i=>i.s)])]});
export const take=(b,ids)=>({...b,items:b.items.filter(i=>!ids.includes(i.u)),on:ids.includes(b.on)?null:b.on});
export function open(b,id,n,{rng,newId,now}){const c=CASES.find(c=>c.id===id);if(!c)throw new Stop("That case could not be found.");if(!Number.isInteger(n)||n<1||n>MAX.open)throw new Stop(`Open up to ${MAX.open} cases at a time.`);
  if(b.cases<n)throw new Stop(b.cases?`You have ${b.cases} ${b.cases===1?"case":"cases"} left.`:"You have no cases left. Finish a daily game to earn one.");if(room(b)<n)throw full();
  const got=Array.from({length:n},()=>{const d=draw(c.id,rng);return{u:newId(),s:d.skin?.id||d.skin,sh:round(d.shine),at:now}});return{box:add({...b,cases:b.cases-n,opened:b.opened+n},got),got}}
/** The items with these ids. Every id has to be there, once. */
export function pick(b,ids,most,none){if(!Array.isArray(ids)||ids.length>most||new Set(ids).size!==ids.length)throw new Stop(`Pick up to ${most} dice.`);return ids.map(u=>{const i=typeof u==="string"&&b.items.find(i=>i.u===u);if(!i)throw new Stop(none);return i})}
/** What five dice of this rarity can turn into, or null if they can't be traded up. */
export const upInto=r=>{const next=r==="secret"?null:upgrade(r);return next?SKINS.filter(s=>s.rarity===next&&s.id!=="standard"&&CASES.some(c=>c.skins.includes(s.id))):null};
export function tradeUp(b,ids,{rng,newId,now}){if(!Array.isArray(ids)||ids.length!==UP)throw new Stop(`Pick ${UP} dice of the same rarity.`);const items=pick(b,ids,UP,"One of those dice isn't yours any more."),r=skin(items[0].s).rarity;
  if(items.some(i=>skin(i.s).rarity!==r))throw new Stop("All five dice must be the same rarity.");const pool=upInto(r);if(!pool?.length)throw new Stop("Secret dice can't be traded up.");
  const s=pool[Math.floor(rng()*pool.length)],got={u:newId(),s:s.id,sh:round(items.reduce((a,i)=>a+i.sh,0)/UP),at:now};return{box:add(take(b,ids),[got]),got:[got]}}
export function equip(b,u){if(u!==null&&!b.items.some(i=>i.u===u))throw new Stop("That die isn't yours any more.");return{...b,on:u}}
/** Sells dice to the shop for a fixed price each. */
export function sell(b,ids){if(!Array.isArray(ids)||!ids.length)throw new Stop("Pick a die to sell.");const got=pick(b,ids,20,"That die isn't yours any more.").reduce((a,i)=>a+shopPrice(i.s),0);if(b.coins+got>COINS.max)throw new Stop("You can't hold more than 1,000,000 marks.");return{box:{...take(b,ids),coins:b.coins+got},got}}
const pay=(b,n)=>{if(b.coins<n)throw new Stop(`You need ${(n-b.coins).toLocaleString("en-US")} more ${n-b.coins===1?"mark":"marks"}.`);return{...b,coins:b.coins-n}};
export function buyCase(b,day){const n=boughtToday(b,day);if(n>=COINS.perDay)throw new Stop(`You've bought ${COINS.perDay} extra cases today. Come back tomorrow.`);if(b.cases>=MAX.cases)throw new Stop("You can't hold any more cases. Open some first.");return{box:{...pay(b,COINS.case),cases:b.cases+1,bought:{day,n:n+1}},got:1}}
/** Takes a die out of the collection to go on the market. */
export function putUp(b,u,price){if((b.held||0)>=MARKET.open)throw new Stop(`You can have ${MARKET.open} dice on the market. Take one down first.`);if(!Number.isInteger(price)||price<MARKET.min||price>MARKET.top)throw new Stop("Set a price from 1 to 250,000 marks.");const[item]=pick(b,[u],1,"That die isn't yours any more.");return{box:take(b,[u]),item}}
/** Both sides of a sale, worked out together: the buyer's and seller's new boxes. Nothing changes if any part isn't allowed. */
export function sale(buyer,seller,item,price,now){if(room(buyer)<1)throw full();const box=add(pay(buyer,price),[{...item,at:now}]);if(seller.coins+price>COINS.max)throw new Stop("The seller can't hold that many marks right now. You weren't charged.");return{buyer:box,seller:{...seller,coins:seller.coins+price}}}
export const median=L=>{if(!L.length)return null;const s=[...L].sort((a,b)=>a-b),m=s.length>>1;return s.length%2?s[m]:Math.round((s[m-1]+s[m])/2)};
