// Sounds for opening cases, all made here. Every sound is a few soft layers through one shared room echo and a limiter, so nothing is ever harsh.
let C=null,out=null,wet=null,noiseBuf=null;const quiet=()=>{try{return localStorage.getItem("dice-quiet")==="1"}catch{return false}};
export const muted=quiet,setMuted=v=>{try{v?localStorage.setItem("dice-quiet","1"):localStorage.removeItem("dice-quiet")}catch{}if(out)out.gain.setTargetAtTime(v?0:.8,C.currentTime,.03)};
/** Call from a tap or key press, or the browser won't allow sound. */
export function wake(){try{if(C){C.resume();out.gain.value=quiet()?0:.8;return}C=new AudioContext();out=C.createGain();out.gain.value=quiet()?0:.8;const lim=C.createDynamicsCompressor();lim.threshold.value=-14;lim.ratio.value=8;lim.attack.value=.004;lim.release.value=.2;const top=C.createBiquadFilter();top.type="lowpass";top.frequency.value=9000;out.connect(top).connect(lim).connect(C.destination);
  const n=C.sampleRate*2.6|0,b=C.createBuffer(2,n,C.sampleRate);for(let c=0;c<2;c++){const d=b.getChannelData(c);let l=0;for(let i=0;i<n;i++){l=l*.55+(Math.random()*2-1)*.45;d[i]=l*(1-i/n)**3.4}}const v=C.createConvolver();v.buffer=b;wet=C.createGain();wet.gain.value=.55;wet.connect(v).connect(out);
  noiseBuf=C.createBuffer(1,C.sampleRate*2,C.sampleRate);const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}catch{C=null}}
