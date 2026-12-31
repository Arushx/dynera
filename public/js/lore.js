// Turns sessions into one codex: merged entries, links and a search index.
export const TYPES={hero:["Party","#f6bf3c"],person:["People","#ff7d6b"],god:["Gods","#c99bff"],place:["Places","#6fd0e8"],faction:["Groups","#8fd694"],item:["Things","#e0a878"],mystery:["Mysteries","#ff9ed8"],event:["Events","#dfe6ee"]};
export const HEROES=["callum","nullbor","gariel","ivan","theren"];
export const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const FOLD={ð:"d",þ:"th",æ:"ae",ø:"o",œ:"oe",ß:"ss",ł:"l"};
export const fold=s=>s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[ðþæøœßł]/g,c=>FOLD[c]);
export const slug=s=>fold(String(s)).replace(/['’]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
export const plain=s=>String(s??"").replace(/\*\*|^[-#>]+\s|^\d+\.\s/gm,"").replace(/(^|\s)\*(\S[^*]*)\*/g,"$1$2");
const norm=s=>fold(s).replace(/[’']/g,"");
const words=s=>norm(s).match(/[a-z0-9]+/g)||[];
const STOP=new Set("a an and are as at be but by for from had has have he her his i if in is it its of on or she that the their them they this to was were what when where who will with would you did does do".split(" "));
export const qKey=(asked,q)=>asked+"|"+words(q).join(" ");
// Renames made in the Codex. Applied to all text when the site is drawn, so sessions added later follow them too.
function renamer(edits){const to=new Map(),low=s=>s.replace(/^(The|An?) /,m=>m.toLowerCase());for(const x of edits)if(x.swap?.length){to.set(x.name,x.name);to.set(low(x.name),low(x.name));}
  for(const x of edits)for(const o of x.swap||[]){if(!to.has(o))to.set(o,x.name);if(!to.has(low(o)))to.set(low(o),low(x.name))}if(!to.size)return s=>s;
  const flat=s=>s.replace(/’/g,"'"),keys=new Map([...to].map(([k,v])=>[flat(k),v])),re=new RegExp("(?<![\\p{L}\\d])("+[...keys.keys()].sort((a,b)=>b.length-a.length).map(k=>k.replace(/[.*+?^${}()|[\]\\]/g,"\\$&").replace(/'/g,"['’]")).join("|")+")(?![\\p{L}\\d])","gu");
  return s=>typeof s==="string"?s.replace(re,m=>keys.get(flat(m))??m):s}
const retext=(x,f)=>{const all=v=>typeof v==="string"?f(v):Array.isArray(v)?v.map(all):v&&typeof v==="object"?Object.fromEntries(Object.entries(v).map(([k,y])=>[k,all(y)])):v,o={...x};for(const k of["title","tagline","md","tldr","discord","scenes","sections","threads","quotes","answers"])if(k in o)o[k]=all(o[k]);return o};
// comp: the players' own notes, one entry each. They come first, so their spelling names the entry, and sessions add to it.
// Spelling fixes run after the Codex renames, in the order they were made.
const speller=list=>{const L=list.map(({from,to})=>[from,new RegExp("(?<![\\p{L}\\d])"+from.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"(?![\\p{L}\\d])","gu"),to]);return L.length?s=>L.reduce((t,[f,r,to])=>t.includes(f)?t.replace(r,()=>to):t,s):s=>s};
export function buildLore(sessions,loose=[],marked=[],edits=[],comp=null,{spell=[],say=[]}={}){
  const swapIn=renamer(edits),fixSp=speller(spell),ren=s=>typeof s==="string"?fixSp(swapIn(s)):s,same=(a,b)=>ren(a)===ren(b);sessions=sessions.map(s=>retext(s,ren));loose=loose.map(n=>retext(n,ren));marked=marked.map(x=>({...x,q:ren(x.q),a:ren(x.a),raw:x.raw||x.q}));
  const notes=loose.map(n=>({...n,number:"lore:"+n.id,scenes:[]}));sessions=[...sessions].sort((a,b)=>a.number-b.number);const ents=new Map(),alias=new Map(),links=new Map();
  const find=n=>alias.get(norm(n)),moved=new Map(),drops=new Map(edits.map(x=>[x.id,new Set((x.drop||[]).map(norm))])),dropped=(id,n)=>drops.get(id)?.has(norm(n))||drops.get(id)?.has(norm(ren(n)));
  // Names given by hand are claimed first, so an entry a session wrote under one of them joins the edited entry.
  for(const x of edits)for(const n of[x.name,...x.aliases,...x.swap])if(n.length>2)alias.set(norm(n),x.id);
  // Lore comes after sessions so it never renames an entry, but its text is listed first: the newest session has the last word.
  const strict=new Set(),quiet=new Set(),base=comp?{number:"comp",entities:comp.entities,links:comp.links,scenes:[]}:null,srcs=[...(base?[base]:[]),...sessions,...notes];
  for(const s of srcs){const local=new Map();
    for(const e of s.entities||[]){const names=[e.name,...(e.aliases||[])].filter(n=>n&&n.length>2);let id=find(e.name)||(ents.has(e.id)?e.id:null);if(!id)for(const n of e.aliases||[]){const f=find(n);if(f&&ents.get(f).type===e.type){id=f;break}}
      id=id||e.id||slug(e.name);local.set(e.id,id);if(e.id!==id)moved.set(e.id,id);let x=ents.get(id);if(!x)ents.set(id,x={id,name:ren(e.name),type:TYPES[e.type]?e.type:"item",aliases:new Set(),from:new Set(),old:new Set(),all:[],notes:[],hits:[],n:0});
      for(const n of names){if(dropped(id,n))continue;const m=ren(n);if(s===base){if(e.quiet?.includes(n))quiet.add(norm(m));else if(/^\p{Lu}/u.test(m))strict.add(norm(m))}else if(!s.comp){strict.delete(norm(m));quiet.delete(norm(m))}x.aliases.add(m);x.from.add(m);if(m!==n)x.old.add(n);for(const k of[n,m])if(!alias.has(norm(k)))alias.set(norm(k),id)}if(s===base){x.docs=e.docs||[];x.art=e.art;for(const n of e.was||[]){x.old.add(n);alias.set(norm(n),id)}x.cat=e.cat;x.note={s:"comp",text:ren(e.desc),raw:e.desc}}else if(e.desc)x.all[typeof s.number==="number"?"push":"unshift"]({s:s.number,text:ren(e.desc),raw:e.desc})}
    s._local=local}
  for(const e of ents.values())if(e.note)e.all.push(e.note);
  // Direct edits, newest last. They change what is shown and leave the sessions themselves alone.
  const target=id=>ents.has(id)?id:moved.get(id)||find(id);
  for(const x of edits){const own=find(x.name)||x.id;let e=ents.get(target(x.id));if(!e&&x.made&&own===x.id){e={id:x.id,name:x.name,type:x.type,aliases:new Set(),from:new Set(),old:new Set(),all:[],notes:[],hits:[],n:0};ents.set(x.id,e)}else if(!e&&ents.has(own)){moved.set(x.id,own);e=ents.get(own)}if(!e)continue;
    if(e.id===x.id){e.name=ren(x.name);if(x.tmp)e.tmp=true;if(TYPES[x.type])e.type=x.type;[x.name,...x.aliases].forEach(n=>{e.aliases.add(ren(n));if(ren(n)!==n){e.aliases.delete(n);e.old.add(n)}});x.swap.forEach(n=>e.old.add(n))}
    for(const t of x.texts)for(const n of e.all)if(!n.own&&n.s===t.s&&same(n.raw,t.was)){n.text=ren(t.text);n.edited=true}if(x.text)e.all.push({s:"codex:"+e.id,text:ren(x.text),raw:x.text,own:true})}
  for(const e of ents.values())e.notes=e.all.filter(n=>n.text.trim());
  for(const s of srcs)for(const l of s.links||[]){const f=k=>s._local.get(k)||target(k);const a=f(l.a),b=f(l.b);if(!a||!b||a===b)continue;const k=a+">"+b+">"+norm(ren(l.label));const o=links.get(k)||{a,b,label:ren(l.label),raw:l.label,s:[]};if(!o.s.includes(s.number))o.s.push(s.number);links.set(k,o)}
  for(const x of edits)for(const l of x.add){const a=target(l.a),b=target(l.b),k=a+">"+b+">"+norm(ren(l.label));if(a&&b&&a!==b&&!links.has(k))links.set(k,{a,b,label:ren(l.label),raw:l.label,s:["codex:"+x.id],by:x.id})}
  for(const x of edits)for(const c of x.links){const a=target(c.a),b=target(c.b);for(const[k,l]of links)if(l.a===a&&l.b===b&&same(l.raw,c.was)){if(c.label)l.label=ren(c.label);else links.delete(k)}}
  // Questions: which session asked, which answered. Ones marked by hand win over the write-up's own.
  const ans=new Map();for(const s of sessions)for(const x of s.answers||[]){const k=qKey(x.asked,x.q),o=ans.get(k);if(!o||!o.full||x.full)ans.set(k,{...x,answered:s.number})}for(const x of marked)ans.set(qKey(x.asked,x.q),{...x,marked:true});
  const answers=[...ans.values()].sort((a,b)=>b.answered-a.answered||a.asked-b.asked),answerTo=(n,q)=>ans.get(qKey(n,q)),openQ=sessions.flatMap(s=>(s.threads||[]).map(q=>({q,asked:s.number}))).filter(x=>!answerTo(x.asked,x.q)?.full);
  // passages. A source note like "(Gariel's Journal)" says where a fact came from, so it does not count as a mention.
  const pass=[];const put=(s,title,anchor,md)=>{for(const b of blocks(md)){const text=plain(b).replace(/\s+/g," ").trim();if(text.length>14)pass.push({s:s.number,title,anchor,text,...(/\*\(/.test(b)?{said:plain(b.replace(/\*\([^*]*\)\*/g,""))}:{})})}};
  for(const n of notes)put(n,n.title,"",n.md);
  for(const e of ents.values())for(const n of e.all)if(n.text.trim()&&(n.own||n.s==="comp")){const i=pass.length;put({number:n.own?n.s:"comp:"+e.id},e.name,"",n.text);for(let k=i;k<pass.length;k++)pass[k].owner=e.id}
  for(const s of sessions){s.scenes.forEach((c,i)=>put(s,c.title,"scene-"+(i+1),c.md));(s.sections||[]).forEach(c=>put(s,c.title,slug(c.title),c.md));answers.filter(x=>x.answered===s.number).forEach(x=>pass.push({s:s.number,title:"Questions answered",anchor:"questions-answered",text:plain(x.q+" "+x.a)}));(s.threads||[]).forEach(t=>pass.push({s:s.number,title:"Open threads",anchor:"open-threads",text:t}));(s.quotes||[]).forEach(q=>pass.push({s:s.number,title:"Memorable quotes",anchor:"quotes",text:q.text}))}
  for(const d of comp?.docs||[])put({number:"doc:"+d.id},d.title||"Quote","",ren(d.text));
  const names=[...alias.keys()].length?[...ents.values()].flatMap(e=>[...e.aliases].filter(n=>!quiet.has(norm(n))).map(n=>[n,e.id])).sort((a,b)=>b[0].length-a[0].length):[];
  const nameRe=names.length?new RegExp("(?<![\\p{L}\\d])("+names.map(n=>n[0].replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join("|")+")(?![\\p{L}\\d])","giu"):/$^/g;
  // A name that is also an ordinary word (Mine, June) only counts when it's written as a name.
  const named=m=>{const id=find(m);return id&&strict.has(norm(m))&&/^\p{Ll}/u.test(m.replace(/^the /i,""))?undefined:id};
  const co=new Map();pass.forEach((p,i)=>{const seen=new Set(p.owner?[p.owner]:[]);for(const m of(p.said??p.text).matchAll(nameRe)){const id=named(m[1]);if(id)seen.add(id)}p.e=[...seen];for(const id of seen){const e=ents.get(id);e.hits.push(i);e.n++}for(let a=0;a<p.e.length;a++)for(let b=a+1;b<p.e.length;b++){const k=[p.e[a],p.e[b]].sort().join("|");co.set(k,(co.get(k)||0)+1)}});
  // Pairs someone has said aren't really connected, though their names come up together.
  for(const p of comp?.apart||[])co.delete([...p].sort().join("|"));
  // index
  const post=new Map();pass.forEach((p,i)=>{const w=words(p.text+" "+p.title);p.len=w.length;const tf={};w.forEach(x=>tf[x]=(tf[x]||0)+1);for(const x in tf){if(!post.has(x))post.set(x,[]);post.get(x).push([i,tf[x]])}});
  const avg=pass.reduce((a,p)=>a+p.len,0)/(pass.length||1),vocab=[...post.keys()];
  const near=(a,b)=>{if(Math.abs(a.length-b.length)>1)return false;let i=0;while(i<a.length&&a[i]===b[i])i++;const r=(x,y)=>x.slice(i+1)===y.slice(i+1)||x.slice(i+1)===y.slice(i)||x.slice(i)===y.slice(i+1)||(x[i]===y[i+1]&&x[i+1]===y[i]&&x.slice(i+2)===y.slice(i+2));return r(a,b)};
  function expand(t){const o=new Map();if(post.has(t))o.set(t,1);if(t.length>2)for(const v of vocab)if(v!==t&&v.startsWith(t))o.set(v,.6);if(!o.size&&t.length>3)for(const v of vocab)if(near(t,v))o.set(v,.5);return o}
  function search(q,{session=null}={}){let ts=words(q);const keep=ts.filter(t=>!STOP.has(t));if(keep.length)ts=keep;ts=[...new Set(ts)];if(!ts.length)return{terms:[],hits:[],ents:[]};const score=new Map(),used=new Set();
    for(const t of ts){const best=new Map();for(const[v,w]of expand(t)){used.add(v);const L=post.get(v),idf=Math.log(1+(pass.length-L.length+.5)/(L.length+.5));for(const[i,f]of L){const sc=w*idf*f*2.2/(f+1.2*(.25+.75*pass[i].len/avg));if(sc>(best.get(i)||0))best.set(i,sc)}}for(const[i,sc]of best){const o=score.get(i)||{s:0,c:0};o.s+=sc;o.c++;score.set(i,o)}}
    const ph=norm(q).trim();const hits=[...score].filter(([i])=>!session||(session==="lore"?String(pass[i].s).startsWith("lore:"):pass[i].s===session)).map(([i,o])=>({...pass[i],score:o.s*(o.c/ts.length)**2*(ts.length>1&&norm(pass[i].text).includes(ph)?1.8:1)})).sort((a,b)=>b.score-a.score||(b.s-a.s)||0);
    const es=[...ents.values()].map(e=>{let b=0;for(const n of[...e.aliases,...e.old]){const x=norm(n);if(x===ph)b=Math.max(b,10);else if(x.startsWith(ph)&&ph.length>1)b=Math.max(b,6);else{const nw=words(n),m=ts.filter(t=>nw.some(w=>w===t||(t.length>2&&w.startsWith(t))||(t.length>3&&near(t,w)))).length;if(m)b=Math.max(b,4*m/ts.length*(m/nw.length+.5))}}return{e,b}}).filter(x=>x.b>1.9).sort((a,b)=>b.b-a.b||b.e.n-a.e.n).slice(0,6).map(x=>x.e);
    return{terms:[...used],hits,ents:es}}
  const src=s=>typeof s==="number"?{label:"Session "+s,short:"S"+s,href:"#/session/"+s}:s.startsWith("doc:")?{label:"Library",short:"Library",href:"#/library/"+s.slice(4)}:s.startsWith("comp")?{label:"Players' notes",short:"Notes",href:"#/codex"+(s[5]?"/"+s.slice(5):"")}:s.startsWith("codex:")?{label:"Codex",short:"Codex",href:"#/codex/"+s.slice(6)}:{label:"Lore",short:"Lore",href:"#/lore/"+s.slice(5)};
  const where=h=>{const o=src(h.s);return{href:o.href+(h.anchor?"/"+h.anchor:""),label:`${o.label}, ${h.title}`}};
  return{sessions,notes:loose,marked,edits,comp,spell,say,named,ren,retext:x=>retext(x,ren),blurb:e=>{const n=e.notes.at(-1),t=plain((n?.s==="comp"?n.text.split("\n\n")[0]:n?.text)||"").replace(/\s+/g," ").trim();return t.length>420?t.slice(0,400)+"…":t},answers,answerTo,openQ,src,where,target:id=>target(id)||find(id.replace(/-/g," ")),ents,links:[...links.values()],pass,co,find,nameRe,search,rel:id=>[...links.values()].filter(l=>l.a===id||l.b===id)}}
export function blocks(md){const out=[];let cur=[];const flush=()=>{if(cur.length)out.push(cur.join("\n"));cur=[]};for(const l of String(md||"").split("\n")){if(!l.trim())flush();else if(/^\s*([-*]|\d+\.)\s|^#/.test(l)){flush();cur=[l]}else cur.push(l)}flush();return out}
export function render(md,lore,self){
  const seen=new Set(self?[self]:[]);
  const inline=t=>{let h=esc(t).replace(/\*\*(.+?)\*\*/g,"<strong>$1</strong>").replace(/(^|[\s(])\*([^*\s][^*]*)\*/g,"$1<em>$2</em>").replace(/\[([^\]]*unclear[^\]]*)\]/gi,'<span class="unc" title="The recording left this in doubt">[$1]</span>');
    if(lore)h=h.split(/(<[^>]+>)/).map(x=>x[0]==="<"?x:x.replace(/&#39;/g,"'").replace(lore.nameRe,m=>{const id=lore.named(m);if(!id||seen.has(id))return m;seen.add(id);return`<a class="ent" style="--c:${TYPES[lore.ents.get(id).type][1]}" href="#/codex/${id}">${m}</a>`})).join("");return h};
  let out="",list=null;const close=()=>{if(list){out+=`</${list}>`;list=null}};
  for(const b of blocks(md)){let m;if(m=b.match(/^(#{1,4})\s+(.*)/s)){close();const n=Math.min(4,m[1].length);out+=`<h${n}>${inline(m[2])}</h${n}>`}else if(m=b.match(/^\s*([-*])\s+([\s\S]*)/)){if(list!=="ul"){close();out+="<ul>";list="ul"}out+=`<li>${inline(m[2])}</li>`}else if(m=b.match(/^\s*(\d+)\.\s+([\s\S]*)/)){if(list!=="ol"){close();out+=`<ol start="${+m[1]}">`;list="ol"}out+=`<li>${inline(m[2]).replace(/\n\s*/g,"<br>")}</li>`}else if(b.startsWith(">")){close();out+=`<blockquote>${inline(b.replace(/^>\s?/gm,"")).replace(/\n/g,"<br>")}</blockquote>`}else{close();out+=`<p>${inline(b)}</p>`}}
  close();return out}
