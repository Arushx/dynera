import {fold,esc,TYPES} from "./lore.js";
// The search box inside the Web. Matches light up as you type, and picking one flies to it.
const F=s=>fold(String(s)).replace(/['’]/g,"").replace(/[^a-z0-9]+/g," ").trim(),bare=s=>s.replace(/^(the|a|an) /,"");
// How many letters apart two words are, or 9 if it's more than m.
const off=(a,b,m)=>{if(Math.abs(a.length-b.length)>m)return 9;let p=[...Array(b.length+1).keys()];for(let i=1;i<=a.length;i++){const c=[i];for(let j=1;j<=b.length;j++)c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]!==b[j-1]));p=c}return p[b.length]>m?9:p[b.length]};
export function finder(box,lore,{mark,pick}){
  const all=[...lore.ents.values()].map(e=>({e,names:[e.name,...e.aliases,...e.old].map(n=>[n,F(n)])}));let list=[],at=-1;
  box.innerHTML=`<input type="search" role="combobox" aria-label="Find something in the Web" aria-expanded="false" aria-controls="wlist" aria-autocomplete="list" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="search" placeholder="Find in the Web"><ul id="wlist" role="listbox" aria-label="Matches" hidden></ul><p role="status" hidden></p>`;
  const inp=box.querySelector("input"),ul=box.querySelector("ul"),say=box.querySelector("p");
  // Whole name, then start of the name, then start of a word, then anywhere. Better known entries first.
  function match(q){const k=bare(F(q));if(!k)return[];const out=[];for(const{e,names}of all){let s=0,by="";for(const[n,f]of names){const b=bare(f),v=(b===k||f===k?4:b.startsWith(k)?3:(" "+f).includes(" "+k)?2:k.length>2&&f.includes(k)?1:0)+(n===e.name?.5:0);if(v>=1&&v>s){s=v;by=n}}if(s)out.push({e,s,by})}
    if(!out.length&&k.length>3){const m=k.length>5?2:1;for(const{e,names}of all){let d=9,by="";for(const[n,f]of names)for(const x of[bare(f),...f.split(" ")]){const v=off(k,x,m);if(v<d){d=v;by=n}}if(d<=m)out.push({e,s:-d,by})}}return out.sort((a,b)=>b.s-a.s||b.e.n-a.e.n)}
  const close=()=>{ul.hidden=true;at=-1;inp.setAttribute("aria-expanded",false);inp.removeAttribute("aria-activedescendant")},
  hot=i=>{at=i;[...ul.children].forEach((li,j)=>{li.setAttribute("aria-selected",j===i);if(j===i)li.scrollIntoView({block:"nearest"})});i<0?inp.removeAttribute("aria-activedescendant"):inp.setAttribute("aria-activedescendant","wl"+i)},
  go=x=>{inp.value=x.e.name;close();inp.blur();mark(null);pick(x.e.id)},
  look=()=>{const q=inp.value.trim(),hits=match(q);list=hits.slice(0,8);at=-1;say.hidden=!q||hits.length>0;say.textContent=say.hidden?"":"Nothing in the Web matches that.";mark(hits.map(x=>x.e.id));if(!list.length)return close();
    ul.innerHTML=list.map((x,i)=>`<li id="wl${i}" role="option" aria-selected="false" data-i="${i}"><i class="dot" style="--c:${TYPES[x.e.type][1]}"></i><span>${esc(x.e.name)}${x.by!==x.e.name?` <small>${esc(x.by)}</small>`:""}</span><small>${TYPES[x.e.type][0]}</small></li>`).join("");ul.hidden=false;ul.scrollTop=0;inp.setAttribute("aria-expanded",true);inp.removeAttribute("aria-activedescendant")};
  inp.oninput=look;inp.onfocus=()=>{inp.select();if(inp.value.trim())look()};inp.onblur=()=>{close();mark(null)};
  inp.onkeydown=e=>{if(e.isComposing)return;if((e.key==="ArrowDown"||e.key==="ArrowUp")&&list.length&&!ul.hidden){e.preventDefault();const n=list.length;hot(e.key==="ArrowDown"?(at+1)%n:(at<=0?n:at)-1)}else if(e.key==="Enter"){e.preventDefault();if(!ul.hidden&&list.length)go(list[Math.max(0,at)])}else if(e.key==="Escape"){e.preventDefault();inp.value="";say.hidden=true;list=[];close();mark(null)}};
  // Keeps the box focused while an option is pressed, so the list doesn't close under the finger.
  ul.onpointerdown=e=>e.preventDefault();ul.onmousedown=e=>e.preventDefault();ul.onclick=e=>{const li=e.target.closest("li");if(li)go(list[+li.dataset.i])}}
