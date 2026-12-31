import {esc,fold,TYPES} from "./lore.js";import {rng} from "./prompts.js";import {record,earned} from "./games.js";
// Dynerle: one five-letter name from Dynera a day, six guesses. Each line is the word, the Codex entry it comes from, and a clue.
// The better known names go first. Only add to the end of the second list: changing the first would move the days already played.
const DAY0=20816,ROWS=6,
START=3,KNOWN=`
diary|The melted watch diary|It turned up when the journal met Gariel's necklace.
peony|Peony|She complained about the cold all day, in the journal.
eries|Holy Empire of Eries|The nation that worshipped itself.
votia|Votia|Ivan's homeland, where it is always winter.
iatoc|Iatoc|One more beyond the eight.
sovar|House Sovar|A royal house, until its country stopped having kings.
naral|Naral Mehreg|He runs Archhall, and mentored a prince.
palas|Palas|A face of shattered stained glass.
praed|Praed|The god that Eries dreamed up.
aloia|Aloia|Callum ran away from it.
spark|The Spark|Professor Meng's hand slipped at this name.
whale|The whale hunt|Dead, it is no crown.
lorin|Lörin Osterius|He wanted the crown back, and paid for it.
locke|Madam Locke|She photographed the Finality.
lethe|Lethe|Thinking machines, and then the sea.
tenji|Tenji|Bear on the outside, imp on the inside.
tides|Necklace of the Tides|What Gariel's necklace is named after.
crown|Crown of Many Kings|The party's first prize.
vault|The King's Vault|Someone clapped down here.
staff|Staff of Ilarion|Saliba gave it to the right monk.
storm|The red storm|It comes with red lightning.
helix|Helix|The Endless Tome.
nakan|Nakan Dirrios|A rakshasa in blue smoke, minding the shop.
hidok|Leyland Hidok|He shared a closet with the party.
panik|Panik Nip|On the council of Nip. Try to stay calm.
aklaq|Aklaq Nip|He was High Harpooner, and somebody has to be next.
tsuen|Tsuen Institute|Where Professor Meng teaches.
amari|Illium Amari|Illium's other name.
mourn|Mourn Song|A song, crossed out on IA's list.
fugue|Fugue|The youngest of the gods, and she sings.
blade|Mantis Blade|Jiangxi Leo's was named for an insect.
kalla|Kalla|He feeds the poor of Sertoq, and signs it in black ink.
xueyi|Xueyi|She flies letters to the most famous scholar alive.
souls|The Sea of Souls|What the sea that took Callum is full of.
choir|The Iron Choir|Hoichia's is made of iron, and doesn't sing.
scale|The Scale|Whoever fixed "the death issue".
pearl|Pearl of Power|Ellaia's gift to Gariel.
beads|Gariel's cord of beads|Gariel wears one for each person who matters.
flute|The pan flute|Its splinter gave Gariel a vision.
frost|Ilarion the Frost-Borne|What Ilarion was borne of.
toast|Monastery of the Silent Toast|You drink to it in silence, in Votia.
dolor|The ages of Dynera|An age named for grief.
tisee|Tisee|The glaze on Gariel's favourite fish.
ajira|Ajira|A quarter of Honata.
titan|Titans|More floating fortress than ship.
akita|Akita University|Pakwunwia's royal academy.
yuval|Yuval Reut|The Peacemaker, and the last of his line.
askan|Askan Sovar|A crown prince who married a princess of Eries.
theng|Kai Thēng|The royal family of Hoichia.
zweil|Zweil Von Kalasten|Designation 1.
kenzo|Kenzō Qin|It took him a lifetime to be accepted as emperor.
kodei|Kodei-Nam Qin|The last emperor, who named no heir.
koden|Koden Qin|Kodei-Nam's youngest, deposed after forty years.
seito|Seito Qin|Kodei-Nam's eldest son, who lost his throne to his daughter.
eagle|The golden eagle|It sits on Karthic's shoulder.`,DEEP=`
lelin|Lelin|An academy that is part temple.
ahira|Sen'a Ahira|The family that rules Tongia.
ehara|Ehara Qin|Seito's younger son.
ezuki|Naya Ezuki|The archmage who first taught Gariel magic.
ussus|Ussus|The Bittered, god of keeping secrets.
andol|Prince Andol|He founded a realm of freedmen.
arnak|Arnak|The favourite at 3 to 1.
rizun|Rīzun|A shipwrights' port in eastern Tatsuda.
lirin|Lirin Park|A park, and the new side of Honata.
ezuin|House Ezuin|Landowners whose courtyards house Honata's soldiers.
inata|Inata Ashara|She directs Taeyin, and breaks bread with everyone.
okano|Emperor Okano Jun|He was dying when Feld invaded.
aroku|Aroku|Six legs, and very good on terraces.
ralor|Edda Ralor|She wrote the book Gariel carries.
lucia|Lucia Saya|Gariel counts this twin as his niece.
hitch|Hitch|A fishing village that became a capital.
shino|Mrs. Shino|The teacher who snuck Gariel and Daeyis out.
poole|Calum Poole|Thorvia's viceroy, and not our bard.
cosco|Fáelán Cosco|One cousin has Sobrada, the other Seitalveia.
qapum|Śaahdom of Qapum|Ruled by a Śaah.
narin|Narin Monastery|A monastery at Lelin that teaches the elements.
marek|Marek Kovaleskaya V|The Unifier of Quiet Streets.
hulks|Hulks|Tatsuda's smallest capital ships.`;
export const words=[KNOWN,DEEP].map(l=>l.trim().split("\n").map(x=>{const[w,name,clue]=x.split("|");return{w,name,clue}}));
const mixed=(l,seed)=>{const r=rng(seed),a=[...l];for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
// The first days were drawn from an older list, so they're written down in the order they were played.
export const wordFor=day=>{const all=[...words[0].slice(0,START),...mixed(words[0].slice(START),4711),...mixed(words[1],1174)];return all[((day-DAY0)%all.length+all.length)%all.length]};
// 2 is the right letter in the right place, 1 is in the word somewhere else, 0 isn't in it. A letter is only counted as often as the word has it.
export function score(guess,word){const out=Array(5).fill(0),left=[];for(let i=0;i<5;i++)guess[i]===word[i]?out[i]=2:left.push(word[i]);for(let i=0;i<5;i++){if(out[i])continue;const k=left.indexOf(guess[i]);if(k>=0){out[i]=1;left.splice(k,1)}}return out}
// Hard mode: a letter in the right place has to stay there, and a letter that's in the word has to be used again. Says what's wrong, or nothing.
const NTH=["1st","2nd","3rd","4th","5th"];
export function breaks(guess,rows,word){for(const g of rows){const s=score(g,word);for(let i=0;i<5;i++)if(s[i]===2&&guess[i]!==g[i])return`Hard mode: the ${NTH[i]} letter must be ${g[i].toUpperCase()}.`;const need={};s.forEach((k,i)=>{if(k)need[g[i]]=(need[g[i]]||0)+1});for(const c in need)if(guess.split(c).length-1<need[c])return`Hard mode: your guess must have ${need[c]>1?need[c]+" of ":""}${c.toUpperCase()}.`}return""}
const store={get(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};
const KIND={hero:"one of the party",person:"a person",god:"a god",place:"a place",faction:"a group or a house",item:"a thing",event:"an event",mystery:"a mystery"};
let english=null;const load=()=>english??=fetch("/data/words5.txt").then(r=>{if(!r.ok)throw 0;return r.text()}).then(t=>new Set(t.match(/.{5}/g))).catch(()=>{english=null;return null});
export function dynerle(root,{lore}){
  const calm=matchMedia("(prefers-reduced-motion: reduce)").matches,today=()=>Math.floor(Date.now()/864e5),names=new Set(words.flat().map(x=>x.w));for(const e of lore.ents.values())for(const n of[e.name,...e.aliases])for(const w of fold(n).replace(/['’]s\b/g,"").split(/[^a-z]+/))if(w.length===5)names.add(w);
  let G,cur="",busy=false,dead=false,note=0;load();
  root.innerHTML=`<div class="dyn"><header><h1>Dynerle</h1><p class="sub"></p><button type="button" class="hard" role="switch" aria-checked="false"><i aria-hidden="true"></i>Hard mode</button></header><div class="tiles" role="img"></div><p class="msg" role="status"></p><div class="under"></div></div>`;
  const q=s=>root.querySelector(s),grid=q(".tiles"),under=q(".under"),entry=()=>lore.ents.get(lore.find(G.t.name)),over=()=>G.rows.length===ROWS||G.rows.at(-1)===G.t.w;
  const say=(m,ms=0)=>{q(".msg").textContent=m;clearTimeout(note);if(ms)note=setTimeout(()=>!dead&&(q(".msg").textContent=""),ms)};
  const SAY=["not in the word","in the word, wrong place","right place"];
  function paint(){grid.innerHTML=Array.from({length:ROWS},(_,r)=>{const g=G.rows[r],s=g&&score(g,G.t.w),t=g||(r===G.rows.length?cur:"");return`<div class="trow">${Array.from({length:5},(_,c)=>`<i class="${s?"k"+s[c]:t[c]?"typed":""}" style="--i:${c}">${esc((t[c]||"").toUpperCase())}</i>`).join("")}</div>`}).join("");
    grid.setAttribute("aria-label",G.rows.length?G.rows.map((g,r)=>`Guess ${r+1}, ${g.toUpperCase()}: ${score(g,G.t.w).map((k,i)=>`${g[i].toUpperCase()} ${SAY[k]}`).join(", ")}`).join(". "):"No guesses yet. Six guesses of five letters.")}
  function keys(){const best={};for(const g of G.rows)score(g,G.t.w).forEach((k,i)=>best[g[i]]=Math.max(best[g[i]]??-1,k));
    under.innerHTML=`<div class="keys">${["qwertyuiop","asdfghjkl","+zxcvbnm-"].map(l=>`<div>${[...l].map(c=>c==="+"?`<button type="button" class="wide" data-k="Enter">Enter</button>`:c==="-"?`<button type="button" class="wide" data-k="Backspace" aria-label="Delete a letter">Delete</button>`:`<button type="button" data-k="${c}" class="${best[c]>=0?"k"+best[c]:""}" aria-label="${c.toUpperCase()}${best[c]>=0?", "+SAY[best[c]]:""}">${c.toUpperCase()}</button>`).join("")}</div>`).join("")}</div><p class="hintline">${G.hint?`Look for <strong>${KIND[entry()?.type]||"something in the Codex"}</strong>. `:""}${G.hint>1?`<br><em>${esc(G.t.clue)}</em>`:G.rows.length>=(G.hint?4:2)?`<button type="button" class="linkish hint">${G.hint?"Give me a real clue":"Give me a hint"}</button>`:G.hint?"A better clue unlocks after four guesses.":"Every answer comes from Dynera. A hint unlocks after two guesses."}</p>`;
    under.querySelectorAll("[data-k]").forEach(b=>{b.onpointerdown=e=>e.preventDefault();b.onclick=()=>press(b.dataset.k)});const h=q(".hint");if(h)h.onclick=()=>{G.hint=(+G.hint||0)+1;keep();keys()}}
  const keep=()=>{if(G.daily)store.set("dynerle-day",{day:G.day,rows:G.rows,hint:G.hint,hard:G.hard})};
  const H=q(".hard"),hard=()=>H.setAttribute("aria-checked",G.hard);
  H.onclick=()=>{if(over())return say("Hard mode can change before the next word.",2600);if(!G.hard&&G.rows.length)return say("Hard mode can only be turned on before your first guess.",2600);G.hard=!G.hard;store.set("dynerle-hard",G.hard);if(G.rows.length)keep();hard();say(G.hard?"Hard mode on. Every clue you find has to be used in your next guesses.":"Hard mode off.",2600)};
  const shake=m=>{say(m,2200);const r=grid.children[G.rows.length];r?.classList.remove("no");void r?.offsetWidth;r?.classList.add("no")};
  async function press(k){if(busy||dead||over())return;if(k==="Backspace"){cur=cur.slice(0,-1);return paint()}if(k!=="Enter"){if(cur.length<5){cur+=k;paint()}return}
    if(cur.length<5)return shake("Five letters, please.");if(G.rows.includes(cur))return shake("You've tried that one.");busy=true;const dict=await load();if(dead)return;busy=false;if(dict&&!dict.has(cur)&&!names.has(cur))return shake("That isn't a word I know, here or in Dynera.");const no=G.hard&&breaks(cur,G.rows,G.t.w);if(no)return shake(no);
    G.rows.push(cur);cur="";keep();if(G.daily&&over())tally();busy=true;say("");paint();const row=grid.children[G.rows.length-1];row.classList.add("flip");setTimeout(()=>{if(dead)return;busy=false;row.classList.remove("flip");over()?end(true):keys();if(!over())say(`${ROWS-G.rows.length} ${ROWS-G.rows.length===1?"guess":"guesses"} left.`,1800)},calm?30:1250)}
  function tally(){const s=store.get("dynerle-log")||{played:0,won:0,streak:0,best:0,last:0,dist:[0,0,0,0,0,0]};if(s.last===G.day)return;const won=G.rows.at(-1)===G.t.w;s.played++;s.streak=won?(s.last===G.day-1?s.streak:0)+1:0;if(won){s.won++;s.dist[G.rows.length-1]++}s.best=Math.max(s.best,s.streak);s.last=G.day;store.set("dynerle-log",s);record("dynerle",G.day,{won,n:G.rows.length,hint:+G.hint||0,hard:!!G.hard})}
  function end(fresh){const won=G.rows.at(-1)===G.t.w,e=entry(),s=store.get("dynerle-log"),row=grid.children[G.rows.length-1];if(won&&fresh&&!calm)row.classList.add("won");say("");
    const top=s?Math.max(1,...s.dist):1;under.innerHTML=`<section class="after"><h2>${won?["Prophetic","Well read","Sharp","Steady","Close one","By a whisker"][G.rows.length-1]:"The sea takes this one"}</h2><p>The word was <strong>${esc(G.t.w.toUpperCase())}</strong>${e?`, from <a href="#/codex/${e.id}">${esc(e.name)}</a>. ${esc(lore.blurb(e).slice(0,220))}`:"."}</p><div class="acts"><button type="button" class="btn copy">Copy for Discord</button><button type="button" class="btn ghost more">Play another</button>${G.daily?"":`<button type="button" class="btn ghost day1">Today's word</button>`}</div>
    ${G.daily&&s?`<p class="stats"><span><b>${s.played}</b> played</span><span><b>${Math.round(s.won/s.played*100)}%</b> won</span><span><b>${s.streak}</b> streak</span><span><b>${s.best}</b> best</span></p><ol class="dist" aria-label="Wins by number of guesses">${s.dist.map((n,i)=>`<li${won&&i===G.rows.length-1?' class="me"':""}><span>${i+1}</span><i style="--w:${n/top}">${n}</i></li>`).join("")}</ol><p class="next">A new word opens in ${Math.max(1,Math.ceil(((G.day+1)*864e5-Date.now())/36e5))} h.</p>`:""}<p class="next"><a href="#/stats" style="display:inline-block;padding:.5rem 0">Your stats</a></p></section>`;
    if(G.daily)earned(q(".after .acts"),"dynerle",G.day);q(".more").onclick=()=>start(false);const d=q(".day1");if(d)d.onclick=()=>start(true);const c=q(".copy");c.onclick=async()=>{const t=`Dynerle ${G.daily?G.day-DAY0+1:"practice"}, ${won?G.rows.length:"X"}/6${G.hard?"*":""}${G.hint>1?" with a clue":G.hint?" with a hint":""}\n${G.rows.map(g=>score(g,G.t.w).map(k=>["⬛","🟨","🟩"][k]).join("")).join("\n")}\n<${location.origin}/#/dynerle>`;try{await navigator.clipboard.writeText(t);c.textContent="Copied"}catch{c.textContent="Copy blocked by browser"}setTimeout(()=>c.isConnected&&(c.textContent="Copy for Discord"),1800)};
    if(fresh)say(won?`Solved in ${G.rows.length}.`:`Out of guesses. The word was ${G.t.w.toUpperCase()}.`)}
  function start(daily){const day=today(),was=store.get("dynerle-day"),all=words.flat(),on=daily&&was?.day===day?was:null;G={daily,day,t:daily?wordFor(day):all[Math.random()*all.length|0],rows:on?.rows.slice()||[],hint:+(on?.hint||0),hard:on?.rows.length?!!on.hard:!!store.get("dynerle-hard")};hard();cur="";busy=false;clearTimeout(note);say("");q(".sub").textContent=daily?`Word ${day-DAY0+1}. Guess the five-letter word.`:"Practice. Guess the five-letter word.";paint();over()?end(false):keys()}
  const key=e=>{if(e.ctrlKey||e.metaKey||e.altKey||e.target.closest?.("input,textarea,select,dialog,[contenteditable]")||document.querySelector("dialog[open]"))return;if(e.key==="Enter"&&e.target.closest?.("button,a,summary"))return;if(e.key==="Enter"||e.key==="Backspace"){e.preventDefault();press(e.key)}else if(/^[a-z]$/i.test(e.key))press(e.key.toLowerCase())};
  document.addEventListener("keydown",key);start(true);
  return()=>{dead=true;clearTimeout(note);document.removeEventListener("keydown",key)}}
