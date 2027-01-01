import {css,h,ask,toast,icon,plural} from "./pc/ui.js";import * as store from "./pc/store.js";import {face} from "./face.js";import {gate,links} from "./gate.js";
// The group's forum: a list of posts, one post with its comments, and the page for writing a new one.
const TAGS={meme:"Meme",story:"Story",question:"Question",art:"Art",plans:"Plans"},SORTS={hot:"Hot",new:"New",top:"Top"},PICS=4,MOVING=3e6,STILL=11e5,DRAFT="forum-draft";
const newId=()=>[...crypto.getRandomValues(new Uint8Array(12))].map(x=>x.toString(16).padStart(2,"0")).join(""),safe=f=>{try{return f()}catch{return null}};
const ago=t=>{const m=Math.floor((Date.now()-t)/6e4);return m<1?"just now":m<60?`${m} min ago`:m<1440?plural(Math.floor(m/60),"hour")+" ago":m<43200?plural(Math.floor(m/1440),"day")+" ago":new Date(t).toLocaleDateString([],{year:"numeric",month:"short",day:"numeric"})};
const when=x=>`<time datetime="${new Date(x.at).toISOString()}" title="${h(new Date(x.at).toLocaleString())}">${ago(x.at)}</time>${x.ed?" (edited)":""}`,src=i=>"/api/me?pic="+i.i,ARROW=`<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="M12 4l8 9h-5v7H9v-7H4z"/></svg>`;
// Kept while you open a post and come back to the list.
const seen={sort:"hot",tag:"",y:0,at:0,r:null};let T=null;

/* ---------- pictures ---------- */
const load=async f=>{const url=URL.createObjectURL(f),im=new Image;im.src=url;try{await im.decode()}catch{URL.revokeObjectURL(url);throw Error("This browser can't open that kind of picture. Try a JPEG, PNG or GIF.")}return{im,url}};
const b64=b=>new Promise((ok,no)=>{const r=new FileReader;r.onload=()=>ok(r.result.slice(r.result.indexOf(",")+1));r.onerror=()=>no(Error("That picture could not be read."));r.readAsDataURL(b)});
/** Makes a picture ready to send. Moving ones are left as they are, others are made smaller, which also takes out where a photo was taken. */
async function prepare(f){
  if(f.type&&!/^image\//.test(f.type))throw Error("Choose a picture.");if(f.size>4e7)throw Error("That picture is too big. Choose one under 40 MB.");
  const top=new TextDecoder("latin1").decode(await f.slice(0,64).arrayBuffer()),moves=/^GIF8/.test(top)||top.startsWith("RIFF")&&top.includes("ANIM");if(moves&&f.size>MOVING)throw Error("That GIF is too big. It can be up to 3 MB.");
  const{im,url}=await load(f),w=im.naturalWidth,t=im.naturalHeight;if(!w||!t){URL.revokeObjectURL(url);throw Error("That picture has no size. Try a JPEG or PNG.")}
  if(moves)return{blob:f,w,h:t,url};
  try{for(const[wide,area,q]of[[1600,4e6,.85],[1400,26e5,.78],[1100,15e5,.7],[800,8e5,.6]]){const k=Math.min(1,wide/w,Math.sqrt(area/(w*t))),c=document.createElement("canvas");c.width=Math.max(1,Math.round(w*k));c.height=Math.max(1,Math.round(t*k));const x=c.getContext("2d");x.imageSmoothingQuality="high";
      for(const type of["image/webp","image/jpeg"]){if(type==="image/jpeg"){x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height)}x.drawImage(im,0,0,c.width,c.height);const b=await new Promise(r=>c.toBlob(r,type,q));if(b?.type===type&&b.size<=STILL)return{blob:b,w:c.width,h:c.height,url:URL.createObjectURL(b)}}}
    throw Error("That picture couldn't be made small enough. Try another.")}finally{URL.revokeObjectURL(url)}}
