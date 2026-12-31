import {THREE,Sculpt,glow,shapeOf,rng} from "./kit.js";
const PI=Math.PI;
function face(k,{y=1.72,skin,r=.155,z=0,brow="#2a1c18",wink=false,eye="#1b1420",white=false,stern=false,smile=false,tilt=0}){
  k.push([0,y,z],[0,0,tilt]);
  // point on the face surface, so features follow the skin instead of floating
  const on=(x,y,up=.002)=>[x,y,r*.98*Math.sqrt(Math.max(.05,1-(x/(r*.93))**2-(y/(r*1.12))**2))+up];
  k.ball([0,0,0],r,skin,[.93,1.12,.98]);k.limb([0,-.11,.03],[0,-.13,.045],.085,.07,skin);
  k.add(new THREE.ConeGeometry(.024,.075,8),skin,[0,-.012,r*.955],[-.35,0,0],1,{noInk:true});
  for(const s of[-1,1]){
    k.ball([s*.148,-.01,-.005],.036,skin,[.5,1,.8]);
    if(wink&&s===-1){k.tube([on(-.085,.026),on(-.056,.037),on(-.028,.024)],.0065,eye,10,{noInk:true})}
    else{k.ball([s*.056,.028,.135],.026,"#fbf7ef",[1.05,.72,.5],[0,0,0],{noInk:true});if(!white)k.ball([s*.053,.026,.146],.0145,eye,[1,1.05,.6],[0,0,0],{noInk:true})}
    k.tube([on(s*.03,stern?.062:.076),on(s*.06,.083),on(s*.093,stern?.085:.07)],.0085,brow,8,{noInk:true});
  }
  if(smile){k.tube([on(-.05,-.064,-.004),on(-.017,-.084,-.004),on(.02,-.084,-.004),on(.056,-.058,-.004)],.0135,"#4a1f1a",12,{noInk:true});k.tube([on(-.043,-.063,.004),on(-.015,-.08,.004),on(.018,-.08,.004),on(.049,-.058,.004)],.0082,"#fdfaf4",12,{noInk:true})}
  else k.tube([on(-.038,-.077),on(0,-.074),on(.038,-.079)],.006,"#5b2f2a",8,{noInk:true});
  k.pop();
}
function hand(k,p,skin,rot=[0,0,0],spread=.5,s=1){
  k.push(p,rot,s);k.ball([0,.03,0],.047,skin,[.95,1.1,.55]);
  for(let i=0;i<4;i++){const a=(i-1.5)*.26*spread;k.limb([Math.sin(a)*.05+(i-1.5)*.017,.06,0],[Math.sin(a)*.14+(i-1.5)*.02,.075+Math.cos(a)*.085,.012],.0135,.0105,skin,8)}
  k.limb([.034,.015,.01],[.082,.062,.03],.0155,.011,skin,8);k.pop();
}
function boot(k,p,rot,c,cuff,s=1){k.push(p,rot,s);k.limb([0,.05,0],[0,.36,0],.078,.092,c);k.limb([0,.035,-.005],[0,.03,.13],.07,.058,c);k.box([0,-.032,.06],[.13,.03,.29],"#241310");k.cyl([0,.37,0],.105,.115,.11,cuff);k.pop()}

