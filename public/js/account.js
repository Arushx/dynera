import {member} from "./member.js";import {shelf} from "./pc/shelf.js";import {css,h,ask,toast} from "./pc/ui.js";
import * as store from "./pc/store.js";
// Signing in, and the page that says what is kept and lets people take it away again.
export const loginHref=(back="#/account")=>"/api/auth?go=login&back="+encodeURIComponent(back);
const TOLD={ok:"You're signed in.",cancelled:"Sign-in was cancelled.",expired:"That sign-in took too long. Try again.",failed:"Discord sign-in didn't work. Try again.",off:"Sign-in isn't switched on yet."};
const initial=n=>[...String(n||"?").trim()][0]?.toUpperCase()||"?";
const ago=t=>{const m=Math.round((Date.now()-t)/6e4);return m<1?"just now":m<60?`${m} minute${m===1?"":"s"} ago`:new Date(t).toLocaleTimeString([],{hour:"numeric",minute:"2-digit"})};
// One plain sentence about where things are being saved.
export function saying(s){if(!s.known)return s.state==="offline"?"You're offline. Changes are saved on this device.":"Checking your account…";if(!s.ready)return"Sign-in isn't switched on yet. Characters are saved on this device.";if(!s.user)return"Characters are saved on this device only.";
  if(s.state==="offline")return"You're offline. Changes are saved on this device and will reach your account later.";if(s.state==="syncing")return"Saving to your account…";if(s.state==="error")return"Some changes haven't reached your account. "+s.error;
  return s.unsaved?`${s.unsaved} change${s.unsaved===1?" is":"s are"} on the way to your account.`:(s.pending?"What is in your account is up to date":"Everything is saved to your account")+(s.at?", "+ago(s.at)+".":".")}

/** Fills the small button in the header: "Sign in", or the person's initial and name. Only they see their name. */
export function badge(el){if(!el)return()=>{};
  const q=new URLSearchParams(location.search),r=q.get("signin");if(r!==null){q.delete("signin");history.replaceState(null,"",location.pathname+(q.size?"?"+q:"")+location.hash);if(Object.hasOwn(TOLD,r))toast(TOLD[r])}
  css("/css/account.css");const link=el.matches("a")?el:el.querySelector("a")||el.appendChild(document.createElement("a"));link.setAttribute("href","#/account");
  const draw=s=>{const u=s.user;if(s.known)member(!!u?.member);if(s.known&&s.ready)shelf(!!u?.shelf);el.hidden=false;link.classList.toggle("ac-in",!!u);if(u){link.innerHTML=`<i class="ac-dot" aria-hidden="true">${h(initial(u.name))}</i><span class="ac-nm">${h(u.name)}</span>`;link.setAttribute("aria-label","Your account: "+u.name)}else{link.textContent=s.known&&!s.ready?"Account":"Sign in";link.removeAttribute("aria-label")}};
  draw(store.status());store.me().then(draw).catch(()=>{});return store.onSync(draw)}

const MARK=`<svg class="ac-chat" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16v11h-8l-4 4v-4H4z"/></svg>`;
export async function account(root){
  await css("/css/account.css");let off=false,shape="";root.innerHTML=`<div class="wrap ac-page"><h1>Your account</h1><div class="ac-body"><p class="ac-state">Checking your account…</p></div></div>`;const B=root.querySelector(".ac-body"),$=q=>B.querySelector(q);
  const kept=`<section><h2>What is kept</h2><ul class="ac-list"><li>Your characters and homebrew</li><li>Your scores in the daily games</li><li>Your dice skins, and your trade name if you make one</li><li>The display name you pick</li></ul><p>Discord only tells this site who you are. Your Discord id is turned into a code that means nothing anywhere else. Your email, messages, friends and servers are never asked for.</p><p>Nobody else sees your display name or your Discord name here. Other people only see your trade name and dice, and only once you turn trading on. The party sees a character only if you share it.</p></section>`;
  const guard=async(b,f)=>{b.disabled=true;try{await f()}catch(e){toast(e.message||"That didn't work. Try again.",{ms:7000})}finally{if(b.isConnected)b.disabled=false}};
  async function draw(s){if(off)return;const k=[s.known,s.ready,s.user?.id,s.user?.name,s.pending>0].join();
    if(k===shape){const p=$(".ac-state");if(p)p.textContent=saying(s);return}shape=k;
    if(!s.known){B.innerHTML=`<p class="ac-state">${h(saying(s))}</p>`;return}
    if(!s.ready){B.innerHTML=`<p class="lede">Sign-in isn't switched on yet. Everything still works, and your characters are saved on this device.</p><p>Clearing this browser's data would delete them, so export a copy of any character you care about.</p><p><a class="btn" href="#/characters">Go to characters</a></p>`;return}
    if(!s.user){B.innerHTML=`<p class="lede">Sign in to reach your characters and game scores from any device.</p><p><a class="btn ac-go" href="${h(loginHref())}">${MARK}Sign in with Discord</a></p><p class="ac-dim">You can use everything without signing in. Characters are then saved on this device only.</p>${kept}`;return}
    const n=s.pending;B.innerHTML=`<p class="lede">Hello, ${h(s.user.name)}.</p><p class="ac-state" role="status">${h(saying(s))}</p>
    ${n?`<section class="ac-move"><h2>Move what's on this device</h2><p>${n} character${n===1?" or homebrew entry is":"s or homebrew entries are"} only on this device. Move ${n===1?"it":"them"} into your account to use ${n===1?"it":"them"} anywhere.</p><button type="button" class="btn" data-move>Move to my account</button></section>`:""}
    <section><h2>Display name</h2><p>Only you see this. ${s.user.chosen?"":"It starts as your Discord name."}</p><form class="ac-name"><label for="ac-name">Name</label><input id="ac-name" maxlength="40" required autocomplete="nickname" value="${h(s.user.name)}"><button class="btn ghost">Save name</button></form></section>
    ${kept}
    <section><h2>Sign out</h2><label class="ac-check"><input type="checkbox" data-clear><span>Also take my characters and homebrew off this device. Tick this on a shared computer.</span></label><p><button type="button" class="btn ghost" data-out>Sign out</button></p></section>
    <section class="ac-end"><h2>Delete account and data</h2><p>This removes your account, everything saved in it and anything you shared with the party. It can't be undone.</p><label class="ac-check"><input type="checkbox" data-keep checked><span>Keep the copies on this device</span></label><p><button type="button" class="btn ghost ac-red" data-forget>Delete my account and data</button></p></section>`;
    const mv=$("[data-move]");if(mv)mv.onclick=()=>guard(mv,async()=>{const s=await store.adopt();toast(s.state==="error"?s.error:"Moved to your account.")});
    $(".ac-name").onsubmit=e=>{e.preventDefault();guard($(".ac-name .btn"),async()=>{await store.rename($("#ac-name").value);toast("Name saved.")})};
    $("[data-out]").onclick=e=>guard(e.currentTarget,async()=>{await store.signOut($("[data-clear]").checked);toast("You're signed out.")});
    $("[data-forget]").onclick=async e=>{const b=e.currentTarget,keep=$("[data-keep]").checked;if(await ask({title:"Delete your account?",text:keep?"Everything in your account will be gone for good. The copies on this device stay.":"Everything in your account and on this device will be gone for good.",ok:"Delete everything",no:"Keep my account",danger:true}))guard(b,async()=>{await store.forget(!keep);toast("Your account and its data are deleted.")})}}
  const stop=store.onSync(draw);draw(await store.me());return()=>{off=true;stop()}}
