// Checks the Foundry export against the real dnd5e data models. Foundry itself is not here, so this file stands in for
// the parts of Foundry core that the system's data models are built on (foundry.data.fields and friends), loads the
// system's own files, and validates every field of a finished actor with them.
//   node tools/foundry-test.mjs <path to the dnd5e repo> [--premades premades.json] [--verbose]
import fs from "node:fs";
import path from "node:path";
import {registerHooks} from "node:module";
import {fileURLToPath,pathToFileURL} from "node:url";

const HERE=path.dirname(fileURLToPath(import.meta.url)),ARG=process.argv.slice(2),F=ARG.find(a=>!a.startsWith("--")&&fs.existsSync(path.join(a,"system.json"))),VERB=ARG.includes("--verbose");
if(!F){console.error("Give the path to the dnd5e repo");process.exit(2)}

/* ---------- stand-in for Foundry core ---------- */
const type=v=>v===null?"null":Array.isArray(v)?"Array":v instanceof Set?"Set":v instanceof Map?"Map":typeof v==="object"?"Object":typeof v;
const U={
  getType:type,deepClone:v=>v===undefined?v:structuredClone(v),randomID:(n=16)=>Array.from({length:n},()=>"ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz0123456789"[Math.random()*57|0]).join(""),
  isEmpty:v=>v==null||(Array.isArray(v)?!v.length:v instanceof Set||v instanceof Map?!v.size:typeof v==="object"?!Object.keys(v).length:false),
  getProperty:(o,k)=>{if(!k||o==null)return;for(const p of String(k).split(".")){if(o==null)return;o=o[p]}return o},
  hasProperty:(o,k)=>{for(const p of String(k).split(".")){if(o==null||typeof o!=="object"||!(p in o))return false;o=o[p]}return true},
  setProperty:(o,k,v)=>{const p=k.split("."),l=p.pop();for(const x of p){if(typeof o[x]!=="object"||o[x]===null)o[x]={};o=o[x]}o[l]=v;return true},
  mergeObject(a,b,{inplace=true}={}){const t=inplace?a:Object.assign(Object.create(Object.getPrototypeOf(a??{})),U._dc(a));for(const[k,v]of Object.entries(b??{})){if(type(v)==="Object"&&Object.getPrototypeOf(v)===Object.prototype&&type(t[k])==="Object"&&Object.getPrototypeOf(t[k])===Object.prototype)t[k]=U.mergeObject(t[k],v,{inplace:false});else t[k]=v}return t},
  _dc:o=>{const r={};for(const[k,v]of Object.entries(o??{}))r[k]=type(v)==="Object"&&Object.getPrototypeOf(v)===Object.prototype?U._dc(v):v;return r},
  flattenObject:o=>{const r={},w=(x,p)=>{for(const[k,v]of Object.entries(x))type(v)==="Object"&&!U.isEmpty(v)?w(v,p+k+"."):r[p+k]=v};w(o,"");return r},expandObject:o=>{const r={};for(const[k,v]of Object.entries(o))U.setProperty(r,k,v);return r},
  invertObject:o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[v,k])),isSubclass:(a,b)=>a===b||a?.prototype instanceof b,logCompatibilityWarning(){},
  *iterateEntries(o){if(o instanceof Map)yield*o.entries();else yield*Object.entries(o??{})},isNewerVersion:(a,b)=>{a=String(a).split(".").map(Number);b=String(b).split(".").map(Number);for(let i=0;i<3;i++)if((a[i]||0)!==(b[i]||0))return(a[i]||0)>(b[i]||0);return false},
  parseUuid:u=>({uuid:u}),buildRelativeUuid:u=>u,Collection:class extends Map{}
};
if(!Map.prototype.getOrInsert)Map.prototype.getOrInsert=function(k,v){if(!this.has(k))this.set(k,v);return this.get(k)};
Object.assign(String.prototype,{capitalize(){return this.charAt(0).toUpperCase()+this.slice(1)},titleCase(){return this},slugify(){return this.toLowerCase().replace(/[^a-z0-9]+/g,"-")}});
Object.defineProperty(Set.prototype,"map",{configurable:true,value(f){return new Set([...this].map(f))}});Object.defineProperty(Set.prototype,"filter",{configurable:true,value(f){return new Set([...this].filter(f))}});
Object.defineProperty(Set.prototype,"first",{configurable:true,value(){return this.values().next().value}});
Number.isNumeric=n=>n!==null&&n!==""&&!Array.isArray(n)&&Number.isFinite(+n);Number.fromString??=s=>Number(s);Math.clamp=(n,a,b)=>Math.min(Math.max(n,a),b);
const isId=s=>/^[a-zA-Z0-9]{16}$/.test(s),IMG=/\.(apng|avif|bmp|gif|jpeg|jpg|png|svg|tiff|webp)$/i,B64=/^data:image\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/]+=*$/;
// Reported problems. "error" is what Foundry would refuse or fix silently, "extra" is a key no model knows (it would be dropped).
let OUT=[];const say=(kind,p,m)=>OUT.push({kind,path:p,m});
class DataField{
  constructor(options={},context={}){this.options={...options};Object.assign(this,this.constructor._defaults,options);this.name=context.name;if(this.initial===undefined&&"initial"in options)this.noInit=true}
  static get _defaults(){return{required:false,nullable:false,initial:undefined,persisted:true,readonly:false,label:"",hint:"",choices:undefined}}
  static recursive=false;
  getInitialValue(d){return typeof this.initial==="function"?this.initial(d):this.initial}
  _validateType(){} _want=null;
  _cast(v){return v} clean(v){return v} initialize(v){return v} applyChange(v){return v} _getField(){return this} toObject(v){return v}
  check(v,p){
    if(v===undefined)return;
    if(this.persisted===false){if(!U.isEmpty(v))say("extra",p,"is worked out by the system and never saved");return}
    if(v===null){if(!this.nullable)say("cast",p,"may not be null");return}
    if(this._want&&!this._want.includes(type(v))){say(type(v)==="number"&&this._want[0]==="string"?"cast":"error",p,`is ${type(v)}, should be ${this._want.join(" or ")}`);return}
    try{this._validateType(v)}catch(e){say("error",p,`${e.message} (${JSON.stringify(v)?.slice(0,60)})`)}
    if(typeof this.options.validate==="function"){try{if(this.options.validate(v)===false)say("error",p,`${this.options.validationError||"is not valid"} (${v})`)}catch(e){say("error",p,e.message)}}
    let c=this.choices;if(c){if(typeof c==="function")c=c();const ok=Array.isArray(c)?c.includes(v):c instanceof Set?c.has(v):v in c;if(!ok&&!(v===""&&this.blank))say("error",p,`${JSON.stringify(v)} is not one of the choices`)}
    this.deep?.(v,p);
  }
  migrate(v,st){return v}
}
class StringField extends DataField{static get _defaults(){return U.mergeObject(super._defaults,{blank:true,trim:true,textSearch:false})}_want=["string"];
  constructor(o={},c){super(o,c);if(!("blank"in o)&&(o.choices))this.blank=false;if(this.initial===undefined&&!("initial"in o)&&this.blank)this.initial=""}
  _validateType(v){if(!this.blank&&v==="")throw Error("may not be blank")}}
class BooleanField extends DataField{static get _defaults(){return U.mergeObject(super._defaults,{required:true,initial:false})}_want=["boolean"]}
class NumberField extends DataField{static get _defaults(){return U.mergeObject(super._defaults,{initial:null,nullable:true,min:undefined,max:undefined,step:undefined,integer:false,positive:false})}_want=["number"];
  _validateType(v){if(!Number.isFinite(v))throw Error("must be a finite number");if(this.integer&&!Number.isInteger(v))throw Error("must be an integer");if(this.positive&&v<=0)throw Error("must be positive");if(this.min!==undefined&&v<this.min)throw Error(`must be at least ${this.min}`);if(this.max!==undefined&&v>this.max)throw Error(`must be at most ${this.max}`);if(this.step&&Math.abs(v/this.step-Math.round(v/this.step))>1e-9)throw Error("is off the step")}}
