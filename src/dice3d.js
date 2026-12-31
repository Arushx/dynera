import * as THREE from "three";import * as C from "cannon-es";
import {surface,inks,release,cell,font,T as Time} from "./dice-look.js";import * as FX from "./dice-fx.js";import * as SND from "./dice-sound.js";import {skin as skinOf} from "../public/js/pc/skins.js";
// 3D dice. dice-look.js paints them, dice-fx.js has the landing effects, dice-sound.js the sounds. The throw is worked out in full first, then played back. Where each die lands decides which face gets the number that was already rolled, so the dice always agree with the roll.
const KEY="dice-3d",SKIN="dice-skin",MAX=16,STEP=1/120,V=(x,y,z)=>new THREE.Vector3(x,y,z);
export const on3d=()=>{try{return localStorage.getItem(KEY)!=="0"}catch{return true}},set3d=v=>{try{localStorage.setItem(KEY,v?"1":"0")}catch{}};
const LOOK={4:["#8f1710",1.12],6:["#8a4a06",.98],8:["#0d5a26",1.1],10:["#054e6b",1.1],12:["#152f96",1.12],20:["#43108a",1.22],100:["#7d0d4c",1.1]};
// Corners of every shape, on a ball of radius 1.
function corners(d){const p=(1+Math.sqrt(5))/2,L=[];
  if(d===4)L.push([1,1,1],[-1,-1,1],[-1,1,-1],[1,-1,-1]);
  else if(d===6)for(const x of[-1,1])for(const y of[-1,1])for(const z of[-1,1])L.push([x,y,z]);
  else if(d===8)L.push([1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]);
  else if(d===12){for(const x of[-1,1])for(const y of[-1,1])for(const z of[-1,1])L.push([x,y,z]);for(const a of[-1,1])for(const b of[-1,1])L.push([0,a/p,b*p],[a/p,b*p,0],[a*p,0,b/p])}
  else if(d===20)for(const a of[-1,1])for(const b of[-1,1])L.push([0,a,b*p],[a,b*p,0],[a*p,0,b]);
  else{const c=(1-Math.cos(Math.PI/5))/(1+Math.cos(Math.PI/5));for(let i=0;i<10;i++)L.push([Math.cos(i*Math.PI/5),i%2?c:-c,Math.sin(i*Math.PI/5)]);L.push([0,1,0],[0,-1,0])}
  const top=Math.max(...L.map(v=>Math.hypot(...v)));return L.map(v=>V(...v).divideScalar(top))}
// Finds the flat sides from the corners alone.
const shapes=new Map();
function shape(d){const key=d===100?10:d;if(shapes.has(key))return shapes.get(key);const P=corners(key),faces=[];
  for(let i=0;i<P.length;i++)for(let j=i+1;j<P.length;j++)for(let k=j+1;k<P.length;k++){const n=P[j].clone().sub(P[i]).cross(P[k].clone().sub(P[i]));if(n.lengthSq()<1e-6)continue;n.normalize();let o=n.dot(P[i]);if(o<0){n.negate();o=-o}if(P.some(p=>n.dot(p)>o+1e-3)||faces.some(f=>f.n.dot(n)>.9999))continue;
    const on=P.map((p,x)=>x).filter(x=>Math.abs(n.dot(P[x])-o)<1e-3),mid=on.reduce((a,x)=>a.add(P[x]),V(0,0,0)).divideScalar(on.length),u=P[on[0]].clone().sub(mid).normalize(),w=n.clone().cross(u);
    on.sort((a,b)=>{const A=P[a].clone().sub(mid),B=P[b].clone().sub(mid);return Math.atan2(A.dot(w),A.dot(u))-Math.atan2(B.dot(w),B.dot(u))});faces.push({n,o,mid,on})}
  // Numbers stand upright towards a corner. On a d10 that's the sharp one.
  for(const f of faces){const far=key===10?f.on.map(i=>P[i]).find(p=>Math.abs(p.y)>.99):f.on.length===4?P[f.on[0]].clone().add(P[f.on[1]]).multiplyScalar(.5):P[f.on[0]];f.up=far.clone().sub(f.mid).normalize();f.in=Math.min(...f.on.map((x,i)=>{const a=P[x],b=P[f.on[(i+1)%f.on.length]],e=b.clone().sub(a).normalize();return f.mid.clone().sub(a).cross(e).length()}))}
  // A slightly smaller face with a bevel around it, so the edges catch the light.
  const pos=[],nor=[],info=[],flat=[],bits=[];let seed=11;const put=(a,b,c,n,at)=>{const mx=(a.x+b.x+c.x)/3,my=(a.y+b.y+c.y)/3,mz=(a.z+b.z+c.z)/3,r=(seed=seed*16807%2147483647)/2147483647;[a,b,c].forEach((p,i)=>{pos.push(p.x,p.y,p.z);bits.push(mx,my,mz,r);const f=at&&faces[at[0]];info.push(at?at[1+i]:1,at?0:1,at?at[0]:0,key===4?1:faces[0].on.length);if(f){const e=p.clone().sub(f.mid),R=f.up.clone().cross(f.n);flat.push(e.dot(R)/f.in,e.dot(f.up)/f.in)}else flat.push(0,0)});for(let i=0;i<3;i++){const m=Array.isArray(n)?n[i]:n;nor.push(m.x,m.y,m.z)}},cut=.93,small=new Map();
  faces.forEach((f,i)=>f.on.forEach(x=>small.set(i+":"+x,f.mid.clone().lerp(P[x],cut))));
  faces.forEach((f,i)=>{f.on.forEach((x,k)=>put(f.mid,small.get(i+":"+x),small.get(i+":"+f.on[(k+1)%f.on.length]),f.n,[i,0,1,1]))});
  faces.forEach((f,i)=>f.on.forEach((x,k)=>{const y=f.on[(k+1)%f.on.length],j=faces.findIndex((g,q)=>q>i&&g.on.includes(x)&&g.on.includes(y));if(j<0)return;const a=small.get(i+":"+x),b=small.get(i+":"+y),c=small.get(j+":"+x),e=small.get(j+":"+y),g=faces[j].n;put(a,c,e,[f.n,g,g]);put(a,e,b,[f.n,g,f.n])}));
  P.forEach((p,x)=>{const L=faces.map((f,i)=>f.on.includes(x)?i:-1).filter(i=>i>=0),u=V(p.y,p.z,p.x).cross(p).normalize(),w=p.clone().normalize().cross(u);L.sort((a,b)=>Math.atan2(faces[a].n.dot(w),faces[a].n.dot(u))-Math.atan2(faces[b].n.dot(w),faces[b].n.dot(u)));for(let k=1;k<L.length-1;k++)put(...[0,k,k+1].map(q=>small.get(L[q]+":"+x)),[0,k,k+1].map(q=>faces[L[q]].n))});
  const geo=new THREE.BufferGeometry();geo.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));geo.setAttribute("normal",new THREE.Float32BufferAttribute(nor,3));geo.setAttribute("aF",new THREE.Float32BufferAttribute(info,4));geo.setAttribute("aQ",new THREE.Float32BufferAttribute(flat,2));geo.setAttribute("aS",new THREE.Float32BufferAttribute(bits,4));const s={P,faces,geo,key};shapes.set(key,s);return s}
