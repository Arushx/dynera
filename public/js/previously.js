// Previously on Dynera: a short recap to play before a session. The pictures are drawn on one canvas from the time alone,
// so it can be paused and scrubbed. To make the next one, change SESSION, CLIP, SAY, QUOTES, SCENES and CUES.
export const SESSION=35;
// A minute from the table, played after the intro. Set to null if there isn't one.
const CLIP={src:"/clips/session-35.mp4",name:"Nullbor gets a free plate"};
const STORY=72,TAU=Math.PI*2;
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),ease=v=>{v=clamp(v);return v*v*(3-2*v)},mix=(a,b,v)=>a+(b-a)*v,span=(t,a,b)=>ease((t-a)/(b-a)),hump=(t,a,b,i=.8,o=.8)=>Math.min(span(t,a,a+i),1-span(t,b-o,b));
const rnd=i=>{const s=Math.sin(i*127.1+11.7)*43758.5453;return s-Math.floor(s)};
// What's on screen and when: from, to, words, look.
const SAY=[
[.8,3,"Previously on","small"],[1.9,5.6,"Dynera","huge"],
[6.6,9.8,"Gariel asked for a way home."],[10.2,16.2,"“May you return from whence you came, back to the splintered throne of salt.”","quote"],
[18.2,20.6,"Something pulled him off course."],[21,23.4,"A tree made of flesh."],[23.9,26.6,"Every eye turned to him."],
[27.6,30.4,"In Sertoq, someone is spreading a message."],[30.9,34.2,"A dead whale is no crown","ink"],[34.8,38,"Palladia knows where one of them lives."],
[39,41,"Then, tea with Professor Meng."],[41.4,44,"“Do you know of the Spark?”","quote"],[44.4,47.2,"She said no. Her hand slipped."],
[48,50.6,"Five people, cut out of history.","low"],[54.4,57,"She thinks there were twelve.","low"],
[58,60.4,"At dawn, they sail."],[60.8,63.6,"The red storm is coming too."],
[64.4,66.8,"“Either they have decided to let us go…","quote"],[67,71.2,"…or are choosing to alter this thread.”","alter"]];
// The unhinged bit: things said at the table this session, word for word. How long it stays up, what it was about, then who said what in turn.
const QUOTES=[
[2.7,"In the alley","We just found a fucking cult."],
[3.6,"The plan","In this town, we see people whispering in alleys. We run after them.","In this town, we dismantle them."],
[3,"Chasing a stranger","You're going to grapple him?","Where are you hugging?"],
[3.6,"“Then they split, walking off in different directions.”","I thought you meant they, like, fucking…","Yes, down the middle."],
[2.9,"On Kalla's food guy","He's just a pair of arms and a pair of legs."],
[3.2,"“Kalla's everywhere.”","What's the least useful thing you could possibly say?"],
[3.2,"Inspecting the evidence","You could drink from a bucket.","You could, but it would be weird."],
[3.4,"Palladia loses the suspect","Dude, he went into the underground parking structure. What am I supposed to do about that?"],
[2.7,"Tea with a respected scholar","She put fucking Baileys in yours."],
[3,"From the quote book","Callum, we're not strapping a bomb to your chest."],
[2.7,"After one joke","I absolutely murdered the conversation."],
[3.6,"Progress report","We've been at Nip for, like, seven sessions and four months."]];
let at_=STORY+3.2;const ZING=QUOTES.map(([d,about,...said],i)=>{const a=at_;at_+=d;SAY.push([a,at_,`<small>${about}</small>${said.map((x,k)=>`<span class="l${k}">${x}</span>`).join("")}`,"zing"]);return{a,b:at_,two:said.length>1?a+d*.42:0,i}});const END=at_+.4;
SAY.push([STORY+.3,STORY+3,"Meanwhile, at the table…","small"]);
const NAMES=["The Weaver","The Erudite","The Seer","The Tactician","The Ruler"];
const load=src=>new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.onerror=()=>r(null);i.src=src});
// The tree of flesh, grown once: limbs, hands at the tips, eyes in the bark.
function grow(){const limbs=[],tips=[],go=(x,y,a,l,w,d,k)=>{const x2=x+Math.cos(a)*l,y2=y+Math.sin(a)*l,b=(rnd(k)-.5)*l*.5;limbs.push({x,y,x2,y2,cx:(x+x2)/2-Math.sin(a)*b,cy:(y+y2)/2+Math.cos(a)*b,w,d});if(d>=6){tips.push({x:x2,y:y2,a,k});return}const n=d<2?3:2;for(let i=0;i<n;i++)go(x2,y2,a+(i-(n-1)/2)*(.62+rnd(k*3+i)*.34)+(rnd(k*7+i)-.5)*.3,l*(.7+rnd(k*5+i)*.14),w*.62,d+1,k*n+i+1)};go(0,0,-Math.PI/2,.26,.13,0,1);
  const eyes=[],low=[...limbs].sort((a,b)=>a.d-b.d);for(let i=0;i<46;i++){const L=low[i<9?0:1+Math.floor(rnd(i*9)*21)],u=rnd(i*4+1),v=(rnd(i*6+2)-.5)*L.w*.75;eyes.push({x:mix(L.x,L.x2,u)+v,y:mix(L.y,L.y2,u),r:Math.max(.006,L.w*(.13+rnd(i)*.13)),o:rnd(i*2+5)*2.6})}return{limbs,tips,eyes}}
