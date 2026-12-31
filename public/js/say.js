import {esc} from "./lore.js";import {call} from "./scribe.js";import {respell,okIpa,parse,robot,sound,guess,tidy,PAD} from "./ipa.js";
if(typeof document!=="undefined"&&!document.querySelector("link[data-saycss]")){const l=document.createElement("link");l.rel="stylesheet";l.href="/css/say.css";l.dataset.saycss="";document.head.append(l)}
// How names are said: a small line under the name with IPA, an easy spelling and a button to hear it.
let data=null;export const loadSay=()=>data?Promise.resolve(data):fetch("/data/say.json").then(r=>r.json()).then(d=>data={...d,has:new Set(d.files)}).catch(()=>({given:{},guess:{},has:new Set()}));
const KINDS=new Set(["hero","person","god","place","faction"]),ICON=`<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M4 9v6h4l5 4.5v-15L8 9z"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M16.2 8.8a4.6 4.6 0 0 1 0 6.4M18.8 6.2a8.2 8.2 0 0 1 0 11.6"/></svg>`;
export const known=(lore,d,e)=>lore.say.find(x=>x.id===e.id)||d.given[e.id]||null;
export const maybe=(d,e)=>d.guess[e.id]||(!d.given[e.id]&&KINDS.has(e.type)&&e.tmp?{w:e.name,ipa:guess(e.name)}:null);
// The recorded voice when there is one for exactly these sounds. Otherwise a small synthesiser that reads any IPA.
let voice=null,now=null,ctx=null;
export async function play(ipa,btn){
  const d=await loadSay(),on=x=>btn?.classList.toggle("on",x);now?.();let off=false;now=()=>{off=true;on(false)};on(true);
  try{const f=sound(ipa);if(d.has.has(f)){const a=new Audio("/say/"+f+".mp3"),was=now;now=()=>{a.pause();was()};await a.play();await new Promise(r=>{a.onended=a.onerror=a.onpause=r});return}
    ctx??=new (window.AudioContext||window.webkitAudioContext)();ctx.resume();voice??=import("./voice.js").catch(e=>{voice=null;throw e});const{speak}=await voice;if(off)return;const buf=await ctx.decodeAudioData(speak(robot(ipa)));if(off)return;
    const s=ctx.createBufferSource();s.buffer=buf;s.connect(ctx.destination);const was=now;now=()=>{try{s.stop()}catch{}was()};s.start();await new Promise(r=>s.onended=r)}
  catch(e){console.warn(e);if(btn)btn.title="This browser couldn't play the sound."}finally{if(!off)on(false)}}
document.addEventListener("click",e=>{const b=e.target.closest("[data-say]");if(b){e.preventDefault();play(b.dataset.say,b)}});
const slash=s=>"/"+s.trim().replace(/^[/[]|[/\]]$/g,"")+"/";
// An entry's name for its page heading, with a button to hear it. The button never wraps onto a line by itself.
export function heading(lore,d,e){const k=known(lore,d,e),g=k?.ipa?k:!k&&maybe(d,e);if(!g?.ipa)return esc(e.name);const at=e.name.lastIndexOf(" ")+1,t=`Hear how ${g.w} is said`;
  return`${esc(e.name.slice(0,at))}<span class="hname">${esc(e.name.slice(at))}<button type="button" class="spk hear" data-say="${esc(g.ipa)}" aria-label="${esc(t)}" title="${esc(k?t:"Hear a suggested pronunciation")}">${ICON}</button></span>`}
export function line(lore,d,e,{edit=true,button=true}={}){const k=known(lore,d,e);if(!k)return edit&&maybe(d,e)?`<p class="hows"><button type="button" class="addsay" data-setsay="${e.id}">How is this said?</button></p>`:"";
  const as=k.as||(k.ipa?respell(k.ipa):""),other=k.w.toLowerCase()!==e.name.toLowerCase();
  return`<p class="hows">${k.ipa&&button?`<button type="button" class="spk" data-say="${esc(k.ipa)}" aria-label="Hear how ${esc(k.w)} is said">${ICON}</button>`:""}${other?`<span class="sw">${esc(k.w)}</span>`:""}${k.ipa?`<span class="ipa" title="International Phonetic Alphabet">${esc(slash(k.ipa))}</span>`:""}${as?`<span class="as">${esc(as)}</span>`:""}${edit?`<button type="button" class="linkish" data-setsay="${e.id}">Change</button>`:""}</p>`}