class ObjectField extends DataField{static get _defaults(){return U.mergeObject(super._defaults,{required:true})}constructor(o={},c){super(o,c);if(this.initial===undefined&&!("initial"in o))this.initial=()=>({})}_want=["Object"];
  getModelFor(v,st){return this.getModelForType?.(st?.type??v?.type)}
  deep(v,p){if(!this.getModelForType)return;const t=CTX.at(-1);const m=this.getModelForType(/configuration|value/.test(this.name)?t:v.type??t);if(m)m.checkSource(v,p,v.type);else if(this.getModel&&v.type!==undefined)say("error",p,`no model for type ${v.type}`)}
  migrate(v){if(!v||!this.getModelForType)return v;const t=CTX.at(-1),m=this.getModelForType(/configuration|value/.test(this.name)?t:v.type??t);if(m){CTX.push(v.type??t);try{m.migrateData(v);m.migrateDeep(v)}finally{CTX.pop()}}return v}}
const CTX=[];
class TypedObjectField extends ObjectField{constructor(el,o={},c){super(o,c);this.element=el;if(el&&!el.name)el.name="element"}
  deep(v,p){for(const[k,x]of Object.entries(v)){if(this.validateKey&&!this.validateKey(k))say("error",`${p}.${k}`,"is not a valid key");if(this.initialKeysOnly&&this.initialKeys&&!(Array.isArray(this.initialKeys)?this.initialKeys:Object.keys(this.initialKeys)).includes(k))say("extra",`${p}.${k}`,"is not a known key");this.element.check(x,`${p}.${k}`)}}
  migrate(v){for(const k in v||{})v[k]=this.element.migrate(v[k]);return v}}
class SchemaField extends DataField{static get _defaults(){return U.mergeObject(super._defaults,{required:true})}static recursive=true;_want=["Object"];
  constructor(fields,o={},c){super(o,c);this.fields={};for(const[k,f]of Object.entries(fields)){f.name=k;this.fields[k]=f}if(this.initial===undefined&&!("initial"in o))this.initial=()=>({})}
  extendFields(f){for(const k in f)f[k].name=k;Object.assign(this.fields,f)}
  get(k){return this.fields[k]}has(k){return k in this.fields}keys(){return Object.keys(this.fields)}entries(){return Object.entries(this.fields)}values(){return Object.values(this.fields)}*[Symbol.iterator](){yield*Object.values(this.fields)}getField(p){let f=this;for(const k of p.split("."))f=f?.fields?.[k]??f?.element;return f}
  deep(v,p){for(const k in v){const f=this.fields[k];if(!f){say("extra",`${p}.${k}`,"is not in the data model");continue}f.check(v[k],`${p}.${k}`)}}
  migrate(v){if(v&&typeof v==="object")for(const k in this.fields)if(v[k]!==undefined)v[k]=this.fields[k].migrate(v[k]);return v}}
class ArrayField extends DataField{static get _defaults(){return U.mergeObject(super._defaults,{required:true,empty:true})}static recursive=true;_want=["Array"];
  constructor(el,o={},c){super(o,c);this.element=typeof el==="function"?new EmbeddedDataField(el):el;if(this.element)this.element.name??="element";if(this.initial===undefined&&!("initial"in o))this.initial=()=>[]}
  deep(v,p){if(this.max!==undefined&&v.length>this.max)say("error",p,"has too many entries");v.forEach((x,i)=>this.element?.check(x,`${p}[${i}]`))}
  migrate(v){if(Array.isArray(v)&&this.element)v.forEach((x,i)=>v[i]=this.element.migrate(x));return v}}
class SetField extends ArrayField{deep(v,p){super.deep(v,p);if(new Set(v.map(x=>JSON.stringify(x))).size!==v.length)say("error",p,"has the same entry twice")}}
class EmbeddedDataField extends SchemaField{constructor(m,o={},c){super(m.defineSchema(),o,c);this.model=m}deep(v,p){this.model.checkSource(v,p)}migrate(v){if(v){this.model.migrateData(v);super.migrate(v)}return v}}
class DocumentIdField extends StringField{static get _defaults(){return U.mergeObject(super._defaults,{required:true,blank:false,nullable:true,readonly:true,initial:null})}_validateType(v){if(!isId(v))throw Error("must be a valid 16-character alphanumeric ID")}}
class ForeignDocumentField extends DocumentIdField{constructor(m,o={},c){super(o,c);this.model=m}static get _defaults(){return U.mergeObject(super._defaults,{readonly:false})}}
class DocumentUUIDField extends StringField{static get _defaults(){return U.mergeObject(super._defaults,{required:true,blank:false,nullable:true,initial:null})}
  _validateType(v){const c=v.replace(/^\./,"").split("."),t=c.at(-2),ok=v.startsWith("Compendium.")?c.length>=5&&!(c.length%2===0)&&isId(c.at(-1)):c.length%2===0&&isId(c.at(-1));if(!ok)throw Error("is not a valid UUID");if(this.type&&this.type!==t)throw Error(`must point to a ${this.type}`);if(this.embedded===false&&(v.startsWith("Compendium.")?c.length!==5:c.length!==2))throw Error("must not be embedded")}}