function callum(){
  const root=new THREE.Group(),k=new Sculpt(),skin="#c98253",shirt="#e3cba5",vest="#6b452b",br="#6d3f16",green="#1d6b2f",gd="#154e24",red="#7e2415";
  // legs: one planted, one kicked back
  k.limb([.09,.98,0],[.13,.55,.05],.125,.095,br);k.limb([.13,.55,.05],[.12,.3,0],.092,.075,br);boot(k,[.12,.03,0],[0,.25,0],"#5f2413","#742f18");
  k.limb([-.09,.98,0],[-.2,.62,.2],.125,.095,br);k.limb([-.2,.62,.2],[-.24,.44,-.1],.092,.078,br);boot(k,[-.265,.27,-.4],[1.15,.1,.05],"#5f2413","#742f18");
  for(const s of[-1,1])k.add(new THREE.ConeGeometry(.016,.09,8),"#cfd2e6",[.12+s*.045,.5,.085],[.1,0,0]);k.ring([.125,.455,.012],.092,.012,"#2b1a16",[PI/2,0,0]);
  // torso
  k.cloth([[.17,.98],[.172,1.06],[.16,1.15],[.185,1.32],[.19,1.42],[.13,1.52],[.07,1.56]],vest,{s:[1,1,.72]});
  k.cloth([[.09,1.5],[.085,1.57],[.095,1.63]],shirt,{s:[1,1,.85]});
  k.ring([0,1.03,0],.172,.028,red,[PI/2,0,0],{s:[1,.75,1.2]});k.box([.03,1.03,.135],[.07,.055,.02],"#b9b4b8");
  k.cloth([[.176,1.03],[.23,.82],[.27,.55]],"#cfc0aa",{folds:7,depth:.07,s:[1,1,.8],arc:PI*1.05,start:-PI*.72});
  // bandolier
  k.tube([[-.17,1.47,.05],[-.09,1.4,.15],[.02,1.26,.165],[.12,1.13,.135],[.16,1.06,.06]],.026,red,30);
  k.box([.0,1.265,.188],[.075,.085,.045],"#4b2f27",[0,.05,-.5]);k.box([.075,1.175,.178],[.06,.08,.045],"#4b2f27",[0,.2,-.5]);
  k.cyl([-.085,1.365,.187],.01,.01,.05,"#e9e2dc",[0,0,0],8);k.ball([-.085,1.325,.19],.028,"#e3122f");
  k.ball([-.19,.94,.05],.065,"#3b241d",[.8,1.2,.7]);
  // right arm tips the hat, left arm waves
  k.limb([-.18,1.44,0],[-.45,1.5,.04],.075,.085,shirt);k.limb([-.45,1.5,.04],[-.41,1.7,.08],.088,.07,shirt);k.cyl([-.4,1.72,.085],.072,.07,.05,"#cdb18a",[0,0,-.18]);
  k.limb([-.4,1.73,.085],[-.31,1.86,.12],.04,.036,skin);k.limb([-.37,1.79,.1],[-.3,1.87,.12],.05,.048,green);hand(k,[-.29,1.875,.12],skin,[.1,0,-1.1],.7);
  k.limb([.18,1.44,0],[.38,1.28,.08],.075,.085,shirt);k.limb([.38,1.28,.08],[.5,1.38,.18],.086,.066,shirt);k.cyl([.505,1.385,.184],.07,.067,.05,"#cdb18a",[.5,0,-.7]);
  k.limb([.51,1.39,.19],[.57,1.5,.24],.04,.036,skin);k.limb([.545,1.455,.22],[.575,1.51,.245],.05,.048,green);hand(k,[.578,1.515,.247],skin,[.1,-.2,-.25],1.3);
  // head
  k.push([-0.1091,0.0138,0],[0,0,-.07]);face(k,{skin,wink:true,eye:"#7a3d1a",brow:"#8a5320",smile:true,y:1.74});
  const hair="#dd9a43";k.ball([0,1.78,-.035],.165,hair,[1,1.02,1]);
  for(let i=0;i<9;i++){const a=-1.05+i*.262;k.add(new THREE.ConeGeometry(.036,.115,6),i%2?"#c98432":hair,[Math.sin(a)*.156,1.845-Math.abs(a)*.05,Math.cos(a)*.138],[PI-.35*Math.cos(a),0,.35*Math.sin(a)+(i%2?.3:-.2)],1,{noInk:true})}
  for(const s of[-1,1])for(let i=0;i<3;i++)k.add(new THREE.ConeGeometry(.036,.12,6),hair,[s*.15,1.72-i*.03,-.03-i*.045],[PI,0,s*.4],1,{noInk:true});
  // hat
  k.push([0,1.875,-.02],[-.14,0,.13]);const brim=new THREE.CylinderGeometry(.33,.33,.02,40,3),P=brim.attributes.position;for(let i=0;i<P.count;i++){const x=P.getX(i),z=P.getZ(i),d=Math.hypot(x,z)/.33;P.setY(i,P.getY(i)+d*d*(.075*Math.cos(Math.atan2(z,x)*2+.6)))}brim.computeVertexNormals();
  k.add(brim,green);k.cloth([[.168,0],[.172,.06],[.155,.13],[.09,.158],[.001,.142]],green,{s:[1,1,.95]});k.ring([0,.035,0],.17,.016,gd,[PI/2,0,0]);
  const f=shapeOf([[0,0],[.045,.05],[.08,.1],[.066,.13],[.1,.18],[.075,.21],[.09,.27],[.05,.3],[.035,.37],[0,.41],[-.03,.35],[-.06,.3],[-.05,.25],[-.085,.21],[-.055,.16],[-.07,.1],[-.03,.05]]);
  k.plate(f,.008,"#efe2d8",[.17,.03,.03],[0,.3,-.25],1,.004);k.tube([[.17,.03,.045],[.21,.2,.05],[.255,.36,.04]],.011,"#4f8b45",16);k.pop();
  k.pop();
  k.tube([[-.07,1.585,.09],[0,1.555,.13],[.08,1.575,.1]],.007,"#93361f",16);k.tube([[.0,1.555,.13],[.0,1.5,.16]],.008,"#d9dbe2",6);
  root.add(k.build());
  // floating flute and chess queen
  const fl=new Sculpt();fl.cyl([0,0,0],.022,.026,.56,"#26262e");for(const y of[-.2,-.04,.13])fl.cyl([0,y,0],.034,.034,.025,"#3a3b46");fl.cyl([0,-.3,0],.05,.027,.08,"#26262e");const flute=fl.build();root.add(flute);
  const q=new Sculpt();q.cloth([[.001,0],[.075,0],[.075,.03],[.05,.05],[.03,.12],[.028,.2],[.05,.225],[.03,.24],[.048,.3],[.035,.31],[.001,.32]],"#23252f");q.ball([0,.335,0],.018,"#8fb2d8");const queen=q.build();root.add(queen);
  // the red presence: a hooded wisp
  const sp=new THREE.Group(),wisp=(col,base,pow,add)=>new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:add?THREE.AdditiveBlending:THREE.NormalBlending,uniforms:{c:{value:new THREE.Color(col)}},vertexShader:"varying vec3 n;varying vec3 e;varying float h;void main(){h=position.y;n=normalize(normalMatrix*normal);vec4 m=modelViewMatrix*vec4(position,1.);e=normalize(-m.xyz);gl_Position=projectionMatrix*m;}",fragmentShader:`uniform vec3 c;varying vec3 n;varying vec3 e;varying float h;void main(){float f=pow(1.-abs(dot(normalize(n),e)),${pow.toFixed(1)});float t=smoothstep(-1.,-.1,h);gl_FragColor=vec4(c*(.55+f*.9),(${base.toFixed(2)}+f*.75)*t);}`});
  const mat=wisp("#ff2a36",.02,2.2,true),core=wisp("#a30b1c",.38,1.4,false);
  const hood=new THREE.Mesh(new THREE.LatheGeometry([[.001,.5],[.1,.47],[.15,.36],[.13,.25],[.2,.16],[.24,-.05],[.19,-.35],[.09,-.72],[.01,-1]].map(a=>new THREE.Vector2(...a)),40),core);
  const veil=new THREE.Mesh(hood.geometry,mat);veil.scale.setScalar(1.18);sp.add(hood,veil);
  const rib=[];for(let i=0;i<6;i++){const m=new THREE.Mesh(new THREE.BufferGeometry(),glow(i%2?"#ff3a3a":"#d40a22",.6));m.userData.i=i;rib.push(m);sp.add(m)}
  sp.position.set(.5,1.72,-.36);sp.rotation.z=-.42;sp.scale.setScalar(.72);root.add(sp);const base=hood.geometry.attributes.position.array.slice();
  root.userData.update=t=>{
    flute.position.set(-.78,.92+Math.sin(t*1.1)*.05,.1);flute.rotation.set(.2,t*.4,.35);queen.position.set(-.55,.38+Math.sin(t*1.3+2)*.05,.3);queen.rotation.set(.2,t*.6,-.3);
    const a=hood.geometry.attributes.position;for(let i=0;i<a.count;i++){const y=base[i*3+1],k=Math.max(0,.4-y)*.13;a.array[i*3]=base[i*3]+Math.sin(y*5+t*2)*k;a.array[i*3+2]=base[i*3+2]+Math.cos(y*4+t*1.6)*k}a.needsUpdate=true;
    for(const m of rib){const i=m.userData.i,p=[];for(let j=0;j<7;j++){const u=j/6;p.push(new THREE.Vector3(Math.sin(i*1.05)*.13+Math.sin(t*1.4+u*4+i)*.14*u+(i-2.5)*.06*u,.3-u*(1.1+i*.06),Math.cos(i*1.05)*.13+Math.cos(t*1.1+u*3+i)*.1*u))}m.geometry.dispose();m.geometry=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p),18,.01,5)}
    sp.position.y=1.72+Math.sin(t*.9)*.06;
  };
  return root;
}

