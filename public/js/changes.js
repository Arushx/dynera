// The change log. Newest first; entries live in /data/changes.json.
const h=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"})[c]),KIND={new:"New",better:"Better",fixed:"Fixed"};
export async function changes(root){
  if(!document.querySelector('link[href="/css/changes.css"]'))await new Promise(r=>{const l=document.createElement("link");l.rel="stylesheet";l.href="/css/changes.css";l.onload=l.onerror=r;document.head.append(l)});
  let L;try{const r=await fetch("/data/changes.json");if(!r.ok)throw 0;L=await r.json()}catch{root.innerHTML=`<div class="wrap"><h1>Change log</h1><p class="lede">It didn't load. Check your connection and open this page again.</p></div>`;return()=>{}}
  let kind="";const date=d=>new Date(d+"T12:00:00Z").toLocaleDateString("en-US",{month:"long",day:"numeric",year:"numeric",timeZone:"UTC"});
  root.innerHTML=`<div class="wrap chg"><h1>Change log</h1><p class="lede">What's new on the site, newest first.</p><div class="chg-f" role="group" aria-label="Show">${[["","Everything"],...Object.entries(KIND)].map(([k,l])=>`<button type="button" data-k="${k}" aria-pressed="${!k}">${l}</button>`).join("")}</div><div class="chg-l"></div></div>`;
  const draw=()=>{root.querySelector(".chg-l").innerHTML=L.map(d=>({...d,items:d.items.filter(i=>!kind||i[0]===kind)})).filter(d=>d.items.length).map(d=>`<section><header><time datetime="${h(d.day)}">${date(d.day)}</time><h2>${h(d.title)}</h2></header><ul>${d.items.map(([k,w,to,t])=>`<li><b class="chg-${h(k)}">${KIND[k]||""}</b><p><a href="${h(to)}">${h(w)}</a> ${h(t)}</p></li>`).join("")}</ul></section>`).join("")};
  root.onclick=e=>{const b=e.target.closest("[data-k]");if(!b)return;kind=b.dataset.k;root.querySelectorAll("[data-k]").forEach(x=>x.setAttribute("aria-pressed",x===b));draw()};
  draw();return()=>{root.onclick=null}}