/** A picture picker: a button, pasting and dropping. L is the list it fills. */
function picker(area,slot,L,max){const btn=slot.querySelector("label"),row=slot.querySelector(".fo-picks");let busy=0;
  const draw=()=>{btn.hidden=L.length>=max;row.innerHTML=L.map((p,i)=>`<span class="fo-pick"><img src="${h(p.url)}" alt="Picture ${i+1}"><button type="button" data-i="${i}" aria-label="Take picture ${i+1} off">${icon("x")}</button></span>`).join("")+(busy?`<span class="fo-pick is-wait">Getting it ready…</span>`:"")};
  const add=async fs=>{for(const f of fs){if(L.length+busy>=max){toast(max===1?"A comment can have one picture.":`A post can have up to ${max} pictures.`);break}busy++;draw();try{L.push(await prepare(f))}catch(e){toast(e.message)}busy--;draw()}};
  const pics=t=>[...(t?.files||[])].filter(f=>/^image\//.test(f.type));
  slot.querySelector("input").onchange=e=>{const fs=[...e.target.files];e.target.value="";add(fs)};row.onclick=e=>{const b=e.target.closest("button");if(b){const[p]=L.splice(+b.dataset.i,1);URL.revokeObjectURL(p.url);draw()}};
  area.addEventListener("paste",e=>{const f=pics(e.clipboardData);if(f.length){e.preventDefault();add(f)}});
  area.addEventListener("dragover",e=>{if([...e.dataTransfer.types].includes("Files")){e.preventDefault();area.classList.add("is-over")}});area.addEventListener("dragleave",e=>{if(!area.contains(e.relatedTarget))area.classList.remove("is-over")});area.addEventListener("drop",e=>{area.classList.remove("is-over");if(e.dataTransfer.files.length){e.preventDefault();const f=pics(e.dataTransfer);f.length?add(f):toast("Choose a picture.")}});
  draw();return{busy:()=>busy>0,draw}}
const PICKER=(max,many)=>`<div class="fo-slot"><div class="fo-picks"></div><label class="btn ghost">${many?"Add pictures":"Add a picture"}<input type="file" accept="image/*"${max>1?" multiple":""} class="ch-file"></label></div>`;

export async function forum(root,{id}={}){
  await Promise.all([css("/css/account.css"),css("/css/chat.css"),css("/css/forum.css")]);
  let off=false,inside=false,tidy=null,shown=0;const open=new Map();
  root.innerHTML=`<div class="wrap fo-page"><div class="fo-body"><h1>Forum</h1><p class="ac-state">Opening the forum…</p></div></div>`;const B=root.querySelector(".fo-body"),$=q=>B.querySelector(q);
  const door=document.createElement("div"),showDoor=()=>{inside=false;T=null;B.innerHTML="<h1>Forum</h1>";B.append(door)};
  let waiting=[];const settle=(ok,v)=>{const w=waiting;waiting=[];for(const[y,n]of w)ok?y(v):n(v)};
  const{enter,signin,begin}=gate({box:door,back:"#/forum"+(id?"/"+id:""),what:"forum",lede:"Memes, stories and questions from the group.",quiet:true,isOff:()=>off,leave:()=>{showDoor();settle(false,Error("You need to come in again."))},inside:()=>inside,again:e=>settle(false,e),
    start:r=>{T={me:r.me,ticket:r.ticket};if(inside)settle(true);else{inside=true;page()}}});
  // Every request carries a ticket that lasts 20 minutes. When it runs out, a new one is fetched and the request goes again.
  async function call(b){for(let k=0;;k++){const t=T?.ticket;try{return await store.forum({...b,ticket:t})}catch(e){if(e.data?.need!=="open"||k||off)throw e;if(T?.ticket===t){const w=new Promise((y,n)=>waiting.push([y,n]));if(waiting.length===1)enter();await w}}}}
  const wrong=(e,again)=>{if(off||!inside)return;B.innerHTML=`<p><a href="#/forum">Back to the forum</a></p><h1>Forum</h1><p class="ch-err" role="alert">${h(e.message)}</p>${e.status===404?"":`<p><button type="button" class="btn">Try again</button></p>`}`;const b=$("button");if(b)b.onclick=again};
  // Pictures go one at a time. One that got through isn't sent again if something later fails.
  async function send(L,say){for(const[i,p]of L.entries())if(!p.slip){say(L.length>1?`Sending picture ${i+1} of ${L.length}`:"Sending the picture");p.slip=(await call({step:"forum.pic",data:await b64(p.blob),w:p.w,h:p.h})).pic}return L.map(p=>p.slip)}
  const lost=(e,L)=>{if(e.data?.pics)for(const p of L)delete p.slip};
  const who=(p,P)=>Object.hasOwn(P,p)?P[p]:{n:"Someone who left",p:""};
  const votes=(x,side)=>`<div class="fo-votes${side?" is-side":""}" data-id="${h(x.id)}"><button type="button" data-v="1" aria-pressed="${x.my===1}" aria-label="Vote up">${ARROW}</button><b aria-live="polite">${x.s}</b><button type="button" data-v="-1" aria-pressed="${x.my===-1}" aria-label="Vote down" class="is-down">${ARROW}</button></div>`;
  const pics=(L,name,many)=>L.length?`<div class="fo-pics${L.length>1?" is-many":""}">${L.map((i,k)=>`<button type="button" data-pic="${h(i.i)}" aria-label="See picture ${L.length>1?k+1+" ":""}from ${h(name)} full size"><img src="${h(src(i))}" width="${i.w}" height="${i.h}" alt="" loading="lazy" decoding="async"></button>`).join("")}</div>`:"";
  function big(i){const d=document.createElement("dialog");d.className="viewer fo-view";d.setAttribute("aria-label","Picture");d.innerHTML=`<header><a class="btn ghost" href="/api/me?pic=${h(i)}" target="_blank" rel="noopener">Open in a new tab</a><button type="button" class="x" aria-label="Close">×</button></header><div class="sheets" tabindex="0"><img src="/api/me?pic=${h(i)}" alt=""></div>`;const shut=()=>d.close();document.body.append(d);d.onclick=e=>{if(!e.target.closest("a,img"))d.close()};d.onclose=()=>{d.remove();removeEventListener("hashchange",shut)};addEventListener("hashchange",shut);d.showModal()}
  // A vote shows at once, and goes back if the server didn't take it.
  async function vote(b,find){const V=b.closest(".fo-votes"),x=find(V.dataset.id);if(!x||x.going)return;const was={s:x.s,my:x.my},v=x.my===+b.dataset.v?0:+b.dataset.v,draw=()=>{for(const V of B.querySelectorAll(`.fo-votes[data-id="${x.id}"]`)){V.querySelector("b").textContent=x.s;for(const y of V.querySelectorAll("button"))y.setAttribute("aria-pressed",String(x.my===+y.dataset.v))}};
    x.s+=v-x.my;x.my=v;x.going=true;draw();try{const r=await call({step:"forum.vote",id:x.id,v});x.s=r.s;x.my=r.my}catch(e){Object.assign(x,was);toast(e.message)}delete x.going;draw()}
  const page=()=>{tidy?.();tidy=null;open.clear();id==="new"?write():id?read():list()};

  /* ---------- the list ---------- */
  async function list(){
    let R=null,turn=0;B.innerHTML=`<div class="fo-head"><h1>Forum</h1><a class="btn" href="#/forum/new">New post</a></div><div class="fo-bar"><div class="chips" role="group" aria-label="Order">${Object.entries(SORTS).map(([k,v])=>`<button type="button" data-sort="${k}">${v}</button>`).join("")}</div><div class="chips" role="group" aria-label="Kind of post"><button type="button" data-tag="">All</button>${Object.entries(TAGS).map(([k,v])=>`<button type="button" data-tag="${k}">${v}</button>`).join("")}</div></div><div class="fo-list"><p class="ac-state">Getting the posts…</p></div>`;
    const marks=()=>{for(const b of B.querySelectorAll("[data-sort]"))b.setAttribute("aria-pressed",String(b.dataset.sort===seen.sort));for(const b of B.querySelectorAll("[data-tag]"))b.setAttribute("aria-pressed",String(b.dataset.tag===seen.tag))};
    const draw=()=>{$(".fo-list").innerHTML=R.posts.map(p=>{const w=who(p.p,R.people);return`<article class="fo-card">${votes(p,true)}<div class="fo-main"><p class="fo-by">${face(w.n,w.p)}<b>${h(w.n)}</b> ${when(p)}${p.k?` <span class="fo-tag">${h(TAGS[p.k]||"")}</span>`:""}</p><h2><a href="#/forum/${h(p.id)}">${h(p.t)}</a></h2>${p.x?`<p class="fo-text is-short">${links(p.x)}</p>`:""}${pics(p.i,w.n)}<p class="fo-foot"><a href="#/forum/${h(p.id)}">${p.n?plural(p.n,"comment"):"Comment"}</a></p></div></article>`}).join("")+(R.more?`<p><button type="button" class="btn ghost" data-more>Show more</button></p>`:"")||`<p class="fo-none">${seen.tag?`No ${TAGS[seen.tag].toLowerCase()} posts yet.`:"Nothing here yet."} <a href="#/forum/new">Write the first one</a></p>`};
    const ask1=from=>call({step:"forum.list",sort:seen.sort,tag:seen.tag,from});
    async function get(){const k=++turn;try{const r=await ask1(0);if(off||k!==turn||!inside)return;R=r;shown=Date.now();draw()}catch(e){if(k===turn&&!R)wrong(e,page);else if(k===turn&&!off)toast(e.message)}}
    async function more(b){b.disabled=true;const k=turn;try{const r=await ask1(R.posts.length);if(off||k!==turn)return;const have=new Set(R.posts.map(p=>p.id));R={...r,posts:[...R.posts,...r.posts.filter(p=>!have.has(p.id))],people:{...R.people,...r.people}};const n=have.size;draw();B.querySelectorAll(".fo-card h2 a")[n]?.focus({preventScroll:true})}catch(e){toast(e.message);b.disabled=false}}
    B.onclick=e=>{const b=e.target.closest("button");if(!b)return;if(b.dataset.v)vote(b,i=>R.posts.find(p=>p.id===i));else if(b.dataset.pic)big(b.dataset.pic);else if("more"in b.dataset)more(b);else if("sort"in b.dataset||"tag"in b.dataset){if("sort"in b.dataset)seen.sort=b.dataset.sort;else seen.tag=b.dataset.tag;marks();get()}};
    tidy=()=>{if(R){seen.r=R;seen.y=scrollY;seen.at=Date.now()}};marks();
    if(seen.r&&seen.y&&Date.now()-seen.at<6e5){R=seen.r;seen.r=null;draw();scrollTo(0,seen.y);shown=Date.now()
      // Fresh numbers for what is already on the screen, without moving anything.
      ;ask1(0).then(r=>{if(off||!inside)return;for(const p of r.posts){const o=R.posts.find(q=>q.id===p.id);if(o)Object.assign(o,p)}const y=scrollY;draw();scrollTo(0,y)}).catch(()=>{})}else await get()}

  /* ---------- one post ---------- */
  let D=null;
  async function read(){
    B.innerHTML=`<p class="ac-state">Opening the post…</p>`;
    B.onclick=async e=>{const b=e.target.closest("button");if(!b)return;const k=b.dataset.do,i=b.dataset.id;if(b.dataset.v)return vote(b,i=>i===D.post.id?D.post:D.notes.find(n=>n.id===i));if(b.dataset.pic)return big(b.dataset.pic);
      if(k==="answer")return box("to:"+i,()=>writer({to:i,say:"Reply",hint:"Write a reply"}));if(k==="edit")return box("edit:"+i,()=>editor(i));if(k==="del")return del(i,b)};
    await fresh(true)}
  async function fresh(first){try{const r=await call({step:"forum.get",id});if(!off&&inside)put(r)}catch(e){if(first||e.status===404)wrong(e,read);}}
  const put=r=>{D=r;shown=Date.now();draw()};
  function draw(){const p=D.post,w=who(p.p,D.people),kids=new Map();for(const n of D.notes)kids.set(n.to,[...(kids.get(n.to)||[]),n]);const has=new Set(D.notes.map(n=>n.id));
    const mine=x=>x.p===D.me?`<button type="button" class="linkish" data-do="edit" data-id="${h(x.id)}">Edit</button><button type="button" class="linkish" data-do="del" data-id="${h(x.id)}">Delete</button>`:"";
    const tree=(to,deep)=>(kids.get(to)||[]).sort((a,b)=>(b.s||0)-(a.s||0)||a.at-b.at).map(n=>{const w=n.del?null:who(n.p,D.people);return`<li class="fo-note" data-note="${h(n.id)}">${n.del?`<p class="fo-by is-gone">This comment was deleted.</p>`:`<p class="fo-by">${face(w.n,w.p)}<b>${h(w.n)}</b>${n.p===p.p?` <span class="fo-op">author</span>`:""} ${when(n)}</p>${n.x?`<p class="fo-text" data-text="${h(n.id)}">${links(n.x)}</p>`:""}${pics(n.i,w.n)}<div data-slot="edit:${h(n.id)}"></div><div class="fo-foot">${votes(n)}<button type="button" class="linkish" data-do="answer" data-id="${h(n.id)}">Reply</button>${mine(n)}</div><div data-slot="to:${h(n.id)}"></div>`}${kids.has(n.id)?`<ul class="${deep>=5?"is-flat":""}">${tree(n.id,deep+1)}</ul>`:""}</li>`}).join("");
    const at=document.activeElement,y=scrollY;document.title=p.t+" · The Chronicle of Dynera";
    B.innerHTML=`<p class="fo-back"><a href="#/forum">Back to the forum</a></p><article class="fo-post"><p class="fo-by">${face(w.n,w.p)}<b>${h(w.n)}</b> ${when(p)}${p.k?` <span class="fo-tag">${h(TAGS[p.k]||"")}</span>`:""}</p><h1>${h(p.t)}</h1>${p.x?`<p class="fo-text" data-text="${h(p.id)}">${links(p.x)}</p>`:""}<div data-slot="edit:${h(p.id)}"></div>${pics(p.i,w.n)}<div class="fo-foot">${votes(p)}${mine(p)}</div></article><section class="fo-notes"><h2>${p.n?plural(p.n,"comment"):"No comments yet"}</h2><div data-slot="to:"></div><ul class="fo-tree">${tree("",1)}</ul></section>`;
    if(!open.has("to:"))open.set("to:",writer({to:"",say:"Comment",hint:"Write a comment",stay:true}));
    for(const[k,el]of open){const s=B.querySelector(`[data-slot="${CSS.escape(k)}"]`);if(s){s.append(el);if(k.startsWith("edit:"))hideText(k,true)}else open.delete(k)}
    if(at?.isConnected&&B.contains(at))at.focus({preventScroll:true});scrollTo(0,y)}
  const hideText=(k,on)=>{const t=B.querySelector(`[data-text="${CSS.escape(k.slice(5))}"]`);if(t)t.hidden=on};
  const shut=k=>{open.get(k)?.remove();open.delete(k);if(k.startsWith("edit:"))hideText(k,false)};
  function box(k,make){if(open.has(k)){open.get(k).querySelector("textarea").focus();return}const el=make();open.set(k,el);B.querySelector(`[data-slot="${CSS.escape(k)}"]`).append(el);if(k.startsWith("edit:"))hideText(k,true);el.grow();el.querySelector("textarea").focus()}
  const grows=(f,t)=>{f.grow=()=>{t.style.height="auto";t.style.height=Math.min(t.scrollHeight+2,480)+"px"};t.addEventListener("input",f.grow);t.onkeydown=e=>{if(e.key==="Enter"&&(e.metaKey||e.ctrlKey)){e.preventDefault();f.requestSubmit()}}};
  function writer({to,say,hint,stay}){const f=document.createElement("form"),L=[];let i=newId();f.className="fo-write";f.innerHTML=`<textarea rows="2" maxlength="3000" placeholder="${hint}" aria-label="${hint}"></textarea><div class="fo-acts">${PICKER(1)}${stay?"":`<button type="button" class="btn ghost" data-no>Cancel</button>`}<button class="btn">${say}</button></div>`;
    const t=f.querySelector("textarea"),b=f.querySelector(".fo-acts>.btn:last-child"),P=picker(f,f.querySelector(".fo-slot"),L,1);grows(f,t);if(!stay)f.querySelector("[data-no]").onclick=()=>shut("to:"+to);
    f.onsubmit=async e=>{e.preventDefault();if(b.disabled)return;if(P.busy())return toast("The picture is still getting ready.");if(!t.value.trim()&&!L.length){t.focus();return toast("Write something first.")}b.disabled=true;
      try{const s=await send(L,x=>b.textContent=x);b.textContent="Sending";const r=await call({step:"forum.note",id:i,post:id,to,text:t.value,pics:s});const mine=i;i=newId();for(const p of L.splice(0))URL.revokeObjectURL(p.url);t.value="";P.draw();f.grow();if(!stay)shut("to:"+to);if(!off){put(r);B.querySelector(`[data-note="${mine}"]`)?.scrollIntoView({block:"nearest"})}}
      catch(x){lost(x,L);toast(x.message)}b.disabled=false;b.textContent=say};return f}
  function editor(i){const x=i===D.post.id?D.post:D.notes.find(n=>n.id===i),f=document.createElement("form");f.className="fo-write";f.innerHTML=`<textarea rows="3" maxlength="${i===D.post.id?8000:3000}" aria-label="Edit what you wrote"></textarea><div class="fo-acts"><button type="button" class="btn ghost" data-no>Cancel</button><button class="btn">Save</button></div>`;const t=f.querySelector("textarea"),b=f.querySelector(".btn:last-child");t.value=x.x;grows(f,t);f.querySelector("[data-no]").onclick=()=>shut("edit:"+i);
    f.onsubmit=async e=>{e.preventDefault();b.disabled=true;try{const r=await call({step:"forum.edit",id:i,text:t.value});shut("edit:"+i);if(!off)put(r)}catch(x){toast(x.message);b.disabled=false}};return f}
  async function del(i,b){const post=i===D.post.id;if(!await ask({title:post?"Delete this post?":"Delete this comment?",text:post?"Its comments and pictures go too. It can't be undone.":"It can't be undone.",ok:"Delete",danger:true}))return;b.disabled=true;
    try{const r=await call({step:"forum.del",id:i});if(post){seen.r=null;toast("Post deleted.");if(!off)location.hash="#/forum"}else if(!off)put(r)}catch(e){toast(e.message);b.disabled=false}}

  /* ---------- writing a post ---------- */
  function write(){const was=safe(()=>JSON.parse(sessionStorage.getItem(DRAFT)))||{},L=[],i=newId();
    B.onclick=null;B.innerHTML=`<p class="fo-back"><a href="#/forum">Back to the forum</a></p><h1>New post</h1><form class="fo-new"><label for="fo-title">Title</label><input id="fo-title" maxlength="150" required autocomplete="off"><fieldset><legend>Kind of post</legend><div class="fo-kinds">${[["","None"],...Object.entries(TAGS)].map(([k,v])=>`<label><input type="radio" name="tag" value="${k}"${(was.tag||"")===k?" checked":""}><span>${v}</span></label>`).join("")}</div></fieldset><label for="fo-text">Text (optional)</label><textarea id="fo-text" rows="5" maxlength="8000"></textarea>${PICKER(PICS,true)}<p class="ac-dim">Up to ${PICS} pictures or GIFs. You can also paste them or drop them here.</p><p><button class="btn fo-go">Post</button></p></form>`;
    const f=$("form"),ti=$("#fo-title"),t=$("#fo-text"),b=$(".fo-go");ti.value=was.title||"";t.value=was.text||"";grows(f,t);f.grow();const P=picker(f,f.querySelector(".fo-slot"),L,PICS),tag=()=>f.querySelector("[name=tag]:checked")?.value||"";
    f.addEventListener("input",()=>safe(()=>sessionStorage.setItem(DRAFT,JSON.stringify({title:ti.value,text:t.value,tag:tag()}))));if(!matchMedia("(pointer:coarse)").matches)ti.focus({preventScroll:true});
    f.onsubmit=async e=>{e.preventDefault();if(b.disabled)return;if(P.busy())return toast("A picture is still getting ready.");b.disabled=true;
      try{const s=await send(L,x=>b.textContent=x);b.textContent="Posting";await call({step:"forum.post",id:i,title:ti.value,text:t.value,tag:tag(),pics:s});safe(()=>sessionStorage.removeItem(DRAFT));seen.r=null;if(!off)location.replace("#/forum/"+i)}
      catch(x){lost(x,L);toast(x.message,{ms:7000});b.disabled=false;b.textContent="Post"}};
    tidy=()=>{for(const p of L)URL.revokeObjectURL(p.url)}}

  // Coming back to the tab after a while brings a post's comments up to date.
  const back=()=>{if(!document.hidden&&inside&&id&&id!=="new"&&D&&Date.now()-shown>15e3)fresh()};document.addEventListener("visibilitychange",back);
  const stop=store.onSync(s=>{if(s.known&&!s.user&&inside)signin()});
  const s=await store.me().catch(()=>null);if(off)return()=>{};if(T&&s?.user){inside=true;page()}else{B.innerHTML="<h1>Forum</h1>";B.append(door);door.innerHTML=`<p class="ac-state">Opening the forum…</p>`;await begin(s)}
  return()=>{off=true;tidy?.();stop();document.removeEventListener("visibilitychange",back)}}