function gariel(){
  const root=new THREE.Group(),k=new Sculpt(),skin="#8a5735",robe="#8f8b9b",rd="#6f6b7e",dark="#3b3b44",hair="#221f21",gold="#f2a312";
  for(const s of[-1,1])boot(k,[s*.11,.03,.04],[0,s*.15,0],"#6d3a22","#4a2119",.85);
  k.cloth([[.36,.13],[.33,.4],[.27,.75],[.2,1.02]],robe,{folds:9,depth:.09,s:[1,1,.78]});
  k.cloth([[.375,.16],[.34,.45],[.285,.72],[.205,1.0]],dark,{folds:9,depth:.09,s:[1.035,1,.81],arc:.75,start:.55});
  k.cloth([[.222,.985],[.232,1.08],[.22,1.18]],rd,{folds:26,depth:.03,s:[1,1,.8]});
  k.cloth([[.19,1.15],[.215,1.32],[.225,1.44],[.14,1.55],[.075,1.6]],dark,{s:[1,1,.72]});
  for(const s of[-1,1]){k.tube([[s*.06,1.6,.05],[s*.115,1.5,.15],[s*.115,1.34,.168],[s*.1,1.16,.165]],.034,robe,24);
    // broad pointed mantle
    k.plate(shapeOf([[0,0],[.16,.075],[.33,.02],[.35,-.06],[.2,-.14],[.03,-.17]]),.26,robe,s>0?[.09,1.53,-.13]:[-.09,1.53,.13],s>0?[0,0,-.12]:[0,PI,.12*-1],1,.02)}
  k.tube([[-.05,1.57,.1],[.02,1.46,.165],[.07,1.36,.165]],.016,"#2d2d36",16);
  // cape
  k.cloth([[.5,.32],[.4,.7],[.3,1.2],[.2,1.52]],"#4d4961",{folds:8,depth:.09,s:[1,1,.75],arc:PI*.8,start:PI*.62});
  // arms
  k.limb([-.2,1.44,.02],[-.4,1.2,.12],.085,.115,dark);k.cloth([[.075,0],[.12,-.1],[.16,-.24]],dark,{p:[-.4,1.23,.12],r:[-.7,0,-.5]});k.limb([-.4,1.2,.12],[-.52,1.33,.32],.05,.036,skin);hand(k,[-.525,1.335,.325],skin,[.25,.3,.3],1.3);
  k.limb([.2,1.46,.02],[.5,1.52,.05],.09,.12,dark);k.cloth([[.06,.02],[.12,-.12],[.18,-.27]],dark,{p:[.47,1.6,.07],r:[.2,0,.7]});k.limb([.5,1.54,.05],[.46,1.82,.14],.05,.036,skin);hand(k,[.455,1.83,.142],skin,[.9,0,1.35],1.1);
  // chain
  const curve=new THREE.CatmullRomCurve3([[-.15,1.55,.1],[-.13,1.42,.2],[-.02,1.345,.225],[.12,1.385,.215],[.24,1.46,.17],[.31,1.53,.06]].map(a=>new THREE.Vector3(...a)));
  for(let i=0;i<=17;i++){const p=curve.getPointAt(i/17),t=curve.getTangentAt(i/17);k.add(new THREE.TorusGeometry(.021,.0065,6,14),gold,p,new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1,0,0),t).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),i%2?PI/2:0)),[1.35,1,1],{noInk:true})}k.ball([.12,1.38,.23],.022,gold);
  face(k,{skin,y:1.79,white:true,stern:true,brow:"#1a1412"});
  k.ball([0,1.83,-.03],.168,hair,[1,.98,1]);for(let i=0;i<9;i++){const x=(i-4)*.034;k.tube([[x,1.885,.125-Math.abs(x)*.35],[x*.9,1.975,.05],[x*.55,1.985,-.07],[x*.2,1.95,-.14]],.022,i%2?"#2d292a":hair,14)}
  k.ball([0,1.98,-.15],.045,hair);k.cyl([0,2.0,-.165],.034,.03,.035,"#a4501f",[-.6,0,0]);for(let i=0;i<7;i++)k.add(new THREE.ConeGeometry(.02,.13,6),hair,[Math.sin(i*.9)*.03,2.07,-.21+Math.cos(i*.9)*.025],[-.6+Math.cos(i*.9)*.5,0,-Math.sin(i*.9)*.6]);
  root.add(k.build());
  // halo of thorns
  const h=new Sculpt();h.ring([0,0,0],.4,.021,"#38343a");for(let i=0;i<15;i++){const a=i/15*PI*2+.13*(i%3),o=i%4?1:-1;h.add(new THREE.ConeGeometry(.024,.085,5),"#38343a",[Math.cos(a)*(.4+o*.045),Math.sin(a)*(.4+o*.045),0],[0,0,a-PI/2*o+(i%2?.4:-.4)])}
  const halo=h.build();halo.position.set(0,1.86,-.3);root.add(halo);
  // sun bear
  const b=new Sculpt(),fur="#1f1c1e";b.push([-.62,0,.12],[0,.35,0],.92);
  b.ball([0,.5,-.2],.3,fur,[.88,.88,1.35]);b.ball([0,.56,.1],.25,fur,[1,1.05,.9]);b.ball([0,.83,.3],.2,fur,[1.05,.95,1]);
  for(const s of[-1,1]){b.limb([s*.15,.45,.16],[s*.16,.09,.23],.105,.085,fur);b.ball([s*.16,.05,.27],.088,fur,[1,.6,1.25]);b.limb([s*.16,.4,-.45],[s*.17,.09,-.43],.13,.09,fur);b.ball([s*.17,.05,-.39],.088,fur,[1,.6,1.25]);b.ball([s*.17,.97,.24],.055,fur,[1,1,.6]);b.ball([s*.09,.875,.475],.0115,"#efe7dc",[1,1,.6],[0,0,0],{noInk:true});for(let i=-1;i<2;i++)b.add(new THREE.ConeGeometry(.011,.045,6),"#d9d2ca",[s*.16+i*.034,.035,.37],[PI/2,0,0],1,{noInk:true})}
  b.ball([0,.79,.45],.105,"#b87955",[1.05,.9,.95]);b.ball([0,.835,.545],.036,"#141113",[1.2,.8,.7]);b.tube([[-.055,.755,.53],[0,.768,.552],[.055,.755,.53]],.006,"#3a211b",8,{noInk:true});
  b.tube([[-.16,.68,.27],[-.11,.55,.345],[0,.47,.36],[.11,.55,.345],[.16,.68,.27]],.036,"#f0a53a",24);b.pop();const bear=b.build();root.add(bear);
  // lightning drawn down from the raised hand
  const boltMat=new THREE.MeshBasicMaterial({color:"#fff3b8"}),aura=glow("#ffc93a",.4),bolt=new THREE.Mesh(new THREE.BufferGeometry(),boltMat),au=new THREE.Mesh(new THREE.BufferGeometry(),aura);root.add(bolt,au);let last=-1;
  root.userData.update=t=>{halo.rotation.z=t*.12;bear.children.forEach(c=>c.position.y=Math.sin(t*1.4)*.006);const f=Math.floor(t*9);if(f!==last){last=f;const r=rng(f*97+13),p=[];for(let i=0;i<13;i++){const u=i/12;p.push(new THREE.Vector3(.44+Math.sin(u*5)*.06+(r()-.5)*.13*(u>0?1:0),1.9-u*1.55,.24+u*.16+(r()-.5)*.07))}const c=new THREE.CatmullRomCurve3(p,false,"catmullrom",.02);for(const[m,R]of[[bolt,.011],[au,.04]]){m.geometry.dispose();m.geometry=new THREE.TubeGeometry(c,60,R,5)}}};
  return root;
}

