// Builds public/rules/*.json from the open SRD 5.2 data in Foundry's dnd5e repo.
// node tools/rules.mjs <dnd5e repo> <folder whose node_modules has js-yaml>
// Only entries marked CC-BY-4.0 are copied. A few connecting entries without a mark are written here in our own words (OWN).
import fs from 'fs';import path from 'path';import {createRequire} from 'module';import {fileURLToPath} from 'url';
const F=process.argv[2],Y=process.argv[3]||process.env.RULES_YAML||'.';
if(!F){console.error('usage: node tools/rules.mjs <dnd5e repo> <folder with js-yaml>');process.exit(2)}
const YAML=createRequire(path.resolve(Y)+'/x.js')('js-yaml');
const OUT=path.join(path.dirname(fileURLToPath(import.meta.url)),'../public/rules');
const SRC=F+'/packs/_source';
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(d+'/'+e.name):e.name.endsWith('.yml')&&e.name!='_folder.yml'?[d+'/'+e.name]:[]);
const PK={};for(const p of ['classes24','origins24','feats24','spells24','equipment24','actors24','content24','tables24'])
  PK[p]=walk(SRC+'/'+p).map(f=>Object.assign(YAML.load(fs.readFileSync(f,'utf8')),{_p:p,_f:path.relative(SRC+'/'+p,f)}));