let S=null;
// A dark room with a few soft lamps: what the dice reflect.
function room(pm,above){const sc=new THREE.Scene(),box=new THREE.BoxGeometry(1,1,1),junk=[box],add=(c,k,x,y,z,w,h,d)=>{const m=new THREE.MeshBasicMaterial({color:new THREE.Color(c).multiplyScalar(k),side:THREE.DoubleSide}),b=new THREE.Mesh(box,m);b.position.set(x,y,z);b.scale.set(w,h,d);sc.add(b);junk.push(m)};add("#8b93a8",.34,0,0,0,20,20,20);add("#6b5138",.3,0,-9,0,18,.5,18);above?add("#fff2dc",9,-7,9.3,-6.5,4,.3,4):add("#fff2dc",11,-3,9.3,-3,7,.3,5);add("#fff6ea",9,-9.3,2,3,.3,6,2.4);add("#bcd4ff",8,9.3,3,-3,.3,9,1.6);add("#ffe2c0",4,3.5,2,9.3,2,5,.3);add("#cfe0ff",5,-2,3,-9.3,10,1.2,.3);const t=pm.fromScene(sc,.025).texture;junk.forEach(x=>x.dispose());return t}
function stage(){if(S)return S;const el=document.createElement("div");el.className="dice3d";el.setAttribute("aria-hidden","true");el.style.cssText="position:fixed;inset:0;z-index:90;opacity:0;transition:opacity .35s;display:none;cursor:pointer;touch-action:manipulation";const r=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:"high-performance"});r.shadowMap.enabled=true;r.shadowMap.type=THREE.PCFSoftShadowMap;r.toneMapping=THREE.ACESFilmicToneMapping;r.toneMappingExposure=1.05;r.domElement.style.cssText="position:absolute;inset:0;width:100%;height:100%";const dark=document.createElement("div");dark.style.cssText="position:absolute;inset:0;background:#030207;opacity:0";el.append(dark,r.domElement);r.domElement.addEventListener("webglcontextlost",e=>{e.preventDefault();try{busy?.()}catch{}el.remove();S=null},{once:true});
  const scene=new THREE.Scene(),pm=new THREE.PMREMGenerator(r);scene.environment=room(pm,true);pm.dispose();const cam=new THREE.PerspectiveCamera(32,1,1,80),sun=new THREE.DirectionalLight("#fff1d8",3.1);sun.position.set(-11,10,4);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.radius=5;sun.shadow.bias=-.0006;scene.add(sun,new THREE.HemisphereLight("#cfe4ff","#2b1a10",.35));
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(80,80),new THREE.ShadowMaterial({opacity:.5}));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);S={el,r,scene,cam,sun,dark,floor};return S}
function fit(n){const w=innerWidth,h=innerHeight,a=w/h,area=Math.max(9.2,Math.sqrt(n)*4.1),H=Math.max(area,area*.92/a),tan=Math.tan(16*Math.PI/180),y=H/2/tan;S.r.setPixelRatio(Math.min(devicePixelRatio||1,w<700?2:1.6)*ease1);S.r.setSize(w,h,false);S.cam.aspect=a;S.cam.position.set(0,y*.985,y*.17);S.cam.lookAt(0,0,0);S.cam.updateProjectionMatrix();const s=S.sun.shadow.camera,m=Math.max(H,H*a)/2+3;s.left=s.bottom=-m;s.right=s.top=m;s.near=1;s.far=40;s.updateProjectionMatrix();return{x:H*a/2-.9,z:H/2-1.1}}
const upOf=(q,f)=>f.n.clone().applyQuaternion(q).y;
// Works out one throw. Returns a path for every die, and the bumps to play as sound.
function simulate(dice,box,from=""){const w=new C.World({gravity:new C.Vec3(0,-62,0)});w.allowSleep=true;w.solver.iterations=12;const F=1,D=2,mat=new C.Material(),m2=new C.Material();w.addContactMaterial(new C.ContactMaterial(mat,m2,{friction:.32,restitution:.42}));w.addContactMaterial(new C.ContactMaterial(m2,m2,{friction:0,restitution:.55}));
  const wall=(x,y,z,ax,an)=>{const b=new C.Body({mass:0,material:mat,shape:new C.Plane(),collisionFilterGroup:F});b.position.set(x,y,z);b.quaternion.setFromAxisAngle(ax,an);w.addBody(b)},X=new C.Vec3(1,0,0),Y=new C.Vec3(0,1,0);wall(0,0,0,X,-Math.PI/2);wall(-box.x,0,0,Y,Math.PI/2);wall(box.x,0,0,Y,-Math.PI/2);wall(0,0,-box.z,Y,0);wall(0,0,box.z,Y,Math.PI);
  const side=Math.random()<.5?-1:1,turn=Math.random(),bumps=[];let now=0;
  const B=dice.map((x,i)=>{const s=shape(x.d),R=LOOK[x.d][1],b=new C.Body({mass:1,material:m2,angularDamping:.24,linearDamping:.16,sleepSpeedLimit:.7,sleepTimeLimit:.1}),hull=new C.ConvexPolyhedron({vertices:s.P.map(p=>new C.Vec3(p.x*R,p.y*R,p.z*R)),faces:s.faces.map(f=>f.on)}),ball=new C.Sphere(R*.86);hull.collisionFilterGroup=0;ball.collisionFilterMask=0;hull.collisionFilterGroup=D;hull.collisionFilterMask=F;ball.collisionFilterGroup=4;ball.collisionFilterMask=4;b.addShape(hull);b.addShape(ball);b.collisionFilterGroup=D|4;b.collisionFilterMask=F|D|4;
    // Mass is spread as for the solid itself; the extra ball only keeps dice apart.
    const I=.4*R*R*.62;b.updateMassProperties();b.inertia.set(I,I,I);b.invInertia.set(1/I,1/I,1/I);
    const row=i%4,col=Math.floor(i/4);b.position.set(side*(box.x-1.1-col*2),2.6+(i%3)*.7,Math.max(-box.z+1.2,Math.min(box.z-1.2,(row-1.5)*2.1+(Math.random()-.5))));const goal=side*box.x*(.55-1.3*((i*.618+turn)%1)),gap=Math.abs(b.position.x-goal);b.velocity.set(-side*(gap*2.05+3.5),1+Math.random()*4,(Math.random()-.5)*15);b.angularVelocity.set((Math.random()-.5)*34,(Math.random()-.5)*26,side*(14+Math.random()*16));b.quaternion.setFromEuler(Math.random()*6.3,Math.random()*6.3,Math.random()*6.3);
    // Secret throws start in the middle: flung up through the table, or let go from above it.
    if(from){const n=dice.length,c=Math.min(4,n),r=Math.floor(i/c),k=Math.min(c,n-r*c),X=((i%c)-(k-1)/2)*2.15,Z=(r-(Math.ceil(n/c)-1)/2)*2.15,g=Math.hypot(X,Z)||1,a=Math.random()*6.283,w=n===1?1:.35;b.position.set(Math.max(-box.x+1,Math.min(box.x-1,X)),from==="up"?1.3:5.2,Math.max(-box.z+1,Math.min(box.z-1,Z)));b.velocity.set(X/g*(n>1?4:0)+Math.cos(a)*6*w,from==="up"?21+Math.random()*4:1,Z/g*(n>1?4:0)+Math.sin(a)*6*w);b.angularVelocity.set((Math.random()-.5)*30,(Math.random()-.5)*20,(Math.random()<.5?-1:1)*(9+Math.random()*12))}
    b.addEventListener("collide",e=>{const v=Math.abs(e.contact.getImpactVelocityAlongNormal());if(v>2&&bumps.length<60)bumps.push([now,Math.min(1,v/16),x.d])});w.addBody(b);return b});
  const path=dice.map(()=>[]);let i=0;for(;i<120*5;i++){now=i*STEP;w.step(STEP);if(i%2===0)B.forEach((b,k)=>path[k].push([b.position.x,b.position.y,b.position.z,b.quaternion.x,b.quaternion.y,b.quaternion.z,b.quaternion.w]));if(i>60&&B.every(b=>b.sleepState===2))break}
  // How well it settled: every die flat on the floor and clear of the others.
  let bad=0;const land=dice.map((x,k)=>{const s=shape(x.d),L=path[k].at(-1),q=new THREE.Quaternion(L[3],L[4],L[5],L[6]),low=s.key===4,f=s.faces.reduce((a,f)=>(low?upOf(q,f)<upOf(q,a):upOf(q,f)>upOf(q,a))?f:a),n=f.n.clone().applyQuaternion(q),want=V(0,low?-1:1,0),dot=n.dot(want),R=LOOK[x.d][1];if(dot<.97)bad+=1+(1-dot)*4;const bottom=s.faces.reduce((a,f)=>upOf(q,f)<upOf(q,a)?f:a),rest=(s.key===4?f.o:Math.abs(bottom.o))*R;if(Math.abs(L[1]-rest)>.15)bad++;if(Math.abs(L[0])>box.x+.6||Math.abs(L[2])>box.z+.6)bad+=3;return{f,q:new THREE.Quaternion().setFromUnitVectors(n,want).multiply(q),p:V(L[0],rest,L[2])}});
  return{path,bumps,land,bad}}