function ivan(){
  const root=new THREE.Group(),k=new Sculpt(),skin="#e7bb8e",coat="#7a3a16",maroon="#54161a",fur="#cbb8a6",trim="#ded2c6",pant="#5b4d43",wrap="#a9a5a2",band="#56302a",r=rng(7);
  const fluff=(p,R,n,axis="y",rad=.05)=>{for(let i=0;i<n;i++){const a=i/n*PI*2,c=[Math.cos(a)*R,(r()-.5)*.03,Math.sin(a)*R];k.add(new THREE.IcosahedronGeometry(rad*(.8+r()*.5),0),i%3?fur:"#b39d8b",axis==="y"?[p[0]+c[0],p[1]+c[1],p[2]+c[2]*.8]:[p[0]+c[0]*axis[0]+c[1]*axis[1],p[1]+c[0]*axis[1]*-1+c[1]*axis[0],p[2]+c[2]],[r()*3,r()*3,0])}};
  const wrapLeg=(a,b,r1,r2)=>{k.limb(a,b,r1,r2,wrap);const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),d=B.clone().sub(A).normalize(),q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,1),d);for(let i=0;i<5;i++){const u=(i+.5)/5;k.add(new THREE.TorusGeometry((r1+(r2-r1)*u)*1.03,.011,6,20),band,A.clone().lerp(B,u),q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),i%2?.3:-.3)),1,{noInk:true})}};
  // standing leg on the ice, other raised
  k.limb([-.09,1.02,0],[-.12,.68,.05],.15,.145,pant);k.limb([-.12,.68,.05],[-.1,.56,.02],.145,.1,pant);wrapLeg([-.1,.55,.02],[-.09,.26,0],.092,.066);k.limb([-.09,.24,0],[-.1,.215,.15],.066,.045,wrap);
  k.limb([.09,1.02,.02],[.34,1.03,.26],.15,.15,pant);k.limb([.34,1.03,.26],[.27,.86,.26],.14,.1,pant);wrapLeg([.27,.86,.26],[.06,.7,.3],.088,.064);k.limb([.05,.69,.3],[-.03,.63,.35],.06,.042,wrap);
  // coat
  k.cloth([[.235,.95],[.2,1.08],[.175,1.16],[.21,1.36],[.215,1.47],[.13,1.57],[.075,1.61]],coat,{s:[1,1,.74]});
  k.plate(shapeOf([[-.1,.02],[.1,.02],[.075,-.17],[0,-.28],[-.075,-.17]]),.02,coat,[0,1.05,.155],[-.1,0,0]);k.tube([[-.1,1.06,.18],[-.075,.9,.2],[0,.8,.21],[.075,.9,.2],[.1,1.06,.18]],.02,trim,24);
  for(let i=0;i<3;i++)k.ring([0,1.09+i*.035,0],.182-i*.002,.02,i%2?"#40130f":maroon,[PI/2+(i-1)*.1,0,0],{s:[1,.76,1]});
  k.tube([[-.16,1.55,.09],[-.09,1.42,.17],[0,1.3,.185],[.09,1.42,.17],[.16,1.55,.09]],.03,trim,24);
  k.plate(shapeOf([[-.085,.13],[.085,.13],[0,-.075]]),.012,"#355ea6",[0,1.45,.142],[-.12,0,0],1,.002);for(const x of[-.035,.03])k.tube([[x,1.55,.152],[x,1.43,.168]],.006,"#d8c37c",4,{noInk:true});
  fluff([0,1.585,-.03],.16,15);
  // staff arm and goblet arm
  k.limb([-.2,1.47,0],[-.42,1.24,.08],.095,.1,coat);k.limb([-.42,1.24,.08],[-.56,1.06,.2],.1,.105,coat);fluff([-.58,1.04,.215],.075,8,"y",.036);k.limb([-.58,1.03,.22],[-.63,.98,.26],.036,.034,skin);k.ball([-.645,.965,.275],.052,skin,[1,1.1,1]);
  k.limb([.2,1.48,0],[.45,1.55,.04],.095,.115,coat);k.limb([.45,1.55,.04],[.47,1.72,.09],.115,.12,coat);fluff([.47,1.755,.1],.085,9,"y",.038);k.limb([.47,1.76,.1],[.4,1.96,.15],.045,.034,skin);k.ball([.39,1.99,.158],.05,skin,[1.1,1,1]);
  k.tube([[-.5,1.5,.24],[-.645,.965,.33],[-.76,.42,.38],[-.84,.02,.42]],.021,"#6a2238",40);
  // goblet
  k.cloth([[.06,0],[.055,.012],[.014,.03],[.012,.09],[.03,.11],[.066,.14],[.078,.2],[.082,.25]],"#cf9430",{p:[.385,1.95,.16],r:[0,0,.12]});k.ball([.355,2.19,.16],.07,"#5b0b22",[1,.45,1]);
  face(k,{skin,y:1.76,eye:"#4f7396",brow:"#dfdcd8",smile:false});
  const w="#dedcd9",h="#25262a";k.ball([0,1.67,.055],.125,w,[1.02,.85,.85]);for(let i=0;i<9;i++){const a=(i-4)*.26;k.add(new THREE.ConeGeometry(.036,.17,6),i%2?w:"#c6c4c2",[Math.sin(a)*.1,1.6+Math.abs(a)*.045,.07+Math.cos(a)*.06],[PI-.15,0,a*.5])}
  for(const s of[-1,1])k.tube([[0,1.708,.165],[s*.04,1.7,.168],[s*.075,1.712,.148],[s*.1,1.735,.12]],.014,"#efedea",10);
  k.ball([0,1.815,-.04],.166,h,[1,1,1]);for(let i=0;i<8;i++){const x=(i-3.5)*.04;k.tube([[x,1.87,.12-Math.abs(x)*.4],[x*.8,1.965,.02],[x*.3,1.965,-.09]],.019,i%3===1?"#b9babd":h,12)}k.ball([0,2.0,-.07],.07,h,[1,.85,1]);k.ring([0,1.965,-.07],.045,.014,"#8d8f94",[PI/2,0,0]);
  root.add(k.build());
  // ice
  const im=new THREE.MeshPhongMaterial({color:"#b7e0f5",emissive:"#3d7fa6",emissiveIntensity:.35,shininess:90,flatShading:true,transparent:true,opacity:.9}),ice=new THREE.Group();
  for(const[x,z,ht,rd,rx,rz]of[[-.1,.02,.23,.15,0,0],[-.24,.08,.34,.09,.1,.45],[.06,-.03,.4,.1,-.1,-.4],[-.3,-.1,.24,.1,-.3,.6],[.12,.14,.27,.09,.35,-.5],[-.09,.2,.23,.08,.5,.05],[-.05,-.2,.35,.1,-.5,0]]){const m=new THREE.Mesh(new THREE.ConeGeometry(rd,ht,5),im);m.position.set(x,ht/2-.02,z);m.rotation.set(rx,x*9,rz);ice.add(m)}root.add(ice);
  const shards=[];for(let i=0;i<7;i++){const m=new THREE.Mesh(new THREE.TetrahedronGeometry(.035+r()*.03),im);m.userData={a:i/7*PI*2,r:.35+r()*.25,y:.35+r()*.4};shards.push(m);root.add(m)}
  const drops=new Sculpt();for(let i=0;i<5;i++)drops.ball([(i-2)*.045,.03+Math.abs(Math.sin(i*2))*.07,0],.014+.005*(i%3),"#6b1030");const dr=drops.build();dr.position.set(.36,2.23,.16);root.add(dr);
  const N=90,sp=new Float32Array(N*3);for(let i=0;i<N;i++){sp[i*3]=(r()-.5)*2;sp[i*3+1]=r()*2.6;sp[i*3+2]=(r()-.5)*1.2}const sg=new THREE.BufferGeometry();sg.setAttribute("position",new THREE.BufferAttribute(sp,3));root.add(new THREE.Points(sg,new THREE.PointsMaterial({color:"#fff",size:.022,transparent:true,opacity:.85,depthWrite:false})));let pt=0;
  root.userData.update=t=>{const d=Math.min(.05,Math.max(0,t-pt));pt=t;for(let i=0;i<N;i++){sp[i*3+1]-=d*(.18+i%5*.04);sp[i*3]+=Math.sin(t+i)*d*.05;if(sp[i*3+1]<0)sp[i*3+1]=2.6}sg.attributes.position.needsUpdate=true;shards.forEach((m,i)=>{const u=m.userData;m.position.set(-.08+Math.cos(u.a)*u.r,u.y+Math.sin(t+i)*.03,Math.sin(u.a)*u.r);m.rotation.set(t*.3+i,t*.2,0)});dr.position.y=2.23+Math.sin(t*2)*.012};
  return root;
}

