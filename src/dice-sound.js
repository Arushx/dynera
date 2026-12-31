// Every dice sound, made on the spot. Nothing is loaded.
let ac=null,bus=null,hiss=null;
const quiet=()=>{try{return localStorage.getItem("dice-quiet")==="1"}catch{return false}};
/** Call from a tap or a roll, so the browser lets sound through. */
export function wake(){if(quiet()){hush();return}try{ac??=new AudioContext();ac.resume?.().catch?.(()=>{})}catch{}}
/** Starts a fresh channel for one throw. */
export function open(){hush();try{if(!ac||quiet())return;bus=ac.createGain();bus.gain.value=1;const c=ac.createDynamicsCompressor();bus.connect(c).connect(ac.destination);bus.c=c}catch{bus=null}}
export function hush(soft=.12){const b=bus;bus=null;if(!b||!ac)return;try{b.gain.setTargetAtTime(0,ac.currentTime,soft/3);setTimeout(()=>{try{b.disconnect();b.c.disconnect()}catch{}},soft*1000+200)}catch{}}
const live=()=>ac&&bus&&ac.state==="running"&&!quiet();
const noise=()=>{if(hiss)return hiss;const n=ac.sampleRate*2|0,b=ac.createBuffer(1,n,ac.sampleRate),a=b.getChannelData(0);for(let i=0;i<n;i++)a[i]=Math.random()*2-1;return hiss=b};
function tone(f,{t=0,len=.6,v=.1,type="sine",to=0,at=.005,vib=0}={}){const s=ac.currentTime+t,o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.setValueAtTime(f,s);if(to)o.frequency.exponentialRampToValueAtTime(to,s+len);if(vib){const l=ac.createOscillator(),lg=ac.createGain();l.frequency.value=vib;lg.gain.value=f*.03;l.connect(lg).connect(o.frequency);l.start(s);l.stop(s+len)}g.gain.setValueAtTime(0,s);g.gain.linearRampToValueAtTime(v,s+at);g.gain.exponentialRampToValueAtTime(.0004,s+len);o.connect(g).connect(bus);o.start(s);o.stop(s+len+.02)}
function wind({t=0,len=.5,v=.2,f=800,to=0,q=1,type="bandpass",at=.02}={}){const s=ac.currentTime+t,b=ac.createBufferSource(),fl=ac.createBiquadFilter(),g=ac.createGain();b.buffer=noise();b.loop=true;fl.type=type;fl.Q.value=q;fl.frequency.setValueAtTime(f,s);if(to)fl.frequency.exponentialRampToValueAtTime(to,s+len);g.gain.setValueAtTime(0,s);g.gain.linearRampToValueAtTime(v,s+at);g.gain.exponentialRampToValueAtTime(.0004,s+len);b.connect(fl).connect(g).connect(bus);b.start(s,Math.random());b.stop(s+len+.02)}
const go=fn=>{try{if(live())fn()}catch{}};
/** One knock on the table. pitch and ring come from the skin. */
export const knock=(v,d,[pitch,ring]=[1,0])=>go(()=>{const f=(d===4?2900:d===20?1700:2200)*(.85+Math.random()*.3)*pitch;wind({len:.05,v:.8*v,f,q:1.6,at:.001});if(pitch<.9)tone(170*pitch+60,{len:.07,v:.16*v,to:60});if(ring){tone(f*.9,{len:.12+ring*.7,v:.05*v*(.4+ring)});tone(f*1.53,{len:.08+ring*.4,v:.022*v*(.4+ring)})}});
const notes=(L,gap,o)=>L.forEach((f,i)=>tone(f,{t:i*gap,...o}));
const LAND={embers(){wind({len:1.5,v:.34,f:300,to:120,q:.5,type:"lowpass",at:.06});for(let i=0;i<9;i++)wind({t:i*.05,len:.09,v:.12,f:1500+Math.random()*2600,q:4,at:.002});tone(82,{len:1.1,v:.26,to:55});notes([330,415,494],.06,{t:.1,len:1.2,v:.035,type:"triangle",at:.03})},
ripple(){tone(95,{len:1.5,v:.2,to:62,vib:5,at:.12});tone(190,{len:1.3,v:.07,to:128,vib:5,at:.1});notes([523,659,784],.09,{len:1.1,v:.035,at:.03})},
steam(){notes([1175,1480,1760,2349],.075,{len:1,v:.045});wind({len:1.2,v:.035,f:5200,q:.6,at:.3})},
lightning(){wind({len:.55,v:.5,f:3800,to:260,q:.7,at:.002});tone(75,{len:.9,v:.3,to:38});notes([1568,2093],.05,{len:.4,v:.03,type:"triangle"})},
gears(){for(let i=0;i<5;i++)wind({t:i*.07,len:.03,v:.25,f:2600+i*160,q:7,at:.001});tone(110,{t:.1,len:1.2,v:.12,type:"triangle"});notes([440,554,659],.0,{t:.36,len:1.2,v:.04})},
petals(){tone(58,{len:.35,v:.35,to:40});tone(58,{t:.32,len:.5,v:.28,to:38});wind({len:.9,v:.06,f:420,q:.8,at:.2});notes([311,370,466],.05,{len:1.2,v:.03,at:.08})},
feathers(){for(let i=0;i<4;i++)wind({t:i*.1,len:.16,v:.1,f:620+i*70,q:.8,at:.05});tone(392,{t:.12,len:.32,v:.1,to:360,at:.05,vib:7});tone(392,{t:.5,len:.6,v:.1,to:330,at:.05,vib:7})}};
export const landing=k=>go(()=>LAND[k]?.());
const clang=(t,v)=>{for(const[f,k]of[[523,1],[1187,.6],[1979,.45],[2833,.3]])tone(f*(.99+Math.random()*.02),{t,len:.5+k*.9,v:v*k,at:.002});wind({t,len:.06,v:v*2.4,f:3200,q:1.2,at:.001})};
const START={forge(){for(let i=0;i<9;i++){tone(62+i*7,{t:.08+i*.085,len:.55,v:.13,to:48+i*6,at:.03});wind({t:.08+i*.085,len:.4,v:.09,f:420+i*70,to:200,q:.7,at:.04})}wind({len:2.6,v:.3,f:140,to:320,q:.4,type:"lowpass",at:1})},
whale(){tone(70,{len:2.4,v:.24,to:145,vib:3.2,at:.5});tone(141,{t:.1,len:2.2,v:.09,to:300,vib:3.2,at:.6});wind({len:2.4,v:.1,f:180,q:.4,type:"lowpass",at:.8})},
storm(){wind({len:3.6,v:.5,f:120,to:260,q:.5,type:"lowpass",at:.7});tone(42,{len:3,v:.22,to:58,at:.6})},
glass(){for(let i=0;i<16;i++)tone([1319,1568,1760,2093,2637,3136][Math.random()*6|0]*(Math.random()<.3?2:1),{t:Math.random()*1.15,len:.35+Math.random()*.5,v:.02+Math.random()*.02});wind({len:1.3,v:.025,f:7000,q:.5,at:.7})}},
MID={forge(){clang(0,.09);wind({len:1.1,v:.5,f:1500,to:200,q:.5,at:.01});tone(58,{len:.9,v:.32,to:34})},whale(){wind({len:1.3,v:.6,f:900,to:240,q:.4,type:"lowpass",at:.05});wind({len:1,v:.14,f:4500,to:1600,q:.5,at:.06});tone(52,{len:.9,v:.34,to:34})},storm(){wind({len:.8,v:.55,f:2600,to:180,q:.6,at:.004});tone(64,{len:1.1,v:.34,to:32})},glass(){notes([523,659,784,1047,1319],.045,{len:1,v:.05})}},
END={forge(){clang(0,.13);tone(49,{len:2,v:.32,to:41,at:.01});notes([147,220,294,370],0,{t:.05,len:2.2,v:.06,type:"triangle",at:.08});notes([587,740,880,1109,1480],.07,{t:.12,len:1.6,v:.032,at:.01});wind({len:1.4,v:.22,f:700,to:180,q:.5,type:"lowpass",at:.05})},whale(){notes([98,147,196,294],0,{len:2.2,v:.09,at:.05});notes([587,740,880,1175],.08,{len:1.8,v:.04,at:.02});wind({len:1.7,v:.2,f:1400,to:260,q:.4,at:.12});tone(150,{t:.25,len:1.6,v:.12,to:84,vib:4,at:.2})},storm(){wind({len:.9,v:.75,f:5200,to:160,q:.5,at:.002});tone(58,{len:1.7,v:.4,to:28});wind({t:.12,len:1.8,v:.3,f:190,q:.4,type:"lowpass",at:.1});notes([294,440,587],0,{t:.1,len:1.6,v:.04,type:"triangle",at:.05})},glass(){notes([262,392,523,659],0,{len:2.4,v:.06,at:.02});notes([1047,1319,1568,2093,2637,3136],.06,{len:1.5,v:.035})}};
export const secret=(kind,part)=>go(()=>({start:START,mid:MID,end:END})[part][kind]?.());