// ---- One die ------------------------------------------------------------
/** A die as two meshes: the body and all its numbers in one go. `land` = {f: the side that counts}. */
function build(x,land,body,ink,rnd=Math.random){const s=shape(x.d),R=LOOK[x.d][1],g=new THREE.Group(),b=new THREE.Mesh(s.geo,body);b.scale.setScalar(R);b.castShadow=b.receiveShadow=true;g.add(b);
  const pos=[],nor=[],uv=[],idx=[],shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=rnd()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
  const add=(t,at,n,up,size)=>{const y=up.clone().addScaledVector(n,-up.dot(n)).normalize(),X=y.clone().cross(n),c=at.clone().multiplyScalar(R).addScaledVector(n,.006),h=size*R/2,k=pos.length/3,[u0,v0,u1,v1]=cell(t);for(const[a,b,u,v]of[[-h,-h,u0,v0],[h,-h,u1,v0],[h,h,u1,v1],[-h,h,u0,v1]]){const p=c.clone().addScaledVector(X,a).addScaledVector(y,b);pos.push(p.x,p.y,p.z);nor.push(n.x,n.y,n.z);uv.push(u,v)}idx.push(k,k+1,k+2,k,k+2,k+3)};
  if(s.key===4){// On a d4 the number that counts is at the corner pointing up.
    const top=s.P.findIndex((p,i)=>!land.f.on.includes(i)),rest=shuffle([1,2,3,4].filter(v=>v!==x.v)),num=s.P.map((p,i)=>i===top?x.v:rest.pop());for(const f of s.faces)for(const i of f.on)add(String(num[i]),f.mid.clone().lerp(s.P[i],.46),f.n,s.P[i].clone().sub(f.mid),.8)}
  else{const N=s.key===10?[0,1,2,3,4,5,6,7,8,9]:Array.from({length:s.key},(_,i)=>i+1),val=s.key===10?x.v%10:x.v,name=v=>x.d===100?String(v*10).padStart(2,"0"):String(v),rest=shuffle(N.filter(v=>v!==val));
    for(const f of s.faces){const v=f===land.f?val:rest.pop();add(name(v),f.mid.clone().addScaledVector(f.up,s.key===10?-.02:0),f.n,f.up,f.in*({6:1.9,8:2.15,10:1.9,12:2.1,20:2.35}[s.key]))}}
  const geo=new THREE.BufferGeometry();geo.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));geo.setAttribute("normal",new THREE.Float32BufferAttribute(nor,3));geo.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));geo.setIndex(idx);const m=new THREE.Mesh(geo,ink);m.renderOrder=2;g.add(m);return g}