function nullbor(){
  const root=new THREE.Group(),k=new Sculpt(),A="#575b66",B="#40434f",C="#7d818c",cop="#44271f",gold="#e2a23c";
  const seg=(a,b,r1,r2,c,n=6)=>{const s=new THREE.Vector3(...a),e=new THREE.Vector3(...b),d=e.clone().sub(s);k.add(new THREE.CylinderGeometry(r2,r1,d.length(),n),c,s.clone().add(e).multiplyScalar(.5),new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize()),1,{flat:true})};
  // right leg up on the rock, left planted
  seg([-.13,1.0,0],[-.32,.92,.38],.13,.12,A);k.box([-.26,1.03,.28],[.12,.06,.2],C,[-.2,-.5,0]);seg([-.32,.93,.4],[-.335,.8,.42],.088,.08,cop,12);seg([-.335,.82,.42],[-.34,.43,.42],.115,.1,A);k.ring([-.445,.67,.44],.045,.014,B,[0,PI/2-.2,0]);k.ring([-.445,.67,.44],.022,.01,C,[0,PI/2-.2,0]);k.box([-.34,.37,.47],[.2,.1,.32],B);
  seg([.14,1.0,0],[.2,.66,.03],.125,.13,A);k.box([.315,.8,.03],[.07,.2,.15],B);seg([.2,.66,.03],[.21,.55,.03],.085,.08,cop,12);seg([.21,.56,.03],[.225,.16,.02],.135,.095,A);k.box([.325,.33,.02],[.05,.22,.14],B);k.box([.225,.06,.07],[.2,.12,.34],B);
  // pelvis and belt
  k.cyl([0,1.0,0],.1,.17,.16,B,[0,0,0],6,{flat:true});k.cyl([0,1.1,0],.215,.215,.12,A,[0,0,0],8,{flat:true});k.box([.25,1.08,.03],[.07,.13,.12],B);
  for(const[x,y,w,h]of[[0,.045,.13,.022],[0,-.045,.13,.022],[-.055,0,.022,.11],[.055,0,.022,.11]])k.box([x-.02,1.1+y,.22],[w,h,.03],gold);
  k.cyl([0,1.19,0],.15,.15,.08,cop,[0,0,0],14);
  k.push([0,0,0],[0,0,0],[1.08,1,.8]);k.cyl([0,1.27,0],.2,.225,.1,A,[0,0,0],8,{flat:true});k.cyl([0,1.37,0],.225,.25,.1,B,[0,0,0],8,{flat:true});k.cyl([0,1.5,0],.25,.29,.17,A,[0,0,0],8,{flat:true});k.cyl([0,1.625,0],.29,.15,.09,C,[0,0,0],8,{flat:true});k.pop();
  k.plate(shapeOf([[-.2,.1],[.2,.1],[.21,-.04],[0,-.12],[-.21,-.04]]),.04,"#666a75",[0,1.51,.2],[-.1,0,0],1,.012);
  k.cyl([0,1.69,0],.08,.08,.08,cop,[0,0,0],12);
  // mask
  k.push([0,1.86,.01]);k.ball([0,.045,-.05],.15,C,[1,1.12,1]);
  const mask=new THREE.CylinderGeometry(.152,.034,.3,7,1);k.add(mask,"#363947",[0,-.035,.05],[0,PI/7,0],[.94,1,.95],{flat:true});k.add(new THREE.SphereGeometry(.152,7,5,0,PI*2,0,PI/2),"#363947",[0,.113,.05],[0,PI/7,0],[.94,.68,.95],{flat:true});k.box([-.155,.02,-.03],[.05,.13,.11],gold,[0,0,.1]);k.box([.155,.02,-.03],[.05,.13,.11],gold,[0,0,-.1]);k.pop();
  // shoulders and arms
  for(const s of[-1,1]){k.ball([s*.34,1.6,0],.155,A,[1,.95,1]);k.ring([s*.34,1.55,0],.147,.014,B,[PI/2,0,0])}
  seg([-.36,1.55,0],[-.47,1.26,.08],.1,.125,A);seg([-.47,1.27,.08],[-.48,1.17,.13],.08,.08,cop,12);seg([-.48,1.18,.12],[-.4,.99,.35],.105,.075,A);k.ball([-.385,.965,.39],.07,"#3a1717",[1,.9,1.15]);k.ring([-.385,.965,.42],.062,.012,"#ef8a1d",[.4,0,0]);
  seg([.37,1.57,0],[.62,1.43,.06],.1,.12,A);seg([.62,1.43,.06],[.67,1.48,.09],.08,.08,cop,12);seg([.66,1.46,.08],[.6,1.77,.02],.105,.075,A);k.ball([.59,1.83,0],.072,"#3a1717",[1.1,1,1]);for(let i=0;i<3;i++)k.box([.56+i*.03,1.87,.045],[.02,.025,.05],"#ef7a1d");
  // greataxe across the shoulders
  k.limb([.76,1.9,-.02],[-.62,1.6,-.13],.024,.024,"#6d3d1b");k.cyl([-.5,1.626,-.12],.036,.036,.3,B,[0,0,PI/2+.214],8);
  const bl=shapeOf([[-.05,.05],[-.11,.16],[-.24,.24],[-.1,.29],[.06,.28],[.22,.21],[.1,.15],[.05,.05],[.05,-.05],[.1,-.18],[.13,-.27],[-.02,-.29],[-.15,-.25],[-.07,-.14],[-.05,-.05]]);
  k.plate(bl,.03,"#4c5358",[-.55,1.615,-.135],[0,0,.214],1,.012);k.plate(shapeOf([[-.24,.24],[-.1,.29],[.06,.28],[.22,.21],[.06,.255],[-.1,.26]]),.036,"#6d2528",[-.55,1.615,-.138],[0,0,.214],1.02,.008);k.add(new THREE.ConeGeometry(.034,.1,6),B,[-.7,1.583,-.14],[0,0,PI/2+.214]);
  // rock
  const rg=new THREE.IcosahedronGeometry(.26,1),rp=rg.attributes.position;for(let i=0;i<rp.count;i++){const n=1+.16*Math.sin(rp.getX(i)*21+rp.getY(i)*17+rp.getZ(i)*13);rp.setXYZ(i,rp.getX(i)*n,rp.getY(i)*n,rp.getZ(i)*n)}k.add(rg,"#6b2d22",[-.36,.13,.4],[0,0,0],[1.1,.78,1.1],{flat:true});
  root.add(k.build());
  const em=new THREE.MeshBasicMaterial({color:"#9ff7ef"}),hg=glow("#43e0dc",.35);const eyes=[];for(const s of[-1,1]){const e=new THREE.Mesh(new THREE.SphereGeometry(.027,16,12),em);e.position.set(s*.056,1.905,.185);e.scale.set(1,1.1,.5);root.add(e);const g=new THREE.Mesh(new THREE.CircleGeometry(.06,24),hg);g.position.set(s*.056,1.905,.2);root.add(g);eyes.push(g)}
  root.userData.update=t=>{hg.opacity=.25+.15*Math.sin(t*2);em.color.setHSL(.485,.85,.8+.05*Math.sin(t*2))};
  return root;
}