const box=(cls,label,html)=>{const d=document.createElement("dialog");d.className="small "+cls;d.setAttribute("aria-label",label);d.innerHTML=html;document.body.append(d);d.onclick=e=>{if(e.target===d||e.target.closest(".x,.no"))d.close()};const shut=()=>d.close();d.onclose=()=>{d.remove();removeEventListener("hashchange",shut)};addEventListener("hashchange",shut);d.showModal();return d};
const pass=()=>`<div class="field"><label for="dkey">Passphrase</label><input id="dkey" type="password" required autocomplete="current-password" value="${esc(sessionStorage.getItem("scribe-key")||"")}"></div>`;
export async function editSay({lore,e,onSaved}){
  const d=await loadSay(),k=known(lore,d,e),g=maybe(d,e),w=k?.w||g?.w||e.name,first=k?.ipa||g?.ipa||guess(e.name);
  const D=box("saybox","How "+w+" is said",`<form><header><h2>How is ${esc(w)} said?</h2><button type="button" class="x" aria-label="Close">×</button></header>
  <p>${k?"This is what the site shows now.":"This is a guess from the spelling. Listen to it, then change what's wrong."}</p>
  <div class="field"><label for="dipa">IPA</label><div class="playrow"><input id="dipa" value="${esc(first.replace(/^\/|\/$/g,""))}" maxlength="150" autocomplete="off" autocapitalize="off" spellcheck="false"><button type="button" class="spk big" aria-label="Hear it">${ICON}<span>Hear it</span></button></div><p class="sounds" role="status"></p></div>
  <details class="pad"><summary>Sounds to tap in</summary><div>${PAD.map(([s,x])=>`<button type="button" data-p="${s}"><b>${s}</b><span>${x}</span></button>`).join("")}</div></details>
  <div class="field"><label for="das">Easy spelling (optional)</label><input id="das" value="${esc(k?.as||"")}" maxlength="150" autocomplete="off" placeholder="${esc(respell(first))}"><small>Leave this empty to use the one worked out from the IPA.</small></div>${pass()}
  <div class="acts"><button class="btn">Save</button><button type="button" class="btn ghost no">Cancel</button></div><p class="note" role="alert" hidden></p></form>`);
  const q=s=>D.querySelector(s),I=q("#dipa"),say=q(".sounds"),hear=q(".spk"),err=m=>{q(".note").hidden=!m;q(".note").textContent=m||""};
  const check=()=>{const v=I.value,p=parse(v),ok=okIpa(v);hear.disabled=!ok;say.textContent=!tidy(v)?"Type or tap in some sounds.":p.bad.length?`Not a sound I know: ${p.bad.join(" ")}`:ok?`Sounds like ${respell(v)}`:"Add a vowel.";say.classList.toggle("bad",!ok);q("#das").placeholder=ok?respell(v):"";return ok};check();I.oninput=check;hear.onclick=()=>check()&&play(I.value,hear);
  q(".pad").onclick=x=>{const b=x.target.closest("[data-p]");if(!b)return;const at=I.selectionStart??I.value.length,z=I.selectionEnd??at;I.setRangeText(b.dataset.p,at,z,"end");check();I.focus()};
  q("form").onsubmit=async x=>{x.preventDefault();if(!check())return I.focus();const b=q(".btn"),key=q("#dkey").value;b.disabled=true;b.textContent="Saving";err("");try{const r=await call({key,step:"say-save",before:k?.ipa||"",item:{id:e.id,w,ipa:I.value.trim(),as:q("#das").value.trim()}});sessionStorage.setItem("scribe-key",key);D.close();await onSaved(r.say,r.logged)}catch(y){b.disabled=false;b.textContent="Save";err(y.message)}};
  if(!matchMedia("(pointer:coarse)").matches)I.focus()}
// Corrects a word or a name everywhere it's written.
export function fixSpelling({lore,from="",onSaved}){
  const texts=[lore.sessions,lore.notes].flat().map(({_local,entities,links,...s})=>JSON.stringify(s)).join("\n"),names=[...lore.ents.values()].map(e=>[e.name,...e.aliases,...e.notes.map(n=>n.text)].join("\n")).join("\n"),docs=(lore.comp?.docs||[]).map(d=>lore.ren(d.title+"\n"+(d.text||""))).join("\n"),all=texts+"\n"+names+"\n"+docs;
  const D=box("spellbox","Fix a spelling",`<form><header><h2>Fix a spelling</h2><button type="button" class="x" aria-label="Close">×</button></header><p>It changes everywhere it's written, including sessions added later.</p>
  <div class="field"><label for="sfrom">Spelled wrong</label><input id="sfrom" required minlength="3" maxlength="120" value="${esc(from)}" autocomplete="off" spellcheck="false"></div><div class="field"><label for="sto">Should be</label><input id="sto" required maxlength="120" autocomplete="off" spellcheck="false"></div><p class="sounds" role="status"></p>${pass()}
  <div class="acts"><button class="btn">Fix it everywhere</button><button type="button" class="btn ghost no">Cancel</button></div><p class="note" role="alert" hidden></p></form>`);
  const q=s=>D.querySelector(s),F=q("#sfrom"),T=q("#sto"),err=m=>{q(".note").hidden=!m;q(".note").textContent=m||""};
  const count=()=>{const w=F.value.trim();if(w.length<3)return q(".sounds").textContent="";const n=(all.match(new RegExp("(?<![\\p{L}\\d])"+w.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"(?![\\p{L}\\d])","gu"))||[]).length;q(".sounds").textContent=n?`Written in ${n} ${n===1?"place":"places"}.`:"That isn't written anywhere on the site. Capitals have to match.";return n};count();F.oninput=count;(from?T:F).focus();
  q("form").onsubmit=async x=>{x.preventDefault();const a=F.value.trim(),z=T.value.trim(),n=count();if(!n)return F.focus();if(a===z)return err("Those are the same.");if(/^\p{Ll}/u.test(a)&&n>15&&!confirm(`“${a}” is written in ${n} places. Change all of them?`))return;const b=q(".btn"),key=q("#dkey").value;b.disabled=true;b.textContent="Fixing";err("");
    try{const r=await call({key,step:"spell-save",from:a,to:z,href:location.hash});sessionStorage.setItem("scribe-key",key);D.close();await onSaved(r.spell,r.logged)}catch(y){b.disabled=false;b.textContent="Fix it everywhere";err(y.message)}}}
