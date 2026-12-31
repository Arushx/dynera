// Arranges the Web so related entries sit together. The busiest names are tied to almost everyone, so if every
// tie pulled, it would all end up in one ball. Only each entry's closest ties pull; the other lines are just drawn.
const CLOSEST=2;
function rank(N,E){const deg=new Map(N.map(n=>[n,0])),top=new Map(N.map(n=>[n,[]]));for(const e of E){deg.set(e.a,deg.get(e.a)+1);deg.set(e.b,deg.get(e.b)+1)}
  // Stated ties count, and so does how often two names come up together compared with how often each does at all.
  for(const e of E){e.near=((e.known?1:0)+6*e.c/Math.sqrt((e.a.e.n+3)*(e.b.e.n+3)))/Math.pow(Math.max(deg.get(e.a),deg.get(e.b)),.2);e.close=false;top.get(e.a).push(e);top.get(e.b).push(e)}
  for(const L of top.values())L.sort((p,q)=>q.near-p.near).slice(0,CLOSEST).forEach(e=>e.close=true);return E.filter(e=>e.close)}
// Finds the groups that belong together (Louvain: keep moving entries to the group they're most tied to, then merge).
// Sets n.g to 0, 1, 2… with the largest group first, or -1 for entries on their own.
export function groups(N,E){
  const T=rank(N,E);let of=new Map(N.map((n,i)=>[n,i])),links=T.map(e=>[of.get(e.a),of.get(e.b),e.near]),count=N.length;
  for(let round=0;round<6;round++){const adj=Array.from({length:count},()=>new Map()),k=new Float64Array(count),c=[...Array(count).keys()];let m=0;
    for(const[a,b,w]of links){m+=w;k[a]+=w;k[b]+=w;if(a!==b){adj[a].set(b,(adj[a].get(b)||0)+w);adj[b].set(a,(adj[b].get(a)||0)+w)}}const tot=Float64Array.from(k);let moved=false;
    for(let go=true,i=0;go&&i<20;i++){go=false;for(let a=0;a<count;a++){const to=new Map();for(const[b,w]of adj[a])to.set(c[b],(to.get(c[b])||0)+w);tot[c[a]]-=k[a];let best=c[a],gain=(to.get(c[a])||0)-.75*tot[c[a]]*k[a]/(2*m);for(const[g,w]of to){const v=w-.75*tot[g]*k[a]/(2*m);if(v>gain+1e-9){gain=v;best=g}}tot[best]+=k[a];if(best!==c[a]){c[a]=best;go=moved=true}}}
    if(!moved)break;const id=new Map();for(const g of c)if(!id.has(g))id.set(g,id.size);for(const[n,i]of of)of.set(n,id.get(c[i]));links=links.map(([a,b,w])=>[id.get(c[a]),id.get(c[b]),w]);count=id.size}
  const by=new Map();for(const[n,g]of of)by.set(g,[...(by.get(g)||[]),n]);[...by.values()].sort((a,b)=>b.length-a.length).forEach((L,i)=>L.forEach(n=>n.g=L.length>2?i:-1))}
export function layout(tall){
  let key="",pulls=[];
  function choose(N,E){pulls=rank(N,E);const w=new Map(N.map(n=>[n,0]));for(const e of pulls){w.set(e.a,w.get(e.a)+1);w.set(e.b,w.get(e.b)+1)}
    for(const e of pulls){const a=w.get(e.a),b=w.get(e.b);e.k=1/Math.sqrt(Math.min(a,b))*(e.a.g===e.b.g?1:.35);e.t=b/(a+b);e.L=e.a.r+e.b.r+16}}
  return function step(N,E,heat,held){
    const k=N.map(n=>n.id).join();if(k!==key){key=k;choose(N,E)}
    const h=Math.min(1,heat),firm=Math.max(0,1-h*2),R=Math.sqrt(N.length)*30,C=new Map();
    for(const n of N)if(n.g>=0){const c=C.get(n.g)||{x:0,y:0,n:0};c.x+=n.x;c.y+=n.y;c.n++;C.set(n.g,c)}
    for(let i=0;i<N.length;i++)for(let j=i+1;j<N.length;j++){const a=N[i],b=N[j];let dx=b.x-a.x,dy=b.y-a.y;const d=Math.sqrt(dx*dx+dy*dy+1),m=a.r+b.r+(a.e.type==="hero"&&b.e.type==="hero"?165:11);let f=(a.g===b.g?42:88)/d*h;if(d<m)f+=(m-d)*.35*firm;dx/=d;dy/=d;a.vx-=dx*f;a.vy-=dy*f;b.vx+=dx*f;b.vy+=dy*f}
    for(const e of pulls){const dx=e.b.x+e.b.vx-e.a.x-e.a.vx,dy=e.b.y+e.b.vy-e.a.y-e.a.vy,d=Math.hypot(dx,dy)||1,f=(d-e.L)/d*e.k*h;e.a.vx+=dx*f*e.t;e.a.vy+=dy*f*e.t;e.b.vx-=dx*f*(1-e.t);e.b.vy-=dy*f*(1-e.t)}
    for(const n of N){const c=C.get(n.g),far=(tall?Math.hypot(n.x*1.5,n.y*.8):Math.hypot(n.x,n.y*1.4))/R,g=.011*(1+far*far*.35)*h;if(c){n.vx+=(c.x/c.n-n.x)*.045*h;n.vy+=(c.y/c.n-n.y)*.045*h}n.vx-=n.x*g*(tall?2.1:1);n.vy-=n.y*g*(tall?.6:1.5);n.vx*=.6;n.vy*=.6;const v=Math.hypot(n.vx,n.vy);if(v>60){n.vx*=60/v;n.vy*=60/v}if(n!==held){n.x+=n.vx;n.y+=n.vy}}}}
