import {THREE,rng} from "./kit.js";
// Front page, Party page and each character's page: the original art, whole and unaltered, standing as six stone-backed windows you can swing around.
const ALL=[["callum","Callum","#d5333f"],["nullbor","Nullbor","#5cc3df"],["gariel","Gariel","#ffbe3b"],["ivan","Ivan","#cfe6f8"],["theren","Theren","#56dcfa"],["unknown","?","#c9a24a"]];
const PX=.00405,W=583*PX,H=1297*PX,clamp=THREE.MathUtils.clamp;
function arch(b){const s=new THREE.Shape(),X=x=>(x-448.5)*PX,Y=y=>(1339.5-y)*PX,x0=157+b,x1=740-b,R=373.5-b,sh=182+b*.4,a=Math.asin((x1-448.5)/R),y=415.5-Math.cos(a)*R;s.moveTo(X(x0),Y(1339.5-b));s.lineTo(X(x0),Y(sh));s.lineTo(X(x0),Y(y));s.absarc(0,Y(415.5),R*PX,Math.PI/2+a,Math.PI/2-a,true);s.lineTo(X(x1),Y(1339.5-b));s.closePath();return s}
const load=src=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=src});
const texture=(im,an)=>{const t=new THREE.Texture(im);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=an;t.needsUpdate=true;return t};
// An unlit window: dark leaded glass, the same frame, and a question mark.
async function mystery(){
  const fr=await load("/art/frame.webp");try{await Promise.race([document.fonts.load('700 600px "Grenze Gotisch"',"?"),new Promise(r=>setTimeout(r,2500))])}catch{}
  const c=document.createElement("canvas");c.width=900;c.height=1400;const x=c.getContext("2d"),r=rng(17),P=[];x.save();x.beginPath();x.moveTo(170,1328);x.lineTo(170,188);x.arc(448.5,415.5,361,Math.PI+.69,-.69);x.lineTo(728,1328);x.closePath();x.clip();x.fillStyle="#152129";x.fillRect(0,0,900,1400);
  for(let j=0;j<=10;j++)for(let i=0;i<=6;i++)P.push([150+(i+(r()-.5)*.8)*100,20+(j+(r()-.5)*.8)*133]);const at=(i,j)=>P[j*7+i],cols=["#1b2c36","#22363f","#182630","#2a3f47","#1e3039","#2d3b40"];x.lineJoin="round";
  for(let j=0;j<10;j++)for(let i=0;i<6;i++){const a=at(i,j),b=at(i+1,j),d=at(i,j+1),e=at(i+1,j+1);for(const t of r()<.5?[[a,b,e],[a,e,d]]:[[a,b,d],[b,e,d]]){x.fillStyle=cols[(r()*cols.length)|0];x.beginPath();t.forEach((p,k)=>k?x.lineTo(...p):x.moveTo(...p));x.closePath();x.fill();x.strokeStyle="#0b1318";x.lineWidth=6;x.stroke()}}
  const g=x.createRadialGradient(448,700,30,448,700,480);g.addColorStop(0,"rgba(246,191,60,.34)");g.addColorStop(1,"rgba(246,191,60,0)");x.fillStyle=g;x.fillRect(0,0,900,1400);
  x.font='700 800px "Grenze Gotisch",Georgia,serif';x.textAlign="center";x.textBaseline="alphabetic";const m=x.measureText("?"),y=700+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2;x.lineWidth=26;x.strokeStyle="#0b1318";x.strokeText("?",448,y);x.fillStyle="#e9b845";x.fillText("?",448,y);x.restore();x.drawImage(fr,0,0);return c}
const poolTex=()=>{const c=document.createElement("canvas");c.width=128;c.height=256;const x=c.getContext("2d");for(let j=0;j<256;j++){const g=x.createLinearGradient(0,0,128,0),a=Math.pow(1-j/255,1.7);g.addColorStop(0,"rgba(255,255,255,0)");g.addColorStop(.5,`rgba(255,255,255,${a})`);g.addColorStop(1,"rgba(255,255,255,0)");x.fillStyle=g;x.fillRect(0,j,128,1)}return new THREE.CanvasTexture(c)};
// Where each window stands: a gentle curve with the same gap between the front edges of every pair of bases.
const WIDE=W+.4,FRONT=.625,SPACE=.42,TURN=.12;
function row(n){const at=[],turn=(a,x,z)=>[x*Math.cos(a)+z*Math.sin(a),z*Math.cos(a)-x*Math.sin(a)];let edge=null;
  for(let i=Math.floor(n/2);i<n;i++){const k=i-(n-1)/2,a=-k*TURN,[lx,lz]=turn(a,-WIDE/2,FRONT);let x,z;if(!edge){x=k?SPACE/2-lx:0;z=0}else{const m=a+TURN/2,[gx,gz]=turn(m,SPACE,0);x=edge[0]+gx-lx;z=edge[1]+gz-lz}
    const[rx,rz]=turn(a,WIDE/2,FRONT);edge=[x+rx,z+rz];at[i]=[x,z,a];at[n-1-i]=[-x,z,-a]}
  return{at,half:edge[0]}}
