import {esc} from "./lore.js";
// Opens a document over the page. Phones can't page through a PDF inside a page, so they get the pictures when there are some.
export const docUrl=f=>f[0]==="/"?f:"/api/library?f="+f,isPdf=f=>/\.pdf$/.test(f);
export function openDoc(x){
  const pdf=x.files.find(isPdf),pics=x.files.filter(f=>!isPdf(f)),small=matchMedia("(max-width:700px),(pointer:coarse)").matches,pages=!pdf||small&&pics.length;
  const d=document.createElement("dialog");d.className="viewer";d.setAttribute("aria-label",x.title);
  d.innerHTML=`<header><h2>${esc(x.title||"Document")}</h2>${pdf?`<a class="btn ghost" href="${docUrl(pdf)}" target="_blank" rel="noopener">Open in a new tab</a>`:""}<button type="button" class="x" aria-label="Close">×</button></header>${pages?`<div class="sheets" tabindex="0">${pics.map((f,i)=>`<img src="${docUrl(f)}" alt="${esc(x.title)}, page ${i+1}"${i>1?' loading="lazy"':""}>`).join("")}</div>`:`<iframe src="${docUrl(pdf)}" title="${esc(x.title)}"></iframe>`}`;
  document.body.append(d);d.onclick=e=>{if(e.target===d||e.target.closest(".x"))d.close()};const shut=()=>d.close();d.onclose=()=>{d.remove();removeEventListener("hashchange",shut)};addEventListener("hashchange",shut);d.showModal()}