// ---- The player's skin --------------------------------------------------
const clamp1=v=>{v=+v;return Number.isFinite(v)?Math.min(1,Math.max(0,v)):1};
function chosen(id,shine){if(id)return[skinOf(typeof id==="object"?id.id:id),clamp1(shine??1)];try{const o=JSON.parse(localStorage.getItem(SKIN));if(o&&typeof o.id==="string")return[skinOf(o.id),clamp1(o.shine)]}catch{}return[skinOf("standard"),1]}

// ---- A throw as a function of time --------------------------------------
const lerp=(L,x,a,b)=>{let i=0;while(i<L.length-2&&x>L[i+1][a])i++;const p=L[i],q=L[i+1],d=q[a]-p[a];return p[b]+(d?(x-p[a])/d:0)*(q[b]-p[b])};
const smooth=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x)};
function plan(s,dice,sk,shine){const L=sk.look,roll=L.roll||"",junk=[],box=fit(dice.length),base=s.cam.position.clone(),from=roll==="glass"?"drop":roll?"up":"";
  let sim=null;for(let i=0,t0=performance.now();i<5&&(!sim||sim.bad>0)&&(i<1||performance.now()-t0<140);i++){const k=simulate(dice,box,from);if(!sim||k.bad<sim.bad)sim=k}
  const simEnd=Math.max(...sim.path.map(p=>p.length))/60,still=sim.path.map(P=>{const e=P.at(-1);let i=P.length-1;while(i>0&&Math.hypot(P[i][0]-e[0],P[i][1]-e[1],P[i][2]-e[2])+Math.abs(1-Math.abs(P[i][3]*e[3]+P[i][4]*e[4]+P[i][5]*e[5]+P[i][6]*e[6]))*8<.05)i--;return i/60});
  // Time on screen against time in the simulation. Secret throws wait first, then slow down for the last bounce.
  const intro=roll?FX.INTRO[roll]:0;let warp=[[0,0],[simEnd,simEnd]];if(roll){const late=Math.max(...still),a=Math.max(.2,late-.42),b=Math.min(simEnd,late+.06),fast=Math.max(1,a/(4.35-intro-1.15-.12)),r1=intro+a/fast,r2=r1+(b-a)*2.3,r3=r2+Math.min(.14,simEnd-b);warp=[[0,0],[intro,0],[r1,a],[r2,b],[r3+.001,simEnd]]}
  const end=warp.at(-1)[0],raw=x=>lerp(warp,x,1,0),R=x=>LOOK[x.d][1],bumps=sim.bumps.sort((a,b)=>a[0]-b[0]).map(b=>[raw(b[0]),b[1],b[2]]);
  const surf=dice.map(x=>surface(sk,shine,{d:x.d,look:LOOK[x.d]})),ink=inks(sk,shine),models=dice.map((x,i)=>{const m=build(x,sim.land[i],surf[i],ink);s.scene.add(m);return m}),own=new Map();
  // One die on its own: dimmed when it doesn't count, lit up on a 20 or a 1.
  const solo=i=>{if(!own.has(i)){const b=surface(sk,shine,{d:dice[i].d,look:LOOK[dice[i].d],own:true}),n=inks(sk,shine);b.transparent=n.transparent=true;models[i].children[0].material=b;models[i].children[1].material=n;own.set(i,[b,n])}return own.get(i)};
  dice.forEach((x,i)=>{if(x.out||x.d===20&&(x.v===20||x.v===1))solo(i)});
  const spots=dice.map((x,i)=>({x:sim.land[i].p.x,z:sim.land[i].p.z,r:R(x),t:Math.max(raw(still[i]),end-.9)}));
  if(L.trail)junk.push(((t)=>({at:(r,px,sm)=>t.at(sm,smooth((end+.1-r)/.4)),clean:t.clean}))(FX.trails(s.scene,sim.path,dice.map(R),L.trail)));
  if(L.land)junk.push(FX.landing(s.scene,L.land,sk,spots,dice.length>4?.8:1));
  if(roll){const hits=[];for(const[t,v]of bumps){if(v<.2||hits.length>7)continue;let best=null;const sm=lerp(warp,t,0,1);sim.path.forEach(P=>{const p=P[Math.min(P.length-1,Math.round(sm*60))];if(!best||p[1]<best[1])best=p});if(!hits.some(h=>Math.abs(h.z-t)<.08))hits.push(new THREE.Vector4(best[0],best[2],t,Math.min(1,v*1.3)))}
    junk.push(FX.secret(s.scene,roll,{box,hits,land:sim.land.map(l=>l.p),end,intro}))}
  const q=new THREE.Quaternion(),q2=new THREE.Quaternion(),mid=sim.land.reduce((a,l)=>a.add(l.p),V(0,0,0)).divideScalar(dice.length),all=()=>[ink,...surf,...[...own.values()].flat()];
  const at=t=>{const sm=Math.max(0,Math.min(simEnd,lerp(warp,Math.min(t,end),0,1))),px=s.r.domElement.height/2/Math.tan(16*Math.PI/180);Time.value=t+3;
    models.forEach((m,i)=>{const P=sim.path[i],Ld=sim.land[i],x=dice[i],f=Math.min(P.length-1,sm*60),a=P[f|0],b=P[Math.min(P.length-1,(f|0)+1)],u=f-(f|0);m.position.set(a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u,a[2]+(b[2]-a[2])*u);q.set(a[3],a[4],a[5],a[6]);q2.set(b[3],b[4],b[5],b[6]);m.quaternion.copy(q.slerp(q2,u));m.scale.setScalar(1);
      // The last touch of settling, so every die ends perfectly flat.
      const e=smooth((sm-P.length/60+.3)/.3);if(e>0||t>=end){m.quaternion.slerp(Ld.q,t>=end?1:e);m.position.lerp(Ld.p,t>=end?1:e)}
      const w=Math.min(1,Math.max(0,(t-end)/.3));if(x.out){m.scale.setScalar(1-.28*w);for(const k of solo(i))k.opacity=1-.6*w}
      else if(x.d===20&&(x.v===20||x.v===1)&&w>0){const z=Math.sin(Math.min(1,(t-end)/.5)*Math.PI),k=solo(i)[0];m.scale.setScalar(1+.16*z);k.emissive.set(x.v===20?"#ffb01f":"#ff2a1a");k.emissiveIntensity=(L.fx==="plain"?.22:.05)*w;solo(i)[1].userData.U.uG.value=L.ink[3]+.5*w*(1.3-z*.3);if(!roll)k.userData.U.uGl.value=1+.9*w}
      if(roll){m.visible=roll==="glass"||t>=intro-.02;if(roll!=="glass")m.scale.multiplyScalar(smooth((t-intro+.02)/.16)*.999+.001);else if(t<intro){const k=1-t/intro;m.quaternion.multiply(q2.setFromAxisAngle(V(.3,1,.2).normalize(),k*k*5));m.position.y+=k*k*2.4;m.scale.setScalar(1+k*.25)}}
      m.children[0].castShadow=!(roll==="glass"&&t<intro-.05)});
    if(roll){const sh=roll==="glass"?Math.pow(Math.max(0,1-t/intro),1.35)*3.1:0,wr=roll==="glass"?smooth((t-intro+.25)/.35):smooth((t-end+.5)/.75)*.999+.001,lit=1+1.1*Math.exp(-Math.pow((t-end-.12)*3.2,2)),pre=roll==="glass"?1:.0;for(const m of all()){const U=m.userData.U;if(U.uSh){U.uSh.value=sh;U.uGl.value=lit*(roll==="glass"&&t<intro?1.5:1);if(roll==="forge")U.uHot.value=1-smooth((t-intro)/(end-intro-.25))}else U.uV.value=roll==="glass"?wr:wr}
      const inn=smooth(t/intro),z=smooth((t-warp[2][0]+.15)/.5)*(1-smooth((t-end-.25)/.7)),k=1.16-.16*inn-.08*z;s.cam.position.copy(base).multiplyScalar(k);s.cam.position.x+=(1-smooth(t/(end*.8)))*base.y*(roll==="storm"?-.16:.2)+mid.x*.35*z;s.cam.position.z+=(1-inn)*base.y*.3+mid.z*.35*z;s.cam.lookAt(mid.x*.35*z,0,mid.z*.35*z);s.dark.style.opacity=.78*smooth(t/.4)}
    for(const j of junk)j.at(t,px,sm);s.r.render(s.scene,s.cam)};
  const clean=()=>{for(const j of junk)j.clean();for(const m of models){s.scene.remove(m);m.children[1].geometry.dispose()}for(const m of surf)release(m);ink.dispose();for(const[a,b]of own.values()){a.dispose();b.dispose()}s.dark.style.opacity=0;s.floor.material.opacity=.5;s.cam.position.copy(base);s.cam.lookAt(0,0,0)};
  if(roll==="storm")s.floor.material.opacity=.22;
  // Sounds in order of time.
  const cues=bumps.map(([t,v,d])=>[t,()=>SND.knock(v,d,L.knock)]);if(L.land)cues.push([Math.max(...spots.map(p=>p.t))+.02,()=>SND.landing(L.land),1]);if(roll)cues.push([.02,()=>SND.secret(roll,"start")],[intro-.06,()=>SND.secret(roll,"mid")],[end-.02,()=>SND.secret(roll,"end"),1]);cues.sort((a,b)=>a[0]-b[0]);
  return{at,clean,end,cues,sim,size(){fit(dice.length);base.copy(s.cam.position)}}}