// A name cut into the stone: a lit lower lip, a shadowed upper one, and a second copy that glows while the window is hovered.
async function carve(text,tint){
  try{await Promise.race([document.fonts.load('700 150px "Grenze Gotisch"',text),new Promise(r=>setTimeout(r,2500))])}catch{}
  const cut=draw=>{const c=document.createElement("canvas");c.width=1024;c.height=192;const x=c.getContext("2d");x.font='700 158px "Grenze Gotisch",Georgia,serif';x.textAlign="center";x.textBaseline="alphabetic";const m=x.measureText("Nullbor"),y=96+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2;x.y=y;draw((dx,dy,col)=>{x.fillStyle=col;x.fillText(text,512+dx,y+dy)},x);return c};
  return[cut(t=>{t(3,5,"rgba(255,243,218,.75)");t(-2,-3,"rgba(40,28,18,.55)");t(0,0,"#1d150f")}),cut((t,x)=>{x.lineWidth=16;x.lineJoin="round";x.strokeStyle="#17100b";x.strokeText(text,512,x.y);x.shadowColor=tint;x.shadowBlur=10;t(0,0,tint);x.shadowBlur=0;x.globalAlpha=.3;t(0,0,"#fff")})]}
export async function mount(host,{solo=null,onPick=()=>{}}={}){
  const WIN=solo?ALL.filter(w=>w[0]===solo):ALL;
  const still=matchMedia("(prefers-reduced-motion: reduce)").matches,R=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:"high-performance"}),el=R.domElement;
  R.setPixelRatio(Math.min(devicePixelRatio,2));R.outputColorSpace=THREE.SRGBColorSpace;el.setAttribute("aria-hidden","true");host.appendChild(el);
  const ROW=row(WIN.length),BASE=solo?.34:.74,STEP=BASE-.17;
  const S=new THREE.Scene(),cam=new THREE.PerspectiveCamera(32,1,.1,90),n=WIN.length,wins=[],hits=[];S.fog=new THREE.Fog("#0c1418",18,44);
  S.add(new THREE.HemisphereLight("#dfeaf5","#5a4638",1.8));const key=new THREE.DirectionalLight("#fff3df",1.9);key.position.set(-4,7,9);S.add(key);
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(90,60),new THREE.MeshStandardMaterial({color:"#121b20",roughness:1}));floor.rotation.x=-Math.PI/2;floor.position.y=-BASE;S.add(floor);
  const slab=new THREE.ExtrudeGeometry(arch(1.5),{depth:.34,bevelEnabled:false,curveSegments:40}),stone=new THREE.MeshStandardMaterial({color:"#a4937b",roughness:.95}),dark=new THREE.MeshStandardMaterial({color:"#6d6153",roughness:1}),sillG=new THREE.BoxGeometry(solo?W+.36:W+.2,.17,1.05),stepG=new THREE.BoxGeometry(solo?W+.62:WIDE,STEP,1.35),nameG=new THREE.PlaneGeometry(STEP*.94*1024/192,STEP*.94),planeG=new THREE.PlaneGeometry(900*PX,1400*PX),pt=poolTex(),poolG=new THREE.PlaneGeometry(W*1.3,5.6);
  WIN.forEach(([id,,tint],i)=>{const g=new THREE.Group(),lift=new THREE.Group(),[px,pz,pa]=ROW.at[i];g.position.set(px,0,pz);g.rotation.y=pa;const s=new THREE.Mesh(slab,stone);s.position.z=-.35;lift.add(s);
    const a=new THREE.Mesh(planeG,new THREE.MeshBasicMaterial({transparent:true,toneMapped:false,fog:false,opacity:0,depthWrite:false}));a.position.set(1.5*PX,(1339.5-700)*PX,0);a.renderOrder=2;lift.add(a);
    const sill=new THREE.Mesh(sillG,stone),step=new THREE.Mesh(stepG,solo?dark:stone);sill.position.set(0,-.087,-.05);step.position.set(0,-.17-STEP/2,-.05);g.add(sill,step);
    const names=solo?[]:[0,1].map(j=>{const m=new THREE.Mesh(nameG,new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false,toneMapped:false}));m.position.set(0,step.position.y,.63+j*.004);m.renderOrder=1+j;g.add(m);return m});
    const pool=new THREE.Mesh(poolG,new THREE.MeshBasicMaterial({map:pt,color:tint,transparent:true,opacity:.4,blending:THREE.AdditiveBlending,depthWrite:false}));pool.rotation.x=-Math.PI/2;pool.position.set(0,.01-BASE,3.45);g.add(pool);
    g.add(lift);S.add(g);for(const m of solo?[s]:[s,sill,step]){m.userData.id=id;hits.push(m)}wins.push({id,g,lift,a,pool,names,k:0,i})});
  const N=still?0:130,mp=new Float32Array(N*3),r=rng(21);for(let i=0;i<N;i++){mp[i*3]=(r()-.5)*20;mp[i*3+1]=r()*6;mp[i*3+2]=r()*6+.6}const mg=new THREE.BufferGeometry();mg.setAttribute("position",new THREE.BufferAttribute(mp,3));S.add(new THREE.Points(mg,new THREE.PointsMaterial({color:"#ffe9bd",size:.028,transparent:true,opacity:.5,depthWrite:false})));
  let dead=false,vis=true,hover=null,mx=0,my=0,dist=14,limit=0,pan=0,panT=0,yaw=solo&&!still?.75:0,yawT=solo?.3:0,tip=0,tipT=0,down=null,moved=0,time=2,prev=performance.now();
  const YAW=solo?1.15:.95,
  // The carved names are what you see and click. These links sit on top of them for keyboards and screen readers only.
  labels=(solo?[]:WIN).map(([id,name,tint])=>{const a=document.createElement(id==="unknown"?"span":"a");if(id!=="unknown")a.href="#/party/"+id;else a.setAttribute("aria-label","Someone not yet known");a.className="wlabel";a.textContent=name;a.style.setProperty("--tint",tint);a.onfocus=()=>{hover=id};a.onblur=()=>{hover=null};host.appendChild(a);return a});
  function size(){const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;R.setSize(w,h);cam.aspect=w/h;cam.updateProjectionMatrix();const t=Math.tan(cam.fov*Math.PI/360),need=solo?W+1.7:ROW.half*2+.8,full=need/(2*t*cam.aspect)+(solo?0:2),min=(H+(solo?1.5:2.1))/(2*t);if(solo){dist=Math.max(min,full);return}dist=Math.max(min,Math.min(full,min*1.85));limit=Math.max(0,(need-2*(dist-2)*t*cam.aspect)/2);panT=clamp(panT,-limit,limit);fit(w,h)}
  // Steps back until the whole row fits between the title and the button, then slides the picture so it sits in the middle of that space.
  function fit(w,h){const box=host.getBoundingClientRect(),near=q=>host.parentElement?.querySelector(q)?.getBoundingClientRect(),a=near(".title"),b=near(".prevbtn"),top=(a?a.bottom-box.top:0)+14,low=(b?b.top-box.top:h)-12,v=new THREE.Vector3();
    cam.clearViewOffset();S.updateMatrixWorld();for(let i=0;i<80;i++){aim(0,.045,0);let t=1e9,l=-1e9;for(const{g}of wins)for(const[x,y,z]of[[0,H,0],[-WIDE/2,-BASE,FRONT],[WIDE/2,-BASE,FRONT]]){const y1=(1-v.set(x,y,z).applyMatrix4(g.matrixWorld).project(cam).y)/2*h;t=Math.min(t,y1);l=Math.max(l,y1)}
      if(l-t<=low-top||i===79){cam.setViewOffset(w,h,0,Math.round((t+l-top-low)/2),w,h);break}dist*=1.02}
    const seen=(dist-1)*Math.tan(cam.fov*Math.PI/360)*cam.aspect;limit=Math.max(0,ROW.half+.4-seen);panT=clamp(panT,-limit,limit)}
  function aim(y,p,pan){const D=dist+1.2,cz=solo?0:1.2,ty=H/2-.05+(solo?-.1:Math.max(0,dist-13)*.09);cam.position.set(pan+Math.sin(y)*Math.cos(p)*D,ty+Math.sin(p)*D,cz+Math.cos(y)*Math.cos(p)*D);cam.lookAt(pan,ty,cz);cam.updateMatrixWorld()}
  const ro=new ResizeObserver(size);ro.observe(host);const title=!solo&&host.parentElement?.querySelector(".title");if(title)ro.observe(title);size();const io=new IntersectionObserver(e=>{vis=e[0].isIntersecting});io.observe(host);
  const ray=new THREE.Raycaster(),pv=new THREE.Vector2(),pick=e=>{const b=el.getBoundingClientRect();pv.set((e.clientX-b.left)/b.width*2-1,-(e.clientY-b.top)/b.height*2+1);ray.setFromCamera(pv,cam);return ray.intersectObjects(hits,false)[0]?.object.userData.id||null};
  el.style.touchAction="pan-y";el.style.cursor="grab";
  el.onpointerdown=e=>{down={x:e.clientX,y:e.clientY,yaw:yawT,tip:tipT,pan:panT};moved=0;el.setPointerCapture(e.pointerId);el.style.cursor="grabbing"};
  el.onpointermove=e=>{const b=el.getBoundingClientRect();mx=(e.clientX-b.left)/b.width*2-1;my=(e.clientY-b.top)/b.height*2-1;if(!down){if(!solo){hover=pick(e);el.style.cursor=hover&&hover!=="unknown"?"pointer":"grab"}return}
    const dx=e.clientX-down.x,dy=e.clientY-down.y;moved=Math.max(moved,Math.hypot(dx,dy));if(moved<5)return;
    // On a narrow screen a swipe walks along the row and turns it a little; with room for all six it turns the whole row.
    if(limit>.5){panT=clamp(down.pan-dx*.02,-limit,limit);yawT=clamp(down.yaw-dx*.0022,-.42,.42)}else yawT=clamp(down.yaw-dx*2.4/b.width,-YAW,YAW);
    if(e.pointerType==="mouse")tipT=clamp(down.tip+dy*.0022,-.04,.42)};
  const end=e=>{if(!solo&&down&&moved<7&&e.type==="pointerup"){const id=pick(e);if(id&&id!=="unknown")onPick(id)}down=null;el.style.cursor="grab";if(limit>.5)yawT=0};el.onpointerup=end;el.onpointercancel=end;el.onpointerleave=()=>{if(!down){hover=null;mx=my=0}};
  labels.forEach((a,i)=>a.addEventListener("focus",()=>{panT=clamp(wins[i].g.position.x,-limit,limit)}));
  const v=new THREE.Vector3();
  function draw(d){for(const w of wins){w.k+=((hover===w.id?1:0)-w.k)*Math.min(1,d*7);w.lift.position.z=w.k*.42;w.lift.position.y=still?0:Math.max(0,w.k*.05);w.lift.rotation.y=still?0:Math.sin(time*.45+w.i*1.1)*.035*(1-w.k);w.pool.material.opacity=.36+w.k*.34;if(w.names[1]?.material.map){w.names[0].material.opacity=1;w.names[1].material.opacity=w.k}if(w.a.material.map&&w.a.material.opacity<1)w.a.material.opacity=Math.min(1,w.a.material.opacity+(still?1:d*2.5))}
    if(N){for(let i=0;i<N;i++){mp[i*3+1]+=d*(.03+i%7*.008);if(mp[i*3+1]>6)mp[i*3+1]=-.2}mg.attributes.position.needsUpdate=true}
    const q=Math.min(1,d*6);yaw+=(yawT-yaw)*q;tip+=(tipT-tip)*q;pan+=(panT-pan)*q;const y=yaw+(still||down?0:mx*.05),p=tip+.045-(still||down?0:my*.02);aim(y,p,pan);
    const w=host.clientWidth,h=host.clientHeight;S.updateMatrixWorld();labels.forEach((a,i)=>{const at=(x,y)=>{v.set(x,y,.63);wins[i].g.localToWorld(v);v.project(cam);return[(v.x+1)/2*w,(1-v.y)/2*h]},q=[[-1,-.17],[1,-.17],[-1,-BASE],[1,-BASE]].map(([m,y])=>at(m*(W/2+.25),y)),X=q.map(c=>c[0]),Y=q.map(c=>c[1]),x0=Math.min(...X),y0=Math.min(...Y);a.style.transform=`translate(${x0.toFixed(1)}px,${y0.toFixed(1)}px)`;a.style.width=(Math.max(...X)-x0).toFixed(1)+"px";a.style.height=(Math.max(...Y)-y0).toFixed(1)+"px"});R.render(S,cam)}
  function frame(){if(dead)return;requestAnimationFrame(frame);const now=performance.now(),d=Math.min(.05,(now-prev)/1000);prev=now;if(!vis||document.hidden)return;time+=still?0:d;draw(d)}
  frame();const an=R.capabilities.getMaxAnisotropy();
  await Promise.all(wins.map(async w=>{const im=w.id==="unknown"?await mystery():await load(`/art/${w.id==="theren"?"theren-window":w.id}.webp`);if(dead)return;w.a.material.map=texture(im,an);w.a.material.needsUpdate=true}).concat(wins.filter(w=>w.names.length).map(async w=>{const cs=await carve(WIN[w.i][1],WIN[w.i][2]);if(dead)return;cs.forEach((c,j)=>{w.names[j].material.map=texture(c,an);w.names[j].material.needsUpdate=true})})));
  return{destroy(){dead=true;ro.disconnect();io.disconnect();S.traverse(o=>{o.geometry?.dispose();if(o.material){o.material.map?.dispose();o.material.dispose()}});R.dispose();host.replaceChildren()},shot(k=1){for(let i=0;i<k;i++)draw(.03)},state:()=>({hover,yaw,yawT,tip,pan,limit,dist})}}
