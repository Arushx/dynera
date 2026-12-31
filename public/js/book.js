import {esc,render,slug} from "./lore.js";
// One of the books of Dynera, as a page. Formulas are kept apart from the words, and ⟦3⟧ marks where the fourth one goes.
export async function book(root,{lore,doc}){
  root.innerHTML=`<p class="loading">Finding the book…</p>`;const b=await fetch(`/texts/${doc.id}.json`).then(r=>{if(!r.ok)throw r;return r.json()}).catch(()=>null);if(!root.isConnected)return;
  if(b)for(const k of["title","by","text","md"])if(b[k])b[k]=lore.ren(b[k]);if(!b){root.innerHTML=`<h1>${esc(doc.title)}</h1><p class="lede">This book wouldn't open. Check your connection and reload the page.</p>`;return}
  root.innerHTML=`<header class="head"><p class="when"><a href="#/library">Library</a></p><h1>${esc(b.title)}</h1><p class="lede">${b.by?`By ${esc(b.by)}. `:""}${esc(b.text)}</p></header><div class="reader"><nav class="toc" aria-label="In this book"></nav><article class="prose book">${render(b.md,lore).replace(/⏎/g,"<br>").replace(/⟦(\d+)⟧/g,(_,i)=>b.math[i])}</article></div>`;
  const hs=[...root.querySelectorAll(".book h2")],toc=root.querySelector(".toc"),used=new Set();if(hs.length<2){toc.remove();root.querySelector(".reader").classList.add("onecol");return}
  toc.innerHTML=`<button type="button" class="btn ghost tocb" aria-expanded="false">Jump to a chapter</button>`;
  for(const h of hs){let id="b-"+slug(h.textContent).slice(0,60);while(used.has(id))id+="-";used.add(id);h.id=id;const a=document.createElement("button");a.type="button";a.className="tl";a.textContent=h.textContent;a.onclick=()=>{toc.classList.remove("open");h.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"})};toc.append(a)}
  const io=new IntersectionObserver(es=>{for(const e of es)if(e.isIntersecting)hs.forEach((h,i)=>toc.children[i+1].classList.toggle("here",h===e.target))},{rootMargin:"-10% 0px -75%"});hs.forEach(h=>io.observe(h))}
