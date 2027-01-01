import {css,h,ask,toast,icon} from "./pc/ui.js";import * as store from "./pc/store.js";import {face,shrink} from "./face.js";import {loginHref} from "./account.js";
// The group's live chat. It asks the server for news every few seconds while the page is open, and slows down when nobody is talking.
const KEY="scribe-key",DRAFT="chat-draft",MAX=1000,newId=()=>[...crypto.getRandomValues(new Uint8Array(12))].map(x=>x.toString(16).padStart(2,"0")).join("");
const safe=f=>{try{return f()}catch{return null}},time=t=>new Date(t).toLocaleTimeString([],{hour:"numeric",minute:"2-digit"});
const day=t=>{const d=new Date(t),n=new Date,y=new Date;y.setDate(n.getDate()-1);return d.toDateString()===n.toDateString()?"Today":d.toDateString()===y.toDateString()?"Yesterday":d.toLocaleDateString([],{weekday:"long",month:"long",day:"numeric",...(d.getFullYear()===n.getFullYear()?{}:{year:"numeric"})})};
const links=s=>String(s).split(/(https?:\/\/[^\s<>"']+)/g).map((p,i)=>{if(i%2===0)return h(p);const end=/[.,!?;:)\]]+$/.exec(p)?.[0]||"",u=p.slice(0,p.length-end.length);return`<a href="${h(u)}" target="_blank" rel="noopener noreferrer nofollow">${h(u)}</a>${h(end)}`}).join("");
export async function chat(root){
  await Promise.all([css("/css/account.css"),css("/css/chat.css")]);
  let off=false,timer=0,S=null,tries=0,busy=false,asleep=false,unread=0,touched=Date.now(),heard=0;const title="Chat · The Chronicle of Dynera",waiting=new Map();
  root.innerHTML=`<div class="wrap ch-page"><h1>Chat</h1><div class="ch-body"><p class="ac-state">Opening the chat…</p></div></div>`;const B=root.querySelector(".ch-body"),$=q=>B.querySelector(q);
  const call=b=>store.chat(b),key=()=>safe(()=>sessionStorage.getItem(KEY))||"";

  /* ---------- getting in ---------- */
  const door=(html,after)=>{clearTimeout(timer);S=null;B.innerHTML=html;after?.()};
  const signin=()=>door(`<p class="lede">Talk with the rest of the group, live.</p><p><a class="btn" href="${h(loginHref("#/chat"))}">Sign in with Discord</a></p><p class="ac-dim">The chat is private. You need to be in the group, or have the passphrase.</p>`);
  const phrase=msg=>door(`<p class="lede">The chat is for the group.</p><form class="ac-name"><label for="ch-key">Passphrase</label><input id="ch-key" type="password" required autocomplete="current-password"><button class="btn">Come in</button></form>${msg?`<p class="ch-err" role="alert">${h(msg)}</p>`:""}`,()=>{$("form").onsubmit=async e=>{e.preventDefault();const k=$("#ch-key").value,b=$("form .btn");b.disabled=true;b.textContent="Checking";await enter(k,true)}});
  function join(r){let pic=r.pic;const draw=()=>{$(".ch-me").innerHTML=face($("#ch-name").value||r.name,pic,"ch-big")};
    door(`<p class="lede">Pick how you show up in the chat.</p><form class="ch-join"><div class="ch-who"><span class="ch-me"></span><div><label class="btn ghost">Choose a picture<input type="file" accept="image/*" class="ch-file"></label></div></div><label for="ch-name">Name</label><input id="ch-name" maxlength="40" required autocomplete="nickname" value="${h(r.name)}"><p class="ac-dim">Everyone in the chat sees this name and picture. You can change both on your account page.</p><button class="btn">Join the chat</button></form>`,()=>{draw();$("#ch-name").oninput=draw;
      $(".ch-file").onchange=async e=>{const f=e.target.files[0];e.target.value="";if(f)try{pic=await shrink(f);draw()}catch(x){toast(x.message)}};
      $("form").onsubmit=async e=>{e.preventDefault();const b=$("form>.btn");b.disabled=true;try{if(pic!==r.pic)await store.picture(pic);const j=await call({step:"chat.join",name:$("#ch-name").value,key:key()});store.me(true).catch(()=>{});if(!off)start(j)}catch(x){toast(x.message);b.disabled=false}}})}
  async function enter(k=key(),typed){
    try{const r=await call({step:"chat.open",key:k});if(off)return;tries=0;if(typed)safe(()=>sessionStorage.setItem(KEY,k));r.joined?start(r):join(r)}
    catch(e){if(off)return;const n=e.data?.need;if(n==="signin")return signin();if(n==="key"){if(typed||!S)return phrase(typed?e.message:"");return phrase()}
      if(S)return again(e);door(`<p class="ch-err" role="alert">${h(e.message)}</p><p><button type="button" class="btn">Try again</button></p>`,()=>{$("button").onclick=()=>{B.innerHTML=`<p class="ac-state">Opening the chat…</p>`;enter()}})}}

  /* ---------- the chat itself ---------- */
  function start(r){const was=S;S={me:r.me,ticket:r.ticket,rev:r.rev,msgs:new Map,people:r.people};take(r,true);heard=[...S.msgs.values()].at(-1)?.at||0;
    if(was&&$(".ch-log")){for(const[i,m]of waiting)if(m.state==="sent"&&!S.msgs.has(i))push(i);draw();return plan()}
    B.innerHTML=`<div class="ch-box"><div class="ch-log" role="log" aria-label="Messages" tabindex="0"></div><button type="button" class="ch-new" hidden>New messages</button><p class="ch-note" role="status"></p><form class="ch-form"><textarea rows="1" maxlength="${MAX}" placeholder="Write a message" aria-label="Message" enterkeyhint="send"></textarea><button class="btn">Send</button></form></div>`;
    const t=$("textarea"),L=$(".ch-log"),grow=()=>{t.style.height="auto";t.style.height=Math.min(t.scrollHeight+2,160)+"px"};t.value=safe(()=>sessionStorage.getItem(DRAFT))||"";
    t.oninput=()=>{touched=Date.now();safe(()=>sessionStorage.setItem(DRAFT,t.value));grow()};
    t.onkeydown=e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.isComposing&&!matchMedia("(pointer:coarse)").matches){e.preventDefault();$(".ch-form").requestSubmit()}};
    $(".ch-form").onsubmit=e=>{e.preventDefault();const x=t.value.trim();if(!x)return;t.value="";safe(()=>sessionStorage.removeItem(DRAFT));grow();t.focus();say(x)};
    L.onscroll=()=>{if(low())$(".ch-new").hidden=true};$(".ch-new").onclick=()=>down();
    L.onclick=e=>{const b=e.target.closest("button[data-do]");if(!b)return;const i=b.dataset.id;if(b.dataset.do==="again"){const m=waiting.get(i);if(m){m.tries=0;push(i);draw()}}else if(b.dataset.do==="drop"){waiting.delete(i);draw()}else del(i)};
    draw();down();grow();if(!matchMedia("(pointer:coarse)").matches)t.focus({preventScroll:true});plan()}
  const low=()=>{const L=$(".ch-log");return L.scrollHeight-L.scrollTop-L.clientHeight<80},down=()=>{const L=$(".ch-log");L.scrollTop=L.scrollHeight;$(".ch-new").hidden=true};
  // Puts news from the server in. Answers true when something from somebody else arrived.
  function take(r,all){if(!r.msgs)return false;if(all)S.msgs.clear();S.rev=r.rev;S.people=r.people;let fresh=false;for(const m of r.msgs){if(!S.msgs.has(m.id)&&m.p!==S.me&&m.at>heard)fresh=true;S.msgs.set(m.id,m);waiting.delete(m.id)}for(const i of r.gone){S.msgs.delete(i);waiting.delete(i)}
    S.msgs=new Map([...S.msgs].sort((a,b)=>a[1].at-b[1].at).slice(-300));const n=[...S.msgs.values()].at(-1)?.at||0;if(fresh&&document.hidden){unread+=r.msgs.filter(m=>m.p!==S.me&&m.at>heard).length;document.title=`(${unread}) ${title}`}heard=Math.max(heard,n);return fresh}
  function draw(){const L=$(".ch-log");if(!L||!S)return;const stick=low();let d="",who="",at=0;
    const row=(m,w)=>{const p=Object.hasOwn(S.people,m.p)?S.people[m.p]:{n:"Someone who left",p:""},dd=day(m.at),top=dd!==d||m.p!==who||m.at-at>3e5;let o=dd!==d?`<h2 class="ch-day">${h(dd)}</h2>`:"";d=dd;who=m.p;at=m.at;
      const tools=w?w.state==="failed"?`<span class="ch-fail">Not sent. <button type="button" class="linkish" data-do="again" data-id="${h(m.id)}">Try again</button> <button type="button" class="linkish" data-do="drop" data-id="${h(m.id)}">Discard</button></span>`:"":m.p===S.me?`<button type="button" class="ch-del" data-do="del" data-id="${h(m.id)}" aria-label="Delete this message" title="Delete">${icon("x")}</button>`:"";
      return o+`<div class="ch-row${top?" is-top":""}${w?" is-wait":""}">${top?face(p.n,p.p):""}<div>${top?`<p class="ch-by"><b>${h(p.n)}</b> <time datetime="${new Date(m.at).toISOString()}">${h(time(m.at))}</time></p>`:""}<p class="ch-text">${links(m.t)}</p></div>${tools}</div>`};
    L.innerHTML=[...S.msgs.values()].map(m=>row(m)).join("")+[...waiting].map(([id,w])=>row({id,p:S.me,t:w.t,at:w.at},w)).join("")||`<p class="ch-empty">Nobody has said anything yet. Go first.</p>`;
    if(stick)down();else if($(".ch-new").dataset.n)$(".ch-new").hidden=false;$(".ch-new").dataset.n=""}
  const note=t=>{const n=$(".ch-note");if(n&&n.textContent!==t)n.textContent=t};
  function say(t){const id=newId();waiting.set(id,{t,at:Math.max(Date.now(),heard+1),state:"going",tries:0});touched=Date.now();draw();down();push(id)}
  async function push(id){const w=waiting.get(id);if(!w||!S)return;w.state="going";w.tries++;
    try{const r=await call({step:"chat.send",ticket:S.ticket,id,text:w.t,since:heard});if(off||!S)return;take(r);if(waiting.has(id))w.state="sent";wrote.set(id,{t:w.t,at:Date.now(),tries:w.tries});draw();plan()}
    catch(e){if(off)return;if(e.data?.need==="open"&&w.tries<3){w.state="sent";return enter()}w.state="failed";draw();if(!e.offline)toast(e.message)}}
  // Two people sending in the same instant can push one message out. If one of ours goes missing, it is sent again.
  const wrote=new Map();
  const check=r=>{if(!r.msgs)return;for(const[id,w]of wrote){if(Date.now()-w.at>45e3||r.gone.includes(id)){wrote.delete(id);continue}if(!r.msgs.some(m=>m.id===id)&&w.tries<4){wrote.delete(id);S.msgs.delete(id);waiting.set(id,{t:w.t,at:w.at,state:"going",tries:w.tries});push(id)}}};
  async function del(id){if(!await ask({title:"Delete this message?",text:"It disappears for everyone.",ok:"Delete",danger:true}))return;try{const r=await call({step:"chat.del",ticket:S.ticket,id,since:heard});wrote.delete(id);if(off)return;take(r);S.msgs.delete(id);draw()}catch(e){toast(e.message)}}

  /* ---------- asking for news ---------- */
  function plan(ms){clearTimeout(timer);if(off||!S||asleep)return;const quiet=Date.now()-Math.max(heard,touched);timer=setTimeout(news,ms??(document.hidden?2e4:quiet<12e4?2000:quiet<6e5?4000:8000))}
  async function news(){if(off||!S||busy)return;
    if(Date.now()-touched>(document.hidden?36e5:72e5)){asleep=true;note("Paused, because nobody has been here for a while.");return}
    busy=true;try{const r=await call({step:"chat.poll",ticket:S.ticket,rev:S.rev,since:heard});if(off||!S)return;tries=0;note("");if(r.msgs){check(r);if(take(r))$(".ch-new").dataset.n="1";draw()}plan()}
    catch(e){if(off)return;if(e.data?.need==="open")enter();else again(e)}finally{busy=false}}
  function again(e){tries++;note(e.offline?"You seem to be offline. Trying to reconnect…":"Can't reach the chat. Trying again…");clearTimeout(timer);timer=setTimeout(()=>S&&news(),Math.min(6e4,3000*2**Math.min(tries,5)))}
  const wake=()=>{touched=Date.now();if(asleep){asleep=false;note("");plan(0)}},seen=()=>{if(document.hidden)return;unread=0;if(document.title.startsWith("("))document.title=title;wake();plan(0)};
  const bye=()=>{if(S)fetch("/api/me",{method:"POST",keepalive:true,credentials:"same-origin",headers:{"content-type":"application/json"},body:JSON.stringify({step:"chat.leave",ticket:S.ticket})}).catch(()=>{})};
  document.addEventListener("visibilitychange",seen);addEventListener("online",seen);addEventListener("pagehide",bye);for(const t of["pointerdown","keydown"])addEventListener(t,wake);
  const stop=store.onSync(s=>{if(s.known&&!s.user&&S)signin()});
  const s=await store.me().catch(()=>null);if(off)return()=>{};if(s?.known&&!s.ready)door(`<p class="lede">The chat needs sign-in, and that isn't switched on here.</p>`);else if(s?.known&&!s.user)signin();else await enter();
  return()=>{off=true;clearTimeout(timer);stop();bye();document.removeEventListener("visibilitychange",seen);removeEventListener("online",seen);removeEventListener("pagehide",bye);for(const t of["pointerdown","keydown"])removeEventListener(t,wake)}}