// Theren really is pixel art, so he is carved from it: one block per pixel.
async function theren(){
  const img=await new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src="/art/theren.webp"}),c=document.createElement("canvas");c.width=c.height=32;const x=c.getContext("2d",{willReadFrequently:true});
  const big=document.createElement("canvas");big.width=big.height=1024;const bx=big.getContext("2d",{willReadFrequently:true});bx.drawImage(img,0,0);
  const cells=[];const px=(i,j)=>{const d=bx.getImageData(i*32+16,j*32+16,1,1).data;return[d[0],d[1],d[2]]};
  for(let j=0;j<32;j++)for(let i=0;i<32;i++){const[r,g,b]=px(i,j);if(g>200&&b>240&&r<120)continue;
    let part="figure";if(g>85&&g<125&&r<20&&b<70)part=j<4?"leaf":"grass";else if(r>45&&r<75&&g<45&&b<10&&i<14&&!(i>=11&&j>=6&&j<=11&&r<61&&g>45))part="tree";else if(i<=11&&j<=12)part="owl";
    if(i>=12&&i<=28&&r>50&&r<72&&g>40&&g<60&&b<10)part="staff";
    const D={figure:[-1,1],owl:[-2,3],tree:[-3,1],leaf:[-4,3],grass:[-6,6],staff:[1,2]}[part];
    for(let d=D[0];d<=D[1];d++){let R=1;if(part==="owl"&&(d===3||d===-2)&&(i<3||i>10||j<1))continue;if(part==="tree"&&(d===-3||d===1)&&(i*7+j*3)%5===0)continue;if(part==="grass"&&Math.abs(d)>3&&(i*5+j*11+d*3)%4===0)continue;if(part==="leaf"&&(i+j+d)%3===0)continue;
      let col=[r,g,b];if((part==="owl"||part==="figure")&&d<0&&(part==="owl"||r>200)&&j<5&&part==="figure")col=[2,0,16];if(part==="owl"&&d<2&&(r<40||(r>150&&r<180)))col=[224,234,255];if(part==="figure"&&r===0&&g===0&&b===0&&d<1)continue;
      const f=part==="grass"||part==="leaf"||part==="tree"?1+((i*13+j*7+d*5)%7-3)*.035:1;cells.push([i,j,d,col.map(v=>Math.min(255,v*f))])}}
  const s=.0735,m=new THREE.InstancedMesh(new THREE.BoxGeometry(s*.985,s*.985,s*.985),new THREE.MeshToonMaterial(),cells.length),M=new THREE.Matrix4(),C=new THREE.Color();
  cells.forEach(([i,j,d,col],n)=>{M.makeTranslation((i-17)*s,(31.5-j)*s,d*s);m.setMatrixAt(n,M);const k=v=>Math.max(v,14)/255;m.setColorAt(n,C.setRGB(k(col[0]),k(col[1]),Math.max(col[2],30)/255,THREE.SRGBColorSpace))});m.castShadow=true;
  const root=new THREE.Group();root.add(m);root.userData.update=t=>{root.children[0].rotation.y=0};return root;
}
const F={callum,gariel,ivan,nullbor,theren};
export const makeHero=async id=>F[id]();