export function hushAll(){if(C)out.gain.setTargetAtTime(0,C.currentTime,.08)}
export function rest(){const c=C;C=null;c?.close?.().catch(()=>{})}
const live=()=>C&&C.state==="running"&&!quiet();
// Tone with a soft start and a natural fade. `to` slides the pitch, `room` sends some to the echo.
function tone(f,{d=.4,g=.2,at=0,type="sine",to=0,a=.006,room=.3,cut=0}={}){const t=C.currentTime+at,o=C.createOscillator(),e=C.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(to)o.frequency.exponentialRampToValueAtTime(to,t+d);e.gain.setValueAtTime(0,t);e.gain.linearRampToValueAtTime(g,t+a);e.gain.exponentialRampToValueAtTime(.0004,t+Math.max(d,a+.02));let n=o;if(cut){const l=C.createBiquadFilter();l.type="lowpass";l.frequency.setValueAtTime(cut*.35,t);l.frequency.linearRampToValueAtTime(cut,t+a+.05);l.frequency.exponentialRampToValueAtTime(cut*.3,t+d);n=o.connect(l)}n.connect(e);e.connect(out);if(room){const s=C.createGain();s.gain.value=room;e.connect(s).connect(wet)}o.start(t);o.stop(t+d+.1)}
function hiss({d=.3,g=.2,at=0,f=1200,to=0,q=.8,type="bandpass",a=.004,room=.2}={}){const t=C.currentTime+at,s=C.createBufferSource(),l=C.createBiquadFilter(),e=C.createGain();s.buffer=noiseBuf;l.type=type;l.Q.value=q;l.frequency.setValueAtTime(f,t);if(to)l.frequency.exponentialRampToValueAtTime(to,t+d);e.gain.setValueAtTime(0,t);e.gain.linearRampToValueAtTime(g,t+a);e.gain.exponentialRampToValueAtTime(.0004,t+d);s.connect(l).connect(e);e.connect(out);if(room){const r=C.createGain();r.gain.value=room;e.connect(r).connect(wet)}s.start(t,Math.random()*1.2,d+.1)}
const n=(k,b=293.66)=>b*2**(k/12);
// A struck bell: a few overtones that fade at different speeds.
const bell=(f,g=.1,at=0,d=1.6)=>[[1,1,1],[2.01,.5,.7],[2.99,.22,.45],[4.17,.12,.3]].forEach(([m,v,l])=>tone(f*m,{g:g*v,at,d:d*l,room:.7}));
const pad=(f,g=.05,at=0,d=3,a=.25)=>{for(const c of[-4,3])tone(f*2**(c/1200),{g,at,d,a,type:"sawtooth",cut:1500,room:.6});tone(f/2,{g:g*.9,at,d,a,room:.4})};
const WOOD={"sertoq-market":1,"lethe-wreck":.8,"honata-reliquary":1.5,"nachtenburg-strongbox":.62};let body=1,made="",lastTick=0;
export const material=id=>{body=WOOD[id]||1;made=id};
const PLAY={
  drop(){hiss({d:.38,f:300,to:900,g:.05,q:.6,a:.2})},
  land(){tone(95*body,{d:.34,g:.5,to:44*body,room:.25});tone(210*body,{d:.12,g:.16,to:130*body,type:"triangle"});hiss({d:.16,f:420*body,g:.3,q:.7,type:"lowpass"});hiss({d:.5,f:1800,to:500,g:.03,at:.05})},
  rattle(p=1){for(let i=0;i<4;i++){const at=i*.062+Math.random()*.016;tone((150+Math.random()*50)*body,{d:.09,g:.17*p*(1-i*.15),at,to:95*body,type:"triangle",room:.2});hiss({d:.05,f:(900+Math.random()*700)*body,g:.13*p,at,q:2.5})}tone(58,{d:.4,g:.14*p,to:50,a:.05})},
  latch(){hiss({d:.03,f:3200*body**.4,g:.2,q:4});tone(1240*body**.3,{d:.16,g:.06,type:"triangle"});tone(1870*body**.3,{d:.25,g:.03,at:.01});tone(170*body,{d:.1,g:.24,to:110,at:.1});hiss({d:.05,f:1700,g:.18,q:3,at:.1})},
  open(){for(let i=0;i<5;i++)hiss({d:.07,f:260+i*55,g:.07,q:9,at:i*.045});hiss({d:1.1,f:260,to:4200,g:.13,q:.7,a:.35,room:.6});tone(110,{d:1.2,g:.16,to:220,a:.4,room:.5});[0,7,12,16,19,24].forEach((k,i)=>bell(n(k),.03,.18+i*.075,1.5))},
  // Cards flicking past the needle. The pitch rises with speed and each click gets a little fuller as it slows.
  tick(v=0){const t=C.currentTime;if(t-lastTick<.026)return;lastTick=t;const s=Math.min(1,v/26),slow=1-s;tone(520+900*s+Math.random()*30,{d:.035+.05*slow,g:.055+.075*slow,type:"triangle",room:.12+.2*slow});hiss({d:.018+.012*slow,f:2300+1500*s,g:.07+.05*slow,q:2.2,room:.05});if(slow>.6)tone(180,{d:.07,g:.1*slow,to:120,room:.2})},
  stop(){tone(130,{d:.22,g:.26,to:80});hiss({d:.06,f:900,g:.14,q:1.5});bell(n(12),.03,.02,.8)},
  hush(){hiss({d:1.5,f:1400,to:120,g:.09,q:.6,a:.5,type:"lowpass"});for(const at of[.1,.85,1.6]){tone(58,{d:.26,g:.42,to:42,at,room:.15});tone(52,{d:.24,g:.28,to:38,at:at+.21,room:.15})}},
  swell(){hiss({d:.55,f:300,to:5200,g:.15,q:.6,a:.45});tone(146.8,{d:.55,g:.12,to:587,a:.4,room:.4})},
  burst(r){const boom=(g,d=.7)=>{tone(92,{d,g,to:34,room:.3});hiss({d:d*.6,f:700,to:120,g:g*.45,type:"lowpass"})};
    if(r==="common"){hiss({d:.22,f:700,to:2400,g:.07,a:.03});[12,19].forEach((k,i)=>bell(n(k),.07,i*.07,.9));tone(147,{d:.2,g:.12})}
    else if(r==="uncommon"){hiss({d:.3,f:700,to:3000,g:.08,a:.04});[12,16,19].forEach((k,i)=>bell(n(k),.075,i*.075,1.1));tone(147,{d:.4,g:.14})}
    else if(r==="rare"){boom(.22,.5);[7,12,16,19,24].forEach((k,i)=>bell(n(k),.075,.02+i*.07,1.5));pad(n(0),.02,0,1.8)}
    else if(r==="epic"){boom(.42);hiss({d:1.3,f:3800,to:900,g:.06,q:.5,room:.8});[0,7,12].forEach(k=>pad(n(k),.032,0,3));[12,15,19,24,27,31].forEach((k,i)=>bell(n(k),.075,.05+i*.085,2))}
    else if(r==="legendary"){boom(.6,1.1);hiss({d:2,f:4600,to:900,g:.07,q:.5,room:.9});[[0,[-12,0,7,12,16]],[.95,[-7,5,9,12,17]],[1.7,[-12,0,7,16,19]]].forEach(([at,c],j)=>c.forEach(k=>pad(n(k),.03,at,j===2?4.2:1.5,j?.12:.05)));[12,16,19,24].forEach((k,i)=>bell(n(k),.09,.04+i*.09,1.8));[17,21,24].forEach((k,i)=>bell(n(k),.08,.95+i*.08,1.6));[19,24,28,31,36].forEach((k,i)=>bell(n(k),.09,1.7+i*.1,3));tone(73.4,{d:3.8,g:.2,at:1.7,a:.05})}
    else{boom(.6,1.4);[[0,[-12,-5,3,10,14]],[1.1,[-14,-2,5,12,17]],[2.2,[-12,0,7,14,19,24]]].forEach(([at,c],j)=>c.forEach(k=>pad(n(k),.03,at,j===2?5:1.8,.2)));for(let i=0;i<14;i++)bell(n([12,14,19,22,24,26,31][i%7]+(i>6?12:0)),.055,.1+i*.16,2.4);tone(55,{d:5,g:.22,at:.1,a:.4})}},
  silence(){hiss({d:.9,f:900,to:70,g:.1,type:"lowpass",a:.02,room:.1});tone(120,{d:1,g:.16,to:28,room:.1})},
  crack(k=.5){for(let i=0;i<4+k*6;i++)hiss({d:.03+Math.random()*.05,f:2400+Math.random()*3600,g:.07+k*.06,q:5,at:Math.random()*.11*(1+k),room:.5});tone(1900+Math.random()*500,{d:.35,g:.022,room:.8});tone(85,{d:.3,g:.2+.15*k,to:45})},
  smash(){tone(70,{d:1.2,g:.5,to:26});hiss({d:.7,f:3400,to:1300,g:.16,q:.6,room:.8});for(let i=0;i<26;i++)tone(1500+Math.random()*3300,{d:.16+Math.random()*.5,g:.014+Math.random()*.02,at:Math.random()**1.7*1.2,room:.8})},
  count(k=0){tone(n(12+k*12),{d:.05,g:.035,type:"triangle",room:.15})},
  coin(){bell(n(19),.07,0,.8);bell(n(24),.07,.09,1.2)},
  trade(){[0,7,12,16].forEach((k,i)=>bell(n(k),.07,i*.09,1.4))},no(){tone(180,{d:.18,g:.12,to:130,type:"triangle"})},pick(){tone(660,{d:.06,g:.05,type:"triangle",room:.1})}};