function read(list){const dice=[];for(const x of list||[]){if(!x||x.old)continue;const v=+(x.raw??x.v),d=+x.d,out=x.kept===false;if(d===100){const t=v%100;dice.push({d:100,v:Math.floor(t/10),out},{d:10,v:t%10,out})}else if(LOOK[d]&&v>=1&&v<=d)dice.push({d,v,out})}dice.length=Math.min(dice.length,MAX);return dice}
let busy=null,turn=0,ease1=1;
/** Throws the dice from a roll and resolves once they've landed. The dice stay a moment, then fade. Never throws an error.
 *  skin and shine (0-1): how the dice look. Without them the player's own set is used (localStorage "dice-skin"). */
export async function throwDice(list,{hold=1500,skin,shine}={}){
  try{if(!on3d()||matchMedia("(prefers-reduced-motion: reduce)").matches||document.hidden)return false;
    const dice=read(list);if(!dice.length)return false;const[sk,sh]=chosen(skin,shine),mine=++turn;
    busy?.();const s=stage();if(!s.el.isConnected)document.body.append(s.el);const host=document.fullscreenElement;if(host&&!host.contains(s.el))host.append(s.el);SND.wake();await font();if(mine!==turn)return false;
    const p=plan(s,dice,sk,sh);if(sk.rarity==="legendary"||sk.rarity==="secret")hold=Math.max(hold,1700);
    // Get the shaders ready first, so the throw starts without a stutter.
    let gone=false;const early=()=>{gone=true;p.clean();if(busy===early)busy=null};busy=early;p.at(0);s.r.clear();await Promise.race([s.r.compileAsync(s.scene,s.cam).catch(()=>{}),new Promise(r=>setTimeout(r,900))]);if(gone||mine!==turn){if(!gone)early();return false}
    SND.open();s.el.style.display="block";s.el.style.pointerEvents="auto";void s.el.offsetWidth;s.el.style.opacity="1";
    return await new Promise(done=>{const end=p.end;let t0=0,raf=0,landed=false,over=false,next=0,skip=false;
      const clean=()=>{if(over)return;over=true;cancelAnimationFrame(raf);removeEventListener("resize",p.size);document.removeEventListener("keydown",esc);s.el.onclick=null;p.clean();if(busy===clean){busy=null;s.el.style.display="none";SND.hush();s.r.renderLists.dispose();try{s.r.render(s.scene,s.cam)}catch{}}if(!landed){landed=true;done(true)}};
      const fade=()=>{s.el.style.opacity="0";setTimeout(clean,360)},esc=e=>{if(e.key==="Escape")clean()};busy=clean;addEventListener("resize",p.size);document.addEventListener("keydown",esc);s.el.onclick=()=>{landed?clean():skip=true};
      let before=0,slow=0;const frame=now=>{if(over)return;try{if(!t0)t0=now;
        // A slow device gets a softer picture instead of a jerky one.
        const gap=now-before;before=now;if(gap<200)slow=slow*.9+(gap>38?1:0)*.1;if(slow>.75&&ease1>.55){ease1*=.78;slow=0;p.size()}let t=(now-t0)/1000;if(skip&&t<end){t0=now-end*1000;t=end}while(next<p.cues.length&&p.cues[next][0]<=t){const c=p.cues[next++];if(!skip||c[2])c[1]()}
        p.at(t);if(t>=end+.12&&!landed){landed=true;s.el.style.pointerEvents="none";done(true)}if(t>=end+hold/1000)return fade();raf=requestAnimationFrame(frame)}catch(e){console.warn("3D dice",e);clean()}};
      raf=requestAnimationFrame(frame);
      // A page in the background gets no frames, so don't leave the roll hanging.
      setTimeout(()=>{if(!landed)clean()},(end+2.5)*1000)})}
  catch(e){console.warn("3D dice",e);try{busy?.()}catch{}return false}}
