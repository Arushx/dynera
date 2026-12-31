// Drag to move, scroll or pinch to zoom. Shared by the map and the board.
export function pan(host,world,{min=.3,max=6,size,onChange=()=>{},skip=()=>false}){
  let x=0,y=0,k=1;const pts=new Map();let from=null,pinch=0;
  const put=()=>{world.style.transform=`translate(${x}px,${y}px) scale(${k})`;world.style.setProperty("--k",1/k);onChange({x,y,k})};
  const at=e=>{const b=host.getBoundingClientRect();return[e.clientX-b.left,e.clientY-b.top]};
  const zoom=(f,px=host.clientWidth/2,py=host.clientHeight/2)=>{const n=Math.min(max,Math.max(min,k*f));f=n/k;x=px-(px-x)*f;y=py-(py-y)*f;k=n;put()};
  const show=(l,t,w,h,pad=30,top=0,left=0,cap=max)=>{const W=host.clientWidth-2*pad-left,H=host.clientHeight-2*pad-top;k=Math.min(cap,Math.max(min,Math.min(W/w,H/h)));x=pad+left+(W-w*k)/2-l*k;y=pad+top+(H-h*k)/2-t*k;put()};
  host.addEventListener("wheel",e=>{if(e.target.closest(".panel,.tools"))return;e.preventDefault();zoom(Math.exp(-e.deltaY*(e.ctrlKey?.01:.0016)),...at(e))},{passive:false});
  host.addEventListener("pointerdown",e=>{if(e.button||e.target.closest(".panel,.tools")||skip(e))return;pts.set(e.pointerId,at(e));if(pts.size===2){const[a,b]=[...pts.values()];pinch=Math.hypot(a[0]-b[0],a[1]-b[1]);from=null}else{const[a,b]=at(e);from={a,b,x,y,m:0}}});
  host.addEventListener("pointermove",e=>{if(!pts.has(e.pointerId))return;const[a,b]=at(e);pts.set(e.pointerId,[a,b]);
    if(pts.size===2){const[p,q]=[...pts.values()],d=Math.hypot(p[0]-q[0],p[1]-q[1]);if(pinch)zoom(d/pinch,(p[0]+q[0])/2,(p[1]+q[1])/2);pinch=d;return}
    if(!from)return;from.m=Math.max(from.m,Math.hypot(a-from.a,b-from.b));if(from.m<5)return;if(!host.hasPointerCapture(e.pointerId))host.setPointerCapture(e.pointerId);host.classList.add("moving");x=from.x+a-from.a;y=from.y+b-from.b;put()});
  const up=e=>{pts.delete(e.pointerId);pinch=0;from=null;host.classList.remove("moving")};host.addEventListener("pointerup",up);host.addEventListener("pointercancel",up);
  put();let last=null,mine=false;for(const t of["wheel","pointerdown"])host.addEventListener(t,e=>{if(!e.target.closest(".panel,.tools"))mine=true},{passive:true});new ResizeObserver(()=>{if(last&&!mine)show(...last)}).observe(host);
  return{zoom,show:(...a)=>{last=a;mine=false;show(...a)},get k(){return k},toWorld:e=>{const[a,b]=at(e);return[(a-x)/k,(b-y)/k]},mid:()=>[(host.clientWidth/2-x)/k,(host.clientHeight/2-y)/k],center:(cx,cy,nk=k)=>{last=null;k=Math.min(max,Math.max(min,nk));x=host.clientWidth/2-cx*k;y=host.clientHeight/2-cy*k;put()}}}
