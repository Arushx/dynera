import {h,toast} from "./pc/ui.js";import * as store from "./pc/store.js";import {face,shrink} from "./face.js";import {loginHref} from "./account.js";
// The way into the chat and the forum: sign in, the passphrase for people who aren't on the list, then a name and picture. Joining one joins both.
const KEY="scribe-key",safe=f=>{try{return f()}catch{return null}},key=()=>safe(()=>sessionStorage.getItem(KEY))||"";
/** Plain text with its web addresses turned into links. */
export const links=s=>String(s).split(/(https?:\/\/[^\s<>"']+)/g).map((p,i)=>{if(i%2===0)return h(p);const end=/[.,!?;:)\]]+$/.exec(p)?.[0]||"",u=p.slice(0,p.length-end.length);return`<a href="${h(u)}" target="_blank" rel="noopener noreferrer nofollow">${h(u)}</a>${h(end)}`}).join("");
/** start(r) runs once somebody is in, leave() before a door is shown, and again(e) when somebody already inside can't get through. */
export function gate({box,back,what,lede,quiet,isOff,leave,inside,start,again}){
  const $=q=>box.querySelector(q),open=b=>store.chat({...b,...(quiet?{quiet:true}:{})});
  const door=(html,after)=>{leave();box.innerHTML=html;after?.()};
  const signin=()=>door(`<p class="lede">${h(lede)}</p><p><a class="btn" href="${h(loginHref(back))}">Sign in with Discord</a></p><p class="ac-dim">The ${what} is private. You need to be in the group, or have the passphrase.</p>`);
  const phrase=msg=>door(`<p class="lede">The ${what} is for the group.</p><form class="ac-name"><label for="ch-key">Passphrase</label><input id="ch-key" type="password" required autocomplete="current-password"><button class="btn">Come in</button></form>${msg?`<p class="ch-err" role="alert">${h(msg)}</p>`:""}`,()=>{$("form").onsubmit=async e=>{e.preventDefault();const k=$("#ch-key").value,b=$("form .btn");b.disabled=true;b.textContent="Checking";await enter(k,true)}});
  function join(r){let pic=r.pic;const draw=()=>{$(".ch-me").innerHTML=face($("#ch-name").value||r.name,pic,"ch-big")};
    door(`<p class="lede">Pick how you show up in the ${what}.</p><form class="ch-join"><div class="ch-who"><span class="ch-me"></span><div><label class="btn ghost">Choose a picture<input type="file" accept="image/*" class="ch-file"></label></div></div><label for="ch-name">Name</label><input id="ch-name" maxlength="40" required autocomplete="nickname" value="${h(r.name)}"><p class="ac-dim">Everyone in the chat and the forum sees this name and picture. You can change both on your account page.</p><button class="btn">Join the ${what}</button></form>`,()=>{draw();$("#ch-name").oninput=draw;
      $(".ch-file").onchange=async e=>{const f=e.target.files[0];e.target.value="";if(f)try{pic=await shrink(f);draw()}catch(x){toast(x.message)}};
      $("form").onsubmit=async e=>{e.preventDefault();const b=$("form>.btn");b.disabled=true;try{if(pic!==r.pic)await store.picture(pic);const j=await open({step:"chat.join",name:$("#ch-name").value,key:key()});store.me(true).catch(()=>{});if(!isOff())start(j)}catch(x){toast(x.message);b.disabled=false}}})}
  async function enter(k=key(),typed){
    try{const r=await open({step:"chat.open",key:k});if(isOff())return;if(typed)safe(()=>sessionStorage.setItem(KEY,k));r.joined?start(r):join(r)}
    catch(e){if(isOff())return;const n=e.data?.need;if(n==="signin")return signin();if(n==="key")return phrase(typed?e.message:"");
      if(inside())return again(e);door(`<p class="ch-err" role="alert">${h(e.message)}</p><p><button type="button" class="btn">Try again</button></p>`,()=>{$("button").onclick=()=>{box.innerHTML=`<p class="ac-state">Opening the ${what}…</p>`;enter()}})}}
  const begin=s=>s?.known&&!s.ready?door(`<p class="lede">The ${what} needs sign-in, and that isn't switched on here.</p>`):s?.known&&!s.user?signin():enter();
  return{enter,signin,begin}}