// Struck iron: overtones that don't line up, over a dull thud.
const clank=(f,g=.1,at=0,d=.9)=>[[1,1,1],[1.47,.7,.8],[2.09,.55,.6],[2.76,.4,.45],[3.71,.25,.3]].forEach(([m,v,l])=>tone(f*m*(1+Math.random()*.006),{g:g*v,at,d:d*l,a:.002,room:.55}));
const roar=(d,g,at=0,up=900)=>{hiss({d,g,at,f:130,to:up,q:.5,a:d*.45,type:"lowpass",room:.35});tone(49,{d,g:g*1.1,at,a:d*.4,to:62,room:.2})};
const IRON={
  drop(){hiss({d:.34,f:160,to:620,g:.07,q:.6,a:.22});tone(150,{d:.32,g:.05,to:70,a:.05})},
  land(){tone(62,{d:.7,g:.62,to:30,room:.35});hiss({d:.22,f:300,g:.36,q:.6,type:"lowpass"});clank(131,.12,0,1.5);clank(196,.05,.03,1.1);hiss({d:.9,f:1300,to:300,g:.035,at:.07,room:.5});clank(262,.03,.21,.5)},
  // Nine furnaces, nine rising notes.
  nine(i=0){const f=n([-12,-9,-5,-2,0,3,7,10,12][i]);hiss({d:.26,f:380+i*70,to:1500+i*150,g:.085,q:.8,a:.03,room:.4});tone(70+i*4,{d:.2,g:.22,to:46,a:.004});tone(f,{d:.7,g:.055,a:.02,type:"triangle",room:.7});bell(f*2,.022,.01,.9)},
  strain(){roar(.8,.17,0,1500);for(let i=0;i<9;i++)clank(170+Math.random()*60,.018+i*.004,.1+i*.062,.12);tone(98,{d:.7,g:.06,to:131,a:.4,type:"sawtooth",cut:500})},
  latch(){hiss({d:.05,f:2600,g:.2,q:2});clank(233,.13,0,.8);hiss({d:.24,f:3300,to:1500,g:.08,q:4,at:.02});tone(110,{d:.16,g:.3,to:60})},
  clang(){clank(147,.15,0,1.7);clank(311,.06,.012,1.2);tone(78,{d:.3,g:.36,to:40});hiss({d:.08,f:900,g:.2,q:1});clank(156,.06,.15,.8);clank(165,.03,.24,.5)},
  open(){for(let i=0;i<4;i++)clank(88+i*9,.03,i*.07,.3);roar(1.7,.3,0,2600);hiss({d:1.3,f:320,to:4600,g:.1,q:.7,a:.3,room:.7});for(let i=0;i<12;i++)hiss({d:.025,f:2200+Math.random()*2600,g:.05,q:5,at:.3+Math.random()*1.1});[-12,-5,0,3,7,12].forEach((k,i)=>pad(n(k),.018,.1+i*.05,2.4,.3));[12,15,19,24].forEach((k,i)=>bell(n(k),.03,.3+i*.09,1.6))}};
PLAY.blaze=()=>{tone(60,{d:1.5,g:.5,to:26});roar(2,.34,0,3400);for(let i=0;i<30;i++)hiss({d:.03+Math.random()*.05,f:1800+Math.random()*3800,g:.05+Math.random()*.05,q:5,at:Math.random()*1.5,room:.4});for(let i=0;i<9;i++)bell(n([-12,-9,-5,-2,0,3,7,10,12][i]+12),.03,.25+i*.09,1.8)};
export function play(name,...a){const f=made==="nachtenburg-strongbox"&&IRON[name]||PLAY[name];if(!live()||!f)return;try{f(...a)}catch{}}
