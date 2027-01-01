// What the older books' species traits do. Their source has only the text, so without this the sheet lists a trait and applies nothing.
// more.mjs runs this on what it builds. On its own (node tools/racefix.mjs) it puts the same changes into public/rules/more-options.json. Safe to run twice.
import fs from "node:fs";import{pathToFileURL}from"node:url";
const ANY=["common","draconic","dwarvish","elvish","giant","gnomish","goblin","halfling","orc","sign","abyssal","celestial","deep","infernal","primordial","sylvan","undercommon"];
const L={"half-elf":[["common","elvish"],ANY],darakhul:[["common","darakhul"],ANY],derro:[["dwarvish"],["common","undercommon"]],erina:[["erina"],["common","sylvan"]],gearforged:[["common","machine-speech"],ANY],minotaur:[["common","minotaur"]],mushroomfolk:[["mushroomfolk"],["common","undercommon"]],satarre:[["common"],["abyssal","infernal","void-speech"]],shade:[["common"],ANY],catfolk:[["common"]]};
const T={"darakhul/Undead Resilience":["dr:necrotic","dr:poison"],"erina/Hardy":["dr:poison"],"gearforged/Construct Resilience":["dr:poison"],"mushroomfolk/Fungoid Form":["dr:poison"],"derro/Psychic Barrier":["dr:psychic"],"derro/Studied Insight":["skills:ins"],"shade/Spectral Resilience":["dr:necrotic"],"stoor-halfling/Stoor Hardiness":["dr:poison"]};
const FX={"darakhul/Dwarf Heritage":{key:"system.attributes.hp.bonuses.level",mode:"add",value:"1"},"minotaur/Strong Back":{key:"flags.dnd5e.strongBack",mode:"add",value:"true"}};
const NAT={"catfolk/Cat's Claws":["claws","1d4","slashing"],"darakhul/Powerful Jaw":["bite","1d4","piercing"],"minotaur/Natural Attacks":["horns","1d6","piercing"]};
const trait=(id,title,fixed,pick)=>({id,level:0,type:"trait",title,fixed,pick,mode:"default"});
export function raceFix(O){
  const sp=s=>{const e=O.species.find(x=>x.slug===s);if(!e)throw Error("no species "+s);return e},ft=k=>{const[s,n]=k.split("/"),e=O.features.find(x=>x.of===s&&x.name===n);if(!e)throw Error("no trait "+k);return e};
  for(const s in L){const e=sp(s),[sure,from]=L[s];if(!e.adv.some(a=>a.title==="Languages"))e.adv.splice(1,0,trait("lang","Languages",sure.map(l=>"languages:"+l),from?[{count:1,from:from.filter(l=>!sure.includes(l)).map(l=>"languages:"+l)}]:[]))}
  for(const k in T){const e=ft(k);if(!e.adv.some(a=>a.id==="does"))e.adv.push(trait("does","",T[k],[]))}
  for(const k in FX){const e=ft(k);if(!e.fx.some(f=>f.key===FX[k].key))e.fx.push(FX[k])}
  for(const k in NAT){const[name,die,type]=NAT[k];ft(k).nat={name,die,type}}
  const g=ft("shade/Ghostly Flesh");if(!g.act.length)g.act.push({id:"a1",type:"utility",time:"action",use:1});
  // "Choose one of the following" is a real choice
  const o=ft("derro/Otherworldly Influence");if(!o.adv.length){
    const part=n=>{const m=new RegExp(`<p><strong>${n}\\.</strong> ([\\s\\S]*?)</p>`).exec(o.desc);if(!m)throw Error("no "+n);return`<p>${m[1]}</p>`},
      mk=(id,name,x)=>({...structuredClone(o),id,slug:"derro-"+name.toLowerCase().replace(/ /g,"-"),name,desc:part(name),uses:null,act:[],fx:[],adv:[],...x}),
      N=[mk("xfappendagederro","Alien Appendage",{nat:{name:"tentacle",die:"1d4",type:"bludgeoning"}}),mk("xftaintedblooddr","Tainted Blood",{uses:o.uses,act:o.act}),mk("xftenebrousflesh","Tenebrous Flesh",{fx:[{key:"system.attributes.ac.bonus",mode:"add",value:"1"}]})];
    O.features.push(...N);o.uses=null;o.act=[];o.adv=[{id:"pick",level:0,type:"choice",title:"Otherworldly Influence",from:N.map(f=>f.id),count:1,replace:false}]}
  return O}
if(import.meta.url===pathToFileURL(process.argv[1]||"").href){const at=n=>new URL("../public/rules/"+n+".json",import.meta.url),read=n=>JSON.parse(fs.readFileSync(at(n),"utf8")),O=raceFix(read("more-options")),S=read("sources");
  for(const s of S.sources)if(s.counts?.features)s.counts.features=O.features.filter(f=>(f.book||f.src)===s.code).length;
  fs.writeFileSync(at("more-options"),JSON.stringify(O));fs.writeFileSync(at("sources"),JSON.stringify(S));console.log("done")}