// For tests: how often a throw settles cleanly, and whether the face that's up shows the number rolled.
export function check(list,box={x:7,z:4.5},from=""){const dice=list.map(([d,v])=>({d,v})),t=performance.now(),s=simulate(dice,box,from);return{bad:s.bad,ms:performance.now()-t,secs:Math.max(...s.path.map(p=>p.length))/60}}
// For tests: one throw, drawn at any moment without waiting for it.
export async function rehearse(list,{skin,shine}={}){const s=stage();document.body.append(s.el);await font();const[sk,sh]=chosen(skin,shine),p=plan(s,read(list),sk,sh);p.at(0);await s.r.compileAsync(s.scene,s.cam);s.el.style.transition="none";s.el.style.display="block";s.el.style.opacity="1";return{end:p.end,cues:p.cues.map(c=>c[0]),at:t=>{s.el.style.opacity="1";p.at(t);const i=s.r.info;return{calls:i.render.calls,geometries:i.memory.geometries,textures:i.memory.textures,programs:i.programs.length}},stop(){p.clean();s.el.style.display="none";s.el.style.transition="opacity .35s"}}}

// ---- Pictures of single dice, for cards and the skin page ---------------
let B=null;const MAXPX=768;
function booth(){if(B)return B;const r=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:"high-performance"});r.setPixelRatio(1);r.setSize(MAXPX,MAXPX,false);r.toneMapping=THREE.ACESFilmicToneMapping;r.toneMappingExposure=1;r.setScissorTest(true);const scene=new THREE.Scene(),pm=new THREE.PMREMGenerator(r);scene.environment=room(pm);pm.dispose();
  const cam=new THREE.PerspectiveCamera(24,1,.1,30);cam.position.set(0,0,5.5);const key=new THREE.DirectionalLight("#fff1d8",2.5),rim=new THREE.DirectionalLight("#a9c8ff",1.6);key.position.set(-5,5.5,2.6);rim.position.set(4,1.5,-2);scene.add(key,rim,new THREE.HemisphereLight("#dfeaff","#2b1a10",.7));
  r.domElement.addEventListener("webglcontextlost",e=>{e.preventDefault();B=null},{once:true});return B={r,scene,cam}}
