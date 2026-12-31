// Works out which entries need a pronunciation, and writes public/data/say.json.
// given: IPA from the players' notes. guess: suggested from tools/ipa.txt, only shown when someone sets a name's pronunciation.
// Pass a copy of the live chronicle to include entries added on the site. The sounds to record go to the second argument.
import fs from "node:fs";import {buildLore} from "../public/js/lore.js";import {parse,sound,natural,respell,okIpa} from "../public/js/ipa.js";
const J=f=>JSON.parse(fs.readFileSync(f)),comp=J("public/data/compendium.json"),seed=J("public/data/seed.json"),live=process.argv[2]?J(process.argv[2]):{sessions:[],notes:[]},todo=process.argv[3];
const m=new Map([...comp.sessions,...seed.sessions].map(s=>[s.number,s]));for(const s of live.sessions)m.set(s.number,s);
const L=buildLore([...m.values()],[...comp.lore,...(live.notes||[])],live.answers||[],live.codex||[],comp,{spell:live.spell});
const dict=new Map(fs.readFileSync("tools/ipa.txt","utf8").trim().split("\n").map(l=>[l.slice(0,l.indexOf(" ")),l.slice(l.indexOf(" ")+1)]));
for(const[w,i]of dict)if(!okIpa(i))throw Error("bad IPA for "+w);
const english=new Set(fs.readFileSync("/usr/share/dict/words","utf8").toLowerCase().split("\n")),KINDS=new Set(["hero","person","god","place","faction"]),TITLE=/^(the|of|and|a|in|king|queen|prince|emperor|elder|brother|sister|bishop|saint|master|madam|mrs|tsar|last|von|van|de|high|grand|person|frost-borne|i|ii|iii|iv|v|vi|vii)$/i;
// The notes write a nation as "Heptarchy of Dibaledia" and give the IPA for "Dibaledia".
const OWN={"iatoc":["Iatoc","ˈiː.ə.tɒk","EE-yah-tok"]},given={},guess={},need=[];
for(const e of L.ents.values()){const src=comp.entities.find(x=>x.id===e.id);
  const words=e.name.replace(/\(.*?\)/g,"").match(/[^\W\d_\s][\p{L}\p{M}]*(?:['’][\p{L}\p{M}]+)*|[\p{L}][\p{L}\p{M}]*(?:['’][\p{L}\p{M}]+)*/gu)||[],base=w=>w.normalize("NFC").replace(/['’]s$/,""),odd=words.filter(w=>dict.has(base(w))&&!TITLE.test(w)&&(!english.has(base(w).toLowerCase())||["hero","person","god"].includes(e.type)));
  if(OWN[e.id]){const[w,ipa,as]=OWN[e.id];given[e.id]={w,ipa,as};continue}
  if(src?.said){const w=odd.map(base).join(" ")||e.name;given[e.id]={w,ipa:src.said.replace(/^\/|\/$/g,"")};if(!okIpa(src.said))throw Error("notes IPA "+e.id);continue}
  if(!KINDS.has(e.type)||!odd.length)continue;
  // A place named after somewhere else, or something that belongs to someone, takes that entry's sound.
  if(/['’]s\b/.test(e.name)||/^(Smaller towns|Peoples|The caves|Common|Standard|Old) /.test(e.name))continue;
  const person=["hero","person","god"].includes(e.type),use=(person?words.filter(w=>!TITLE.test(w)):odd).map(base);
  if(person&&!use.every(w=>dict.has(w)||english.has(w.toLowerCase()))){need.push(e.name+": "+use.filter(w=>!dict.has(w)&&!english.has(w.toLowerCase())))}
  const said=use.filter(w=>dict.has(w));if(!said.length)continue;
  guess[e.id]={w:said.join(" "),ipa:said.map(w=>dict.get(w)).join(" ")}}
// Nations whose own IPA is known give it to every entry that would otherwise guess at the same word.
const byWord=new Map(Object.values(given).filter(x=>!/ /.test(x.w)).map(x=>[x.w,x]));for(const id in guess){const k=byWord.get(guess[id].w);if(k){given[id]=k;delete guess[id]}}
const all=new Map();for(const x of[...Object.values(given),...Object.values(guess),...(live.say||[])])if(x.ipa)all.set(sound(x.ipa),natural(x.ipa));
const have=fs.existsSync("public/say")?fs.readdirSync("public/say").filter(f=>f.endsWith(".mp3")).map(f=>f.slice(0,-4)):[];
if(todo)fs.writeFileSync(todo,JSON.stringify([...all].filter(([k])=>!have.includes(k))));
fs.writeFileSync("public/data/say.json",JSON.stringify({given,guess,files:have.filter(k=>all.has(k))}));
console.log(Object.keys(given).length,"given",Object.keys(guess).length,"guessed",all.size,"sounds",have.length,"recorded",need.length?"\nno IPA for: "+need.join("; "):"");