// Sound: a low drone, drums, bells and sea, all made here.
function band(){let C=null,out,bus,drone,on=true;try{on=localStorage.getItem("prev-sound")!=="off"}catch{}
  const start=()=>{if(C){C.resume();return}try{C=new AudioContext()}catch{return}out=C.createGain();out.gain.value=on?.8:0;const lim=C.createDynamicsCompressor();out.connect(lim).connect(C.destination);bus=C.createGain();bus.connect(out);
    const n=C.sampleRate*3.2|0,b=C.createBuffer(2,n,C.sampleRate);for(let c=0;c<2;c++){const x=b.getChannelData(c);for(let i=0;i<n;i++)x[i]=(Math.random()*2-1)*(1-i/n)**2.6}const rev=C.createConvolver(),wet=C.createGain();rev.buffer=b;wet.gain.value=.5;bus.connect(rev).connect(wet).connect(out);
    const f=C.createBiquadFilter();f.type="lowpass";f.frequency.value=260;drone={g:C.createGain(),f,o:[]};drone.g.gain.value=0;for(const d of[-6,5,0,7]){const o=C.createOscillator();o.type="sawtooth";o.detune.value=d;o.frequency.value=73.4;o.connect(f);o.start();drone.o.push(o)}f.connect(drone.g).connect(bus)};
  const tone=(f,d,type="sine",g=.2,at=0,to=0,soft=.01)=>{if(!C)return;const t=C.currentTime+at,o=C.createOscillator(),a=C.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(to)o.frequency.exponentialRampToValueAtTime(to,t+d);a.gain.setValueAtTime(0,t);a.gain.linearRampToValueAtTime(g,t+soft);a.gain.exponentialRampToValueAtTime(.0006,t+d);o.connect(a).connect(bus);o.start(t);o.stop(t+d+.05)};
  const noise=(d,f,g,to,soft=.01)=>{if(!C)return;const t=C.currentTime,n=C.sampleRate*d|0,b=C.createBuffer(1,n,C.sampleRate),x=b.getChannelData(0);for(let i=0;i<n;i++)x[i]=Math.random()*2-1;const s=C.createBufferSource(),l=C.createBiquadFilter(),a=C.createGain();s.buffer=b;l.type="lowpass";l.frequency.setValueAtTime(f,t);l.frequency.exponentialRampToValueAtTime(to,t+d);a.gain.setValueAtTime(0,t);a.gain.linearRampToValueAtTime(g,t+soft);a.gain.exponentialRampToValueAtTime(.0006,t+d);s.connect(l).connect(a).connect(bus);s.start(t)};
  return{start,tone,noise,get on(){return on},toggle(){on=!on;try{localStorage.setItem("prev-sound",on?"on":"off")}catch{}if(out)out.gain.setTargetAtTime(on?.8:0,C.currentTime,.05);return on},pause(){C?.suspend()},end(){C?.close();C=null},
    chord(L,g=.1,f=260){if(!C)return;const t=C.currentTime;drone.o.forEach((o,i)=>o.frequency.setTargetAtTime(L[i%L.length],t,.35));drone.g.gain.setTargetAtTime(g,t,.7);drone.f.frequency.setTargetAtTime(f,t,.9)},
    boom(g=.7){tone(82,1.9,"sine",g,0,31);noise(.7,420,g*.4,70)},drum(){tone(96,.5,"sine",.5,0,42);noise(.16,700,.12,120)},heart(){tone(58,.28,"sine",.55,0,38);tone(52,.34,"sine",.4,.26,34)},bell(f,g=.09){tone(f,2.6,"sine",g);tone(f*2.76,1.4,"sine",g*.35)},
    swell(d=2){noise(d,200,.22,2600,d*.85)},whale(){tone(138,3.4,"sine",.16,0,70,.5);tone(208,2.8,"sine",.07,.8,104,.4)},wrong(){tone(311,.9,"sawtooth",.05,0,293);tone(329,1.1,"sawtooth",.05,.04,301);noise(.3,5200,.09,900)}}}