// The side with the highest number faces the viewer, turned a little so two more sides show.
function pose(d){const s=shape(d),f=s.key===4?s.faces[0]:s.faces.reduce((a,b)=>b.n.z+b.n.y*.2>a.n.z+a.n.y*.2?b:a);
  if(s.key===4){const q=new THREE.Quaternion().setFromUnitVectors(f.n,V(0,-1,0));return{f,q:new THREE.Quaternion().setFromEuler(new THREE.Euler(.32,.45,0)).multiply(q)}}
  const n=V(-.2,s.key===6?-.42:.2,1).normalize(),y=V(0,1,0).addScaledVector(n,-n.y).normalize(),to=new THREE.Matrix4().makeBasis(y.clone().cross(n),y,n),fr=new THREE.Matrix4().makeBasis(f.up.clone().cross(f.n),f.up,f.n);return{f,q:new THREE.Quaternion().setFromRotationMatrix(to.multiply(fr.invert()))}}
const seeded=()=>{let s=7;return()=>(s=s*16807%2147483647)/2147483647};
function model(sk,shine,d){d=LOOK[d]?d:20;const p=pose(d),body=surface(sk,shine,{d,look:LOOK[d]}),ink=inks(sk,shine),g=build({d,v:d===100?9:d===10?9:d},p,body,ink,seeded()),k=(d===6?.98:d===4?.95:1.02)/LOOK[d][1],box=new THREE.Group();g.quaternion.copy(p.q);g.scale.setScalar(k);if(d===4)g.position.y=-.12;box.add(g);return{box,d,free(){B?.scene.remove(box);release(body);ink.dispose();g.children[1].geometry.dispose()}}}
function shoot(b,m,px){b.r.setViewport(0,0,px,px);b.r.setScissor(0,0,px,px);b.scene.add(m.box);b.r.render(b.scene,b.cam);b.scene.remove(m.box)}
const paste=(c,px)=>{const g=c.getContext("2d");if(!g)return;g.clearRect(0,0,c.width,c.height);g.imageSmoothingQuality="high";g.drawImage(B.r.domElement,0,MAXPX-px,px,px,0,0,c.width,c.height)};
const ready=async(b,m)=>{b.scene.add(m.box);const wait=b.r.compileAsync(m.box,b.cam,b.scene).catch(()=>{});b.scene.remove(m.box);await Promise.race([wait,new Promise(r=>setTimeout(r,2500))])};