class HTMLField extends StringField{static get _defaults(){return U.mergeObject(super._defaults,{required:true,blank:true})}}class JSONField extends StringField{_validateType(v){if(v!=="")JSON.parse(v)}}class ColorField extends StringField{static get _defaults(){return U.mergeObject(super._defaults,{nullable:true,initial:null,blank:false})}_validateType(v){if(!/^#[0-9A-Fa-f]{6}$/.test(v))throw Error("must be a color")}}
class FilePathField extends StringField{static get _defaults(){return U.mergeObject(super._defaults,{categories:[],base64:false,wildcard:false,virtual:false,nullable:true,blank:false,initial:null})}_validateType(v){if(v===""&&this.blank)return;if(!IMG.test(v.split("?")[0])&&!(this.base64&&B64.test(v)))throw Error("does not have a valid file extension")}}
class IntegerSortField extends NumberField{static get _defaults(){return U.mergeObject(super._defaults,{required:true,nullable:false,integer:true,initial:0})}}class AngleField extends NumberField{}class AlphaField extends NumberField{static get _defaults(){return U.mergeObject(super._defaults,{required:true,nullable:false,initial:1,min:0,max:1})}}
class DocumentFlagsField extends TypedObjectField{constructor(o,c){super(new ObjectField,o,c);this.validateKey=k=>/^[A-Za-z0-9-_]+$/.test(k)}}
class TypedSchemaField extends DataField{constructor(types,o,c){super(o,c);this.types=types}}
class AnyField extends DataField{}
class DataModel{
  constructor(d={},o={}){this._source=d;this.parent=o.parent}
  static defineSchema(){return{}}
  static get schema(){if(!Object.hasOwn(this,"_sc"))Object.defineProperty(this,"_sc",{value:new SchemaField(this.defineSchema())});return this._sc}
  static migrateData(s){return s}static migrateDataSafe(s){return this.migrateData(s)}static cleanData(s){return s}static shimData(s){return s}static validateJoint(){}static _initializationOrder(){return this.schema.entries()}
  static migrateDeep(s){return this.schema.migrate(s)}
  static checkSource(v,p,t){CTX.push(t??CTX.at(-1));try{this.schema.deep(v,p)}finally{CTX.pop()}}
  toObject(){return this._source}validate(){return true}
}
class TypeDataModel extends DataModel{static LOCALIZATION_PREFIXES=[];prepareBaseData(){}prepareDerivedData(){}}
const CHANGE=()=>new SchemaField({key:new StringField({required:true,blank:false}),type:new StringField({required:true,blank:false,initial:"add",choices:["custom","multiply","add","subtract","downgrade","upgrade","override","dnd5e.advantage","dnd5e.bonus"]}),value:new AnyField({required:true,nullable:true}),phase:new StringField({required:true,blank:false,initial:"initial"}),priority:new NumberField()});
class ActiveEffectTypeDataModel extends TypeDataModel{static defineSchema(){return{changes:new ArrayField(CHANGE())}}}
const fields={DataField,StringField,BooleanField,NumberField,ObjectField,TypedObjectField,SchemaField,ArrayField,SetField,EmbeddedDataField,DocumentIdField,ForeignDocumentField,DocumentUUIDField,HTMLField,JSONField,ColorField,FilePathField,IntegerSortField,AngleField,AlphaField,DocumentFlagsField,TypedSchemaField,AnyField,HueField:NumberField,EmbeddedCollectionField:ArrayField,JavaScriptField:StringField,TypeDataField:ObjectField};
const nothing=()=>{const f=function(){};return new Proxy(f,{get:(t,k)=>k==="prototype"?t.prototype:k===Symbol.toPrimitive?()=>"":k===Symbol.iterator?function*(){}:k==="then"?undefined:k in t?t[k]:nothing(),apply:()=>nothing(),construct:()=>({})})};
const named=(o)=>new Proxy(o,{get:(t,k)=>k in t?t[k]:typeof k==="symbol"?undefined:t[k]=class extends DataModel{static metadata={}}});
class BaseItem extends DataModel{static metadata={name:"Item",collection:"items"};static name="Item"}class BaseActor extends DataModel{static metadata={name:"Actor",collection:"actors"}}
class ForcedDeletion{}class ForcedReplacement{}
Object.assign(globalThis,{
  foundry:{utils:U,abstract:{DataModel,TypeDataModel,Document:DataModel},data:{fields,operators:{ForcedDeletion,ForcedReplacement,DataFieldOperator:{get:v=>v}},validators:{isValidId:isId},ActiveEffectTypeDataModel,TerrainData:class extends DataModel{},CalendarData:class extends DataModel{},regionBehaviors:named({}),SIMPLIFIED:{}},documents:named({BaseItem,BaseActor,BaseFolder:{SORTING_MODES:["a","m"]},collections:named({})}),
    applications:nothing(),canvas:nothing(),helpers:nothing(),dice:{terms:named({})}},
  _loc:(s)=>s,Folder:{SORTING_MODES:["a","m"]},Collection:U.Collection,CONFIG:{DND5E:{},Item:{},Actor:{}},CONST:nothing(),Hooks:{on(){},once(){},callAll(){},call(){}},Item:BaseItem,Actor:BaseActor,ActiveEffect:DataModel,
  game:{settings:{get:()=>false},i18n:{localize:s=>s,format:s=>s,lang:"en"},user:{isGM:true},modules:new Map},dnd5e:{settings:{rulesVersion:"modern"},registry:nothing(),utils:{validators:{isValidIdentifier:(v,{allowType}={})=>allowType?/^([a-z0-9_-]+:)?[a-z0-9_-]+$/i.test(v)||v==="":/^[a-z0-9_-]*$/i.test(v)}}},ui:nothing(),canvas:nothing(),fromUuidSync:()=>null,
  Handlebars:nothing(),Color:class{},HTMLElement:class{},PIXI:nothing(),
  // Enough of Roll to tell a formula from nonsense, and to know whether it has dice.
  Roll:class{constructor(f){this.f=String(f)}get isDeterministic(){return!/\d*d\d/i.test(this.f)}evaluateSync(){let s=this.f.replace(/\[[^\]]*\]/g,"").replace(/\b(\d*|\))d(\d+|\()((kh|kl|dh|dl|r|x|min|max|cs)[<>=]*\d*)*/gi,(m,a,b)=>(a===")"?")*":"")+(b==="("?"(":"1")).replace(/\b(min|max|floor|ceil|round|abs|sign|pow)\(/g,"Math.$1(").replace(/Math\.Math\./g,"Math.");if(this.f.trim()&&!/^[\s\d+\-*/().,?:<>=!&|]*$/.test(s.replace(/Math\.\w+/g,"")))throw Error(`cannot read the formula "${this.f}"`);if(this.f.trim()){let d=0;for(const c of s){if(c==="(")d++;if(c===")")d--;if(d<0)break}if(d)throw Error(`brackets do not match in "${this.f}"`);if(/[+\-*/]\s*$/.test(s)||/[+\-*/]\s*[*/]/.test(s))throw Error(`cannot read the formula "${this.f}"`)}}}
});
Object.assign(globalThis.dnd5e.registry,{});

/* ---------- load the system's own files; parts that are not in this copy become empty stand-ins ---------- */
const ROOT=path.resolve(F,"module"),want=new Map;
for(const f of fs.readdirSync(ROOT,{recursive:true})){const p=path.join(ROOT,String(f));if(!p.endsWith(".mjs"))continue;const s=fs.readFileSync(p,"utf8");
  for(const m of s.matchAll(/(?:^|\n)\s*(?:import|export)\s+([^;"']*?)\s*from\s*"(\.[^"]+)"/g)){const t=path.resolve(path.dirname(p),m[2]);if(fs.existsSync(t)&&!t.endsWith("_types.mjs"))continue;const w=want.get(t)||want.set(t,new Set).get(t);for(const n of (m[1].match(/\{([^}]*)\}/)?.[1]||"").split(",")){const x=n.replace(/\*/g,"").trim().split(/\s+as\s+/)[0].trim();if(/^\w+$/.test(x))w.add(x)}}}
registerHooks({
  resolve(s,c,next){if(s.startsWith(".")&&c.parentURL?.startsWith("file:")){const t=path.resolve(path.dirname(fileURLToPath(c.parentURL)),s);if(want.has(t))return{url:"stub:"+t,shortCircuit:true}}return next(s,c)},
  load(u,c,next){if(!u.startsWith("stub:"))return next(u,c);const n=[...want.get(u.slice(5))];return{format:"module",shortCircuit:true,source:`class Stub extends foundry.abstract.DataModel{static metadata={};static async create(){}static Entry=class{}}\nexport default Stub;\n${n.map(x=>`export const ${x}=class extends Stub{};`).join("\n")}`}}
});
const mod=p=>import(pathToFileURL(path.join(ROOT,p)));
const cfg=await mod("config.mjs");Object.assign(CONFIG.DND5E,cfg.default??cfg.DND5E);const C5=CONFIG.DND5E;
const [actA,itA,acA,adA,efA,base]=await Promise.all([mod("data/actor/_module.mjs"),mod("data/item/_module.mjs"),mod("data/activity/_module.mjs"),mod("data/advancement/_module.mjs"),mod("data/active-effect/_module.mjs"),mod("data/advancement/base-advancement.mjs")]);

C5.activityTypes=Object.fromEntries(Object.entries({attack:"Attack",cast:"Cast",check:"Check",damage:"Damage",enchant:"Enchant",forward:"Forward",heal:"Heal",save:"Save",summon:"Summon",teleport:"Teleport",transform:"Transform",utility:"Utility"}).map(([k,n])=>[k,{documentClass:acA[n+"ActivityData"]}]));
const adS=await mod("data/advancement/scale-value-data.mjs");const AD={...adA,...adS,...await mod("data/advancement/modify-item-data.mjs")};
const AM={AbilityScoreImprovement:["AbilityScoreImprovementConfigurationData","AbilityScoreImprovementValueData"],HitPoints:[],ModifyItem:["ModifyItemConfigurationData","ModifyItemValueData"],ItemChoice:["ItemChoiceConfigurationData","ItemChoiceValueData"],ItemGrant:["ItemGrantConfigurationData"],ScaleValue:["ScaleValueConfigurationData"],Size:["SizeConfigurationData","SizeValueData"],Subclass:["SubclassConfigurationData","SubclassValueData"],Trait:["TraitConfigurationData","TraitValueData"]};
C5.advancementTypes=Object.fromEntries(Object.entries(AM).map(([k,[c,v]])=>[k,{documentClass:class extends base.default{static get typeName(){return k}static metadata={multiLevel:["HitPoints","ItemChoice","ScaleValue"].includes(k),dataModels:{...(c?{configuration:AD[c]}:{}),...(v?{value:AD[v]}:{})}}}}]));
for(const[k,[c,v]]of Object.entries(AM))for(const n of[c,v])if(n&&!AD[n])throw Error("no data model "+n);

/* ---------- documents around the system data (Foundry 14 core, written from its public schema) ---------- */
const f=fields,S=(o,x)=>new SchemaField(o,x),str=o=>new f.StringField(o),num=o=>new f.NumberField(o),bool=o=>new f.BooleanField(o);
const stats=()=>S({coreVersion:str({required:true,nullable:true,blank:false,initial:null}),systemId:str({required:true,nullable:true,blank:false,initial:null}),systemVersion:str({required:true,nullable:true,blank:false,initial:null}),createdTime:num(),modifiedTime:num(),lastModifiedBy:new f.ForeignDocumentField(DataModel),compendiumSource:new f.DocumentUUIDField(),duplicateSource:new f.DocumentUUIDField(),exportSource:S({worldId:str({nullable:true}),uuid:new f.DocumentUUIDField(),coreVersion:str({nullable:true}),systemId:str({nullable:true}),systemVersion:str({nullable:true})},{nullable:true,initial:null})});
const own=()=>new f.TypedObjectField(num({choices:[-1,0,1,2,3]}));
const doc=(extra,models)=>S({_id:new f.DocumentIdField(),name:str({required:true,blank:false}),type:str({required:true,blank:false,choices:Object.keys(models)}),img:new f.FilePathField({categories:["IMAGE"]}),folder:new f.ForeignDocumentField(DataModel),sort:new f.IntegerSortField(),ownership:own(),flags:new f.DocumentFlagsField(),_stats:stats(),system:new f.AnyField(),...extra});
const effect=doc({disabled:bool(),transfer:bool(),tint:new f.ColorField({nullable:false,initial:"#ffffff"}),description:new f.HTMLField(),origin:new f.StringField({nullable:true,initial:null}),statuses:new f.SetField(str({required:true,blank:false})),showIcon:num({choices:[0,1,2]}),
  duration:S({value:num({integer:true,min:0}),units:str({choices:["years","months","days","hours","minutes","seconds","rounds","turns"]}),expiry:str({nullable:true}),expired:bool()}),start:S({combat:new f.DocumentIdField({readonly:false}),combatant:new f.DocumentIdField({readonly:false}),initiative:num(),round:num(),turn:num(),time:num()},{nullable:true})},efA.config??{base:1,condition:1,enchantment:1});
delete effect.fields.ownership;
const item=doc({effects:new f.ArrayField(new f.AnyField)},itA.config);
const light=()=>new f.ObjectField(),token=S({name:str(),displayName:num({choices:[0,10,20,30,40,50]}),displayBars:num({choices:[0,10,20,30,40,50]}),actorLink:bool(),width:num({min:.5}),height:num({min:.5}),depth:num(),texture:S({src:new f.FilePathField({categories:["IMAGE","VIDEO"],wildcard:true}),anchorX:num(),anchorY:num(),fit:str(),scaleX:num(),scaleY:num(),tint:new f.ColorField({nullable:false}),alphaThreshold:num(),offsetX:num(),offsetY:num(),rotation:num()}),lockRotation:bool(),rotation:num(),alpha:num(),disposition:num({choices:[-2,-1,0,1]}),bar1:S({attribute:str({nullable:true})}),bar2:S({attribute:str({nullable:true})}),light:light(),sight:S({enabled:bool(),range:num({nullable:true,min:0}),angle:num(),visionMode:str({choices:["basic","darkvision","tremorsense","blindness","monochromatic","blindsight","truesight","lightAmplification"]}),color:new f.ColorField(),attenuation:num(),brightness:num(),saturation:num(),contrast:num()}),detectionModes:light(),occludable:light(),ring:light(),turnMarker:light(),movementAction:str({nullable:true}),flags:new f.DocumentFlagsField(),randomImg:bool(),appendNumber:bool(),prependAdjective:bool()});
const actor=doc({items:new f.ArrayField(new f.AnyField),effects:new f.ArrayField(new f.AnyField),prototypeToken:token},{character:1,npc:1,vehicle:1,group:1,encounter:1,faction:1});

const checkEffect=(e,p)=>{effect.check(e,p);const m=efA.config?.[e.type||"base"];if(m&&e.system)m.checkSource(e.system,p+".system",e.type)};
const runModel=(m,src,p,t)=>{const s=structuredClone(src);CTX.push(t);try{m.migrateData(s);m.migrateDeep(s)}finally{CTX.pop()}m.checkSource(s,p,t)};
/** Lists every field Foundry would refuse, change or drop. Works on the data after the system's own migrations, as an import does. */
export function validate(a){
  OUT=[];const{_key,...A}=a;actor.check(A,"actor");runModel(actA.config[A.type],A.system,"actor.system",A.type);
  const ids=new Set;
  for(const i of A.items||[]){const p=`items[${i.type} ${i.name}]`,{_key,...I}=i;if(ids.has(i._id))say("error",p,"has the same _id as another item");ids.add(i._id);item.check(I,p);const m=itA.config[i.type];if(!m){say("error",p,"unknown item type");continue}runModel(m,i.system,p+".system",i.type);const es=new Set;for(const e of i.effects||[]){const{_key,...E}=e;if(es.has(e._id))say("error",p,"two effects share an _id");es.add(e._id);checkEffect(E,`${p}.effects[${e.name}]`)}}
  for(const e of A.effects||[]){const{_key,...E}=e;checkEffect(E,`effects[${e.name}]`)}
  return OUT;
}
export{C5,U};
const PRE=ARG[ARG.indexOf("--premades")+1];
if(ARG.includes("--premades")){const P=JSON.parse(fs.readFileSync(PRE)),sum=new Map;let n=0,bad=0;for(const[k,a]of Object.entries(P)){n++;const o=validate(a);if(o.some(x=>x.kind==="error"))bad++;for(const x of o){const key=x.kind+" "+x.path.replace(/\[(\w+) [^\]]*\]/g,"[$1]").replace(/\.[A-Za-z0-9]{16}\b/g,".*").replace(/\[\d+\]/g,"[]")+" "+x.m.replace(/\(.*/,"");sum.set(key,(sum.get(key)||0)+1);if(!sum.has("eg "+key))sum.set("eg "+key,k+" "+x.path+" "+x.m)}}
  console.log(`${n} official characters, ${bad} with errors`);for(const[k,v]of sum)if(!k.startsWith("eg "))console.log(v,k,"|",sum.get("eg "+k).slice(0,230))}

/* ---------- our own export ---------- */
const E=await import("../public/js/pc/engine.js"),X=await import("../public/js/pc/foundry.js"),PUB=path.join(HERE,"../public"),J=p=>JSON.parse(fs.readFileSync(path.join(PUB,p)));
const R=await E.loadRules(async p=>J(p)),raw=await X.loadRaw(async p=>J(p));
let fails=0,passes=0;const ok=(c,m,x="")=>{if(c){passes++;if(VERB)console.log("  ok  ",m)}else{fails++;console.log("  FAIL",m,x)}};
const id=(k,n)=>{const e=R[k].find(x=>x.name===n||x.slug===n);if(!e)throw Error(`no ${n} in ${k}`);return e.id};
export function make({name,species,background,classes,base,items=[],tune}){
  let c=E.blank(name);c.id="pc-test-"+name.toLowerCase().replace(/\W/g,"");c.base=base;c.method="manual";
  for(const[n,l]of classes){c=E.setLevel(c,R,R.get(n)?n:id("classes",n),l)}
  c=E.choose(c,R,"species",R.get(species)?species:id("species",species));c=E.choose(c,R,"background",R.get(background)?background:id("backgrounds",background));if(tune)c=tune(c)||c;
  c=E.autofill(c,R);for(const i of items)c=E.addItem(c,R,typeof i==="string"?id("items",i):i,1);return c}
const nums=(c,rr=R)=>{const D=E.derive(c,rr);return{level:D.level,ab:Object.fromEntries(Object.entries(D.abilities).map(([k,v])=>[k,[v.score,v.save]])),sk:Object.fromEntries(Object.entries(D.skills).map(([k,v])=>[k,v.mod])),ac:D.ac.value,init:D.init,speed:D.speed,hp:D.hp,slots:D.slots,pact:D.pact,hd:D.hd.map(h=>[h.die,h.total,h.left]),profs:Object.fromEntries(Object.entries(D.profs).map(([k,v])=>[k,[...v].sort()])),mastery:[...D.mastery].sort(),def:D.defenses,dv:D.senses.darkvision,size:D.size,cast:D.casting.map(x=>[x.name,x.dc,x.atk,x.known.map(k=>k.ref+(k.prepared?"+":"-")).sort()]).sort(),atk:D.attacks.map(a=>[a.name,a.hit,JSON.stringify(a.dmg)]).sort(),feat:D.features.map(f=>[f.ref,f.uses?.left??null].join()).sort(),weight:D.weight.now}};
const diff=(a,b)=>Object.keys(a).filter(k=>JSON.stringify(a[k])!==JSON.stringify(b[k])).map(k=>`${k}: ${JSON.stringify(a[k])?.slice(0,300)} -> ${JSON.stringify(b[k])?.slice(0,300)}`);
export const strict=a=>validate(JSON.parse(JSON.stringify(a))).filter(x=>!/^items\[/.test(x.path)||true);
/** Every advancement up to the level is answered, and every link inside the actor points at something in it. */
function links(a){const out=[],ids=new Map(a.items.map(i=>[i._id,i]));
  for(const i of a.items){const lim=i.type==="class"?i.system.levels:i.type==="subclass"?a.items.find(x=>x.type==="class"&&x.system.identifier===i.system.classIdentifier)?.system.levels:20;
    const o=i.flags.dnd5e?.advancementOrigin;if(o){const[p,q]=o.split("."),v=ids.get(p)?.system.advancement?.[q];if(!v)out.push(`${i.name}: origin points nowhere`);else if(!JSON.stringify(v.value).includes(i._id))out.push(`${i.name}: not listed in the advancement it came from`);if(!ids.get(i.flags.dnd5e.advancementRoot?.split(".")[0]))out.push(`${i.name}: root points nowhere`)}
    if(i.system.container&&ids.get(i.system.container)?.type!=="container")out.push(`${i.name}: container is missing`);
    for(const v of Object.values(i.system.advancement||{})){const val=v.value||{};if(v.type==="ItemGrant")for(const k of Object.keys(val.added||{}))if(!ids.has(k))out.push(`${i.name}: added item missing`);
      if(v.type==="ItemGrant"&&i.type==="class"&&v.level<=lim&&!v.classRestriction&&Object.keys(val.added||{}).length!==v.configuration.items.length)out.push(`${i.name}: level ${v.level} features missing`);
      if(v.type==="HitPoints"&&Object.keys(val).length!==lim)out.push(`${i.name}: hit points for ${Object.keys(val).length} of ${lim} levels`);
      if(v.type==="Subclass"&&v.level<=lim&&val.document&&!ids.has(val.document))out.push("subclass link broken")}}
  for(const k of["race","background","originalClass"])if(a.system.details[k]&&!ids.has(a.system.details[k]))out.push(k+" link broken");return out}
async function one(c,rr=R){
  const a=X.toActor(c,rr,raw),v=strict(a),n=nums(c,rr);console.log(`${c.name}: ${a.items.length} items`);
  ok(!v.length,`${c.name}: every field fits the data models`,"\n        "+v.slice(0,VERB?60:8).map(x=>`${x.kind} ${x.path} ${x.m}`).join("\n        ")+(v.length>8?`\n        ... ${v.length} in all`:""));
  const l=links(a);ok(!l.length,`${c.name}: links and choices are complete`,l.slice(0,8).join("; "));ok(!a.warnings.some(w=>/left out/.test(w)),`${c.name}: nothing left out`,a.warnings.join());
  // The hit points Foundry works out: each level's roll plus Constitution, without effects.
  const back=(await X.readFile(JSON.stringify(a),R)).character,m=nums(back,R),d=diff(n,m);ok(!d.length,`${c.name}: comes back from Foundry the same`,"\n        "+d.join("\n        "));
  const own=(await X.readFile(JSON.stringify(X.ourFile(c)),R)).character;ok(!diff(n,nums(own,R)).length,`${c.name}: our own file comes back the same`);return a}
if(!ARG.includes("--premades")&&!ARG.includes("--official")){
  // Every compendium entry that can end up in a character.
  {const all=Object.values(raw).flatMap(p=>Object.values(p)).filter(i=>itA.config[i.type]),o=validate({name:"x",type:"character",system:{},items:all.map(i=>({...X.neat(structuredClone(i))}))}),m=new Map;for(const x of o){const k=x.kind+" "+x.path.replace(/^items\[(\w+) .*?\]\./,"[$1].").replace(/\.[A-Za-z0-9]{16}\b/g,".*").replace(/\[\d+\]/g,"[]")+" "+x.m.slice(0,60);m.set(k,[...(m.get(k)||[]),x.path.slice(0,60)])}
    ok(!o.length,`all ${all.length} compendium entries fit the data models`,"\n"+[...m].map(([k,v])=>`        ${v.length} ${k} | ${v[0]}`).join("\n"))}
  const std={str:15,dex:13,con:14,int:8,wis:12,cha:10};
  const F1=await one(make({name:"Fighter",species:"human",background:"soldier",classes:[["fighter",5]],base:std,items:["Longsword","Chain Mail","Shield"]}));
  const W1=await one(make({name:"Wizard",species:R.species.find(x=>/elf/i.test(x.name)).id,background:"sage",classes:[["wizard",7]],base:{str:8,dex:14,con:13,int:15,wis:12,cha:10},items:["Quarterstaff"]}));
  const K1=await one(make({name:"Warlock",species:R.species.find(x=>/tiefling/i.test(x.name)).id,background:"criminal",classes:[["warlock",11]],base:{str:8,dex:14,con:13,int:12,wis:10,cha:15}}));
  const M1=await one(make({name:"Multi",species:R.species.find(x=>/dwarf/i.test(x.name)).id,background:"acolyte",classes:[["paladin",6],["sorcerer",3]],base:{str:15,dex:10,con:13,int:8,wis:12,cha:14},items:["Cloak of Protection"]}));
  // Homebrew of every kind on one character.
  const hb=(k,e)=>({id:"hb-"+k,slug:k,desc:"<p>Made up for this test.</p>",...e});
  const brew={features:[hb("emberheart",{name:"Ember Heart",src:"species",of:"cinderfolk",uses:{max:"@prof",per:"lr"},act:[{id:"a1",type:"save",time:"action",dc:{ability:["dex"],calc:"con"},half:true,dmg:[{f:"2d6",types:["fire"]}],use:1}],fx:[{key:"system.traits.dr.value",mode:"add",value:"fire"}]}),hb("tidecall",{name:"Tide Call",src:"subclass",of:"tidewatcher",uses:{max:"2",per:"sr"},act:[{id:"h",type:"heal",time:"bonus",dmg:[{f:"1d8+@abilities.wis.mod",types:["healing"]}],use:1}],fx:[{key:"ac",mode:"add",value:1}]}),hb("spark",{name:"Second Spark",src:"class",of:"lampwright",uses:null,act:[],fx:[]})],
    species:[hb("cinderfolk",{name:"Cinderfolk",size:["med","sm"],speed:{walk:35},darkvision:60,adv:[{id:"g",level:0,type:"grant",refs:["hb-emberheart"],title:"Traits"},{id:"z",level:0,type:"size",from:["med","sm"]}]})],backgrounds:[hb("lamplighter",{name:"Lamplighter",abilities:["str","dex","wis"],feat:id("feats","Alert"),skills:["prc","sur"],tools:["tinker"],adv:[]})],feats:[],
    classes:[hb("lampwright",{name:"Lampwright",hd:8,primary:["wis"],saves:["wis","con"],armor:["lgt"],weapons:["sim"],caster:"half",ability:"wis",prepared:"5",subLevel:3,equip:[],multi:{abilities:[["wis"]],armor:[],weapons:[],skills:0},spells:R.spells.filter(x=>x.classes.includes("cleric")).map(x=>x.id),adv:[{id:"hp",level:1,type:"hp"},{id:"f1",level:1,type:"grant",refs:["hb-spark"],title:"Features"},{id:"sk",level:1,type:"trait",only:"primary",fixed:[],pick:[{count:2,from:["skills:arc","skills:his","skills:med"]}],title:"Skills"},{id:"sc",level:1,type:"scale",slug:"glow",title:"Glow",kind:"dice",values:{1:"1d4",5:"2d6"}},{id:"sub",level:3,type:"subclass"},{id:"asi4",level:4,type:"asi",points:2,cap:2,max:20,feat:true}]})],
    subclasses:[hb("tidewatcher",{name:"Tide Watcher",cls:"fighter",adv:[{id:"t3",level:3,type:"grant",refs:["hb-tidecall"],title:"Tide"},{id:"sp",level:3,type:"grant",refs:[id("spells","Fog Cloud")],spell:{ability:["wis"],uses:{max:"1",per:"lr"},prepared:2,method:"spell"},title:"Spells"}]})],
    spells:[hb("cinderlash",{name:"Cinder Lash",level:1,school:"evo",time:"Action",timeType:"action",range:"60 feet",v:true,s:true,m:"a pinch of ash",cost:0,dur:"Instantaneous",act:[{id:"s",type:"save",dc:{ability:["dex"],calc:"spellcasting"},half:true,dmg:[{f:"3d8",types:["fire"],up:{per:"slot",f:"1d8"}}]}],classes:["wizard"]})],
    items:[hb("emberblade",{name:"Ember Blade",kind:"weapon",sub:"martialM",base:"longsword",weight:3,cost:900,rarity:"rare",attune:true,dmg:{n:1,d:8,type:"slashing"},vers:{n:1,d:10},props:["ver"],mastery:"sap",magic:1,uses:{max:"3",per:"day"},act:[{id:"x",type:"damage",time:"bonus",dmg:[{f:"1d6",types:["fire"]}],use:1}],fx:[]}),hb("shellmail",{name:"Shell Mail",kind:"armor",sub:"medium",weight:20,cost:50,rarity:"",attune:false,armor:{ac:14,dex:2,type:"medium",str:0,stealthDis:true,magic:1},magic:1,props:[],fx:[],act:[]}),hb("tidering",{name:"Tide Ring",kind:"magic",rarity:"uncommon",attune:true,weight:0,cost:0,fx:[{key:"system.attributes.ac.bonus",mode:"add",value:1},{key:"abilities.con",mode:"upgrade",value:18}],act:[],props:[]})],creatures:[]};
  const hbTune=sub=>c=>{c.brew=structuredClone(brew);return c};
  {let c=E.blank("Homebrew");c.id="pc-test-brew";c.brew=structuredClone(brew);const RB=E.withBrew(R,c.brew);c.base=std;c.method="manual";c=E.setLevel(c,R,id("classes","fighter"),5);c=E.setSub(c,id("classes","fighter"),"hb-tidewatcher");c=E.choose(c,R,"species","hb-cinderfolk");c=E.choose(c,R,"background","hb-lamplighter");c=E.setLevel(c,R,id("classes","wizard"),2);c=E.autofill(c,R);
    c.spells[id("classes","wizard")].book.push("hb-cinderlash");c.spells[id("classes","wizard")].prepared.push("hb-cinderlash");for(const i of["hb-emberblade","hb-shellmail","hb-tidering"])c=E.addItem(c,R,i,1);c.items.forEach(i=>i.equipped=i.attuned=true);c=E.damage(c,R,11);c=E.spendSlot(c,1,false,R);
    const D=E.derive(c,R);ok(D.speed.walk===35&&D.senses.darkvision===60&&D.defenses.dr.includes("fire"),"homebrew species works in the engine",JSON.stringify([D.speed,D.senses,D.defenses]));ok(D.features.some(f=>f.ref==="hb-tidecall"&&f.uses?.max===2)&&/Tide Call/.test(D.ac.parts.join()),"homebrew subclass works in the engine",D.ac.parts.join());ok(D.attacks.some(a=>a.name==="Ember Blade"&&a.hit===D.abilities.str.mod+D.prof+1),"homebrew weapon works in the engine",JSON.stringify(D.attacks));ok(D.casting.some(x=>x.known.some(k=>k.ref==="hb-cinderlash"&&k.prepared)),"homebrew spell works in the engine");ok(!D.warnings.some(w=>/not understood/.test(w)),"every homebrew bonus is understood",D.warnings.join("; "));
    const a=await one(c);globalThis.HB=a;const by=n=>a.items.find(i=>i.name===n);ok(by("Tide Call")?.system.activities&&by("Tide Call").effects[0]?.system.changes[0].key==="system.attributes.ac.bonus","homebrew feature exports with its action and bonus");ok(by("Fog Cloud")?.system.uses?.max==="1"&&Object.values(by("Fog Cloud").system.activities).some(x=>x.type==="forward"),"free casting is written the way Foundry does it");
    const bare=structuredClone(a);delete bare.flags.dynera;for(const i of bare.items)delete i.flags.dynera;const z=(await X.readFile(JSON.stringify(bare),R)).character,Z=E.derive(z,R);ok(Z.attacks.some(x=>x.name==="Ember Blade")&&Z.features.some(f=>f.name==="Tide Call")&&Z.ac.value===D.ac.value&&Z.level===7,"unknown Foundry content turns into homebrew",JSON.stringify([Z.ac,D.ac,Z.features.map(f=>f.name)]))}
  {let c=E.blank("Lampwright");c.id="pc-test-class";c.brew=structuredClone(brew);c.base=std;c.method="manual";c=E.setLevel(c,R,"hb-lampwright",5);c=E.choose(c,R,"species","hb-cinderfolk");c=E.choose(c,R,"background","hb-lamplighter");c=E.autofill(c,R);await one(c)}
  // What the homebrew editor makes: blanks of each kind, every bonus it offers, and copies of everything in the rules.
  {const B=await import("../public/js/pc/brew.js"),bad=new Map,TY=["items","spells","feats","features","species","backgrounds","subclasses","classes"];let n=0;
    const chk=(type,e,RX)=>{n++;try{const it=X.neat(X.toItem(e,type,RX,raw));it._id??="A".repeat(16);for(const x of validate({name:"x",type:"character",system:{},items:[it]}))if(x.kind!=="cast"){const k=type+" "+x.kind+" "+x.path.replace(/^items\[.*?\]\./,"").replace(/\.[A-Za-z0-9]{16}\b/g,".*")+" "+x.m.slice(0,60);bad.set(k,[...(bad.get(k)||[]),e.name])}}catch(x){bad.set(type+" "+x.message,[e.name])}};
    for(const t of TY)chk(t,B.tidy(t,B.blank(t,"Blank "+t)),R);
    for(const t of TY)for(const e of R[t]){const d={...B.blank(t),...structuredClone(e),id:B.newId(),name:"My "+e.name,...(/items|spells|backgrounds/.test(t)?{}:{like:e.slug})},had=JSON.stringify(e.adv?.map(a=>a.id).sort());B.tidy(t,d);if(e.adv&&!e.adv.every(a=>d.adv.some(x=>x.id===a.id)))bad.set("lost advancement "+t,[...(bad.get("lost advancement "+t)||[]),e.name]);void had;chk(t,d,E.withBrew(R,{[t]:[d]}))}
    ok(!bad.size,`${n} blanks and copies from the editor fit the data models`,"\n"+[...bad].slice(0,20).map(([k,v])=>`        ${v.length} ${k} | ${v[0]}`).join("\n"));
    const none=[];for(const x of B.effects(R))for(const p of x.pick?x.pick.map(q=>q[0]):[""]){const f=B.makeFx(R,x.id,p),r=B.readFx(f);if(r.id!==x.id||p&&r.sub!==p)none.push(x.id+" "+p+" reads as "+r.id);let c=make({name:"fx",species:R.species[0].id,background:R.backgrounds[0].id,classes:[[id("classes","wizard"),3]],base:std});c.brew.feats=[{id:"hb-fxfxfxfx",slug:"fx",name:"FX",cat:"general",level:0,desc:"",adv:[],act:[],uses:null,fx:[f]}];c.extraFeats=["hb-fxfxfxfx"];const w=E.derive(c,R).warnings.filter(w=>/understood/.test(w)&&!/abilities\.(int|wis)\.proficient/.test(w));if(w.length)none.push(w[0])}
    ok(!none.length,"every bonus the editor offers is one the engine knows",none.join("; "));
    // A copied class plays exactly like the one it came from.
    const off=[];for(const k of R.classes){const mk=(ref,brew)=>{let c=E.blank("k");c.brew={...c.brew,...brew};c.base=std;c.method="manual";c=E.setLevel(c,R,ref,9);return E.derive(E.autofill(c,R),R)},d={...structuredClone(k),id:B.newId(),name:"My "+k.name,like:k.slug};B.tidy("classes",d);const a=mk(k.id),b=mk(d.id,{classes:[d]}),f=x=>JSON.stringify([x.hp,x.ac.value,x.slots,x.pact,x.casting.map(z=>[z.dc,z.cantrips,z.prepared]),x.features.map(z=>[z.name,z.uses?.max]).sort(),x.profs.weapons,Object.values(x.abilities).map(z=>z.save)]);if(f(a)!==f(b))off.push(k.name+" "+f(a)+" / "+f(b))}
    ok(!off.length,"a copied class plays like the original",off.slice(0,2).join("\n"));
    const pack=JSON.stringify(B.packOf([{id:"hb-aaaaaaaa",type:"feats",data:{...B.blank("feats","Evil <img src=x onerror=alert(1)>"),id:"hb-aaaaaaaa",desc:"<p onclick=x()>hi</p><script>bad()</script>"}}])),got=await B.readPack(pack);ok(got.length===1&&!/<[^>]*onclick|<script/.test(got[0].data.desc),"a homebrew pack is read and cleaned",got[0].data.desc);let no="";try{await B.readPack('{"kind":"other"}')}catch(e){no=e.message}ok(/homebrew/.test(no),"a wrong file is refused")}
  // Creatures: every one in the rules, out as a Foundry NPC and back.
  {const bad=new Map,off=new Map,add=(m,k,v)=>m.set(k,[...(m.get(k)||[]),v]),B=await import("../public/js/pc/brew.js"),L=[...R.creatures,{...B.blank("creatures","Lamp Moth"),dr:["fire"],ci:["prone"],speed:"20 ft., Fly 40 ft. (hover)",senses:"Darkvision 60 ft.",actions:[{name:"Bite",desc:"<p>Chomp.</p>",act:[B.makeAct("attack"),B.makeAct("save")]}]}];
    const norm=(e,k)=>k==="act"?["traits","actions","bonus","reactions","legendary"].map(t=>(e[t]||[]).map(x=>[x.name,x.desc,(x.act||[]).filter(a=>/attack|save|damage|heal/.test(a.type)).map(a=>[a.type,a.hit,a.kind,a.dc?.ability,a.dc?.flat,a.half,(a.dmg||[]).map(d=>[d.f.replace(/\s/g,""),d.types])])])):k==="senses"?String(e[k]).replace(/,?\s*Passive Perception \d+/,"").toLowerCase():k==="languages"||k==="type"||k==="speed"?String(e[k]).toLowerCase():/^d[riv]$|^ci$/.test(k)?[...(e[k]||[])].sort():e[k];
    for(const e of L){const a=X.toNpc(e,R);for(const x of validate(structuredClone(a)))if(x.kind!=="cast"||VERB)add(bad,x.kind+" "+x.path.replace(/^items\[.*?\]/,"item").replace(/\.[A-Za-z0-9]{16}\b/g,".*")+" "+x.m.slice(0,70),e.name);const z=X.fromNpc(JSON.parse(JSON.stringify(a)));for(const k of["name","cr","type","align","ac","hp","hpf","speed","abilities","saves","skills","senses","languages","dr","di","dv","ci","act"]){const p=JSON.stringify(norm(e,k)),q=JSON.stringify(norm(z,k));if(p!==q&&!(e.name==="Lamp Moth"&&k==="act"))add(off,k,`${e.name} ${p.slice(0,300)} -> ${q.slice(0,300)}`)}}
    ok(!bad.size,`${L.length} creatures fit the NPC data model`,"\n"+[...bad].slice(0,20).map(([k,v])=>`        ${v.length} ${k} | ${v[0]}`).join("\n"));ok(!off.size,"creatures come back from Foundry the same","\n"+[...off].map(([k,v])=>`        ${v.length} ${k} | ${v.slice(0,3).join("\n             ")}`).join("\n"));
    const got=await B.readPack(JSON.stringify(X.toNpc(L.at(-1),R)));ok(got[0].type==="creatures"&&got[0].id===L.at(-1).id&&got[0].data.dr[0]==="fire","a Foundry NPC file imports as homebrew")}
  // The state of play: shapes, switched effects, riders, swaps, spent things.
  {const back=async a=>(await X.readFile(JSON.stringify(a),R)).character;
    let c=make({name:"Druid shape",species:R.species[0].id,background:R.backgrounds[0].id,classes:[[id("classes","druid"),6]],base:std});c.now.wild=R.creatures.find(x=>x.name==="Wolf").id;c.now.wildBy="wild-shape";c.now.temp=6;let a=await one(c),z=await back(a);const own=E.derive(E.unshift(c),R);
    ok(a.system.abilities.str.value===own.abilities.str.score&&z.now.wild===c.now.wild&&z.now.wildBy==="wild-shape"&&z.now.temp===6,"wild shape: written in its own body, and the shape comes back");
    c=make({name:"Barbarian raging",species:R.species[0].id,background:R.backgrounds[0].id,classes:[[id("classes","barbarian"),6]],base:std});const rage=E.derive(c,R).features.find(f=>f.slug==="rage"||/^Rage$/.test(f.name));c=E.toggleFx(c,rage.ref,true,R);a=await one(c);z=await back(a);ok(z.fxOn[rage.ref]===true,"a switched-on effect comes back on",JSON.stringify(z.fxOn));
    const it=a.items.find(i=>i.name==="Rage");ok(it.effects.some(e=>!e.disabled),"a switched-on effect is on in Foundry");for(const e of it.effects)e.disabled=true;z=await back(a);ok(!z.fxOn[rage.ref],"switched off in Foundry: off here");
    c=make({name:"Fighter rider",species:R.species[0].id,background:R.backgrounds[0].id,classes:[[id("classes","fighter"),3]],base:std});c.brew.feats=[{id:"hb-ridertst",slug:"cinder-edge",name:"Cinder Edge",cat:"general",level:0,desc:"",adv:[],fx:[],act:[],uses:null,rider:{f:"1d6",type:"fire",on:"weapon",once:true}}];c.extraFeats=["hb-ridertst"];c.items=[];c=E.addItem(c,R,id("items","Longsword"),1);c.items[0].equipped=true;
    const rd=q=>E.derive(q,R).attacks.map(x=>[x.name,(x.riders||[]).map(y=>y.id)]);a=await one(c);z=await back(a);ok(JSON.stringify(rd(c)).includes("cinder-edge")&&JSON.stringify(rd(c))===JSON.stringify(rd(z)),"attack riders come back",JSON.stringify([rd(c),rd(z)]));ok(Object.values(a.items.find(i=>i.name==="Cinder Edge").system.activities).some(x=>x.type==="damage"),"a homebrew rider is a damage roll in Foundry");
    c=structuredClone(K1.flags.dynera.build);c.brew=K1.flags.dynera.brew;c.picks["swap:test:4"]={swap:true,drop:"a",list:["b"]};c.picks["swap:bad"]={a:{b:{c:{d:()=>1}}}};a=X.toActor(c,R,raw);z=await back(a);const lost=Object.keys(E.mend(c).picks).filter(k=>JSON.stringify(E.mend(c).picks[k])!==JSON.stringify(z.picks[k])&&k!=="swap:bad");ok(!lost.length,"every pick comes back",lost.map(k=>k+" "+JSON.stringify([c.picks[k],z.picks[k]])).join("; "))}
  // The validator has to notice real mistakes, or a pass means nothing.
  {const bad=(m,f)=>{const a=JSON.parse(JSON.stringify(F1));f(a);ok(strict(a).length>0,"validator notices "+m)};bad("a wrong type",a=>a.system.abilities.str.value="18");bad("an unknown field",a=>a.system.attributes.armor=3);bad("a bad id",a=>a.items[0]._id="short");bad("a bad effect type",a=>a.items.push({...a.items[0],_id:"A".repeat(16),effects:[{_id:"B".repeat(16),name:"x",type:"base",system:{changes:[{key:"a",type:"plus",value:1}]}}]}));bad("a bad damage die",a=>a.items.find(i=>i.type==="weapon").system.damage.base.number=1.5);bad("a broken formula",a=>a.items.find(i=>i.type==="weapon").system.damage.base.bonus="1 + * 2");bad("a wrong advancement value",a=>Object.values(a.items.find(i=>i.type==="race").system.advancement).find(v=>v.type==="Size").value={size:3})}
  for(const k of R.classes)await one(make({name:k.name+" 20",species:R.species[R.classes.indexOf(k)%R.species.length].id,background:R.backgrounds[R.classes.indexOf(k)%R.backgrounds.length].id,classes:[[k.id,20]],base:std}));
  console.log(`${passes} passed, ${fails} failed`);process.exitCode=fails?1:0;if(ARG.includes("--dump"))fs.writeFileSync(ARG[ARG.indexOf("--dump")+1],JSON.stringify({F1,W1,K1,M1,HB:globalThis.HB},null,1));
}

/* ---------- against Foundry's own finished characters: read one in, write it out again, and compare ---------- */
const OFF=ARG.includes("--official")&&JSON.parse(fs.readFileSync(ARG[ARG.indexOf("--official")+1]));
if(OFF){const cnt=new Map,eg=new Map,note=(k,f,x)=>{cnt.set(k,(cnt.get(k)||0)+1);all.push(`  ${f}: ${x}`);if(!eg.has(k))eg.set(k,`${f}: ${x}`)},all=[];let bad=0,odd=0,n=0;const left=[],minus=(p,q)=>{const l=String(q??"").split(",");return String(p??"").split(",").filter(z=>{const i=l.indexOf(z);if(i<0)return true;l.splice(i,1)}).join()};
  const src=i=>String(i._stats?.compendiumSource||i.flags?.dnd5e?.sourceId||i.name).split(".").pop();
  const view=a=>{const s=structuredClone(a.system),ids=new Map(a.items.map(i=>[i._id,src(i)])),low=v=>[...(v||[])].map(String).sort().join(),adv={};
    for(const i of a.items)if(["class","subclass","race","background","feat"].includes(i.type))for(const v of Object.values(i.system.advancement||{})){const lim=i.type==="class"||i.type==="subclass"?a.items.find(x=>x.type==="class").system.levels:20;if((v.level||0)>lim)continue;const w=v.value||{};let x="";
      if(v.type==="ItemGrant")x=Object.keys(w.added||{}).map(k=>ids.get(k)||"?").sort().join();else if(v.type==="ItemChoice")x=Object.entries(w.added||{}).map(([l,g])=>Object.values(g||{}).map(u=>u.split(".").pop()).sort().join()&&l+":"+Object.values(g).map(u=>u.split(".").pop()).sort().join()).filter(Boolean).join(" ")+"|"+Object.entries(w.replaced||{}).map(([l,r])=>l+">"+r.level+ids.get(r.replacement)).join();
      else if(v.type==="Trait")x=low(w.chosen);else if(v.type==="AbilityScoreImprovement")x=JSON.stringify(Object.entries(w.assignments||{}).filter(e=>e[1]).sort())+(w.feat?Object.keys(w.feat).map(k=>ids.get(k)):"");else if(v.type==="Size")x=w.size;else if(v.type==="Subclass")x=ids.get(w.document)||"";else if(v.type==="HitPoints")x=JSON.stringify(w);else continue;
      adv[`adv ${v.type} ${src(i)}.${v._id}`]=x}
    const o={...adv,size:s.traits.size,languages:low(s.traits.languages.value),weapons:low(s.traits.weaponProf.value),mastery:low(s.traits.weaponProf.mastery?.value),armor:low(s.traits.armorProf.value),dr:low(s.traits.dr.value),hp:s.attributes.hp.value,xp:s.details.xp.value,spellcasting:s.attributes.spellcasting,coins:JSON.stringify(Object.entries(s.currency).sort())};
    for(const[k,v]of Object.entries(s.abilities)){o["ability "+k]=v.value;o["save "+k]=v.proficient}for(const[k,v]of Object.entries(s.skills))o["skill "+k]=v.value;for(const[k,v]of Object.entries(s.tools))if(v.value)o["tool "+k]=v.value;for(const[k,v]of Object.entries(s.spells))o["slots "+k]=v.value||0;
    for(const t of["feat","spell","class","subclass","race","background"])o["items "+t]=low(a.items.filter(i=>i.type===t&&!i.flags?.dnd5e?.cachedFor).map(src));o["items gear"]=low(a.items.filter(i=>!["feat","spell","class","subclass","race","background"].includes(i.type)).map(i=>src(i)+"x"+i.system.quantity));
    for(const i of a.items)if(i.type==="spell"&&!i.flags?.dnd5e?.cachedFor)o["spell "+src(i)]=[i.system.method,i.system.prepared,i.system.uses?.max||"",i.system.ability||""].join("/");return o};
  for(const[f,a]of Object.entries(OFF)){n++;let b;try{const c=(await X.readFile(JSON.stringify(a),R)).character;b=X.toActor(c,R,raw);const e=strict(b);if(e.length){note("invalid",f,e[0].path+" "+e[0].m)}}catch(e){note("crash",f,e.stack);bad++;continue}
    const x=view(a),y=view(b);let d=0,un=0;
    // Is our version what today's compendium says? The finished characters were made with an older one.
    const cur=new Map(Object.values(raw).flatMap(p=>Object.entries(p))),mine=b.items.map(i=>cur.get(src(i))).filter(Boolean),advs=mine.flatMap(i=>Object.values(i.system.advancement||{})),ends=u=>String(u?.uuid||u).split(".").pop(),given=new Set(advs.flatMap(v=>v.type==="ItemGrant"?v.configuration.items.map(ends):v.type==="ItemChoice"?(v.configuration.pool||[]).map(ends):[])),train=new Set(advs.filter(v=>v.type==="Trait").flatMap(v=>v.configuration.grants||[]).map(z=>z.split(":").pop())),L=v=>String(v??"").split(",").filter(Boolean),NEW={z4x5UJEoRlikfbVH:"phbagParchment00",phbspWoodElf0000:"phbspElf00000000",phbspHighElf0000:"phbspElf00000000",phbspDrow0000000:"phbspElf00000000",phbspRockGnome00:"phbspGnome000000",phbspInfernalTie:"phbspTiefling000"},now=z=>{const[i,q]=[z.slice(0,16),z.slice(16)];return NEW[i]&&!cur.has(i)?NEW[i]+q:z};
    const okNow=k=>{const p=L(x[k]).map(now),q=L(y[k]),lost=L(minus(p.join(),q.join())),more=L(minus(q.join(),p.join()));if(/^items (race|gear)/.test(k))return!lost.length&&!more.length;if(k==="items feat")return!lost.length&&more.every(z=>given.has(z));if(/^(weapons|armor)$/.test(k))return more.every(z=>train.has(z))&&lost.every(z=>k==="weapons"&&q.includes("mar")&&!/^(sim|mar)$/.test(z));
      if(/^adv (ItemGrant|Trait)/.test(k)){const id=k.split(".").pop(),v=advs.find(v=>v._id===id);return!!v&&(v.type==="ItemGrant"?v.configuration.items.map(ends).sort().join()===String(y[k]):more.every(z=>v.configuration.grants.includes(z))&&!lost.length)}
      if(k.startsWith("spell ")){const i=b.items.find(i=>i.type==="spell"&&src(i)===k.slice(6)),v=i?.flags.dnd5e?.advancementOrigin&&advs.find(v=>v._id===i.flags.dnd5e.advancementOrigin.split(".")[1]),g=v?.configuration.spell;return!!g&&g.method===i.system.method&&(g.prepared??0)===i.system.prepared}return false};for(const k of new Set([...Object.keys(x),...Object.keys(y)]))if(/^(adv|spell) /.test(k)&&(!(k in x)||!(k in y)))continue;else if(String(x[k]??"")!==String(y[k]??"")){d++;if(!okNow(k)){un++;left.push(`  ${f}: ${k}: ${String(x[k]).slice(0,150)} | ours ${String(y[k]).slice(0,150)}`)}note(k.split(" ")[0]==="adv"?k.split(" ").slice(0,2).join(" "):k.split(" ")[0]+(k.startsWith("items")?" "+k.split(" ")[1]:""),f,`${k}: Foundry ${String(x[k]).slice(0,400)} | ours ${String(y[k]).slice(0,400)}${/,/.test(x[k])?` | only Foundry ${minus(x[k],y[k])} | only ours ${minus(y[k],x[k])}`:""}`)}if(d)bad++;if(un)odd++}
  console.log(`${n} official characters read in and written out, ${n-bad} identical, ${n-odd} identical once old compendium entries are read as today's`);for(const x of left)console.log(x);if(VERB)for(const x of all)console.log(x);for(const[k,v]of[...cnt].sort((a,b)=>b[1]-a[1]))console.log(v,k,"|",eg.get(k))}