const CUES=[[0,b=>{b.chord([36.7,73.4,110,146.8],.1,220);b.swell(1.8)}],[1.9,b=>b.boom(.9)],[5,b=>b.swell(1.4)],
[6.4,b=>{b.boom(.4);b.chord([73.4,110,174.6,220],.1,520)}],...[10.2,10.9,11.5,12,12.5,12.9,13.3,13.7,14,14.3,14.6,14.9].map((t,i)=>[t,b=>b.bell([587,698,880,1047,1175,1397][i%6]*(i>7?1.5:1))]),[14.2,b=>b.swell(2)],[16.3,b=>b.boom(.8)],
[17.6,b=>b.chord([34.6,51.9,69.3,73.4],.15,180)],...[18.4,19.6,20.7,21.7,22.6,23.4,24.1,24.7,25.3,25.8].map(t=>[t,b=>b.heart()]),[23.9,b=>{b.wrong();b.boom(.6)}],[26.6,b=>b.swell(.8)],
[27.4,b=>{b.boom(.5);b.chord([73.4,87.3,110,146.8],.1,330)}],...[28.4,29.4,30.4,32,32.5,33.4,33.9,34.8,35.8,36.8,37.6].map(t=>[t,b=>b.drum()]),[30.9,b=>{b.boom(.7);b.noise(2.4,2400,.12,500,.3)}],[34.8,b=>{b.tone(620,.35,"sine",.09,0,470);b.tone(560,.5,"sine",.09,.42,430)}],
[38.6,b=>b.chord([58.3,87.3,116.5,174.6],.09,430)],[39.2,b=>b.bell(698)],[40.2,b=>b.bell(1047)],[41.4,b=>b.bell(880)],[44.4,b=>{b.chord([58.3,61.7,116.5,123.5],.12,300);b.wrong()}],
[47.6,b=>b.chord([49,73.4,98,116.5],.1,300)],...[0,1,2,3,4].map(i=>[50.4+i*.75,b=>{b.boom(.42);b.bell([392,466,523,587,698][i],.07)}]),[54.4,b=>{b.boom(.9);b.swell(2.4)}],
[57.6,b=>{b.chord([73.4,110,146.8,174.6],.13,620);b.whale()}],...[58.6,59.6,60.4,60.8,61.2,61.6,62,62.4,62.8,63.2].map(t=>[t,b=>b.drum()]),[60.8,b=>b.noise(3,300,.3,1800,1.8)],
[64,b=>{b.boom(.9);b.chord([36.7,36.7,73.4,77.8],.07,160)}],[67,b=>b.heart()],[68.3,b=>{b.wrong();b.heart()}],[69.3,b=>{b.wrong();b.chord([36.7],0,120)}],[71.2,b=>b.boom(1)],
  // The table's tune: a plucky bass, with a thump for every line.
  ...Array.from({length:Math.floor((END-STORY-2.6)/.3)},(_,i)=>[STORY+2.6+i*.3,b=>{const n=[147,0,220,0,175,196,220,0,131,0,196,0,165,175,196,208][i%16];if(n)b.tone(n,.2,"triangle",.17);if(i%4===2)b.noise(.05,6000,.06,2500)}]),...ZING.flatMap(z=>[[z.a,b=>{b.tone(130,.3,"sine",.5,0,52);b.noise(.1,2600,.13,300)}],...(z.two?[[z.two,b=>{b.tone(392,.12,"square",.035,0,370);b.tone(294,.22,"square",.035,.1,277)}]]:[])]),[END-.4,b=>b.boom(.8)]].sort((a,b)=>a[0]-b[0]);