const shots=new Map();let queue=Promise.resolve();
/** One picture of a die with nothing behind it. Kept, so asking again is free: copy it with drawImage if it's shown twice.
 *  still({skin,shine,d,size}) or still(skin,{shine,d,size}). Gives null if the browser can't draw it. */
export function still(a,b){const o=typeof a==="string"?{...b,skin:a}:{...a},d=LOOK[o.d]?+o.d:20,size=Math.round(Math.min(MAXPX,Math.max(32,+o.size||256))),[sk,raw]=chosen(o.skin||"standard",o.shine??1),shine=Math.round(raw*20)/20,key=[sk.id,shine,d,size].join("|");
  if(shots.has(key)){const p=shots.get(key);shots.delete(key);shots.set(key,p);return p}
  const p=queue.then(async()=>{let m=null;try{await font();const b=booth();m=model(sk,shine,d);await ready(b,m);if(B!==b)return null;const was=Time.value;Time.value=3.7;const px=Math.min(MAXPX,size*2);shoot(b,m,px);Time.value=was;const c=document.createElement("canvas");c.width=c.height=size;paste(c,px);return c}catch(e){console.warn("Dice picture",e);return null}finally{try{m?.free()}catch{}}});
  queue=p.then(()=>new Promise(r=>setTimeout(r,4)));shots.set(key,p);p.then(c=>{if(!c)shots.delete(key)});if(shots.size>160)shots.delete(shots.keys().next().value);return p}

const live=new Set();let loop=0,last=0,turnAt=0,eye=null;
function tick(now){loop=0;const on=[...live].filter(v=>v.seen&&v.m&&v.c.isConnected);if(!on.length){if([...live].some(v=>v.seen&&v.m))loop=requestAnimationFrame(tick);return}loop=requestAnimationFrame(tick);if(document.hidden||busy&&S?.el.style.display==="block"||now-last<(on.length>6?32:15))return;last=now;
  // At most 12 a frame, taking turns, so a page full of dice stays smooth.
  const n=Math.min(12,on.length),b=B;if(!b){for(const v of on)v.m=null;return}Time.value=now/1000%2000;for(let i=0;i<n;i++){const v=on[(turnAt+i)%on.length];if(!v.spin&&v.drawn&&!v.moving)continue;v.paint(now)}turnAt=(turnAt+n)%on.length}
const poke=()=>{if(!loop)loop=requestAnimationFrame(tick)};
/** Draws one slowly turning die into a canvas until the returned function is called. Off-screen ones rest. */
export function preview(canvas,{skin,shine,d=20,spin=true}={}){const[sk,sh]=chosen(skin,shine),calm=matchMedia("(prefers-reduced-motion: reduce)").matches;let dead=false;const t0=performance.now();
  const v={c:canvas,seen:false,m:null,spin:spin&&!calm,drawn:false,paint(now){try{const css=canvas.clientWidth||canvas.width||160,px=Math.round(Math.min(MAXPX,Math.max(48,css*Math.min(2,devicePixelRatio||1))));if(canvas.width!==px||canvas.height!==px)canvas.width=canvas.height=px;const t=(now-t0)/1000;v.m.box.rotation.set(v.spin?Math.sin(t*.5)*.14:0,v.spin?t*.55:0,0);const big=px<260?px*2:px;shoot(B,v.m,big);paste(canvas,big);v.drawn=true}catch(e){console.warn("Dice preview",e);stop()}}};
  const stop=()=>{if(dead)return;dead=true;live.delete(v);eye?.unobserve(canvas);try{v.m?.free()}catch{}v.m=null};
  live.add(v);canvas.__dice=v;if(typeof IntersectionObserver==="function"){eye??=new IntersectionObserver(L=>{for(const e of L){const x=e.target.__dice;if(x){x.seen=e.isIntersecting;if(x.seen)x.load?.()}}poke()},{rootMargin:"80px"});eye.observe(canvas)}else{v.seen=true;setTimeout(()=>v.load())}
  let begun=false;v.load=async()=>{if(begun||dead)return;begun=true;try{await font();const b=booth(),m=model(sk,sh,d);await ready(b,m);if(dead||B!==b){m.free();return}v.m=m;v.paint(performance.now());poke()}catch(e){console.warn("Dice preview",e);stop()}};
  return stop}
