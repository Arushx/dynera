// Works out weeks, slots and the best times to meet. No page code here, so it can be tested on its own.
export const HALF=1800000,slotAt=(day,half)=>Math.round(new Date(day.getFullYear(),day.getMonth(),day.getDate(),Math.floor(half/2),half%2*30).getTime()/HALF);
export const addDays=(d,n)=>new Date(d.getFullYear(),d.getMonth(),d.getDate()+n),monday=d=>addDays(d,-((d.getDay()+6)%7));
export const keyOf=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
export const span=w=>[slotAt(w,0),slotAt(addDays(w,7),0)];
// "yes" has given times, "none" can't make it, null hasn't answered.
export function answer(p,w){const[a,b]=span(w);return p.slots.some(s=>s>=a&&s<b)?"yes":p.weeks[keyOf(w)]?"none":null}
/* Best times: slide a window of the session's length over the week in half-hour steps and find who is free for ALL of it.
   Most people wins, then the window nearest a usual evening start, then the earliest. Each pick is stretched for as long as
   the same people stay free, and later picks can't overlap it. */
export function best(people,w,hours,{now=Date.now(),max=4}={}){
  const[a,b]=span(w),need=Math.round(hours*2),first=Math.max(a,Math.ceil(now/HALF)),sets=people.map(p=>[p.name,new Set(p.slots)]),answered=people.filter(p=>answer(p,w)).map(p=>p.name),wins=[];
  const free=(s,e)=>sets.filter(([,x])=>{for(let i=s;i<e;i++)if(!x.has(i))return false;return true}).map(([n])=>n);
  const off=s=>{const d=new Date(s*HALF),h=d.getHours()+d.getMinutes()/60,we=[0,6].includes(d.getDay());return Math.abs(h-(we?15:18.5))};
  for(let s=first;s<b;s++){const who=free(s,s+need);if(who.length)wins.push({s,who,off:off(s)})}
  wins.sort((x,y)=>y.who.length-x.who.length||x.off-y.off||x.s-y.s);
  const out=[],floor=Math.ceil((wins[0]?.who.length||0)/2);for(const v of wins){if(out.length>=max||v.who.length<floor)break;let s=v.s,e=v.s+need;if(out.some(o=>s<o.end&&e>o.start))continue;const ok=i=>sets.every(([n,x])=>!v.who.includes(n)||x.has(i))&&!out.some(o=>i<o.end&&i>=o.start);
    while(s-1>=first&&ok(s-1))s--;while(ok(e))e++;out.push({start:s,end:e,begin:v.s,who:v.who,missing:answered.filter(n=>!v.who.includes(n)),waiting:people.filter(p=>!answered.includes(p.name)).map(p=>p.name)})}
  return out}