const last=u=>String(u||'').split('.').pop();
const cap=s=>s?s[0].toUpperCase()+s.slice(1):'';
const slugify=s=>String(s||'').toLowerCase().replace(/['’]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const num=x=>x===''||x==null||isNaN(+x)?null:+x;
const vals=x=>Array.isArray(x)?x:Object.values(x||{});
const ordered=e=>vals(e.system.advancement);

/* ---------- our own text for connecting entries that carry no licence mark ---------- */
const DR={Blac:'acid',Blue:'lightning',Bras:'fire',Bron:'lightning',Copp:'acid',Gold:'fire',Gree:'poison',Red0:'fire',Silv:'cold',Whit:'cold'};
const pickText=(a,b)=>`<p>Choose ${a}. ${b}</p>`;
const SA=' Intelligence, Wisdom or Charisma is your spellcasting ability for the spells it gives you (choose when you pick it).';
const OWN={
 phbmnkSelfrestor:'<p>At the end of each of your turns, you can end one of these conditions on yourself: Charmed, Frightened or Poisoned. You also gain no Exhaustion from going without food and drink.</p>',
 phbsptDraconiAnc:pickText('the kind of dragon in your ancestry','It sets the damage type of your Breath Weapon and of your Damage Resistance.'),
 phbsptElvenLinea:pickText('a lineage: Drow, High Elf or Wood Elf','It gives you a benefit at level 1 and spells at levels 3 and 5. You can cast each of those spells once without a slot, and again after a Long Rest, or with your spell slots.'+SA),
 phbsptGnomishLin:pickText('a lineage: Forest Gnome or Rock Gnome','It gives you magic of its own.'+SA),
 phbsptFiendishLe:pickText('a legacy: Abyssal, Chthonic or Infernal','It gives you a resistance and a cantrip at level 1, and spells at levels 3 and 5. You can cast each of those spells once without a slot, and again after a Long Rest, or with your spell slots.'+SA)};
for(const [k,t] of Object.entries(DR))OWN['phbsptDrgAnc'+k]=`<p>Your Breath Weapon deals ${cap(t)} damage, and you have Resistance to ${cap(t)} damage.</p>`;
const LEFT=[];
for(const p of ['classes24','origins24','feats24','spells24','equipment24','actors24'])PK[p]=PK[p].filter(e=>{
  if(!e.system||e.type=='character')return false;
  if(e.system.source?.license=='CC-BY-4.0')return true;
  if(OWN[e._id]){e.system.description={value:OWN[e._id]};e._own=true;for(const v of Object.values(e.system.advancement||{}))v.hint='';return true}
  LEFT.push(`${p}: ${e.name} (${e._id})`);return false});

/* ---------- indexes ---------- */
const DOC=new Map(),PAGE=new Map(),ACTOR=new Map(),TABLE=new Map(); // the same id can name an item, a page and a creature
for(const p in PK)for(const e of PK[p]){if(p=='actors24')ACTOR.set(e._id,e);else if(p=='tables24')TABLE.set(e._id,e);else DOC.set(e._id,e);
  for(const g of e.pages||[])PAGE.set(g._id,g)}
const find=u=>{const s=String(u).split('#')[0].split('.');
  const at=k=>{const i=s.indexOf(k);return i<0?null:s[i+1]};
  let base=PAGE.get(at('JournalEntryPage'))||TABLE.get(at('RollTable'))||ACTOR.get(at('Actor'))||DOC.get(at('Item'))||DOC.get(at('JournalEntry'));
  if(!base)return at('Actor')||at('JournalEntryPage')?null:DOC.get(last(u))||ACTOR.get(last(u))||PAGE.get(last(u))||null;
  if(at('Actor')&&at('Item')){const it=base.items?.find(i=>i._id==at('Item'));if(!it)return base;it._actor=base;base=it}
  if(at('Activity')){const a=base.system?.activities?.[at('Activity')];return a?{_act:a,_item:base,name:a.name||base.name}:base}
  if(at('ActiveEffect'))return base.effects?.find(x=>x._id==at('ActiveEffect'))||base;
  return base};
const AB={str:'Strength',dex:'Dexterity',con:'Constitution',int:'Intelligence',wis:'Wisdom',cha:'Charisma'};
const SK={acr:['Acrobatics','dex'],ani:['Animal Handling','wis'],arc:['Arcana','int'],ath:['Athletics','str'],dec:['Deception','cha'],his:['History','int'],ins:['Insight','wis'],itm:['Intimidation','cha'],inv:['Investigation','int'],med:['Medicine','wis'],nat:['Nature','int'],prc:['Perception','wis'],prf:['Performance','cha'],per:['Persuasion','cha'],rel:['Religion','int'],slt:['Sleight of Hand','dex'],ste:['Stealth','dex'],sur:['Survival','wis']};
const DMG=['acid','bludgeoning','cold','fire','force','lightning','necrotic','piercing','poison','psychic','radiant','slashing','thunder'];
const TOOL={};{const cfg=fs.readFileSync(F+'/module/config.mjs','utf8');const b=cfg.slice(cfg.indexOf('DND5E.tools = {'));
  for(const m of b.slice(0,b.indexOf('\n};')).matchAll(/(\w+): \{\s*ability: "(\w+)",\s*id: "([^"]+)"/g)){const it=DOC.get(last(m[3]));TOOL[m[1]]={slug:m[1],name:it?.name||cap(m[1]),ability:m[2],group:it?.system.type.value||'',ref:it?it._id:null}}}
const LANG={};{const l=JSON.parse(fs.readFileSync(F+'/lang/en.json','utf8'));const fl={};const fw=(o,q)=>{for(const k in o)if(typeof o[k]=='object')fw(o[k],q+k+'.');else fl[q+k]=o[k]};fw(l,'');const g=k=>fl[k];
  const cfg=fs.readFileSync(F+'/module/config.mjs','utf8');const b=cfg.slice(cfg.indexOf('DND5E.languages = {'));const t=b.slice(0,b.indexOf('\n};'));let rare=false;
  for(const m of t.matchAll(/(exotic): \{|(\w+): (?:\{\s*label: )?"(DND5E\.Language\.Language\.\w+)"/g)){if(m[1]){rare=true;continue}LANG[m[2]]={slug:m[2],name:g(m[3])||cap(m[2]),rare}}}
delete LANG.aarakocra;delete LANG.gith;delete LANG.gnoll; // not in the SRD 5.2 language tables
const REF={};for(const j of PK.content24)if(/Glossary|Rule References/.test(j.name))for(const g of j.pages||[])REF[g.name.toLowerCase().replace(/[^a-z0-9]/g,'')]??=g.name;
Object.assign(REF,{damageresistance:'Resistance',inspiration:'Heroic Inspiration',attackrolls:'attack rolls',criticalhits:'Critical Hits',d20test:'D20 Test',suffocating:'Suffocation',controllingamount:'Controlling a Mount',cursed:'Cursed'});

/* ---------- creature numbers ---------- */
const profOf=a=>{const cr=a.system.details?.cr??0;return Math.max(2,Math.floor(((cr||1)-1)/4)+2)};
const modOf=(a,k)=>Math.floor(((num(a.system.abilities[k]?.value)??10)-10)/2);
const spellAb=a=>a.system.attributes?.spellcasting||'int';
const evalF=(f,a,m=0)=>{let s=String(f??'').replace(/@abilities\.(\w+)\.mod/g,(_,k)=>modOf(a,k)).replace(/@(attributes\.)?prof\b/g,profOf(a)).replace(/@mod\b/g,m).replace(/@attributes\.spell\.mod/g,modOf(a,spellAb(a))).replace(/@attributes\.spell\.dc/g,8+profOf(a)+modOf(a,spellAb(a))).replace(/@abilities\.(\w+)\.dc/g,(_,k)=>8+profOf(a)+modOf(a,k)).replace(/@skills\.(\w+)\.passive/g,(_,k)=>10+skillMod(a,k));
  return /^[\d\s+\-*/().]+$/.test(s)?calc(s):s};
// small arithmetic reader, + - * / and brackets
function calc(s){let i=0;s=s.replace(/\s+/g,'');const ex=()=>{let v=te();while(s[i]=='+'||s[i]=='-'){const o=s[i++];const w=te();v=o=='+'?v+w:v-w}return v},te=()=>{let v=fa();while(s[i]=='*'||s[i]=='/'){const o=s[i++];const w=fa();v=o=='*'?v*w:v/w}return v},fa=()=>{if(s[i]=='('){i++;const v=ex();i++;return v}if(s[i]=='-'){i++;return -fa()}if(s[i]=='+'){i++;return fa()}const m=/^[\d.]+/.exec(s.slice(i));if(!m){i=s.length;return 0}i+=m[0].length;return +m[0]};return ex()}
const pm=n=>(n<0?'-':'+')+Math.abs(n);
const attAb=(act,it,a)=>{const k=act.attack?.ability;if(k&&k!='none'&&k!='spellcasting')return k;if(k=='spellcasting'||act.attack?.type?.classification=='spell')return a?spellAb(a):'spell';
  const pr=it.system.properties||[];const ty=it.system.type?.value||'';const rng=act.attack?.type?.value=='ranged'||/R$/.test(ty);
  if(a&&pr.includes('fin'))return modOf(a,'dex')>modOf(a,'str')?'dex':'str';return rng&&!pr.includes('thr')?'dex':'str'};
// the ability behind @mod in an activity, as Foundry picks it: attack ability, else the save DC's ability, else the saved ability
const modFor=(act,it,a)=>{if(!a)return 0;if(act.type=='attack'){const k=attAb(act,it,a);return k in AB?modOf(a,k):0}
  const x=act.save||act.check;if(x){const c=x.dc?.calculation;const k=c in AB?c:c=='spellcasting'?spellAb(a):[].concat(x.ability||[])[0];return k in AB?modOf(a,k):0}
  return it?.type=='spell'?modOf(a,spellAb(a)):0};
const part=(d,bonusExtra=0,a,m=0)=>{if(!d)return '';let f=d.custom?.enabled&&d.custom.formula?String(d.custom.formula):[d.number&&d.denomination?`${d.number}d${d.denomination}`:'',d.bonus||''].filter(x=>x!=='').join(' + ');
  if(a){f=f.replace(/@[\w.]+/g,x=>evalF(x,a,m));let fixed=0;const rest=[];for(let p of f.replace(/-/g,'+-').split('+').map(x=>x.trim()).filter(Boolean)){const v=evalF(p,a,m);if(typeof v=='number')fixed+=v;else rest.push(v)}fixed+=bonusExtra;f=rest.join(' + ')+(fixed?(rest.length?(fixed<0?' - ':' + ')+Math.abs(fixed):fixed):'');if(!f)f='0'}
  return String(f).replace(/\+ -/g,'- ')};
const avg=f=>{if(!/^[\dd+\-\s*().]+$/.test(f))return null;const v=calc(f.replace(/(\d+)d(\d+)/g,(_,n,d)=>`(${n}*${(+d+1)/2})`));return Math.floor(v)};
const typeText=t=>{const l=(t||[]).map(cap).map(x=>x=='Temphp'?'Temporary Hit Points':x);return l.length>1?l.slice(0,-1).join(', ')+' or '+l.at(-1):l[0]||''};
const dmgParts=(act,it,a)=>{const out=[],M=modFor(act,it,a);if(act.type=='attack'){const k=attAb(act,it,a);const m=a&&k!='none'&&act.attack?.type?.classification!='spell'?modOf(a,k)+(num(it.system.magicalBonus)||0):0;
    if(act.damage?.includeBase!==false&&it.system.damage?.base&&(it.system.damage.base.number||it.system.damage.base.bonus||it.system.damage.base.custom?.enabled))out.push([part(it.system.damage.base,/@mod/.test(it.system.damage.base.bonus||'')?0:m,a,M),it.system.damage.base.types]);}
  for(const d of act.type=='heal'?[act.healing]:act.damage?.parts||[])if(d)out.push([part(d,0,a,M),d.types]);return out.filter(x=>x[0])};

/* ---------- macro text ---------- */
const NO='\u0001';const MISS={};const miss=(k,c)=>{(MISS[k]??=new Set()).add(c.item?.name||c.actor?.name||'?')};
const areaText=t=>{if(!t?.type)return '';const s=n=>n==null||n===''?'':n;const S=s(t.size),W=s(t.width)||'5',H=s(t.height);
  const T={sphere:`${S}-foot-radius Sphere`,radius:`${S}-foot radius`,cone:`${S}-foot Cone`,cube:`${S}-foot Cube`,emanation:`${S}-foot Emanation`,square:`${S}-foot square`,circle:`${S}-foot-radius circle`,ring:`${S}-foot-radius ring`,line:`${S}-foot-long, ${W}-foot-wide Line`,cylinder:`${S}-foot-radius${H?`, ${H}-foot-high`:''} Cylinder`,wall:`${S}-foot-long${H?`, ${H}-foot-high`:''} wall`}[t.type]||cap(t.type);
  return +t.count>1?`${WN[+t.count]||t.count} ${T}s`:T};
const WN=['','one','two','three','four','five','six','seven','eight','nine','ten'];
const AFF={creature:['creature','creatures'],enemy:['enemy','enemies'],ally:['ally','allies'],object:['object','objects'],creatureOrObject:['creature or object','creatures or objects'],space:['space','spaces'],willing:['willing creature','willing creatures']};
const dcOf=(act,a)=>{const d=act.save?.dc||act.check?.dc||{};const c=d.calculation;const f=num(d.formula);if(f!=null&&(!c||c=='flat'))return f;if(!a)return null;if(!c)return d.formula?evalF(d.formula,a):8+profOf(a)+modOf(a,spellAb(a));return 8+profOf(a)+modOf(a,c=='spellcasting'?spellAb(a):c in AB?c:'str')};
function lookup(p,mods,c){
  const a=c.actor,it=mods.item?a?.items?.find(x=>x._id==mods.item)||c.item:c.item;const act=mods.activity?it?.system?.activities?.[mods.activity]:c.act;
  const P=p.replace(/^@/,'');const src=(k)=>act&&(act[k]?.override!==false||it?.type!='spell')&&act[k]?act[k]:it?.system?.[k]||act?.[k]||{};
  let v;
  if(P=='name')v=a?a.name:null;
  else if(P=='item.level')v=null;
  else if(/^labels\.description\.template/.test(P)){const t=src('target').template||it?.system?.target?.template;v=P.endsWith('Size')?areaText(t).replace(/ [A-Z]\w+$/,''):P.endsWith('Type')?cap(t.type):areaText(t)}
  else if(/^labels\.description\.affects/.test(P)||P=='target.affects.labels.statblock'||P=='target.affects.labels.description'){const t=P.startsWith('labels')?it.system.target||src('target'):src('target');const f=t.affects||{};const n=+f.count||0;const w=f.special?[f.special,f.special]:AFF[f.type]||['target','targets'];v=n?`${WN[n]||n} ${w[n>1?1:0]}`:P.endsWith('statblock')?'one '+w[0]:t.template?.type?'each '+w[0]:'any '+w[1]}
  else if(P=='labels.description.range')v=(it.system.range?.value||'')+' feet';
  else if(P=='target.affects.type'){const f=src('target').affects||{};v=(AFF[f.type]||[f.type||'creature'])[0]}
  else if(P=='target.template.type'){const t=src('target').template;v=t?.type}
  else if(P=='save.dc.value'&&act)v=dcOf(act,a);
  else if((P=='save.ability'||P=='check.ability')&&act)v=vals(act.save?.ability||act.check?.ability).map(k=>AB[k]||k).join(' or ');
  else if(P=='healing.formula'&&act)v=part(act.healing,0,a,modFor(act,it,a));
  else if(P=='attributes.spell.dc')v=a?8+profOf(a)+modOf(a,spellAb(a)):null;
  else if(/^abilities\.\w+\.mod$/.test(P))v=a?modOf(a,P.split('.')[1]):null;
  else if(/^abilities\.\w+\.dc$/.test(P))v=a?8+profOf(a)+modOf(a,P.split('.')[1]):null;
  else if(/^skills\.\w+\.passive$/.test(P)&&a)v=10+skillMod(a,P.split('.')[1]);
  else if(/^(target|range|activation|duration|damage|roll|uses|save|check)\b/.test(P)){v=P.split('.').reduce((o,k)=>o?.[k],act||it?.system);if((v==null||v==='')&&it)v=P.split('.').reduce((o,k)=>o?.[k],it.system);if(v==null&&/width|height/.test(P))v=5;if(v==='ft')v='feet'}
  else if(/^item\./.test(P)){v=P=='item.requirements'?it?.system?.requirements:P.slice(5).split('.').reduce((o,k)=>o?.[k],it?.system);if(v==null&&P=='item.range.reach')v=(it?.system?.properties||[]).includes('rch')?10:5}
  if(P=='check.dc.value'&&act)v=dcOf(act,a);
  if(v==null||v===''||typeof v=='object')return null;v=String(v);
  if(/@/.test(v)&&a)v=String(evalF(v,a));
  if(mods.words.includes('lowercase'))v=v.toLowerCase();if(mods.words.includes('capitalize'))v=cap(v);if(mods.words.includes('uppercase'))v=v.toUpperCase();return v}
const skillMod=(a,k)=>{const s=a.system.skills?.[k]||{};return modOf(a,s.ability||SK[k][1])+Math.floor(profOf(a)*(+s.value||0))+(num(s.bonuses?.check)||0)};
const parseArgs=s=>{const o={words:[]};s.replace(/<[^>]*>/g,'').replace(/(\w+)=(?:"([^"]*)"|(\S+))|(\S+)/g,(_,k,q,v,w)=>{if(k)o[k]=q??v;else o.words.push(w);return ''});return o};
function macro(body,label,c){
  const m=/^\/?([a-zA-Z]+)\s*([\s\S]*)$/.exec(body.trim());const cmd=body.trim()[0]=='/'?m?.[1]:/^lookup\b/.test(body)?'lookup':'';
  if(!cmd)return label&&!/^(Number of leaps|Total|Level|Emanation)/.test(label)?res(label,c):(miss('formula '+body,c),NO);
  const rest=m[2];const o=parseArgs(rest);
  if(cmd=='lookup'){const p=o.path||o.words.find(w=>w[0]=='@');const v=lookup(p,o,c);if(v!=null)return res(v,c);if(p=='@target.affects.special'&&c.item?.name=='Tree Stride')return 'tree';if(label!=null&&label!=='')return label;miss('lookup '+p,c);return NO}
  if(cmd=='item'){if(label)return res(label,c);let q=o.words.join(' ');if(q[0]=='.')q=c.actor?.items?.find(i=>i._id==q.slice(1))?.name||DOC.get(q.slice(1))?.name||'attack';else if(q.includes('Compendium'))q=find(q)?.name||'item';if(!q)q=c.item?.name||'';if(o.activity){const w=/activity=(?:"([^"]*)"|(.*))$/.exec(rest);const n=(w[1]||w[2]).trim();return c.item?.system?.activities?.[n]?.name||(/^[\w]{16}$/.test(n)?q:n)}return q}
  const act=o.activity?c.item?.system?.activities?.[o.activity]:null;
  if(cmd=='check'||cmd=='skill'||cmd=='tool'||cmd=='save'||cmd=='concentration'){
    if(label)return res(label,c);let abs=(o.ability||'').split(/[|/]/).filter(Boolean),sk=(o.skill||'').split(/[|/]/).filter(Boolean),tl=o.tool,dc=o.dc,long=o.format=='long';
    for(let w of o.words){w=w.toLowerCase();if(SK[w])sk.push(w);else if(AB[w])abs.push(w);else if(/^\d+$/.test(w))dc=w;else if(TOOL[w])tl=w;else{const k=Object.keys(SK).find(k=>SK[k][0].toLowerCase()==w)||Object.keys(AB).find(k=>AB[k].toLowerCase()==w);if(k)(SK[k]?sk:abs).push(k)}}
    const A=act||(!abs.length&&!sk.length&&!tl?Object.values(c.item?.system?.activities||{}).find(x=>x.type==(cmd=='save'?'save':'check')):null);
    if(A){if(cmd=='save')abs=vals(A.save?.ability).length?[].concat(A.save.ability):abs;else{abs=[].concat(A.check?.ability||[]).filter(x=>AB[x]);sk=[].concat(A.check?.associated||[]).filter(x=>SK[x]);tl=[].concat(A.check?.associated||[]).find(x=>TOOL[x])}dc=dcOf(A,c.actor)??''}
    if(/@/.test(dc||''))dc=c.actor?evalF(dc,c.actor):'';
    const D=dc!=null&&dc!==''?`DC ${dc} `:'';
    if(cmd=='save')return D+abs.map(k=>AB[k]).join(' or ')+(long?' saving throw':'');
    const names=sk.map(k=>SK[k][0]).concat(tl?[TOOL[tl]?.name||tl]:[]);if(!abs.length&&sk.length)abs=[...new Set(sk.map(k=>SK[k][1]))];
    return D+(abs.length?abs.map(k=>AB[k]).join(' or ')+(names.length?` (${names.join(' or ')})`:''):names.join(' or '))+(long?' check':'')}
  if(cmd=='attack'){if(label)return res(label,c);const it=c.item;const A=act||Object.values(it?.system?.activities||{}).find(x=>x.type=='attack');const fw=o.words.find(w=>/^[+-]?\d+$/.test(w));
    if(!A)return fw?pm(+fw):'';let hit='';if(c.actor){const k=attAb(A,it,c.actor);const b=evalF(A.attack.bonus||0,c.actor);hit=pm(A.attack.flat?+b||0:(k=='none'?0:modOf(c.actor,k))+profOf(c.actor)+(num(it.system.magicalBonus)||0)+(+b||0))}
    if(!o.words.includes('extended')&&o.format!='extended')return hit;
    const pr=it.system.properties||[];const both=A.attack.type?.value=='melee'&&pr.includes('thr');const rn=it.system.range||{};const ty=A.attack.type?.value=='ranged'?'Ranged':both?'Melee or Ranged':'Melee';
    const own=A.range?.override||!it.system.damage?A.range:null;const reach=num(own?.value)??num(rn.reach)??(5+(pr.includes('rch')?5:0));const R=num(own&&ty=='Ranged'?own.value:rn.value)??num(A.range?.value);
    const rt=`range ${R}${rn.long&&!own?.value?'/'+rn.long:''} ft.`;
    return `<em>${ty} Attack Roll:</em> ${[hit,ty=='Ranged'?rt:both?`reach ${reach} ft. or ${rt}`:`reach ${reach} ft.`].filter(Boolean).join(', ')}`.replace(/\.$/,'')}
  if(cmd=='damage'||cmd=='healing'||cmd=='r'||cmd=='roll'||cmd=='gmr'){
    if(label)return res(label,c);const heal=cmd=='healing';
    if(cmd!='damage'&&!heal){return rest.split('#')[0].replace(/c[sf]?(&[gl]t;|[<>=])*=?\d*$/,'').replace(/cs?\S*$/,'').replace(/\s*−\s*/g,' - ').trim()}
    const ext=o.words.includes('extended')||o.format=='extended',av=o.words.includes('average')||o.average;
    const words=o.words.filter(w=>!['extended','average'].includes(w));const types=(o.type||'').split(/[|/]/).filter(Boolean).concat(words.filter(w=>/^[a-z]{4,}$/i.test(w)&&!/[@\d]/.test(w))).map(t=>t=='psyhic'?'psychic':t.toLowerCase());
    let f=o.formula||words.filter(w=>!/^[a-z]{4,}$/i.test(w)).join(' ');let list;
    const temp=types.some(t=>/^temp/.test(t));
    if(f)list=[[f,types.filter(t=>DMG.includes(t))]];else{const A=act||Object.values(c.item?.system?.activities||{}).find(x=>heal?x.type=='heal':['attack','damage','save'].includes(x.type)&&dmgParts(x,c.item,c.actor).length);if(!A){miss('damage none',c);return NO}list=dmgParts(A,c.item,c.actor)}
    const one=([f,t])=>{if(c.actor&&/@/.test(f))f=part({custom:{enabled:true,formula:f}},0,c.actor);if(/@/.test(f)){miss('dmg '+f,c);f='extra'}const n=av&&/d/.test(f)?avg(f):null;return (n!=null?`${n} (${f})`:f)+(heal||t?.some(x=>/heal|temphp/.test(x))?(temp||t?.includes('temphp')?' Temporary Hit Points':' Hit Points'):t?.length?' '+typeText(t):'')};
    const T=list.map(one).join(' plus ');return ext?`<em>Hit:</em> ${T} damage`:T}
  if(cmd=='award')return rest.replace(/(\d)([gscep]p)\b/gi,(_,n,k)=>n+' '+k.toUpperCase()).replace(/\s+each|party/g,'').trim();
  miss('cmd '+cmd,c);return label||''}
function balanced(s,i,o,cl){let n=0;for(let j=i;j<s.length;j++){if(s[j]==o)n++;else if(s[j]==cl&&--n==0)return j}return -1}
function table(t,c,label){const rows=[...t.results].sort((a,b)=>a.range[0]-b.range[0]).map(r=>{const x=r.range;let d=[r.name,res(r.description||'',{...c,item:null})].filter(Boolean);if(!d.length||(r.documentUuid&&!r.name))d=[find(r.documentUuid)?.name||''];return `<tr><td>${x[0]==x[1]?x[0]:x[0]+'–'+x[1]}</td><td>${r.name&&d.length>1?/^\s*<p[^>]*>/.test(d[1])?d[1].replace(/<p[^>]*>/,x=>`${x}<strong>${d[0]}.</strong> `):`<strong>${d[0]}.</strong> ${d[1]}`:d.join(' ')}</td></tr>`});
  return `<h4>${label||t.name}</h4><table><thead><tr><th>${t.formula||'Roll'}</th><th>Result</th></tr></thead><tbody>${rows.join('')}</tbody></table>`}
function res(s,c={}){ if(!s)return '';if((c.deep||0)>6)return '';c={...c,deep:(c.deep||0)+1};s=String(s).replace(/&(amp;)?reference\[/gi,'&Reference[');s=hide(s);let out='';let i=0;
  while(i<s.length){
    let m;const rest=s.slice(i);
    if(rest.startsWith('[[')){let e=s.indexOf(']]',i);if(e<0){out+='';i+=2;continue}const body=s.slice(i+2,e);let j=e+2,lab=null;if(s[j]=='{'){const k=balanced(s,j,'{','}');if(k>0){lab=s.slice(j+1,k);j=k+1}}
      out+=macro(body.replace(/&nbsp;/g,' '),lab,c);i=j;continue}
    if(m=/^(@(UUID|Embed|Check|Damage|Save|Compendium|Actor|Item|JournalEntry|Macro|RollTable)|&Reference)\[/.exec(rest)){let e=balanced(s,i+m[0].length-1,'[',']');const bad=/^[^\]}<]*/.exec(s.slice(i+m[0].length))[0].length+i+m[0].length;if(e<0||(s[bad]=='}'&&bad<e))e=bad;const body=s.slice(i+m[0].length,e);let j=e+1,lab=null;if(s[j]=='{'){const k=balanced(s,j,'{','}');if(k>0){lab=s.slice(j+1,k);j=k+1}}i=j;
      if(m[1]=='&Reference'){const key=body.replace(/<[^>]*>/g,'').replace(/\b(apply|activity|tooltip)(=\S*)?/g,'').replace(/^\w+=/,'').trim();out+=lab!=null?res(lab,c):REF[key.toLowerCase().replace(/[^a-z0-9]/g,'')]||cap(key.replace(/([a-z])([A-Z])/g,'$1 $2'));continue}
      if(m[2]=='Embed'){const u=body.split(/\s/)[0];const o=parseArgs(body.slice(u.length));const d=u[0]=='.'?(c.item?.system?.activities?.[u.slice(1)]?{_act:c.item.system.activities[u.slice(1)],_item:c.item,name:c.item.system.activities[u.slice(1)].name}:c.actor?.items?.find(x=>x._id==u.slice(1))||DOC.get(u.slice(1))):find(u);
        if(!d){miss('embed '+u,c);continue}
        if(d.results){out+=table(d,c,lab||(o.caption=='false'?d.name:null));continue}
        let t=d._act?res(d._act.description?.value||d._act.description?.chatFlavor||'',{...c,item:d._item,act:d._act}):d.text?res(d.text.content||'',c):res(d.system?.description?.value||'',{...c,item:d,actor:d._actor||c.actor});
        if(o.nameStyle=='inline'){const n=`<strong><em>${(lab||d.name||'').replace(/\.$/,'')}.</em></strong> `;t=/^\s*(<div[^>]*>\s*)*<p[^>]*>/.test(t)?t.replace(/<p[^>]*>/,x=>x+n):`<p>${n}${t}</p>`}
        out+=t;continue}
      out+=lab!=null?res(lab,c):(body[0]=='.'&&c.actor?.items?.find(x=>x._id==body.slice(1))?.name)||find(body)?.name||(miss('uuid '+body,c),'');continue}
    if(m=/^@(scale|abilities|item|classes|prof|attributes|details)[\w.\-]*/.exec(rest)){miss('bare '+m[0],c);out+=NO;i+=m[0].length;continue}
    out+=s[i++]}
  return out}
// remove notes about the Foundry software and parts hidden when embedded
function hide(s){for(const re of [/<(section|div|aside)\b[^>]*class="[^"]*\b(secret|fvtt advice)\b[^"]*"[^>]*>/,/<(p|span|div)\b[^>]*class="[^"]*\bhide-in-embed\b[^"]*"[^>]*>/,/<(figure|summary)\b[^>]*>/]){let m;while(m=re.exec(s)){const t=m[1];const r=new RegExp(`<(/?)${t}\\b[^>]*>`,'g');r.lastIndex=m.index;let n=0,x,end=s.length;while(x=r.exec(s)){n+=x[1]?-1:1;if(!n){end=r.lastIndex;break}}s=s.slice(0,m.index)+s.slice(end)}}return s}
const OK=new Set(['p','strong','em','ul','ol','li','table','thead','tbody','tr','th','td','h3','h4','br']);const MAP={h1:'h3',h2:'h3',h5:'h4',h6:'h4',b:'strong',i:'em',caption:'h4'};const BLK=new Set(['p','ul','ol','table','h3','h4']);
function tidy(s){
  s=s.replace(/<!--[\s\S]*?-->/g,'').replace(/<em class="fa[^>]*>\s*<\/em>/g,'').replace(/<i class="fa[^>]*>\s*<\/i>/g,'');
  s=s.replace(/<table([^>]*)>\s*<caption[^>]*>([\s\S]*?)<\/caption>/g,(_,a,t)=>`<h4>${t.replace(/<[^>]*>/g,'')}</h4><table>`);
  s=s.replace(/,?\s*\(?\s*currently,?\s*(<[^>]*>)*\u0001(<\/[^>]*>)*\)?/gi,'');
  s=s.replace(/<(p|li)\b[^>]*>((?!<\/\1>)[\s\S])*?<\/\1>/g,x=>x.includes(NO)&&x.replace(/<[^>]*>/g,'').length<75?'':x);
  if(s.includes(NO)){STUCK.push(s.replace(/<[^>]*>/g,'').replace(/^[\s\S]*?(.{0,50}\u0001.{0,40})[\s\S]*$/,'$1'));s=s.replaceAll(NO,'')}
  let out='';const st=[];const re=/<(\/?)([a-zA-Z0-9]+)([^>]*)>|([^<]+|<)/g;let m;
  while(m=re.exec(s)){if(m[4]!=null){if(m[4].trim()||out)out+=m[4]=='<'?'&lt;':m[4];continue}
    let t=m[2].toLowerCase();t=MAP[t]||t;if(!OK.has(t))continue;if(t=='br'){out+='<br>';continue}
    if(!m[1]){if(BLK.has(t)){while(st.length&&['p','h3','h4','strong','em'].includes(st.at(-1)))out+=`</${st.pop()}>`}
      const span=/\bcolspan="(\d+)"/.exec(m[3]);out+=`<${t}${span&&+span[1]>1?` colspan="${span[1]}"`:''}>`;st.push(t)}
    else{const k=st.lastIndexOf(t);if(k<0)continue;while(st.length>k)out+=`</${st.pop()}>`}}
  while(st.length)out+=`</${st.pop()}>`;
  out=NAMES.reduce((t,[a,b])=>t.replaceAll(a,b),out).replace(/\{duration\}/g,'').replace(/ It can hold its breath for\s+outside water\./,'').replace(/ft\. \[hover\]/g,'ft., hover').replace(/&nbsp;|\u00a0/g,' ').replace(/\s+/g,' ');let p;do{p=out;out=out.replace(/<(p|strong|em|li|ul|ol|h3|h4)>\s*<\/\1>/g,' ')}while(p!=out);
  out=out.replace(/(<h[34]>[^<]*<\/h[34]>\s*)+(?=<h3>|$)/g,x=>/^(<h3>[^<]*<\/h3>\s*)+$/.test(x)||!x.includes('<h4>')?'':x);
  return out.replace(/Hit Points Hit Points/g,'Hit Points').replace(/\b(damage|one|roll|Grappled) \1\b/g,'$1').replace(/\(\s*\)/g,'').replace(/ +([.,;)])/g,'$1').replace(/\.\.(?!\.)/g,'.').replace(/ +(<\/?(p|ul|ol|li|h3|h4|table|tr|td)>)/g,'$1').replace(/(<\/?(p|ul|ol|li|h3|h4|table|thead|tbody|tr|td|th)>) +/g,'$1').trim()}
const STUCK=[];
const html=(s,c)=>tidy(res(s,c));
const desc=e=>html(e.system.description?.value,{item:e});
const plain=s=>String(s||'').replace(/<[^>]*>/g,'').replace(/&amp;/g,'&').trim();

const NAMES=[["Lolth's Sting","Spider's Sting"],["Melf's Acid Arrow",'Acid Arrow'],["Bigby's Hand",'Arcane Hand'],["Tasha's Hideous","Hideous"],["Tenser's Floating",'Floating'],["Otto's Irresistible",'Irresistible'],["Evard's Black",'Black']];
/* ---------- mechanics ---------- */
const uses=u=>{if(!u||u.max==null||u.max===''||u.max==='0')return null;const o={max:String(u.max),per:'charges'};const r=u.recovery||[];const g=k=>r.find(x=>x.period==k);
  const day=g('dawn')||g('day')||g('dusk')||g('daily');const main=g('sr')?.type=='recoverAll'?g('sr'):g('lr')||day||g('sr');
  if(main){o.per={sr:'sr',lr:'lr'}[main.period]||'day';if(main.type=='formula'&&main.formula)o.recover=String(main.formula)}
  else if(r[0])o.per=r[0].period=='turn'||r[0].period=='turnStart'?'turn':'charges';
  if(g('sr')&&main!=g('sr')&&g('sr').formula)o.sr=String(g('sr').formula);if(u.autoDestroy)o.destroy=true;return o};
const spart=(d,lvl)=>{const f=part(d).replace(/x@mod=\d+/,'');if(!f)return null;const o={f,types:[...(d.types||[])]};const sc=d.scaling;if(sc&&(sc.mode=='whole'||sc.mode=='half')&&lvl!=null){const sn=sc.number===undefined?1:sc.number,uf=sc.formula||(sn&&d.denomination?`${sn}d${d.denomination}`:sn&&sc.number?String(sn):'');if(uf)o.up={per:lvl===0?'cantrip':'slot',f:uf,...(sc.mode=='half'?{every:2}:{})}}return o};
const acts=e=>vals(e.system.activities).map(a=>{const lvl=e.type=='spell'?e.system.level:null;const T={attack:'attack',save:'save',damage:'damage',heal:'heal',check:'check',cast:'cast'}[a.type]||'utility';
  const o={id:a._id,type:T,name:a.name||'',time:(a.activation?.override===false&&e.type=='spell'?e.system.activation?.type:a.activation?.type)||'special'};if(!o.name)delete o.name;
  if(T!=a.type&&T=='utility'&&a.type!='utility')o.sub=a.type;
  if(a.type=='attack'){const cl=a.attack?.type?.classification,v=a.attack?.type?.value;o.ability=a.attack?.ability=='spellcasting'||(cl=='spell'&&!a.attack.ability)?'spell':a.attack?.ability||'';o.kind=cl=='spell'?(v=='melee'?'mspell':'rspell'):v||'melee';if(a.attack?.bonus)o.bonus=String(a.attack.bonus);if(a.damage?.includeBase&&e.system.damage?.base)o.base=true}
  else if(a.type=='check')o.ability=[].concat(a.check?.ability||[])[0]||'';
  const S=a.save||(a.type=='check'?a.check:null);if(S&&(a.type=='save'||a.type=='check')){const d=S.dc||{};const c=d.calculation;const flat=num(d.formula);o.dc={ability:[].concat(S.ability||[]).filter(Boolean),calc:c&&c!='flat'?c:flat!=null?'flat':d.formula?'formula':'spellcasting'};if(o.dc.calc=='flat')o.dc.flat=flat;if(o.dc.calc=='formula')o.dc.f=String(d.formula);if(a.type=='check')o.skills=[].concat(a.check?.associated||[])}
  if(a.type=='save')o.half=a.damage?.onSave=='half';
  const ds=(a.type=='heal'?[a.healing]:a.damage?.parts||[]).map(d=>d&&spart(d,lvl)).filter(Boolean);if(ds.length)o.dmg=ds;
  if(a.type=='utility'&&a.roll?.formula)o.roll=String(a.roll.formula);
  if(a.type=='cast'&&a.spell?.uuid){const s=find(a.spell.uuid);if(s){o.spell=s._id;if(a.spell.level)o.level=a.spell.level;const cu=num(a.spell.challenge?.save);if(cu!=null)o.dcFlat=cu}}
  const t=(a.consumption?.targets||[]).find(x=>x.type=='itemUses');if(t)o.use=num(t.value)??String(t.value);
  const al=(a.consumption?.targets||[]).find(x=>x.type=='itemUses'&&x.target);if(al)o.useOf=al.target;
  const u=uses(a.uses);if(u)o.uses=u;return o});
const SKIPFX=/^(name|img|token\.|system\.(description|price|rarity|unidentified|identified|quantity|weight|prepared)|activities\[.*\]\.(description|name|img)|flags\.(?!dnd5e)|$)/;
const fx=e=>vals(e.effects).flatMap(f=>(f.system?.changes||f.changes||[]).filter(c=>c.key&&!SKIPFX.test(c.key)).map(c=>{let mode=c.type||['custom','multiply','add','downgrade','upgrade','override'][c.mode]||'add',value=String(c.value??'');if(mode=='subtract'){mode='add';value=/^[\d.]+$/.test(value)?'-'+value:`-(${value})`}
  const o={key:c.key,mode,value};const en=f.type=='enchantment';if(en){o.when='enchant';o.off=true}else{if(f.disabled||f.transfer===false){o.off=true;o.when=f.name}}if(o.when&&/[[\]@]/.test(o.when))delete o.when;return o}));

/* ---------- advancement ---------- */
const WPN=PK.equipment24.filter(e=>e.type=='weapon'&&e.system.type?.baseItem&&e.system.mastery&&!(e.system.properties||[]).includes('mgc')&&!e.system.container&&/^(simple|martial)[MR]$/.test(e.system.type.value));
const wpns=(f=()=>true)=>[...new Set(WPN.filter(f).map(e=>'weapon:'+e.system.type.baseItem))].sort();
const fixKey=k=>{const s=k.split(':');if(s[0]=='languages'||s[0]=='weapon')return s[0]+':'+s.at(-1);if(s[0]=='tool'&&s.length==2)return k;return k};
const expand=(k,e)=>{const s=k.split(':');if(s.at(-1)!='*')return [fixKey(k)];
  if(s[0]=='skills')return Object.keys(SK).map(x=>'skills:'+x);if(s[0]=='saves')return Object.keys(AB).map(x=>'saves:'+x);
  if(s[0]=='languages')return Object.values(LANG).filter(l=>(s.length<3||(s[1]=='exotic')==l.rare)&&l.slug!='common'&&!['cant','druidic'].includes(l.slug)).map(l=>'languages:'+l.slug);
  if(s[0]=='tool')return Object.values(TOOL).filter(t=>s.length<3||t.group==s[1]).map(toolKey);
  if(s[0]=='weapon'){const own=e._f.split('/')[0];return wpns(w=>(s[1]=='*'||w.system.type.value.startsWith({sim:'simple',mar:'martial'}[s[1]]))&&(own!='barbarian'||/M$/.test(w.system.type.value))&&(own!='rogue'||/^simple/.test(w.system.type.value)||w.system.properties.some(p=>p=='fin'||p=='lgt')))}
  if(s[0]=='dr'||s[0]=='di')return DMG.map(d=>s[0]+':'+d);throw Error('pool '+k)};
const toolKey=t=>t.group?`tool:${t.group}:${t.slug}`:`tool:${t.slug}`;
const KIND={eldritchInvocation:'invocation',metamagic:'metamagic',fightingStyle:'fighting-style',maneuver:'maneuver',channelDivinity:'channel-divinity',lineage:'lineage',ki:'focus'};
const FCAT={epicBoon:'epicBoon',fightingStyle:'fightingStyle',general:'general',origin:'origin'};
const LISTS={};for(const j of PK.content24)for(const g of j.pages||[])if(g.type=='spells'&&g.system.type=='class')LISTS[g.system.identifier]=g.system.spells.map(last).filter(id=>DOC.has(id)&&DOC.get(id).type=='spell');
{const x=PK.spells24.find(e=>e.name=='Reincarnate')._id;if(!LISTS.druid.includes(x))LISTS.druid.push(x)} // missing from the source list, Druid in the SRD
const spellOf=s=>s?{ability:[...(s.ability||[])],uses:{max:String(s.uses?.max??''),per:s.uses?.per||''},prepared:s.prepared??0,...(s.method?{method:s.method}:{}),...(s.uses?.requireSlot?{slot:true}:{})}:undefined;
function adv(e){const out=[];for(const a of ordered(e)){const c=a.configuration||{};const b={id:a._id,level:a.level??0,type:'',title:plain(a.title||a.name),hint:html(a.hint||'',{item:e})};if(!b.hint)delete b.hint;if(a.classRestriction)b.only=a.classRestriction;
  if(a.type=='HitPoints')out.push({...b,type:'hp',level:1});
  else if(a.type=='Subclass')out.push({...b,type:'subclass',title:b.title||'Subclass',hint:undefined});
  else if(a.type=='Size')out.push({...b,type:'size',from:[...c.sizes]});
  else if(a.type=='ItemGrant'){const refs=(c.items||[]).map(x=>last(x.uuid)).filter(r=>EXIST(r)||(DROP.add(e.name+': '+r),false));if(refs.length)out.push({...b,type:'grant',refs,...(c.optional?{optional:true}:{}),...(c.spell&&refs.some(r=>DOC.get(r)?.type=='spell')?{spell:spellOf(c.spell)}:{})})}
  else if(a.type=='AbilityScoreImprovement'){const isC=e.type=='class';const fixed=Object.fromEntries(Object.entries(c.fixed||{}).filter(x=>x[1]));out.push({...b,type:'asi',title:b.title||'Ability Score Improvement',points:c.points||0,cap:c.cap??2,fixed,locked:[...(c.locked||[])],feat:isC,max:c.max||(e.system.type?.subtype=='epicBoon'?30:20),...(isC&&b.level>=19?{boon:true}:{})})}
  else if(a.type=='ScaleValue'){const T=c.type;const values={};let pn,pf,pv;for(const [l,v] of Object.entries(c.scale||{}).sort((x,y)=>x[0]-y[0])){if(T=='dice'){pn=v.number??pn;pf=v.faces??pf;values[l]=`${pn??1}d${pf}`}else{pv=v.value??v.period??pv;values[l]=pv}}
    const kind={usage:'number',dice:'dice',cr:'cr',distance:'distance',string:'string',number:'number'}[T]||'number';out.push({...b,level:+Object.keys(values)[0]||0,type:'scale',slug:c.identifier||slugify(b.title),kind,values})}
  else if(a.type=='Trait'){const o={...b,type:'trait',fixed:(c.grants||[]).flatMap(k=>expand(k,e)),pick:(c.choices||[]).filter(x=>x.pool?.length).map(x=>({count:x.count,from:[...new Set((x.pool||[]).flatMap(k=>expand(k,e)))]})),mode:{forcedExpertise:'expertise'}[c.mode]||c.mode||'default'};out.push(o)}
  else if(a.type=='ItemChoice'){const r=c.restriction||{};let from=(c.pool||[]).map(x=>last(x.uuid)).filter(x=>EXIST(x));let filter=null;
    if(c.type=='spell'){const list=(r.list||[]).map(x=>x.split(':').pop());filter={kind:'spell',spellLevel:String(r.level??''),list,...(r.school?.length?{school:[...r.school]}:{})};
      if(e._id=='phbinvPactoftheT'||/Rituals/.test(b.title)){if(/Ritual/.test(b.title))filter.ritual=true}
      if(r.level!=='available'&&r.level!=null&&r.level!=='')from=PK.spells24.filter(s=>s.type=='spell'&&String(s.system.level)==String(r.level)&&(!list.length||list.some(l=>LISTS[l]?.includes(s._id)))&&(!filter.ritual||s.system.properties.includes('ritual'))&&(!r.school?.length||r.school.includes(s.system.school))).map(s=>s._id)}
    else if(r.type=='feat'){filter={kind:'feat',featCat:FCAT[r.subtype]||''};from=[...new Set([...from.filter(x=>DOC.get(x)._p!='feats24'),...PK.feats24.filter(f=>f.system.type?.subtype==r.subtype).map(f=>f._id)])]}
    else if(r.type=='class'&&KIND[r.subtype]&&!from.length||(r.type=='class'&&KIND[r.subtype])){filter={kind:KIND[r.subtype]};from=[...new Set([...from,...PK.classes24.filter(f=>f.system.type?.subtype==r.subtype).map(f=>f._id)])]}
    const lv=Object.entries(c.choices||{});const swap=lv.filter(x=>x[1].replacement).map(x=>+x[0]);
    for(const [l,x] of lv)if(x.count)out.push({...b,level:+l,type:'choice',title:b.title||'Choose',...(from.length?{from}:{}),...(filter?{filter}:{}),count:x.count,replace:!!x.replacement,...(swap.length?{swap}:{}),...(c.spell?{spell:spellOf(c.spell)}:{})})}
  }
  return out.sort((x,y)=>x.level-y.level)}
const DROP=new Set();const EXIST=id=>{const d=DOC.get(id);return !!d&&['classes24','origins24','feats24','spells24','equipment24'].includes(d._p)&&!(d._p=='equipment24'&&d.system.container)&&!(d._p=='spells24'&&d.type!='spell')};

/* ---------- starting equipment ---------- */
const UNMAP=new Set();const byName=n=>PK.equipment24.find(e=>e.name==n&&!e.system.container);
const HOLY=PK.equipment24.filter(e=>!e.system.container&&/^(Amulet|Emblem|Reliquary)$/.test(e.name)&&!(e.system.rarity||e.system.rarities?.length)).map(e=>e._id);
function equip(e){const s=[...(e.system.startingEquipment||[])].sort((a,b)=>a.sort-b.sort);const kids=g=>s.filter(x=>(x.group||'')==g);
  const one=x=>{const qty=x.count||1;if(x.type=='linked'){const d=DOC.get(last(x.key));if(!d){UNMAP.add(e.name+': '+last(x.key));return []}return [{ref:d._id,qty,name:d.name}]}
    let from=[],name='';if(x.type=='tool'){const g=Object.values(TOOL).filter(t=>t.group==x.key||t.slug==x.key);from=g.map(t=>t.ref).filter(Boolean);name={art:"Artisan's Tools",music:'Musical Instrument',game:'Gaming Set'}[x.key]||'Tool'}
    else if(x.type=='focus'){from=x.key=='holy'?HOLY:[];name='Holy Symbol'}else if(x.type=='OR'){const k=kids(x._id).flatMap(one);if(k.length==1)return k;from=k.flatMap(y=>y.from||[y.ref]);name=k.map(y=>y.name).join(' or ')}
    if(!from.length){UNMAP.add(`${e.name}: ${x.type} ${x.key}`);return []}return [{ref:from[0],qty,name,from}]};
  const opts=[];const root=kids('');const groups=root.length==1&&root[0].type=='OR'?kids(root[0]._id):root;
  for(const g of groups){const k=g.type=='AND'?kids(g._id):[g];opts.push({label:'ABCDE'[opts.length],items:k.filter(x=>x.type!='currency').flatMap(one),gp:k.filter(x=>x.type=='currency').reduce((n,x)=>n+x.count,0)})}
  if(num(e.system.wealth)!=null)opts.push({label:'ABCDE'[opts.length],items:[],gp:+e.system.wealth});return opts}

/* ---------- entries ---------- */
const base=e=>({id:e._id,slug:e._p=='spells24'?slugify(e.name):e.system.identifier||slugify(e.name),name:e.name});
const LVL={};for(const p of ['classes24','origins24'])for(const e of PK[p])for(const a of ordered(e)){const c=a.configuration||{};if(a.type=='ItemGrant')for(const x of c.items||[])LVL[last(x.uuid)]=Math.min(LVL[last(x.uuid)]??99,a.level??0);if(a.type=='ItemChoice')for(const x of c.pool||[])LVL[last(x.uuid)]=Math.min(LVL[last(x.uuid)]??99,+Object.keys(c.choices)[0])}
const subs=PK.classes24.filter(e=>e.type=='subclass');
const BLURB={barbarian:'A fierce fighter who draws on primal rage to hit hard and shrug off harm.',bard:'A performer whose words and music carry magic that lifts allies and rattles foes.',cleric:'A holy caster who heals, protects and strikes with divine power.',druid:'A keeper of nature who casts primal magic and takes the shape of animals.',fighter:'A master of weapons and armor who can fill almost any role in a fight.',monk:'A quick martial artist who turns inner focus into speed and powerful strikes.',paladin:'A sworn warrior who joins heavy armor and weapons with holy power.',ranger:'A wilderness hunter who mixes weapon skill with nature magic.',rogue:'A sly expert who strikes from the shadows and excels at skills.',sorcerer:'A caster with magic in the blood, able to bend spells as they are cast.',warlock:'A caster whose power comes from a pact with a mysterious patron.',wizard:'A scholar of magic with the widest choice of spells, kept in a spellbook.',
 dragonborn:'People with draconic ancestors, a breath weapon and tough scales.',dwarf:'Sturdy folk with keen senses underground and resistance to poison.',elf:'Graceful folk with sharp senses, a trance in place of sleep and inborn magic.',gnome:'Small, clever folk with quick minds and a touch of magic.',goliath:'Tall, powerful folk who carry a gift from giant ancestors.',halfling:'Small, brave folk with remarkable luck.',human:'Adaptable people who pick up skills and talents quickly.',orc:'Strong, enduring folk who push forward and refuse to fall.',tiefling:'People with a fiendish legacy that shows in their looks and their magic.'};
const blurb=e=>`<p>${BLURB[e.system.identifier]}</p>`;
const classes=PK.classes24.filter(e=>e.type=='class').map(e=>{const s=e.system,A=adv(e);const tr=(only,p)=>[...new Set(A.filter(a=>a.type=='trait'&&a.mode=='default'&&(a.only==only||(!a.only&&only=='primary'))).flatMap(a=>a.fixed).filter(k=>k.startsWith(p+':')).map(k=>k.slice(p.length+1)))];
  const sk=A.filter(a=>a.type=='trait'&&a.only=='secondary').flatMap(a=>a.pick).filter(p=>p.from[0]?.startsWith('skills:')).reduce((n,p)=>n+p.count,0);const prim=[...(s.primaryAbility?.value||[])];
  return {...base(e),desc:blurb(e)+desc(e),hd:+String(s.hd?.denomination||s.hitDice).replace('d',''),primary:prim,saves:tr('primary','saves'),armor:tr('primary','armor'),weapons:tr('primary','weapon'),caster:s.spellcasting?.progression||'none',ability:s.spellcasting?.ability||null,prepared:s.spellcasting?.preparation?.formula||null,subLevel:A.find(a=>a.type=='subclass')?.level||3,equip:equip(e),multi:{abilities:s.primaryAbility?.all?[prim]:prim.map(x=>[x]),armor:tr('secondary','armor'),weapons:tr('secondary','weapon'),skills:sk},adv:A,spells:LISTS[s.identifier]||[]}});
const subclasses=subs.map(e=>({...base(e),cls:e.system.classIdentifier,desc:desc(e),adv:adv(e),...(e.system.spellcasting?.progression&&e.system.spellcasting.progression!='none'?{caster:e.system.spellcasting.progression,ability:e.system.spellcasting.ability}:{})}));
const pre=e=>plain(html(e.system.requirements||'',{item:e}))||(e.system.type?.subtype=='fightingStyle'?'Fighting Style feature':'');
const features=[...PK.classes24.filter(e=>!['class','subclass'].includes(e.type)),...PK.origins24.filter(e=>!['race','background'].includes(e.type))].map(e=>{const d=e._f.split('/');let src,of;
  if(e._p=='origins24'){src=d[0]=='backgrounds'?'background':'species';of=d.length>3?d[2]:d.at(-1).replace('.yml','')}else if(/subclass/.test(d[1])){src='subclass';of=subs.find(s=>s._f.startsWith(d[0]+'/'))?.system.identifier||d[0]}else{src='class';of=d[0]}
  const st=e.system.type?.subtype;const o={...base(e),src,of,level:num(e.system.prerequisites?.level)||LVL[e._id]||(src=='species'?0:1),desc:desc(e),uses:uses(e.system.uses),act:acts(e),fx:fx(e),adv:adv(e)};if(KIND[st])o.kind=KIND[st];
  if(['invocation','metamagic','fighting-style'].includes(o.kind)){if(pre(e)&&!/^(Warlock|Sorcerer|Fighter|Paladin|Ranger)$/.test(pre(e)))o.prereq=pre(e);const pi=(e.system.prerequisites?.items||[]);if(pi.length)o.needs=pi.map(x=>x.split(':').pop());if(e.system.prerequisites?.repeatable)o.repeat=true}
  if(e._own)o.own=true;return o});
const species=PK.origins24.filter(e=>e.type=='race').map(e=>{const s=e.system;const sp={};const mv=s.movement?.speeds||s.movement||{};for(const k of ['walk','fly','swim','climb','burrow'])if(num(mv[k]))sp[k]=+mv[k];const A=adv(e);return {...base(e),desc:blurb(e)+desc(e),size:A.find(a=>a.type=='size')?.from||['med'],speed:sp,darkvision:s.senses?.ranges?.darkvision||s.senses?.darkvision||0,adv:A}});
const backgrounds=PK.origins24.filter(e=>e.type=='background').map(e=>{const A=adv(e);const asi=A.find(a=>a.type=='asi');const fixed=A.filter(a=>a.type=='trait').flatMap(a=>a.fixed);const picks=A.filter(a=>a.type=='trait').flatMap(a=>a.pick).flatMap(p=>p.from[0]?.startsWith('tool:')?['choose:'+p.from[0].split(':')[1]]:[]);
  return {...base(e),desc:desc(e),abilities:Object.keys(AB).filter(k=>!asi?.locked.includes(k)),feat:A.filter(a=>a.type=='grant').flatMap(a=>a.refs).find(r=>DOC.get(r)._p=='feats24')||null,...(/\(<?[^)]*(Cleric|Druid|Wizard)\)/.test(desc(e))?{featList:/\((Cleric|Druid|Wizard)\)/.exec(desc(e))[1].toLowerCase()}:{}),skills:fixed.filter(k=>k.startsWith('skills:')).map(k=>k.slice(7)),tools:[...fixed.filter(k=>k.startsWith('tool:')),...picks],equip:equip(e),adv:A}});
const feats=PK.feats24.map(e=>({...base(e),cat:FCAT[e.system.type?.subtype]||'general',desc:desc(e),level:num(e.system.prerequisites?.level)||(e.system.type?.subtype=='epicBoon'?19:0),prereq:pre(e),repeat:!!e.system.prerequisites?.repeatable,adv:adv(e),uses:uses(e.system.uses),act:acts(e),fx:fx(e)}));
const n1=(n,w)=>`${n} ${w}${+n==1?'':'s'}`;
const atLevel=(e,x)=>{if(!/@|[+*]/.test(String(x??'')))return x;const f=String(x).replace(/@item\.level/g,e.system.level).replace(/@scaling\.increase/g,0).replace(/pow\(2, 0\)/g,1);if(/[a-z@]/i.test(f))throw Error(e.name+' '+x);return calc(f)};
const SHOTS={'Eldritch Blast':{n:1,per:'cantrip'},'Scorching Ray':{n:3,per:'slot'},'Magic Missile':{n:3,per:'slot'}};
const spells=PK.spells24.filter(e=>e.type=='spell').map(e=>{const s=e.system,p=s.properties||[],a=s.activation||{},d={...s.duration},r={...s.range},t={...s.target};d.value=atLevel(e,d.value);r.value=atLevel(e,r.value);if(t.template)t.template={...t.template,size:atLevel(e,t.template.size),count:atLevel(e,t.template.count)};
  const time={action:'Action',bonus:'Bonus Action',reaction:'Reaction'+(a.condition?', '+plain(html(a.condition,{item:e})):'')}[a.type]||(a.value?n1(a.value,a.type):cap(a.type));
  const U={inst:'Instantaneous',perm:'Until dispelled',disp:'Until dispelled',dstr:'Until dispelled or triggered',spec:'Special'};const conc=p.includes('concentration');const W={turn:'turn',round:'round',minute:'minute',hour:'hour',day:'day',month:'month',year:'year'}[d.units];const dt=U[d.units]||(W?n1(d.value,W):cap(d.units||''));
  const range={self:'Self',touch:'Touch',spec:'Special',any:'Unlimited'}[r.units]||(r.value?(r.units=='mi'?n1(r.value,'mile'):`${r.value} feet`):'Special');const o={...base(e),level:s.level,school:s.school,time,timeType:a.type||'action',range};
  const ar=areaText(t.template);if(ar&&t.template.size)o.area=ar.replace(/, -foot-high/,'');const shot=SHOTS[e.name];
  return {...o,v:p.includes('vocal'),s:p.includes('somatic'),m:p.includes('material')?plain(s.materials?.value)||'material':'',cost:s.materials?.cost||+(/([\d,]+)\+? GP/i.exec(s.materials?.value||'')?.[1]||'0').replace(/,/g,''),consumed:!!s.materials?.consumed,dur:conc?(W?'Concentration, up to '+dt:'Concentration, '+dt.toLowerCase()):dt,conc,ritual:p.includes('ritual'),desc:desc(e),act:acts(e).map(x=>shot&&x.dmg?{...x,shots:shot}:x),classes:Object.keys(LISTS).filter(k=>LISTS[k].includes(e._id)).sort()}});
const RATE={cp:.01,sp:.1,ep:.5,gp:1,pp:10};
const TWIN={dmgPotionOfHeali:1,dmgSpellScrollCa:1}; // the same thing as the entry in the adventuring gear list
const free=PK.equipment24.filter(e=>!e.system.container&&!TWIN[e._id]);
const ARM={plate:['heavy',18,0,15],chainmail:['heavy',16,0,13]};
const FLIP={'Hooded Lantern':'Lantern, Hooded','Bullseye Lantern':'Lantern, Bullseye','Fine Clothes':'Clothes, Fine','Map or Scroll Case':'Case, Map or Scroll'};
const canon=e=>{const s=last(e._stats?.compendiumSource||'');return free.find(x=>x._id==s)||free.find(x=>x.name==(FLIP[e.name]||e.name))};
const items=free.map(e=>{const bs=ARM[e.name=='Elven Chain'?'chainmail':/^(Demon Armor|Dwarven Plate|Plate Armor of)/.test(e.name)?'plate':''];const s=e.system,ty=s.type?.value||bs?.[0]||'',P=s.properties||[];const rar=s.rarity||(s.rarities||[])[0]||'';const mg=!!rar||P.includes('mgc');
  let kind=e.type=='weapon'?'weapon':e.type=='tool'?'tool':ty=='shield'?'shield':['light','medium','heavy'].includes(ty)?'armor':ty=='ammo'?'ammo':e.type=='consumable'?'consumable':mg?'magic':e.type=='container'?'container':'gear';
  const D=s.damage?.base,V=s.damage?.versatile;const isW=e.type=='weapon'||ty=='ammo';const am=num(s.armor?.magicalBonus)||0;
  const reach=e.type=='weapon'&&/M$|natural/.test(ty)?(num(s.range?.reach)??(P.includes('rch')?10:5)):null;
  const o={...base(e),kind,sub:ty+(s.type?.subtype?':'+s.type.subtype:''),base:s.type?.baseItem||'',desc:desc(e),weight:num(s.weight?.value)||0,cost:Math.round((num(s.price?.value)||0)*(RATE[s.price?.denomination||'gp']||1)*100)/100,rarity:rar=='veryRare'?'very rare':rar,attune:!!s.attunement&&s.attunement!='none',
   dmg:isW&&(D?.number||D?.bonus)?{n:+D.number||0,d:+D.denomination||0,type:D.types?.[0]||'',...(D.bonus?{bonus:String(D.bonus)}:{})}:null,vers:P.includes('ver')&&(V?.denomination)?{n:+V.number||+D.number||1,d:+V.denomination}:null,
   range:e.type=='weapon'?{...(num(s.range?.value)?{near:+s.range.value,far:num(s.range.long)||0}:{}),...(reach!=null?{reach}:{})}:null,props:P.filter(x=>x!='stealthDisadvantage'),mastery:s.mastery||null,
   armor:kind=='armor'||kind=='shield'?{ac:num(s.armor?.value)||bs?.[1]||(kind=='shield'?2:0),dex:ty=='heavy'?0:ty=='medium'?num(s.armor?.dex)??2:kind=='shield'?0:num(s.armor?.dex),type:ty,str:num(s.strength)||bs?.[3]||0,stealthDis:P.includes('stealthDisadvantage')||!!bs,magic:am}:null,magic:num(s.magicalBonus)||am||0,uses:uses(s.uses),act:acts(e),fx:fx(e)};
  if(e.type=='container'){const kids=PK.equipment24.filter(x=>x.system.container==e._id);if(kids.length)o.pack=kids.flatMap(k=>{const c=canon(k);if(!c){UNMAP.add('pack '+e.name+': '+k.name);return []}return [{ref:c._id,qty:k.system.quantity||1}]});if(s.capacity?.weight?.value||s.capacity?.value)o.holds=s.capacity?.weight?.value||s.capacity.value;if(P.includes('weightlessContents'))o.weightless=true}
  if(mg&&(e.type=='weapon'&&!o.dmg||e.type=='equipment'&&/^(Adamantine|Mithral|Armor)\b/.test(e.name)))o.needsBase=e.type=='weapon'?'weapon':'armor';
  if(ty=='ammo')o.ammo=s.type.subtype;return o});

/* ---------- creatures ---------- */
const SZ={tiny:'Tiny',sm:'Small',med:'Medium',lg:'Large',huge:'Huge',grg:'Gargantuan'};
const creatures=PK.actors24.filter(e=>e.type=='npc').map(a=>{const s=a.system,at=s.attributes,pb=profOf(a);const its=a.items||[];
  const sv={},sk={};for(const k in AB)if(s.abilities[k].proficient)sv[k]=modOf(a,k)+pb+(num(s.abilities[k].bonuses?.save)||0);for(const k in SK)if(s.skills?.[k]?.value)sk[k]=skillMod(a,k);
  let ac=num(at.ac.flat);if(ac==null||!['flat','natural','default'].includes(at.ac.calc)&&ac==null){ac=10+modOf(a,'dex');for(const i of its){const v=num(i.system.armor?.value);if(!v||!i.system.equipped)continue;const ty=i.system.type?.value;if(ty=='light')ac=v+modOf(a,'dex');if(ty=='medium')ac=v+Math.min(2,modOf(a,'dex'));if(ty=='heavy')ac=v}if(its.some(i=>i.system.type?.value=='shield'&&i.system.equipped))ac+=2}
  const mv=at.movement?.speeds||at.movement||{};const sn=at.senses?.ranges||{};
  const speed=['walk','burrow','climb','fly','swim'].filter(k=>num(mv[k])||k=='walk').map(k=>`${k=='walk'?'':cap(k)+' '}${num(mv[k])||0} ft.${k=='fly'&&at.movement.hover?' (hover)':''}`).join(', ');
  const L=s.traits?.languages||{};const lang=[...[].concat(L.value||[]).map(x=>LANG[x]?.name||({ALL:'All languages'}[x])||cap(x)),...plain(L.custom).split(';').map(x=>x.trim()).filter(Boolean),...Object.entries(L.communication||{}).filter(x=>x[1]?.value).map(([k,v])=>`${k} ${v.value} ft.`)].join(', ');
  const o={id:DOC.has(a._id)?a._id+'-c':a._id,name:a.name,cr:s.details.cr??0,type:s.details.type?.value||'',size:SZ[s.traits?.size]||'Medium',align:s.details.alignment||'',ac,hp:num(at.hp.max)??num(at.hp.value)??0,hpf:/@/.test(at.hp.formula||'')?'':at.hp.formula||'',speed,abilities:Object.fromEntries(Object.keys(AB).map(k=>[k,num(s.abilities[k].value)??10])),saves:sv,skills:sk,senses:[...Object.entries(sn).filter(x=>x[1]).map(([k,v])=>`${cap(k)} ${v} ft.`),...plain(at.senses?.special).split(';').filter(x=>x.trim()),'Passive Perception '+(10+skillMod(a,'prc'))].join(', '),languages:lang||'None',traits:[],actions:[],bonus:[],reactions:[],legendary:[]};
  for(const k of ['dr','di','dv','ci'])if(s.traits?.[k]?.value?.length)o[k]=[...s.traits[k].value];
  const dir=a._f.split('/')[0];if(['summons','conjurations','magic-items','companions'].includes(dir))o.group=dir;
  for(const i of its){if(!['feat','weapon'].includes(i.type))continue;const t=(i.system.properties||[]).includes('trait')?'trait':vals(i.system.activities).map(x=>x.activation?.type).find(Boolean);if(a.name=='Ancient Gold Dragon'&&i.name=='Multiattack')i.system.description.value=ACTOR.get(PK.actors24.find(x=>x.name=='Adult Gold Dragon')._id).items.find(x=>x.name=='Multiattack').system.description.value.replace('level 2','level 4');const d=html(i.system.description?.value,{item:i,actor:a});if(!d)continue;
    const k={action:'actions',bonus:'bonus',reaction:'reactions',legendary:'legendary'}[t]||'traits';const u=uses(i.system.uses);let name=i.name;
    const rc=(i.system.uses?.recovery||[]).find(r=>r.period=='recharge');if(rc)name+=` (Recharge ${rc.formula&&rc.formula!='6'?rc.formula+'-6':6})`;else if(u&&num(u.max)&&u.per!='charges')name+=` (${u.max}/${u.per=='day'?'Day':u.per=='sr'?'Short Rest':'Day'})`;
    const n={name,desc:d};if(i.type=='weapon'||vals(i.system.activities).some(x=>['attack','save','damage','heal'].includes(x.type))){const x=acts(i).filter(x=>x.dmg||x.type=='attack'||x.type=='save');vals(i.system.activities).forEach(q=>{const y=x.find(z=>z.id==q._id);if(!y)return;const dm=dmgParts(q,i,a);if(dm.length)y.dmg=dm.map(([f,types])=>({f,types:[...(types||[])]}));delete y.base;if(q.type=='attack'){const kk=attAb(q,i,a);const b=evalF(q.attack.bonus||0,a);y.hit=q.attack.flat?+b||0:(kk=='none'?0:modOf(a,kk))+pb+(num(i.system.magicalBonus)||0)+(+b||0)}if(y.dc){y.dc.calc='flat';y.dc.flat=+dcOf(q,a)||10}});if(x.length)n.act=x}
    o[k].push(n)}
  return o}).filter(c=>c.ac>4||c.hp>1);

/* ---------- misc ---------- */
const gloss=PK.content24.find(j=>j._id=='phbAppendixCRule').pages,rules=PK.content24.find(j=>j._id=='phbAppendixDRule').pages;
const mast={};for(const n of ['cleave','graze','nick','push','sap','slow','topple','vex']){const g=rules.find(p=>p.name.toLowerCase()==n);mast[n]={name:cap(n),desc:html(g.text.content,{})}}
const CON=['Blinded','Charmed','Deafened','Exhaustion','Frightened','Grappled','Incapacitated','Invisible','Paralyzed','Petrified','Poisoned','Prone','Restrained','Stunned','Unconscious'];
const ACTN=['Attack','Dash','Disengage','Dodge','Help','Hide','Influence','Magic','Ready','Search','Study','Utilize'];
const g1=n=>gloss.find(p=>p.name==n)||rules.find(p=>p.name==n);
const legal=PK.content24.find(j=>j._id=='phbCredits000000').pages[0].text.content.replace(/\s+/g,' ');
const credits=/<p>(This work includes material from[\s\S]*?)<\/p>/.exec(legal)[1].replace(/<[^>]*>/g,'').trim();
const full=[[2],[3],[4,2],[4,3],[4,3,2],[4,3,3],[4,3,3,1],[4,3,3,2],[4,3,3,3,1],[4,3,3,3,2],[4,3,3,3,2,1],[4,3,3,3,2,1],[4,3,3,3,2,1,1],[4,3,3,3,2,1,1],[4,3,3,3,2,1,1,1],[4,3,3,3,2,1,1,1],[4,3,3,3,2,1,1,1,1],[4,3,3,3,3,1,1,1,1],[4,3,3,3,3,2,1,1,1],[4,3,3,3,3,2,2,1,1]];
const misc={skills:Object.fromEntries(Object.entries(SK).map(([k,v])=>[k,{name:v[0],ability:v[1]}])),abilities:Object.fromEntries(Object.entries(AB).map(([k,v])=>[k,{name:v}])),languages:Object.values(LANG),tools:Object.values(TOOL).map(t=>({...t,key:toolKey(t)})),
 conditions:CON.map(n=>({slug:n.toLowerCase(),name:n,desc:html(g1(n)?.text?.content,{})})),masteries:mast,
 props:{ada:'Adamantine',amm:'Ammunition',fin:'Finesse',foc:'Focus',hvy:'Heavy',lgt:'Light',lod:'Loading',mgc:'Magical',rch:'Reach',ret:'Returning',sil:'Silvered',spc:'Special',thr:'Thrown',two:'Two-Handed',ver:'Versatile',weightlessContents:'Weightless Contents'},
 damage:DMG,schools:{abj:'Abjuration',con:'Conjuration',div:'Divination',enc:'Enchantment',evo:'Evocation',ill:'Illusion',nec:'Necromancy',trs:'Transmutation'},actions:ACTN.map(n=>({name:n,desc:html(g1(n)?.text?.content,{})})),
 xp:[0,300,900,2700,6500,14000,23000,34000,48000,64000,85000,100000,120000,140000,165000,195000,225000,265000,305000,355000],slots:full.map(r=>[...r,...Array(9-r.length).fill(0)]),
 pact:Array.from({length:20},(_,i)=>({slots:i<1?1:i<10?2:i<16?3:4,level:Math.min(5,Math.ceil((i+1)/2))})),credits};

/* ---------- write ---------- */
fs.mkdirSync(OUT+'/raw',{recursive:true});const FILES={classes:{classes,subclasses},features:{features},origins:{species,backgrounds,feats},spells:{spells},items:{items},misc,creatures:{creatures}};
const sizes=[];const put=(f,d)=>{const t=JSON.stringify(d);fs.writeFileSync(OUT+'/'+f,t);sizes.push(f+' '+Math.round(t.length/1024)+'K')};
for(const [k,v] of Object.entries(FILES))put(k+'.json',v);
const clean=x=>{if(Array.isArray(x))return x.map(clean);if(x&&typeof x=='object'){const o={};for(const k in x)if(!/^_(stats|key|p|f|own|actor)$/.test(k))o[k]=clean(x[k]);return o}return x};
for(const p of ['classes24','origins24','feats24','spells24','equipment24'])put('raw/'+p+'.json',Object.fromEntries(PK[p].map(e=>{const o=clean(e);delete o.folder;return [e._id,o]})));

/* ---------- checks ---------- */
const ERR=[];const IDS=new Map();for(const [f,v] of Object.entries(FILES))if(f!='misc')for(const l of Object.values(v))for(const e of l){if(IDS.has(e.id))ERR.push('same id twice '+e.id);IDS.set(e.id,e)}
const ref=(r,w)=>{if(!IDS.has(r))ERR.push(`${w}: ref ${r} not found`)};
const scan=(x,w)=>{if(typeof x=='string'){if(/\[\[|\]\]|@[A-Z]\w*\[|&(amp;)?Reference|\u0001/.test(x))ERR.push(w+': leftover macro '+x.slice(0,80))}else if(x&&typeof x=='object')for(const k in x)scan(x[k],w+'.'+k)};
for(const x of [...spells.map(s=>[s.name,s.time+s.range+(s.area||'')+s.dur+s.m]),...creatures.map(c=>[c.name,c.speed+c.senses+c.languages+c.hpf])])if(/[@{}[\]]|undefined|NaN|null/.test(x[1]))ERR.push(x.join(': '));
const text=(x,w)=>{if(x&&typeof x=='object')for(const k in x)if((k=='desc'||k=='hint'||k=='prereq')&&typeof x[k]=='string'){const t=x[k];if(/[[\]@{}]|undefined|\bNaN\b|\bnull\b/.test(t))ERR.push(`${w}.${x.name||x.title||k}: odd text ${/.{0,40}([[\]@{}]|undefined|NaN|null).{0,40}/.exec(t)?.[0]}`);for(const m of t.matchAll(/<\/?([a-z0-9]+)/g))if(!OK.has(m[1]))ERR.push(w+': tag '+m[1])}else text(x[k],w+'.'+(x.name||k))};
for(const [f,v] of Object.entries(FILES)){scan(v,f);text(v,f)}
const advs=(e,w)=>{for(const a of e.adv||[]){(a.refs||[]).forEach(r=>ref(r,w+e.name));(a.from||[]).forEach(r=>a.type=='choice'&&ref(r,w+e.name));if(a.type=='choice'&&!a.from&&!a.filter)ERR.push(w+e.name+': choice cannot be answered: '+a.title);if(a.type=='choice'&&a.from&&a.from.length<a.count)ERR.push(w+e.name+': too few options '+a.title);for(const p of a.pick||[])if(p.from.length<p.count)ERR.push(w+e.name+': too few traits '+a.title)}for(const q of e.equip||[])for(const i of q.items){ref(i.ref,w+e.name);(i.from||[]).forEach(r=>ref(r,w+e.name))}for(const a of e.act||[])if(a.spell)ref(a.spell,w+e.name);for(const p of e.pack||[])ref(p.ref,w+e.name)};
for(const [f,v] of Object.entries(FILES))if(f!='misc')for(const l of Object.values(v))for(const e of l)advs(e,f+' ');
for(const c of classes)c.spells.forEach(r=>ref(r,c.name));for(const b of backgrounds)ref(b.feat,b.name);for(const t of misc.tools)ref(t.ref,'tool '+t.slug);
for(const f of features)for(const k of f.needs||[])if(!IDS.has(k)&&!features.some(x=>x.slug==k||x.id==last(k)))ERR.push(f.name+': needs '+k);
const want=(n,a,b)=>{if(!(a>=b[0]&&a<=b[1]))ERR.push(`${n}: ${a}, expected ${b}`)};
want('classes',classes.length,[12,12]);want('subclasses',subclasses.length,[12,12]);want('species',species.length,[9,9]);want('backgrounds',backgrounds.length,[4,4]);want('feats',feats.length,[15,19]);want('spells',spells.length,[330,345]);want('creatures',creatures.length,[300,400]);
// values checked by hand against the SRD
const same=(n,a,b)=>{if(JSON.stringify(a)!=JSON.stringify(b))ERR.push(`${n}: ${JSON.stringify(a)}, expected ${JSON.stringify(b)}`)};
const cl=k=>classes.find(c=>c.slug==k),sc=(k,g)=>cl(k).adv.find(a=>a.type=='scale'&&a.slug==g)?.values,im=k=>items.find(i=>i.name==k),sl=k=>spells.find(i=>i.name==k);
same('wizard prepared 20',sc('wizard','max-prepared')[20],25);same('wizard cantrips',sc('wizard','cantrips-known'),{1:3,4:4,10:5});same('monk die',sc('monk','die'),{1:'1d6',5:'1d8',11:'1d10',17:'1d12'});same('second wind',sc('fighter','second-wind'),{1:2,4:3,10:4});
same('pact 11',misc.pact[10],{slots:3,level:5});same('slots 20',misc.slots[19],[4,3,3,3,3,2,2,1,1]);same('fireball',sl('Fireball').act[0].dmg,[{f:'8d6',types:['fire'],up:{per:'slot',f:'1d6'}}]);same('fire bolt',sl('Fire Bolt').act[0].dmg[0].up,{per:'cantrip',f:'1d10'});
same('longsword',[im('Longsword').mastery,im('Longsword').dmg.d,im('Longsword').vers.d],['sap',8,10]);same('plate',[im('Plate Armor').armor.ac,im('Plate Armor').armor.str],[18,15]);same('shield',im('Shield').armor.ac,2);same('potion',im('Potion of Healing').act[0].dmg[0].f,'2d4 + 2');same('bag',im('Bag of Holding').weight,5);
same('darkvision',Object.fromEntries(species.map(s=>[s.slug,s.darkvision])),{dragonborn:60,dwarf:120,elf:60,gnome:60,goliath:0,halfling:0,human:0,orc:120,tiefling:60});same('speeds',species.map(s=>s.speed.walk),[30,30,30,30,35,30,30,30,30]);
// each creature's structured damage against the average and formula in its text, and against the source's own @mod
const loose=[];for(const k of creatures){if(k.group)continue;const src=ACTOR.get(k.id)||ACTOR.get(k.id.replace(/-c$/,''));
  for(const l of ['traits','actions','bonus','reactions','legendary'])for(const n of k[l]){const t=n.desc.replace(/<[^>]*>/g,'');
    for(const x of n.act||[]){const it=src.items.find(i=>i.system.activities?.[x.id]&&n.name.startsWith(i.name)),q=it?.system.activities[x.id];const m=q?modFor(q,it,src):0;
      if(q&&m&&(q.damage?.parts||[]).some(d=>/^@mod$/.test(d.bonus||''))&&!(x.dmg||[]).some(d=>d.f.endsWith((m<0?' - ':' + ')+Math.abs(m))))ERR.push(`${k.name}, ${n.name}: ability modifier ${m} lost`);
      for(const d of x.dmg||[]){if(!/d/.test(d.f))continue;if(t.includes(`${avg(d.f)} (${d.f})`))continue;const dice=d.f.split(' ')[0];const near=[...t.matchAll(/\d+ \(([^)]*)\)/g)].filter(y=>y[1].split(' ')[0]==dice);
        if(k.name=='Boar'&&n.name=='Gore'&&d.f=='1d6'){loose.push('Boar, Gore charge: 1d6, but the source text says 2d8');continue} // the source disagrees with itself
        if(near.length)ERR.push(`${k.name}, ${n.name}: damage ${avg(d.f)} (${d.f}), text says ${near.map(y=>y[0]).join(', ')}`);else loose.push(`${k.name}, ${n.name}: ${d.f}`)}}}}
if(loose.length)console.log('creature damage the text does not spell out:',loose.join('; '));
same('behir constrict',creatures.find(c=>c.name=='Behir').actions.find(a=>a.name=='Constrict').act[0].dmg[0].f,'5d8 + 6');
for(const s of spells)if(!s.classes.length)ERR.push('no class for spell '+s.name);
for(const c of [...misc.conditions,...misc.actions,...Object.values(mast)])if(!c.desc)ERR.push('no text: '+c.name);
console.log('counts',{classes:classes.length,subclasses:subclasses.length,features:features.length,species:species.length,backgrounds:backgrounds.length,feats:feats.length,spells:spells.length,items:items.length,creatures:creatures.length});
console.log('sizes',sizes.join(', '));console.log('left out, no CC-BY-4.0 mark:',LEFT.join('; '));console.log('own wording:',PK.classes24.concat(PK.origins24).filter(e=>e._own).length);
if(UNMAP.size)console.log('equipment not mapped:',[...UNMAP].join('; '));if(DROP.size)console.log('grants dropped:',[...DROP].join('; '));
if(process.env.DEBUG){console.log('unresolved',Object.entries(MISS).map(([k,v])=>k+' <- '+[...v].slice(0,4).join(', ')).join('\n'));console.log('stuck',STUCK.join('\n'))}
if(ERR.length){console.error(`${ERR.length} problems\n`+[...new Set(ERR)].slice(0,60).join('\n'));process.exit(1)}console.log('all checks passed');