export async function previously(root,{session,close}){
  const still=matchMedia("(prefers-reduced-motion:reduce)").matches,A="/art/",[gariel,frame,map,theren,meng]=await Promise.all(["gariel","frame","map","theren-window","npc/huai-lu-meng"].map(n=>load(A+n+".webp")));
  if(!root.isConnected)return()=>{};
  root.innerHTML=`<div class="reel" tabindex="-1"><canvas aria-hidden="true"></canvas><div class="words" aria-live="polite"></div><div class="names" aria-hidden="true"></div><div class="gate"><h1>Previously on Dynera</h1><p>Session ${session.number}, in under two minutes${CLIP?", then a clip from the table":""}. Best with the sound on. There's swearing.</p><div><button type="button" class="btn go">Play</button><a class="btn ghost" href="#/session/${session.number}">Read the session</a>${CLIP?`<button type="button" class="btn ghost toclip">Just the clip</button>`:""}</div></div>${CLIP?`<div class="clip" hidden><video src="${CLIP.src}" preload="none" controls playsinline aria-label="${CLIP.name}, with captions"></video><button type="button" class="btn ghost pass">Skip the clip</button></div>`:""}<div class="bar"><button type="button" class="pp">Play</button><input type="range" min="0" max="${END}" step="0.1" value="0" aria-label="Where in the recap"><button type="button" class="mute"></button><button type="button" class="fs">Full screen</button><button type="button" class="shut">Close</button></div></div>`;
  const q=s=>root.querySelector(s),R=q(".reel"),cv=q("canvas"),g=cv.getContext("2d"),words=q(".words"),names=q(".names"),bar=q("input"),tree=grow(),B=band(),still2=still?0:1;let wait=0,W=0,H=0,S=1,t=0,on=false,last=0,raf=0,idle=0,said=null,ended=false;
  names.innerHTML=NAMES.map(n=>`<span>${n}</span>`).join("");const tags=[...names.children];
  // Professor Meng's picture has a pale background, so its edges are faded into the dark.
  const soft=(()=>{if(!meng)return null;const c=document.createElement("canvas");c.width=500;c.height=785;const x=c.getContext("2d");x.drawImage(meng,0,0,500,785);x.globalCompositeOperation="multiply";x.fillStyle="#c6d3d5";x.fillRect(0,0,500,785);x.globalCompositeOperation="destination-in";const r=x.createRadialGradient(0,0,.35,0,0,1);r.addColorStop(0,"#000");r.addColorStop(1,"#0000");x.setTransform(260,0,0,410,255,350);x.fillStyle=r;x.fillRect(-2,-2,4,4);return c})();
  const size=()=>{const d=Math.min(1.5,devicePixelRatio||1);W=R.clientWidth;H=R.clientHeight;cv.width=W*d;cv.height=H*d;S=Math.min(W,H);g.setTransform(d,0,0,d,0,0);draw()};
  const tall=()=>H>W*1.05,spot=()=>tall()?[W/2,H*.36,H*.56]:[W*.27,H*.47,H*.8];
  const fill=(c,a=1)=>{g.globalAlpha=a;g.fillStyle=c;g.fillRect(0,0,W,H);g.globalAlpha=1};
  // Each colour of light is painted once and reused, which keeps the big stormy scenes smooth.
  const dots=new Map(),glow=(x,y,r,c,a)=>{if(r<=0||a<=0)return;let d=dots.get(c);if(!d){d=document.createElement("canvas");d.width=d.height=256;const x=d.getContext("2d"),G=x.createRadialGradient(128,128,0,128,128,128);G.addColorStop(0,c);G.addColorStop(1,c+"00");x.fillStyle=G;x.fillRect(0,0,256,256);dots.set(c,d)}g.globalAlpha=Math.min(1,a);g.drawImage(d,x-r,y-r,2*r,2*r);g.globalAlpha=1};
  // A picture that turns a little in space: its width narrows and one edge drops back, in thin slices.
  const card=(im,x,y,h,yaw,a=1)=>{if(!im||a<=0)return;const w=h*im.width/im.height,n=64,D=cv.width/W,c=Math.cos(yaw),s=Math.sin(yaw);g.globalAlpha=a;const at=u=>{const X=(u-.5)*w,z=1/(1+X*s/(h*1.9));return[x+X*c*z,z]};for(let i=0;i<n;i++){const[p]=at(i/n),[r]=at((i+1)/n),[,z]=at((i+.5)/n),L=Math.round(p*D)/D,M=Math.round(r*D)/D;if(M>L)g.drawImage(im,i/n*im.width,0,im.width/n,im.height,L,y-h*z/2,M-L,h*z)}g.globalAlpha=1};
  const sway=(a=.2,v=.5)=>still2*Math.sin(t*v)*a;
  const storm=(a,red=1)=>{for(let i=0;i<16;i++){const x=((rnd(i)+t*.012*(1+rnd(i+40))*still2)%1.4-.2)*W,y=H*(.05+rnd(i+9)*.55),r=S*(.28+rnd(i+3)*.42);glow(x,y,r,i%3?(red?"#7a1220":"#20333c"):"#c22c30",a*(.12+rnd(i+6)*.2))}
    const f=t*1.3%5;if(red&&still2&&f<.5)glow(W*(.2+rnd(Math.floor(t*1.3/5))*.6),H*.1,S*.7,"#ff8d78",a*.3*(1-f/.5))};
  const land=(cx,cy,z,a)=>{if(!map)return;const k=Math.max(W/map.width,H/map.height)*z,w=map.width*k,h=map.height*k,x=clamp(W/2-cx*w,W-w,0),y=clamp(H/2-cy*h,H-h,0);g.globalAlpha=a;g.drawImage(map,-x/k,-y/k,W/k,H/k,0,0,W,H);g.globalAlpha=1};
  const SCENES=[
  [0,6.4,a=>{storm(a);for(let i=0;i<70;i++){const y=((rnd(i)-t*.05*(1+rnd(i+2)))%1+1)%1;glow(rnd(i+7)*W,y*H,2+rnd(i+1)*4,"#ff9a6b",a*.8)}glow(W/2,H/2,S*.7*span(t,1.7,3.2),"#a02028",a*.35)}],
  [6,17.4,a=>{const[x,y,h]=spot(),out=span(t,14.6,16.2),v=span(t,10,16);glow(x,y,h*.8,"#f6bf3c",a*(.18+v*.4));const yaw=.42-span(t,6,16)*.62+sway(.05);card(frame,x,y,h,yaw,a);card(gariel,x,y,h,yaw,a*(1-out));
    for(let i=0;i<90;i++){const b=span(t,10.2+rnd(i)*3.6,11+rnd(i)*3.6);if(!b)continue;const A=rnd(i+3)*TAU+(t-10)*(1+v*v*4.5)*(.6+rnd(i+8)*.5)*(still?.15:1),r=h*mix(.42,.1+rnd(i+5)*.2,v)*(1+out*3.2),z=Math.sin(A);glow(x+Math.cos(A)*r,y+(rnd(i+11)-.5)*h*.8+z*r*.22,h*(.012+.012*(z+1)),z>0?"#fff0b8":"#e0a53a",a*b*(1-out*.8))}
    const f=hump(t,15.4,17.2,.8,.9);if(f)glow(x,y,Math.max(W,H)*1.2*f,"#ffe9ae",f*.75)}],
  [17,27,a=>{const z=mix(.95,1.45,span(t,17,27)),bx=W*(tall()?.5:.31)+sway(S*.012,.7),by=H*.98,k=Math.min(H*1.02,W*1.5)*z*.62,p=a*span(t,18,21);glow(W/2,H*.5,S*.85,"#5b1420",a*.55);g.save();g.translate(bx,by);g.scale(k,k);g.lineCap="round";
    for(const pass of[0,1])for(const L of tree.limbs){const m=sway(.004*L.d,1.1);g.globalAlpha=p;g.strokeStyle=pass?["#6d2a30","#7a3036","#5f242b"][L.d%3]:"#1c080c";g.lineWidth=L.w*(pass?.72:1.06);g.beginPath();g.moveTo(L.x+m,L.y);g.quadraticCurveTo(L.cx+m,L.cy,L.x2+m*1.2,L.y2);g.stroke()}
    g.strokeStyle="#8a434a";for(const q of tree.tips){const m=sway(.03,1.1);g.lineWidth=.0045;g.globalAlpha=p*.9;for(let i=-2;i<=2;i++){const A=q.a+i*.3+sway(.09,1.6+rnd(q.k%99)),l=i===-2?.02:.034;g.beginPath();g.moveTo(q.x+m,q.y);g.lineTo(q.x+m+Math.cos(A)*l,q.y+Math.sin(A)*l);g.stroke()}}
    const turn=span(t,23.6,24.3);for(const e of tree.eyes){const o=span(t,20.6+e.o,21.1+e.o)*(1-(still2&&(t*.7+e.o)%3.1<.1?.9:0));if(!o)continue;const r=e.r*(1+turn*.35);g.globalAlpha=p;g.fillStyle="#e8dcc4";g.beginPath();g.ellipse(e.x,e.y,r,r*.62*o,0,0,TAU);g.fill();const lx=mix((rnd(e.o*77)-.5)*r*1.1,0,turn),ly=mix((rnd(e.o*31)-.5)*r*.4,0,turn);g.fillStyle=turn>.5?"#c3202c":"#3a1a12";g.beginPath();g.arc(e.x+lx,e.y+ly*o,r*.4*Math.min(1,o*1.3),0,TAU);g.fill();g.fillStyle="#050203";g.beginPath();g.arc(e.x+lx,e.y+ly*o,r*.2*o,0,TAU);g.fill();g.strokeStyle="#0a0506";g.lineWidth=r*.16;g.globalAlpha=p*.8*o;g.beginPath();g.moveTo(e.x,e.y+r*.5);g.lineTo(e.x+r*.1,e.y+r*(.5+1.7*span(t,21+e.o,26)));g.stroke()}
    g.restore();const G=g.createLinearGradient(0,H*.55,0,H);G.addColorStop(0,"#0c141800");G.addColorStop(1,"#0a0e12");g.globalAlpha=a*.9;g.fillStyle=G;g.fillRect(0,H*.55,W,H*.45);g.globalAlpha=1}],
  [26.8,38.6,a=>{land(.1016+span(t,26.8,38)*.012,.15,mix(2.6,4,span(t,26.8,38.6)),a*.5);fill("#0c1418",a*.3);const n=span(t,29,37);g.save();g.translate(0,H*(-.5+n*.35));storm(a*.9);g.restore();
    const b=hump(t,30.5,34.6,.5,.5);if(b){const w=Math.min(W*.9,H*1.25),h=Math.min(H*.42,w*.42),x=(W-w)/2,y=H*.5-h/2;g.globalAlpha=a*b;g.fillStyle="#e9e3d2";g.beginPath();g.moveTo(x,y);for(let i=0;i<=20;i++)g.lineTo(x+w*i/20,y+Math.sin(i*.8+t*2*still2)*h*.018);for(let i=20;i>=0;i--)g.lineTo(x+w*i/20,y+h+Math.sin(i*.7+t*2.4*still2)*h*.05);g.closePath();g.fill();for(let i=0;i<9;i++){const d=span(t,31.4+rnd(i)*1.8,34.4);g.fillStyle="#0b0b10";g.fillRect(x+w*(.3+rnd(i+20)*.4),y+h*.74,1.6+rnd(i)*2.4,h*.26*d*rnd(i+4))}g.globalAlpha=1}
    const o=hump(t,34.6,38.6,.7,.5);if(o){const[x,y,h]=spot();glow(x,y,h*.7,"#56dcfa",a*o*.25);card(theren,x,y,h,-.4+span(t,34.6,38.6)*.55,a*o)}}],
  [38.2,47.8,a=>{const[x,y,h]=spot(),u=t>44.4?hump(t,44.4,45.1,.05,.6):0;glow(x,y,h*.75,"#4d8f8d",a*.35);if(soft)card(soft,x+u*still2*Math.sin(t*70)*S*.006,y,h*1.12*mix(1,1.09,span(t,38,47.5)),.16-span(t,38,47.5)*.3,a);
    for(let i=0;i<9;i++){const v=(t*.13+rnd(i))%1;glow(x+h*(.12+rnd(i+4)*.16)+Math.sin(t*.8+i)*S*.02,y+h*(.5-v*.75),S*(.03+v*.07),"#cfe2dc",a*.13*(1-v))}for(let i=0;i<14;i++){const v=(t*.06*(1+rnd(i))+rnd(i+2))%1.2-.1;g.save();g.globalAlpha=a*.75;g.translate(W*((rnd(i+5)*1.2+v*.3)%1.1),H*v);g.rotate(i+t*still2*(.6+rnd(i)));g.fillStyle="#c2454a";g.beginPath();g.ellipse(0,0,S*.009,S*.0045,0,0,TAU);g.fill();g.restore()}
    const l=span(t,44.4,44.9);if(l){g.globalAlpha=a*l*.9;g.strokeStyle="#b9202c";g.lineWidth=Math.max(1.5,S*.003);g.beginPath();g.moveTo(x-h*.3,y+h*.16);g.quadraticCurveTo(x,y+h*.12,x+h*.12*l,y+h*.17);g.lineTo(x+h*.4*l,y+h*.02);g.stroke();g.globalAlpha=1}}],
  [47.4,57.8,a=>{const back=span(t,54.2,56),m=tall(),five=i=>m?[W*(i<3?.2+.3*i:.35+.3*(i-3)),H*(i<3?.27:.55),H*.23]:[W*(.14+.18*i),H*.42,Math.min(H*.5,W*.27)];
    if(back)for(let i=0;i<7;i++){const h=H*(m?.13:.2);card(frame,W*(m?(.2+.2*(i%4)+(i>3?.1:0)):(.08+.14*i)),m?H*(i<4?.09:.73):H*.13,h,sway(.1,.6),a*back*.5)}
    for(let i=0;i<5;i++){const s=50.4+i*.75,o=span(t,s-.15,s+.5);const[x,y,h]=five(i);glow(x,y,h*.7,PAL[i],a*o*(.45-.15*back));card(frame,x,y,h*(1.12-.12*o),(1-o)*1+sway(.08,.7+i*.05),a*(.22+.78*o));
      if(o){g.save();g.globalAlpha=a*o*.92;g.fillStyle="#05080a";g.beginPath();g.ellipse(x,y-h*.1,h*.062,h*.082,0,0,TAU);g.fill();g.beginPath();g.moveTo(x-h*.15,y+h*.4);g.quadraticCurveTo(x-h*.15,y+h*.02,x,y+h*.01);g.quadraticCurveTo(x+h*.15,y+h*.02,x+h*.15,y+h*.4);g.fill();g.restore()}
      const T=tags[i];T.style.opacity=a*o;T.style.transform=`translate(-50%,0) translate(${x}px,${y+h*.53}px)`}}],
  [57.4,64.2,a=>{const p=span(t,57.4,64);land(mix(.14,.93,p),mix(.2,.64,p),mix(3,2.3,Math.sin(p*Math.PI)),a*.62);fill("#0c1418",a*.18);const n=span(t,60.2,64);g.save();g.translate(0,-H*.45*(1-n));storm(a*(.3+n*1.1));g.restore();
    for(let i=0;i<80*n;i++){const y=(rnd(i)+t*(1.1+rnd(i+2))*still2)%1.1;g.globalAlpha=a*.3;g.strokeStyle="#ff9d92";g.lineWidth=1;g.beginPath();g.moveTo(W*rnd(i+60),H*y);g.lineTo(W*rnd(i+60)-S*.012,H*y+S*.05);g.stroke()}g.globalAlpha=1}],
  [63.8,72,a=>{glow(W/2,H*.5,S*.75,"#3b1018",a*.5*(1-span(t,68,71)));for(let i=0;i<26;i++)glow(rnd(i)*W,H*((rnd(i+3)-t*.02)%1+1)%H,2.4,"#c94a4a",a*.4*(1-span(t,68.5,71)))}],
  // Coloured panes fanning out behind each line, turning slowly.
  [STORY+2.6,END+9,a=>{const z=ZING.find(z=>t<z.b)||ZING.at(-1),c=PAL[z.i%5],c2=PAL[(z.i+2)%5],R=Math.hypot(W,H),pop=1-Math.exp(-Math.max(0,t-z.a)*7),spin=(still?0:t*.05)+z.i*.7;g.save();g.translate(W/2,H/2);for(let i=0;i<18;i++){g.globalAlpha=a*(i%2?.5:.2)*(.4+.6*pop);g.fillStyle=i%4===1?c2:c;g.beginPath();g.moveTo(0,0);g.arc(0,0,R*(still?1:pop),spin+i*TAU/18,spin+(i+1)*TAU/18);g.fill()}g.globalAlpha=a*.5;g.strokeStyle="#05080a";g.lineWidth=S*.008;for(let i=0;i<18;i++){g.beginPath();g.moveTo(0,0);g.lineTo(Math.cos(spin+i*TAU/18)*R,Math.sin(spin+i*TAU/18)*R);g.stroke()}g.restore();glow(W/2,H/2,S*.8,"#080d10",a*.8)}]];
  const PAL=["#f6bf3c","#a06ae0","#6fd0e8","#ff6a55","#8fd694"];
  // The last line loses its words one at a time, as if somebody were taking them out.
  const alter=el=>{const L=[...el.querySelectorAll("i")];L.forEach((x,i)=>{const gone=t>68.3+i*.2;x.classList.toggle("gone",gone)})};
  function say(){const s=SAY.find(([a,b])=>t>=a&&t<b);if(s!==said){said=s;words.className="words "+(s?.[3]||"");words.innerHTML=s?`<p>${s[3]==="alter"?s[2].split(" ").map(w=>`<i>${w}</i>`).join(" "):s[2]}</p>`:""}
    if(!s)return;const p=words.firstChild,[a,b,,k]=s,u=clamp((t-a)/.55),o=clamp((b-t)/.4);p.style.opacity=Math.min(u,o);if(!still)p.style.transform=k==="ink"?"":`perspective(900px) translateZ(${(k==="huge"?-160*(1-ease(u))+(t-a)*14:(t-a)*7)}px)`;if(k==="ink")p.style.clipPath=`inset(-20% ${100-100*clamp((t-a)/1.9)}% -20% 0)`;if(k==="alter")alter(p);if(k==="zing"){const z=ZING.find(z=>z.a===a),e=still?1:1-Math.exp(-(t-a)*9)*Math.cos((t-a)*16);p.style.opacity=o;if(!still)p.style.transform=`rotate(${(z.i%2?1.6:-1.6)*(z.i%3?1:.6)}deg) scale(${.55+.45*e})`;const two=p.querySelector(".l1");if(two)two.style.opacity=t>=z.two?1:0}}
  function draw(){g.globalAlpha=1;g.fillStyle="#080d10";g.fillRect(0,0,W,H);if(!(t>47.4&&t<57.8))tags.forEach(x=>x.style.opacity=0);for(const[a,b,f]of SCENES){if(t<a||t>b)continue;f(Math.min(a?clamp((t-a)/.7):clamp(t/1.4),clamp((b-t)/.6)));g.globalAlpha=1}
    const v=g.createRadialGradient(W/2,H/2,S*.35,W/2,H/2,Math.hypot(W,H)*.56);v.addColorStop(0,"#0000");v.addColorStop(1,"#000c");g.fillStyle=v;g.fillRect(0,0,W,H);say()}
  const tick=now=>{if(!on)return;const was=t;t=Math.min(END,t+Math.min(.1,(now-last)/1000));last=now;for(const[a,f]of CUES)if(a>=was&&a<t||(a===0&&was===0))f(B);bar.value=t;draw();if(now>idle)R.classList.add("quiet");if(t>=END){stop(true);return}raf=requestAnimationFrame(tick)};
  const gate=q(".gate"),pp=q(".pp"),clip=q(".clip"),film=q(".clip video");
  const showClip=()=>{gate.hidden=true;clip.hidden=false;R.classList.add("filming");film.currentTime=0;film.muted=!B.on;film.play().catch(()=>{});film.focus({preventScroll:true})},endClip=()=>{film.pause();clip.hidden=true;R.classList.remove("filming");gate.hidden=false;q(".go").focus({preventScroll:true})};
  if(clip){film.onended=endClip;film.onerror=()=>{if(!clip.hidden)endClip()};q(".pass").onclick=endClip;q(".toclip").onclick=showClip}
  function stop(end){on=false;cancelAnimationFrame(raf);pp.textContent=end?"Play again":"Play";R.classList.remove("quiet");if(end){ended=true;B.chord([36.7],0,120);gate.hidden=false;gate.querySelector("h1").textContent="What happens next is up to you";gate.querySelector("p").textContent=`Session ${session.number+1} begins now.`;q(".go").textContent="Play again";if(clip){q(".toclip").textContent="Watch the clip";gate.hidden=true;clearTimeout(wait);wait=setTimeout(()=>{if(ended&&!on)showClip()},1400)}}else B.pause()}
  function play(){if(on)return;clearTimeout(wait);if(ended||t>=END){t=0;ended=false}B.start();gate.hidden=true;R.classList.add("begun");on=true;pp.textContent="Pause";last=performance.now();idle=last+2200;raf=requestAnimationFrame(tick)}
  const wake=()=>{idle=performance.now()+2200;R.classList.remove("quiet")},sound=()=>q(".mute").textContent=B.on?"Sound on":"Sound off";sound();
  q(".go").onclick=()=>{play();R.focus({preventScroll:true})};pp.onclick=()=>on?stop():play();bar.oninput=()=>{clearTimeout(wait);t=+bar.value;ended=false;gate.hidden=true;R.classList.add("begun");wake();draw()};q(".mute").onclick=()=>{B.toggle();sound()};q(".shut").onclick=close;
  const F=q(".fs");if(!R.requestFullscreen)F.hidden=true;F.onclick=()=>document.fullscreenElement?document.exitFullscreen():R.requestFullscreen().catch(()=>{});const full=()=>F.textContent=document.fullscreenElement?"Exit full screen":"Full screen";
  const key=e=>{if(clip&&!clip.hidden){if(e.key==="Escape"&&!document.fullscreenElement)close();return}if(e.target.closest?.("input,button,a")&&e.key!=="Escape")return;if(e.key===" "){e.preventDefault();on?stop():play();wake()}else if(e.key==="Escape"&&!document.fullscreenElement)close();else if(e.key==="ArrowRight"||e.key==="ArrowLeft"){t=clamp(t+(e.key==="ArrowRight"?4:-4),0,END-.1);bar.value=t;wake();draw()}};
  const hide=()=>{if(document.hidden&&on)stop()};document.addEventListener("keydown",key);document.addEventListener("fullscreenchange",full);document.addEventListener("visibilitychange",hide);R.addEventListener("pointermove",wake);R.addEventListener("pointerdown",wake);
  const ro=new ResizeObserver(size);ro.observe(R);t=3.4;size();words.innerHTML="";said=null;t=0;q(".go").focus({preventScroll:true});
  return()=>{on=false;clearTimeout(wait);film?.pause();cancelAnimationFrame(raf);B.end();ro.disconnect();document.removeEventListener("keydown",key);document.removeEventListener("fullscreenchange",full);document.removeEventListener("visibilitychange",hide);if(document.fullscreenElement)document.exitFullscreen()}}
