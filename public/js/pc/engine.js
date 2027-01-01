// 5.5e character engine. Pure functions, no DOM, works in the browser and in node.
//
// Beyond the shared contract:
//   choose(c,R,key,value)   write one check() answer to the right place (creator, level-up)
//   autofill(c,R)           answer everything still open with the first sensible option
//   setSub(c,clsId,subId)   pick a subclass
//   spend helpers           use(c,R,key,n) n<0 gives back. key = D.features[i].key || an item uid || "free:<spellRef>"
//   deathSave(c,R,d20), concDC(damage), condition(c,slug,on?), exhaust(c,n), hitDie(c,R,clsId,rolled)
//   scaled(act,D,{level,slot,base}) damage/heal parts of a spell or feature at a level or slot
//   calc("max(1, 3) + 2")   number or null
// check() entries of type "asi" carry points, cap, options (abilities) and feats (options that are feats).
// Check keys that are not in picks: class, species, background, bgBonus, base, sub:<clsId>, hp:<clsId>:<n>,
//   spells:<clsId>:cantrips|book|prepared. All others are picks keys ("equip:<clsId>" and "<ownerId>:ability" too).
// Generic magic weapons and armour ("Flame Tongue") need a base: item.over.base = "longsword"; "+1/+2/+3" ones also over.magic = 2.
// Shapes: shift(c,R,creatureId,{by}) and unshift(c); by = "wild-shape" (default), "polymorph", "true-polymorph", "animal-shapes", "shapechange".
//   forms(c,R,by) lists every creature with `off` when it is not allowed. D.form = {name,by,ac,traits,actions,...} while shifted.
// attacks[].riders = extra damage you may add on a hit: {id,name,dmg:[{f,type,types?}],when,auto,once?,cost?,levels?,extra?,reroll?,save?}.
//   auto = tick it by default. levels = {slotLevel: dice} when the cost is a spell slot. payRider(c,R,rider,{slot}) pays the cost.
//   spellRiders(D,R,ref) gives the same for any spell. attacks[].count = attacks per Attack action.
// check() also lists {type:"swap",when:"level"|"long",from:[current picks],options} (optional, always done): choose(c,R,key,{drop,add}).
// buffs(R) = every spell with a lasting effect you can switch on, also when someone else cast it on you.
// FX toggles: c.fxOn[ref] = true turns on an entry's switched-off effects. When it has several different ones
//   (by `when`), true means the first; use fxOn[ref] = "<when text>" for another. D.toggles lists them all.
import { take } from './shelf.js';

import { tryRoll } from './dice.js';

export const ABIL = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
export const ABIL_NAME = { str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma' };
const SKILL = { acr: ['Acrobatics', 'dex'], ani: ['Animal Handling', 'wis'], arc: ['Arcana', 'int'], ath: ['Athletics', 'str'], dec: ['Deception', 'cha'], his: ['History', 'int'], ins: ['Insight', 'wis'], itm: ['Intimidation', 'cha'], inv: ['Investigation', 'int'], med: ['Medicine', 'wis'], nat: ['Nature', 'int'], prc: ['Perception', 'wis'], prf: ['Performance', 'cha'], per: ['Persuasion', 'cha'], rel: ['Religion', 'int'], slt: ['Sleight of Hand', 'dex'], ste: ['Stealth', 'dex'], sur: ['Survival', 'wis'] };
const FULL = [[2], [3], [4, 2], [4, 3], [4, 3, 2], [4, 3, 3], [4, 3, 3, 1], [4, 3, 3, 2], [4, 3, 3, 3, 1], [4, 3, 3, 3, 2], [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1, 1], [4, 3, 3, 3, 3, 1, 1, 1, 1], [4, 3, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 3, 2, 2, 1, 1]];
const PACT = l => ({ max: l >= 17 ? 4 : l >= 11 ? 3 : l >= 2 ? 2 : 1, level: Math.min(5, Math.ceil(l / 2)) });
const PREP = {
  full: [4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 17, 18, 18, 19, 20, 21, 22],
  half: [2, 3, 4, 5, 6, 6, 7, 7, 9, 9, 10, 10, 11, 11, 12, 12, 14, 14, 15, 15],
  pact: [2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15],
  third: [0, 0, 3, 4, 4, 4, 5, 6, 6, 7, 8, 8, 9, 10, 10, 11, 11, 11, 12, 13],
};
const CANT = { full: l => l >= 10 ? 5 : l >= 4 ? 4 : 3, half: () => 0, pact: l => l >= 10 ? 4 : l >= 4 ? 3 : 2, third: l => l >= 10 ? 3 : l >= 3 ? 2 : 0 };
const SIZES = ['tiny', 'sm', 'med', 'lg', 'huge', 'grg'];
const TOOLS = { art: ['alchemist', 'brewer', 'calligrapher', 'carpenter', 'cartographer', 'cobbler', 'cook', 'glassblower', 'jeweler', 'leatherworker', 'mason', 'painter', 'potter', 'smith', 'tinker', 'weaver', 'woodcarver'], game: ['dice', 'chess', 'card', 'dragonchess', 'threeDragonAnte', 'playingcards'], music: ['bagpipes', 'drum', 'dulcimer', 'flute', 'horn', 'lute', 'lyre', 'panflute', 'shawm', 'viol'] };
const TOOLCAT = {}; for (const k in TOOLS) for (const t of TOOLS[k]) TOOLCAT[t.toLowerCase()] = k;

// ---------- small helpers
const isObj = x => x && typeof x === 'object' && !Array.isArray(x);
const arr = x => Array.isArray(x) ? x : [];
const num = (x, d = 0) => { const n = typeof x === 'number' ? x : typeof x === 'string' && x.trim() !== '' ? Number(x) : NaN; return Number.isFinite(n) ? n : d; };
const int = (x, d = 0, lo = -1e9, hi = 1e9) => Math.max(lo, Math.min(hi, Math.trunc(num(x, d))));
const str = (x, max = 200) => typeof x === 'string' ? x.slice(0, max) : typeof x === 'number' ? String(x) : '';
const own = (o, k) => o != null && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined;
const mod = s => Math.floor((s - 10) / 2);
const copy = c => structuredClone(c);
const slugify = s => String(s || '').toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const last = s => String(s).split(':').pop();
const signed = n => n < 0 ? ` - ${-n}` : ` + ${n}`;
const cap1 = s => String(s || '').charAt(0).toUpperCase() + String(s || '').slice(1);
export const uid = (p = '') => { const a = new Uint32Array(2); (globalThis.crypto?.getRandomValues ? crypto.getRandomValues(a) : a.forEach((_, i) => a[i] = Math.random() * 2 ** 32)); return p + (a[0].toString(36) + a[1].toString(36)).padStart(10, '0').slice(0, 10); };

// ---------- rules
const TYPES = ['classes', 'subclasses', 'features', 'species', 'backgrounds', 'feats', 'spells', 'items', 'creatures'];
const ONE = { classes: 'class', subclasses: 'subclass', features: 'feature', species: 'species', backgrounds: 'background', feats: 'feat', spells: 'spell', items: 'item', creatures: 'creature' };
const FILES = ['classes', 'features', 'origins', 'spells', 'items', 'misc', 'creatures'];

const opts = (...l) => l.map(([value, label, desc]) => ({ value, label, desc }));
const wizSpell = (id, level, n, title, spell) => ({ id, level, type: 'choice', title, count: n, rest: true, filter: { kind: 'spell', spellLevel: String(spell.lv), list: ['wizard'], book: true, action: spell.lv < 3 }, spell: { ability: [], prepared: 2, method: spell.uses ? 'spell' : 'atwill', uses: spell.uses || {} } });
const VIRTUAL = { // choices the source data leaves to the reader
  'spell-mastery': [wizSpell('v-one', 18, 1, 'Level 1 spell to master', { lv: 1 }), wizSpell('v-two', 18, 1, 'Level 2 spell to master', { lv: 2 })],
  'signature-spells': [wizSpell('v-sig', 20, 2, 'Signature spells', { lv: 3, uses: { max: '1', per: 'sr' } })],
  'hunters-prey': [{ id: 'v-opt', level: 3, type: 'option', title: "Hunter's Prey", count: 1, rest: true, options: opts(['colossus-slayer', 'Colossus Slayer', 'Once per turn, 1d8 extra damage to a wounded target.'], ['horde-breaker', 'Horde Breaker', 'Once per turn, one more attack against a second creature nearby.']) }],
  'defensive-tactics': [{ id: 'v-opt', level: 7, type: 'option', title: 'Defensive Tactics', count: 1, rest: true, options: opts(['escape-the-horde', 'Escape the Horde', 'Opportunity attacks against you have disadvantage.'], ['multiattack-defense', 'Multiattack Defense', 'A creature that hits you has disadvantage on its other attacks against you this turn.']) }],
  ...Object.fromEntries(['agonizing-blast', 'repelling-blast', 'eldritch-spear'].map(k => [k, [{ id: 'v-cantrip', level: 0, type: 'option', title: 'Cantrip', count: 1, pool: k }]])),
  'wild-shape': [{ id: 'v-forms', level: 2, type: 'forms', title: 'Known forms', rest: true }],
};
// Entries from the other open books (more-*.json) always come after the core ones. In memory their source code is `book`: feats and features use `src` for something else.
function addMore(R, t, list) {
  for (const e of arr(list)) if (isObj(e) && e.id && !R.index.has(e.id)) { e.book = e.book || e.src || ''; if (t === 'feats') delete e.src; R[t].push(e); R.index.set(e.id, { t: ONE[t], e }); R.more.add(e.id); }
}
export function makeRules(parts) {
  const R = { index: new Map(), misc: parts.misc || {}, brew: null, more: new Set() };
  for (const t of TYPES) { R[t] = arr(parts[t]).filter(e => isObj(e) && e.id); for (const e of R[t]) R.index.set(e.id, { t: ONE[t], e }); addMore(R, t, parts.more?.[t]); }
  // cantrip dice grow at levels 5, 11 and 17 (Eldritch Blast gets more beams instead)
  for (const s of R.spells) if (s.level === 0 && s.slug !== 'eldritch-blast') for (const a of arr(s.act)) { const p = arr(a.dmg)[0], m = p && !p.up && /^1?(d\d+)$/.exec(p.f); if (m) p.up = { per: 'cantrip', f: '1' + m[1] }; }
  for (const f of R.features) if (VIRTUAL[f.slug] && f.src !== 'species' && !arr(f.adv).some(a => String(a.id).startsWith('v-'))) f.adv = [...arr(f.adv), ...VIRTUAL[f.slug]];
  R.get = id => R.index.get(id)?.e;
  R.type = id => R.index.get(id)?.t;
  return R;
}
let RULES = null;
export async function loadRules(fetcher) {
  if (!fetcher && RULES) return RULES;
  const get = async name => {
    let r = await (fetcher || (async p => { const q = await fetch(p); if (!q.ok) throw new Error('Could not load the rules'); return q; }))(`/rules/${name}.json`);
    if (r && typeof r.json === 'function') r = await r.json();
    if (typeof r === 'string') r = JSON.parse(r);
    return r || {};
  };
  const own = fetcher ? async () => ({}) : take;   // the private rulebooks: empty for everyone but their owner
  const more = Promise.all([...['more-options', 'more-spells'].map(f => get(f).catch(() => ({}))), own('options'), own('spells')]).then(l => {   // extras: fine without them
    const o = {}; for (const d of l) for (const k in d) if (Array.isArray(d[k])) o[k] = [...(o[k] || []), ...d[k]]; return [o]; });
  const p = (async () => { const R = makeRules({ ...Object.assign({}, ...await Promise.all(FILES.map(async f => { const d = await get(f); return f === 'misc' ? { misc: d.misc || d } : d; }))), more: Object.assign({}, ...await more) }); for (const [id, cls] of arr((await more)[0].also)) { const x = R.get(id); if (x && !arr(x.classes).includes(cls)) x.classes = [...arr(x.classes), cls]; } LATE.set(R, { get, own, got: {} }); return R; })();
  if (!fetcher) { RULES = p; p.catch(() => { RULES = null; }); }
  return p;
}
const LATE = new WeakMap();
/** The two big lists load only when somebody needs them: await loadMore(R, 'items' | 'creatures'). Adds to R and answers true, or false when the file could not be read (try again later). */
export async function loadMore(R, kind) {
  R = R.root || R; const l = LATE.get(R); if (!l || !['items', 'creatures'].includes(kind)) return false;
  return l.got[kind] ||= Promise.all([l.get('more-' + kind), l.own(kind)]).then(ds => { for (const d of ds) addMore(R, kind, d[kind]); memo.delete(R); return true; }, () => { delete l.got[kind]; return false; });
}
/** Which of them this character already uses, e.g. ['items']. */
export function needsMore(c, R) {
  const at = (l, t) => l.some(id => typeof id === 'string' && !R.get(id) && id.length === 16 && id.startsWith('x' + t));
  return [...(at(arr(c?.items).map(i => i?.ref), 'i') ? ['items'] : []), ...(at([...arr(c?.extras).map(x => x?.ref), ...Object.values(isObj(c?.picks) ? c.picks : {}).flatMap(pickList), c?.now?.wild], 'c') ? ['creatures'] : [])];
}
const BREWS = new WeakMap();
export function withBrew(R, brew) {
  if (!isObj(brew) || R.brew === brew || !TYPES.some(t => arr(brew[t]).length)) return R;
  const root = R.root || R, n = TYPES.map(t => arr(brew[t]).length).join();
  const hit = BREWS.get(brew); if (hit && hit.root === R && hit.n === n) return hit;
  const X = { root: R, n, brew, misc: R.misc, extra: new Map() };
  for (const t of TYPES) {
    const add = arr(brew[t]).filter(e => isObj(e) && e.id);
    for (const e of add) X.extra.set(e.id, { t: ONE[t], e: { ...e, brew: true } });
    X[t] = add.length ? [...R[t].filter(e => !X.extra.has(e.id)), ...add.map(e => X.extra.get(e.id).e)] : R[t];
  }
  X.get = id => (X.extra.get(id) || null)?.e ?? R.get(id);
  X.type = id => X.extra.get(id)?.t ?? R.type(id);
  void root; BREWS.set(brew, X);
  return X;
}
const full = (c, R) => withBrew(R, c.brew);
const memo = new WeakMap();
function cached(R, key, fn) { let m = memo.get(R); if (!m) memo.set(R, m = new Map()); if (!m.has(key)) m.set(key, fn()); return m.get(key); }

// ---------- blank and mend
const NOW = () => ({ hp: null, temp: 0, death: { ok: 0, bad: 0 }, slots: {}, pact: 0, hd: {}, uses: {}, conditions: [], exhaustion: 0, inspiration: false, conc: null });
const DETAILS = ['alignment', 'age', 'height', 'weight', 'eyes', 'skin', 'hair', 'gender', 'faith', 'look', 'trait', 'ideal', 'bond', 'flaw', 'story', 'allies', 'notes'];
export function blank(name = '') {
  return {
    v: 1, id: uid('pc-'), name: str(name, 100), made: Date.now(), saved: 0, src: 'Dynera', species: null, background: null, classes: [],
    hpMode: 'avg', base: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, method: 'standard', bgBonus: {}, picks: {}, extraFeats: [], items: [],
    coin: { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 }, spells: { extra: [] }, now: NOW(),
    details: { ...Object.fromEntries(DETAILS.map(k => [k, ''])), xp: 0, portrait: '', backdrop: '', backdropDim: 35 }, fxOn: {}, over: {}, bonus: [],
    brew: Object.fromEntries(TYPES.map(t => [t, []])), extras: [], log: [], opts: { encumbrance: false, feats: true, multi: true, xp: false },
  };
}
const SAFE = k => k !== '__proto__' && k !== 'constructor' && k !== 'prototype';
const clean = (x, d = 0) => {   // plain JSON data only
  if (d > 14) return null;
  if (x == null || typeof x === 'boolean') return x ?? null;
  if (typeof x === 'string') return x.slice(0, 200000);
  if (typeof x === 'number') return Number.isFinite(x) ? x : 0;
  if (Array.isArray(x)) return x.slice(0, 5000).map(y => clean(y, d + 1));
  if (typeof x === 'object') { const o = {}; for (const k of Object.keys(x).slice(0, 5000)) if (SAFE(k)) o[k] = clean(x[k], d + 1); return o; }
  return null;
};
const ids = (x, max = 500) => [...new Set(arr(x).filter(s => typeof s === 'string' && s).map(s => s.slice(0, 120)))].slice(0, max);
function mendEntry(e, t) {
  if (!isObj(e)) return null;
  e.id = str(e.id, 80) || uid('hb-'); e.name = str(e.name, 200) || 'Unnamed'; e.slug = str(e.slug, 100) || slugify(e.name) || e.id; e.desc = str(e.desc, 200000);
  for (const k of ['adv', 'act', 'fx']) if (k in e) e[k] = arr(e[k]).filter(isObj);
  if (t === 'classes') { e.hd = [4, 6, 8, 10, 12].includes(num(e.hd)) ? num(e.hd) : 8; for (const k of ['saves', 'primary', 'armor', 'weapons', 'equip']) e[k] = arr(e[k]); e.adv = arr(e.adv); }
  if (t === 'species') { e.speed = isObj(e.speed) ? e.speed : { walk: 30 }; e.size = arr(typeof e.size === 'string' ? [e.size] : e.size); }
  if (t === 'spells') { e.level = int(e.level, 0, 0, 9); e.classes = arr(e.classes); }
  if (t === 'items') { e.props = arr(e.props).filter(x => typeof x === 'string'); e.kind = str(e.kind, 20) || 'gear'; for (const k of ['dmg', 'vers', 'range', 'armor']) if (k in e && !isObj(e[k])) e[k] = null; }
  return e;
}
export function mend(src) {
  let c; try { c = clean(isObj(src) ? src : {}); } catch { c = {}; }
  const b = blank(), o = { ...c };
  o.v = 1; o.id = str(c.id, 80) || b.id; o.name = str(c.name, 100); o.made = num(c.made, b.made); o.saved = num(c.saved, 0); o.src = str(c.src, 60) || 'Dynera';
  o.species = str(c.species, 80) || null; o.background = str(c.background, 80) || null;
  const seen = new Set(); let room = 20;
  o.classes = arr(c.classes).filter(k => isObj(k) && typeof k.cls === 'string' && k.cls && !seen.has(k.cls) && seen.add(k.cls)).map(k => {
    const lv = Math.min(room, int(k.level, 1, 1, 20)); room -= lv;
    return { ...k, sub: str(k.sub, 80) || null, level: lv, hp: arr(k.hp).slice(0, lv).map(h => h === 'max' || h === 'avg' ? h : num(h) > 0 ? int(h, 1, 1, 20) : 'avg') };
  }).filter(k => k.level > 0);
  o.hpMode = ['avg', 'roll', 'manual'].includes(c.hpMode) ? c.hpMode : 'avg';
  o.method = ['standard', 'points', 'roll', 'manual'].includes(c.method) ? c.method : 'manual';
  o.base = {}; for (const a of ABIL) o.base[a] = int(own(c.base, a), 10, 1, 30);
  o.bgBonus = {}; for (const a of ABIL) { const n = int(own(c.bgBonus, a), 0, 0, 3); if (n) o.bgBonus[a] = n; }
  o.picks = {}; if (isObj(c.picks)) for (const k in c.picks) { const v = c.picks[k]; if (v != null && (typeof v === 'string' || typeof v === 'object')) o.picks[k] = Array.isArray(v) ? v.filter(x => typeof x === 'string') : v; }
  o.extraFeats = arr(c.extraFeats).filter(x => typeof x === 'string').slice(0, 50);
  const us = new Set();
  o.items = arr(c.items).filter(isObj).slice(0, 1000).map(i => {
    let u = str(i.uid, 60) || uid('i-'); if (us.has(u)) u = uid('i-'); us.add(u);
    return { ...i, uid: u, ref: str(i.ref, 80) || null, custom: isObj(i.custom) ? mendEntry(i.custom, 'items') : null, qty: Math.max(0, num(i.qty, 1)), equipped: !!i.equipped, attuned: !!i.attuned, ...(i.over !== undefined ? { over: isObj(i.over) ? i.over : {} } : {}) };
  }).filter(i => i.ref || i.custom || i.name);
  for (const i of o.items) if (i.in != null && (!us.has(i.in) || i.in === i.uid)) delete i.in;
  o.coin = {}; for (const k in b.coin) o.coin[k] = Math.max(0, num(own(c.coin, k), 0));
  o.spells = { extra: arr(own(c.spells, 'extra')).filter(x => isObj(x) && typeof x.ref === 'string') };
  if (isObj(c.spells)) for (const k in c.spells) if (k !== 'extra' && isObj(c.spells[k])) o.spells[k] = { cantrips: ids(c.spells[k].cantrips), book: ids(c.spells[k].book), prepared: ids(c.spells[k].prepared) };
  const n = isObj(c.now) ? c.now : {}, w = o.now = { ...NOW(), ...n };
  w.hp = n.hp == null || !Number.isFinite(num(n.hp, NaN)) ? null : int(n.hp, 0, 0, 9999); w.temp = int(n.temp, 0, 0, 9999);
  w.death = { ok: int(own(n.death, 'ok'), 0, 0, 3), bad: int(own(n.death, 'bad'), 0, 0, 3) };
  w.slots = {}; if (isObj(n.slots)) for (let l = 1; l <= 9; l++) { const s = int(n.slots[l], 0, 0, 99); if (s) w.slots[l] = s; }
  w.pact = int(n.pact, 0, 0, 99);
  for (const k of ['hd', 'uses']) { w[k] = {}; if (isObj(n[k])) for (const q in n[k]) { const s = int(n[k][q], 0, 0, 9999); if (s) w[k][q] = s; } }
  w.conditions = ids(n.conditions, 40); w.exhaustion = int(n.exhaustion, 0, 0, 6); w.inspiration = !!n.inspiration; w.conc = str(n.conc, 80) || null;
  if (typeof n.wild !== 'string' || !n.wild) delete w.wild;
  const d = isObj(c.details) ? c.details : {}; o.details = { ...d };
  for (const k of DETAILS) o.details[k] = str(d[k], 20000);
  o.details.xp = Math.max(0, num(d.xp, 0)); o.details.portrait = /^data:image\/(webp|png|jpeg|gif);base64,/.test(d.portrait) && d.portrait.length < 200000 ? d.portrait : '';
  o.details.backdrop = typeof d.backdrop === 'string' && (/^preset:[a-z-]{2,30}$/.test(d.backdrop) || /^data:image\/(webp|jpeg);base64,[A-Za-z0-9+/=]+$/.test(d.backdrop) && d.backdrop.length <= 150000) ? d.backdrop : ''; o.details.backdropDim = Math.max(0, Math.min(80, num(d.backdropDim, 35)));
  o.fxOn = {}; if (isObj(c.fxOn)) for (const k in c.fxOn) if (c.fxOn[k] === true || typeof c.fxOn[k] === 'string' && c.fxOn[k]) o.fxOn[k] = c.fxOn[k];
  o.over = {}; if (isObj(c.over)) for (const k in c.over) if (c.over[k] != null && c.over[k] !== '' && typeof c.over[k] !== 'object') o.over[k] = c.over[k];
  o.bonus = arr(c.bonus).filter(x => isObj(x) && typeof x.key === 'string' && x.key && (typeof x.value === 'number' || typeof x.value === 'string')).slice(0, 200);
  o.brew = {}; for (const t of TYPES) o.brew[t] = arr(own(c.brew, t)).map(e => mendEntry(e, t)).filter(Boolean);
  if (isObj(c.settled)) { o.settled = {}; for (const k of Object.keys(c.settled).slice(0, 300)) if (SAFE(k)) o.settled[k] = Math.max(0, Math.min(99, num(c.settled[k]))); }
  // A hidden feat that early imports took for a real one.
  if (o.src === 'Import') { const ghost = new Set(o.brew.feats.filter(e => /(^|: )dark bargain$/i.test(e.name) && !arr(e.adv).some(a => a.type === 'grant')).map(e => e.id)); if (ghost.size) { o.extraFeats = o.extraFeats.filter(x => !ghost.has(x)); o.brew.feats = o.brew.feats.filter(e => !ghost.has(e.id)); for (const k in o.picks) if (ghost.has(o.picks[k]?.feat)) delete o.picks[k]; } }
  o.extras = arr(c.extras).filter(isObj).map(x => ({ ...x, uid: str(x.uid, 60) || uid('x-') }));
  o.log = arr(c.log).slice(-60);
  o.opts = { ...b.opts, ...(isObj(c.opts) ? c.opts : {}) }; for (const k in b.opts) o.opts[k] = !!o.opts[k];
  return o;
}
export const level = c => Math.min(20, arr(c?.classes).reduce((a, k) => a + int(k?.level, 0, 0, 20), 0));
const profOf = l => 2 + Math.floor((Math.max(1, l) - 1) / 4);

// ---------- formulas
const FN = { min: Math.min, max: Math.max, floor: Math.floor, ceil: Math.ceil, round: Math.round, abs: Math.abs };
export function calc(text) {
  if (typeof text === 'number') return Number.isFinite(text) ? text : null;
  const s = String(text ?? '').trim(); if (!s || s.length > 1000) return null;
  let i = 0, bad = false, depth = 0;
  const ws = () => { while (s[i] === ' ' || s[i] === '\t' || s[i] === '\n') i++; };
  const atom = () => {
    ws(); if (++depth > 100) { bad = true; return 0; }
    try {
      if (s[i] === '-') { i++; return -atom(); } if (s[i] === '+') { i++; return atom(); }
      const m = /^(?:(\d+(?:\.\d+)?)|(min|max|floor|ceil|round|abs)?\s*\()/.exec(s.slice(i));
      if (!m) { bad = true; return 0; } i += m[0].length;
      if (m[1]) return +m[1];
      const a = [sum()]; ws(); while (s[i] === ',') { i++; a.push(sum()); ws(); }
      if (s[i++] !== ')') bad = true;
      return m[2] ? FN[m[2]](...a) : a[0];
    } finally { depth--; }
  };
  const prod = () => { let a = atom(); ws(); while (!bad && (s[i] === '*' || s[i] === '/')) { const o = s[i++], b = atom(); a = o === '*' ? a * b : b ? a / b : 0; ws(); } return a; };
  const sum = () => { let a = prod(); ws(); while (!bad && (s[i] === '+' || s[i] === '-')) { const o = s[i++], b = prod(); a = o === '+' ? a + b : a - b; ws(); } return a; };
  const v = sum(); ws();
  return bad || i < s.length || !Number.isFinite(v) ? null : v;
}
function fill(text, look) {
  return String(text ?? '').replace(/(^|[^@])@([a-zA-Z][\w.-]*)/g, (all, pre, name) => {
    let k = name, tail = ''; const give = v => pre + (/\d/.test(pre) && /^1d\d/.test(v) ? String(v).slice(1) : v);
    for (;;) {
      const dot = /\.+$/.exec(k); if (dot) { tail = dot[0] + tail; k = k.slice(0, -dot[0].length); }
      const v = look(k); if (v != null && v !== '') return give(v + tail);
      const h = k.lastIndexOf('-'); if (h < 0) return give('0' + tail); tail = k.slice(h) + tail; k = k.slice(0, h);
    }
  });
}
function tidy(s) {
  const n = calc(s); if (n != null) return String(Math.round(n * 1000) / 1000);
  let p; s = String(s);
  do { p = s; s = s.replace(/(min|max|floor|ceil|round|abs)?\(([^()]*)\)/g, (m, f, x) => { const v = calc(m); return v == null ? m : v < 0 ? ` ${v}` : String(v); }); } while (s !== p);
  s = s.replace(/\s+/g, ' ').replace(/\+ ?-/g, '- ').replace(/- ?-/g, '+ ').replace(/^\s*\+\s*/, '').trim();
  // fold loose numbers together, keeping dice first
  const bits = s.match(/[+-]?\s*[^+-]+/g);
  if (bits && !/[*/(\[]/.test(s)) {
    let n2 = 0; const keep = [];
    for (const b of bits) { const t = b.replace(/\s/g, ''); if (/^[+-]?\d+(\.\d+)?$/.test(t)) n2 += +t; else if (t) keep.push(t); }
    if (keep.length) return keep.map((t, i) => t[0] === '-' ? (i ? ' - ' : '-') + t.slice(1) : (i ? ' + ' : '') + t.replace(/^\+/, '')).join('') + (n2 ? signed(n2) : '');
  }
  return s;
}
/** Replace @values in a formula with this character's numbers. extra = {mod, item, ...} for local values. */
export function formula(text, D, extra) {
  const look = own(D, '_look') || D?._look || (k => fromD(D, k));
  return tidy(fill(text, k => { const e = extra && own(extra, k); return e != null ? e : look(k); }));
}
function fromD(D, k) {
  const p = k.split('.'); if (k === 'prof' || k === 'attributes.prof') return D?.prof;
  if (p[0] === 'abilities') { const a = D?.abilities?.[p[1]]; return p[2] === 'mod' ? a?.mod : p[2] === 'save' ? a?.save : a?.score; }
  if (p[0] === 'scale') return D?.scale?.[p.slice(1).join('.')] ?? D?.scale?.[p[2]];
  if (k === 'details.level') return D?.level;
  if (k === 'attributes.spell.mod') return D?.casting?.[0]?.mod;
  return undefined;
}

// ---------- walking the choices: what does this character own?
const advKey = (o, a, i) => `${o}:${a.id || 'a' + i}:${num(a.level)}`;
const pickList = v => Array.isArray(v) ? v : isObj(v) ? arr(v.list) : typeof v === 'string' && v ? [v] : [];
export function traitKey(t) {
  const p = String(t).split(':');
  if (p[0] === 'tools') p[0] = 'tool';
  if (p[0] === 'languages' && p.length > 2) return `languages:${p[p.length - 1]}`;
  if (p[0] === 'tool' && p.length > 1) return `tool:${p[p.length - 1]}`;
  if (p[0] === 'weapon' && p.length > 2) return `weapon:${p[p.length - 1]}`;
  return p.join(':');
}
const isMastery = a => a.mode === 'mastery';
const clsOfSub = (R, s, k) => { const x = R.get(k.cls); return s && (s.cls === x?.slug || s.cls === x?.id); };

function walk(c, R) {
  const W = { owned: [], has: new Map(), slugs: new Map(), dec: [], traits: new Map(), expert: new Map(), mastery: new Map(), asi: [], asiFixed: [], spells: [], opt: {}, scale: {}, scaleAt: {}, size: null, taken: new Map(), classLv: {} };
  const L = level(c); W.level = L;
  const trait = (t, key, from) => { const k = traitKey(t); if (!W.traits.has(k)) W.traits.set(k, []); W.traits.get(k).push({ key, from }); };
  const slugOf = cls => R.get(cls)?.slug;
  const seen = new Map();
  let guard = 0;

  function add(ref, o) {
    if (++guard > 900) return;
    const t = R.type(ref), e = R.get(ref); if (!e) { (W.missing ||= []).push(ref); return; }
    if (t === 'spell') { grantSpell(ref, o, o.spell); return; }
    if (t === 'item') { W.grantItems ||= []; W.grantItems.push(ref); return; }
    const n = seen.get(ref) || 0; seen.set(ref, n + 1);
    if (n && t !== 'feat' && !e.repeat && !o.dup) { return; }   // same feature twice does nothing
    const own1 = { ref, e, t, type: e.src || t, from: o.from, cls: o.cls || null, sub: o.sub || null, level: o.at ?? 0, path: n ? `${ref}#${n + 1}` : ref, by: o.by };
    W.owned.push(own1); if (!W.has.has(ref)) W.has.set(ref, own1);
    if (e.slug) { if (!W.slugs.has(e.slug)) W.slugs.set(e.slug, []); W.slugs.get(e.slug).push(own1); }
    advs(e, { ...o, path: own1.path, scaleSlug: e.slug, kind: t === 'feat' ? 'feat' : 'feature', ability: o.ability });
  }
  function grantSpell(ref, o, sp) {
    sp = isObj(sp) ? sp : {};
    const u = isObj(sp.uses) ? sp.uses : sp.free ? { max: '1', per: sp.free } : null;
    W.spells.push({ ref, from: o.from, cls: o.cls || null, by: o.by, path: o.path, abil: arr(typeof sp.ability === 'string' && sp.ability ? [sp.ability] : sp.ability), uses: u && u.max ? u : null, atWill: sp.method === 'atwill' && !(u && u.max), always: sp.prepared !== 0 && sp.prepared !== false || !!(u && u.max), method: sp.method || '' });
  }
  function advs(e, o) {
    const lv = o.cls ? W.classLv[o.cls] : L;
    const list = arr(e.adv).map((a, i) => ({ a, i })).filter(({ a }) => isObj(a) && num(a.level) <= lv && (!a.only || (a.only === 'primary') === !!o.primary)).sort((x, y) => num(x.a.level) - num(y.a.level));
    const drops = [];
    for (const { a, i } of list) { const v = c.picks[advKey(o.path, a, i)]; if (isObj(v) && v.drop) drops.push({ ref: v.drop, level: num(a.level) }); }
    let askAbility = null;
    for (const { a, i } of list) {
      const key = advKey(o.path, a, i), al = num(a.level), from = o.name && o.cls && o.isClass ? `${o.name} ${Math.max(1, al)}` : o.from;
      const at = al || o.at || 0, sub = { ...o, at, from, by: key, isClass: false };
      const D0 = { key, adv: a, owner: o.path, ownerName: e.name, level: at, cls: o.cls || null, step: o.step };
      const val = c.picks[key];
      const spell = a.spell;
      if (spell && arr(spell.ability).length > 1 && (!o.cls || o.kind === 'feat')) askAbility ||= arr(spell.ability);
      switch (a.type) {
        case 'grant': for (const r of arr(a.refs)) add(typeof r === 'string' ? r : r?.ref || r?.id, { ...sub, spell, path: o.path }); break;
        case 'choice': {
          const got = pickList(val), count = int(a.count, 1, 0, 50) + (isObj(val) && val.drop ? 1 : 0);
          W.dec.push({ ...D0, type: 'choice', count, base: int(a.count, 1, 0, 50), value: got, drop: isObj(val) ? val.drop || null : null, replace: !!a.replace, spell });
          for (const r of got.slice(0, count)) {
            const di = drops.findIndex(d => d.ref === r && d.level > al); if (di >= 0) { drops.splice(di, 1); continue; }
            if (!W.taken.has(r)) W.taken.set(r, []); W.taken.get(r).push(key);
            add(r, { ...sub, spell, path: o.path, dup: true });
          }
          break;
        }
        case 'trait': {
          const mode = a.mode || 'default';
          const put = (t, k) => {
            const tk = traitKey(t);
            if (mode === 'mastery') W.mastery.set(last(t), k);
            else if (mode === 'expertise' || mode === 'upgrade' && W.traits.has(tk)) { if (!W.expert.has(tk)) W.expert.set(tk, []); W.expert.get(tk).push({ key: k, from }); }
            else trait(t, k, from);
          };
          for (const t of arr(a.fixed)) put(t, key + ':fixed');
          const picks = arr(a.pick).filter(p => isObj(p) && num(p.count) > 0 && arr(p.from).length), got = pickList(val); let off = 0;
          if (picks.length) W.dec.push({ ...D0, type: 'trait', mode, picks, count: picks.reduce((s, p) => s + int(p.count), 0), value: got });
          for (const p of picks) { for (const t of got.slice(off, off + int(p.count))) put(t, key); off += int(p.count); }
          break;
        }
        case 'asi': {
          if (o.kind === 'background') { W.bgAsi = { ...D0, points: int(a.points, 3), cap: int(a.cap, 2), locked: arr(a.locked) }; break; }
          const fixed = isObj(a.fixed) ? a.fixed : {};
          if (ABIL.some(x => num(fixed[x]))) W.asiFixed.push({ add: fixed, max: num(a.max, 20) || 20, from });
          const points = int(a.points, 0);
          if (points <= 0) break;
          const v = isObj(val) ? val : {}, top = a.feat && o.isClass ? 20 : num(a.max, 20) || 20;   // only a feat such as an epic boon can go past 20
          W.dec.push({ ...D0, type: 'asi', points, cap: int(a.cap, 2) || 2, locked: arr(a.locked), max: top, feat: !!a.feat && o.isClass, value: val ?? null, count: 1 });
          if (typeof v.feat === 'string' && (a.feat || o.isClass)) { if (!W.taken.has(v.feat)) W.taken.set(v.feat, []); W.taken.get(v.feat).push(key); add(v.feat, { from, at, step: 'level', by: key, dup: true }); }
          else if (isObj(v.asi)) W.asi.push({ add: v.asi, points, cap: int(a.cap, 2) || 2, locked: arr(a.locked), max: top, from });
          break;
        }
        case 'scale': {
          const vals = isObj(a.values) ? a.values : {}; let cur = null;
          for (const k of Object.keys(vals).map(Number).sort((x, y) => x - y)) if (k <= lv) { const v = vals[k]; cur = isObj(v) && isObj(cur) ? { ...cur, ...v } : v; }
          if (cur == null) break;
          const id = a.slug || slugify(a.title), sv = scaleStr(cur);
          const vs = isObj(cur) && cur.period ? cur.period : null;
          W.scale[`${o.scaleSlug}.${id}`] = sv ?? vs; if (!(id in W.scale) && id) W.scale[id] = sv ?? vs;
          if (vs) W.scale[`${o.scaleSlug}.${id}.period`] = vs;
          break;
        }
        case 'option': case 'forms': {
          const got = pickList(val); W.dec.push({ ...D0, type: 'choice', sub: a.type, count: int(a.count, 1), base: int(a.count, 1), value: got, slug: e.slug });
          for (const g of got) (W.opt[e.slug] ||= []).push(g);
          break;
        }
        case 'size': {
          const f = arr(a.from); const v = typeof val === 'string' ? val : arr(val)[0];
          if (f.length > 1) W.dec.push({ ...D0, type: 'size', count: 1, options0: f, value: v || null });
          W.size = v && f.includes(v) ? v : f.includes('med') ? 'med' : f[0] || W.size;
          break;
        }
        case 'subclass': {
          const k = c.classes.find(x => x.cls === o.cls); if (!k) break;
          if (!k.asked) { W.dec.push({ ...D0, key: `sub:${o.cls}`, type: 'subclass', count: 1, value: k.sub || null }); }
          break;
        }
        default:
      }
    }
    if (askAbility) W.dec.push({ key: `${o.path}:ability`, adv: null, owner: o.path, ownerName: e.name, level: o.at || 0, cls: null, step: o.step, type: 'ability', count: 1, options0: askAbility, value: typeof c.picks[`${o.path}:ability`] === 'string' ? c.picks[`${o.path}:ability`] : null, id: 'ability' });
  }

  for (const k of c.classes) W.classLv[k.cls] = int(k.level, 1, 0, 20);
  const sp = R.get(c.species), bg = R.get(c.background);
  if (sp && R.type(c.species) === 'species') { advs(sp, { path: sp.id, from: sp.name, name: sp.name, step: 'species', kind: 'species', scaleSlug: sp.slug, at: 0 }); if (!W.size) W.size = arr(sp.size).includes('med') ? 'med' : arr(sp.size)[0]; }
  if (bg && R.type(c.background) === 'background') {
    const o = { path: bg.id, from: bg.name, name: bg.name, step: 'background', kind: 'background', scaleSlug: bg.slug, at: 0 };
    advs(bg, o);
    const has = t => arr(bg.adv).some(a => a.type === 'trait' && arr(a.fixed).some(f => f.startsWith(t)));
    if (!has('skills:')) for (const s of arr(bg.skills)) trait('skills:' + last(s), bg.id + ':fixed', bg.name);
    if (!arr(bg.adv).some(a => a.type === 'trait' && (arr(a.fixed).some(f => f.startsWith('tool')) || arr(a.pick).some(p => arr(p.from).some(f => f.startsWith('tool')))))) for (const s of arr(bg.tools)) if (!/\*|choose/.test(s)) trait('tool:' + last(s), bg.id + ':fixed', bg.name);
    if (bg.feat && !W.has.has(bg.feat)) add(bg.feat, { ...o, by: bg.id });
  }
  c.classes.forEach((k, i) => {
    const e = R.get(k.cls); if (!e || R.type(k.cls) !== 'class') return;
    const primary = i === 0, o = { path: e.id, cls: e.id, name: e.name, from: e.name, primary, step: k.level > 1 ? 'level' : 'class', isClass: true, kind: 'class', scaleSlug: e.slug, at: 1 };
    o.step = 'class';
    const w0 = W.dec.length; advs(e, o);
    const hasT = (p, only) => arr(e.adv).some(a => a.type === 'trait' && (!a.only || a.only === only) && [...arr(a.fixed), ...arr(a.pick).flatMap(x => arr(x.from))].some(f => String(f).startsWith(p)));
    const w = primary ? 'primary' : 'secondary';
    if (primary && !hasT('saves:', w)) for (const s of arr(e.saves)) trait('saves:' + last(s), e.id + ':fixed', e.name);
    if (!hasT('armor:', w)) for (const s of primary ? arr(e.armor) : arr(e.multi?.armor)) trait('armor:' + last(s), e.id + ':fixed', e.name);
    if (!hasT('weapon:', w)) for (const s of primary ? arr(e.weapons) : arr(e.multi?.weapons)) trait('weapon:' + last(s), e.id + ':fixed', e.name);
    const subLv = num(e.subLevel, 3) || 3;
    if (k.level >= subLv && !W.dec.some(d => d.key === `sub:${e.id}`)) W.dec.push({ key: `sub:${e.id}`, adv: null, owner: e.id, ownerName: e.name, level: subLv, cls: e.id, step: 'class', type: 'subclass', count: 1, value: k.sub || null });
    const s = R.get(k.sub);
    if (s && R.type(k.sub) === 'subclass' && k.level >= subLv) advs(s, { ...o, path: s.id, name: s.name, from: s.name, sub: s.id, scaleSlug: s.slug, at: subLv });
    for (const d of W.dec.slice(w0)) if (d.level > 1 && d.step === 'class') d.step = 'level';
    void slugOf;
  });
  for (const f of c.extraFeats) add(f, { from: 'Extra feat', step: 'level', by: 'extraFeats', dup: true, at: 0 });
  return W;
}
function scaleStr(v) {
  if (v == null) return null; if (!isObj(v)) return v;
  if (v.faces) return `${num(v.number, 1) || 1}d${v.faces}${v.modifiers?.length ? v.modifiers.join('') : ''}`;
  if (v.value != null) return v.value; if (v.n && v.d) return `${v.n}d${v.d}`;
  return null;
}

// ---------- effects
const MODES = { 0: 'custom', 1: 'multiply', 2: 'add', 3: 'downgrade', 4: 'upgrade', 5: 'override' };
const FALL = { // used only when the data has no effect of this kind on the entry
  'dwarven-toughness': [['attributes.hp.bonuses.level', 1]], tough: [['attributes.hp.bonuses.level', 2]], alert: [['flags.initiativeAlert', 'true']],
  'jack-of-all-trades': [['flags.jackOfAllTrades', 'true']], archery: [['bonuses.rwak.attack', 2]], defense: [['attributes.ac.bonus', 1]],
  'aura-of-protection': [['bonuses.abilities.save', 'max(1, @abilities.cha.mod)']], 'fast-movement': [['attributes.movement.bonus', 10]], roving: [['attributes.movement.bonus', 10]],
  'feral-instinct': [['flags.initiativeAdv', 'true']], 'danger-sense': [['abilities.dex.save.roll.mode', 1]], 'slippery-mind': [['abilities.wis.proficient', 1], ['abilities.cha.proficient', 1]],
  'disciplined-survivor': [['flags.diamondSoul', 'true']], 'draconic-resilience': [['attributes.hp.bonuses.overall', '@classes.sorcerer.levels'], ['attributes.ac.formulas', '10 + @abilities.dex.mod + @abilities.cha.mod']],
  'improved-critical': [['flags.weaponCriticalThreshold', 19]], 'superior-critical': [['flags.weaponCriticalThreshold', 18]], 'reliable-talent': [['flags.reliableTalent', 'true']], 'powerful-build': [['flags.powerfulBuild', 'true']],
};
const sfx = (w, ...l) => l.map(([key, value, mode = 'add']) => ({ key, value, mode, off: true, when: w }));
const DMG = ['acid', 'bludgeoning', 'cold', 'fire', 'force', 'lightning', 'necrotic', 'piercing', 'poison', 'psychic', 'radiant', 'slashing', 'thunder'];
const adv = (kind, l, n = 1) => l.map(a => [`abilities.${a}.${kind}.roll.mode`, n]), res = l => l.map(t => ['traits.dr.value', t]), imm = l => l.map(t => ['traits.ci.value', t]);
const allAtk = v => ['mwak', 'rwak', 'msak'].map(k => [`bonuses.${k}.attack`, v]), WALK = '@attributes.movement.walk';
const SPELLFX = { // the lasting effects of spells, for whoever they are cast on
  guidance: Object.entries(SKILL).flatMap(([k, [n]]) => sfx(n, [`skills.${k}.bonuses.check`, '1d4'])), shillelagh: sfx('Shillelagh', ['flags.shillelagh', 'true']),
  'mage-armor': sfx('Mage Armor', ['attributes.ac.calcs', 'mage']), shield: sfx('Shield', ['attributes.ac.bonus', 5]), 'shield-of-faith': sfx('Shield of Faith', ['attributes.ac.bonus', 2]),
  bless: sfx('Bless', ['bonuses.abilities.save', '1d4'], ...allAtk('1d4')), 'divine-favor': sfx('Divine Favor', ['bonuses.mwak.damage', '1d4[radiant]'], ['bonuses.rwak.damage', '1d4[radiant]']),
  heroism: sfx('Heroism', ...imm(['frightened'])), longstrider: sfx('Longstrider', ['attributes.movement.bonus', 10]), 'comprehend-languages': sfx('Comprehend Languages', ['traits.languages.custom', 'All languages (understand only)']),
  'speak-with-animals': sfx('Speak with Animals', ['traits.languages.custom', 'Beasts']), 'protection-from-evil-and-good': sfx('Protection from Evil and Good', ['attributes.senses.special', 'Aberrations, Celestials, Elementals, Fey, Fiends and Undead have disadvantage to hit you']),
  aid: [5, 10, 15, 20, 25, 30, 35, 40].flatMap((n, i) => sfx(`Level ${i + 2} slot: +${n} hit points`, ['attributes.hp.tempmax', n])), 'alter-self': sfx('Aquatic Adaptation', ['attributes.movement.swim', WALK, 'upgrade']),
  barkskin: sfx('Barkskin', ['attributes.ac.min', 17, 'upgrade']), darkvision: sfx('Darkvision', ['attributes.senses.darkvision', 120, 'upgrade']), 'see-invisibility': sfx('See Invisibility', ['attributes.senses.special', 'Sees invisible and ethereal creatures']),
  'enhance-ability': ABIL.filter(a => a !== 'con').flatMap(a => sfx(ABIL_NAME[a], ...adv('check', [a]))), blur: sfx('Blur', ['attributes.senses.special', 'Attack rolls against you have disadvantage']),
  'enlarge-reduce': [...sfx('Enlarge', ['bonuses.mwak.damage', '1d4'], ['bonuses.rwak.damage', '1d4'], ...adv('check', ['str']), ...adv('save', ['str']), ['traits.size', '+1']), ...sfx('Reduce', ['bonuses.mwak.damage', '-1d4'], ['bonuses.rwak.damage', '-1d4'], ...adv('check', ['str'], -1), ...adv('save', ['str'], -1), ['traits.size', '-1'])],
  invisibility: sfx('Invisible', ['flags.invisible', 'true']), 'greater-invisibility': sfx('Invisible', ['flags.invisible', 'true']), 'magic-weapon': [[1, 'level 2'], [2, 'level 3 to 5'], [3, 'level 6+']].flatMap(([n, t]) => sfx(`+${n} (${t} slot)`, ['flags.weaponMagic', n])),
  'pass-without-trace': sfx('Pass without Trace', ['skills.ste.bonuses.check', 10]), 'protection-from-poison': sfx('Protection from Poison', ...res(['poison'])), 'spider-climb': sfx('Spider Climb', ['attributes.movement.climb', WALK, 'upgrade']),
  'warding-bond': sfx('Warding Bond', ['attributes.ac.bonus', 1], ['bonuses.abilities.save', 1], ...res(DMG)), 'beacon-of-hope': sfx('Beacon of Hope', ...adv('save', ['wis']), ['attributes.death.roll.mode', 1]),
  fly: sfx('Fly', ['attributes.movement.fly', 60, 'upgrade'], ['attributes.movement.hover', 'true']), 'gaseous-form': sfx('Gaseous Form', ['attributes.movement.fly', 10, 'upgrade'], ['attributes.movement.hover', 'true'], ['flags.flyOnly', 'true'], ...res(['bludgeoning', 'piercing', 'slashing']), ...imm(['prone']), ...adv('save', ['str', 'dex', 'con'])),
  haste: [...sfx('Haste', ['attributes.ac.bonus', 2], ['attributes.movement.multiplier', 2, 'multiply'], ...adv('save', ['dex'])), ...sfx('Lethargy (when it ends)', ['attributes.movement.multiplier', 0, 'override'])], 'protection-from-energy': ['acid', 'cold', 'fire', 'lightning', 'thunder'].flatMap(t => sfx(cap1(t), ...res([t]))),
  tongues: sfx('Tongues', ['traits.languages.custom', 'All spoken and signed languages']), 'aura-of-life': sfx('Aura of Life', ...res(['necrotic'])), 'fire-shield': [...sfx('Warm Shield', ...res(['cold'])), ...sfx('Chill Shield', ...res(['fire']))],
  'freedom-of-movement': sfx('Freedom of Movement', ...imm(['paralyzed', 'restrained']), ['attributes.movement.swim', WALK, 'upgrade']), stoneskin: sfx('Stoneskin', ...res(['bludgeoning', 'piercing', 'slashing'])),
  'telepathic-bond': sfx('Telepathic Bond', ['traits.languages.custom', 'Telepathy with the bonded group']), 'heroes-feast': sfx("Heroes' Feast", ...res(['poison']), ...imm(['frightened', 'poisoned'])), 'true-seeing': sfx('True Seeing', ['attributes.senses.truesight', 120, 'upgrade']),
  'wind-walk': sfx('Cloud Form', ['attributes.movement.fly', 300, 'upgrade'], ['attributes.movement.hover', 'true'], ...res(['bludgeoning', 'piercing', 'slashing']), ...imm(['prone'])), glibness: sfx('Glibness', ['flags.glibness', 'true']), 'holy-aura': sfx('Holy Aura', ...adv('save', ABIL)),
  'mind-blank': sfx('Mind Blank', ['traits.di.value', 'psychic'], ...imm(['charmed'])), foresight: sfx('Foresight', ...adv('save', ABIL), ...adv('check', ABIL), ['flags.attackAdv', 'true']),
  bane: sfx('Bane', ['bonuses.abilities.save', '-1d4'], ...allAtk('-1d4')), slow: sfx('Slow', ['attributes.ac.bonus', -2], ['attributes.movement.multiplier', .5, 'multiply'], ['abilities.dex.bonuses.save', -2]), 'bestow-curse': ABIL.flatMap(a => sfx(`Cursed ${ABIL_NAME[a]}`, ...adv('check', [a], -1), ...adv('save', [a], -1))), hex: ABIL.flatMap(a => sfx(`Hexed ${ABIL_NAME[a]}`, ...adv('check', [a], -1))),
};
const HARM = new Set(['bane', 'slow', 'bestow-curse', 'hex']);   // only useful when a foe casts them on you
/** Every spell with a lasting effect to switch on: [{ref,name,level,conc,choices,harm?}]. Works for spells other people cast on you. */
export const buffs = R => cached(R, 'buffs', () => R.spells.filter(x => SPELLFX[x.slug] || arr(x.fx).length).map(x => ({ ref: x.id, name: x.name, level: x.level, conc: !!x.conc, choices: [...fxGroups(fxOfSpell(x)).keys()], ...(HARM.has(x.slug) ? { harm: true } : {}) })));
const fxOfSpell = e => SPELLFX[e.slug] && !arr(e.fx).length ? { ...e, fx: SPELLFX[e.slug] } : e;
const SHORT = { ac: 'attributes.ac.bonus', init: 'attributes.init.bonus', initiative: 'attributes.init.bonus', hp: 'attributes.hp.bonuses.overall', 'hp.max': 'attributes.hp.bonuses.overall', 'hp.level': 'attributes.hp.bonuses.level', speed: 'attributes.movement.bonus', 'speed.walk': 'attributes.movement.bonus', save: 'bonuses.abilities.save', saves: 'bonuses.abilities.save', check: 'bonuses.abilities.check', skill: 'bonuses.abilities.skill', prof: 'attributes.prof', dc: 'bonuses.spell.dc', attune: 'attributes.attunement.max', darkvision: 'attributes.senses.darkvision' };
export function fxKey(k) {
  k = String(k || '').trim(); if (SHORT[k]) return SHORT[k];
  k = k.replace(/^system\./, '').replace(/^flags\.dnd5e\./, 'flags.');
  let m;
  if ((m = /^skills\.(\w+)$/.exec(k))) return `skills.${m[1]}.bonuses.check`;
  if ((m = /^saves\.(\w+)$/.exec(k))) return `abilities.${m[1]}.bonuses.save`;
  if ((m = /^speed\.(\w+)$/.exec(k))) return `attributes.movement.${m[1]}`;
  if (/^(str|dex|con|int|wis|cha)$/.test(k)) return `abilities.${k}.value`;
  if ((m = /^abilities\.(\w+)(\.score)?$/.exec(k))) return `abilities.${m[1]}.value`;
  if ((m = /^rolls\.(damage|attack)\.(\w+)(\.bonus)?$/.exec(k))) return `bonuses.${m[2]}.${m[1]}`;
  return k.replace('movement.speeds.', 'movement.').replace('senses.ranges.', 'senses.').replace(/^(skills\.\w+)\.roll\.bonus$/, '$1.bonuses.check').replace(/^(abilities\.\w+)\.(save|check)\.roll\.bonus$/, '$1.bonuses.$2').replace('trueseight', 'truesight').replace(/^traits\.(?!size)(\w+)$/, 'traits.$1.value').replace(/^attributes\.init\.value$/, 'attributes.init.bonus');
}
const ENCHANT = /^(system\.)?(damage\.|properties$|magicalBonus$|armor\.(magicalBonus|value)|range\.|attunement$|rarity$|price|proficient$|prepared$|strength$|description|unidentified|weight|uses|mastery$)|^activities|^(name|img)$|^token\.|^enchant/;

function itemOf(c, R, it) {
  const b = it.custom || R.get(it.ref) || null; if (!b && !it.name) return null;
  const e = { kind: 'gear', props: [], weight: 0, name: 'Unknown item', ...(b || {}), ...(isObj(it.over) ? it.over : {}) };
  if (isObj(it.over) && b) { for (const k of ['dmg', 'armor', 'range', 'vers']) if (isObj(b[k]) && isObj(it.over[k])) e[k] = { ...b[k], ...it.over[k] }; }
  if (it.name) e.name = it.name; e.props = arr(e.props);
  if (isObj(it.over) && it.over.base) { // "Flame Tongue" on a longsword: over.base = "longsword" (or an item id)
    const x = R.get(it.over.base) || R.items.find(i => i.base === it.over.base && !i.rarity && !i.magic && (i.kind === 'weapon' || i.kind === 'armor' || i.kind === 'shield'));
    if (x) { for (const k of ['sub', 'vers', 'range', 'mastery', 'weight']) if (!it.over[k]) e[k] = x[k]; e.base = x.base; e.kind = x.kind; if (!it.over.dmg && x.dmg) e.dmg = { ...x.dmg, ...(e.dmg?.bonus ? { bonus: e.dmg.bonus } : {}) }; if (!it.over.armor && x.armor) e.armor = { ...x.armor, magic: num(e.armor?.magic) }; e.props = [...new Set([...x.props, ...e.props])]; }
  }
  if (!num(e.magic) && e.kind === 'weapon' && !e.magic) { const m = arr(e.fx).filter(f => /(^|\.)magicalBonus$/.test(f.key) && !/armor/.test(f.key)); if (m.length === 1) e.magic = num(m[0].value); }
  if (e.armor && !num(e.armor.magic)) { const m = arr(e.fx).filter(f => /armor\.magicalBonus$/.test(f.key)); if (m.length === 1) e.armor = { ...e.armor, magic: num(m[0].value) }; }
  return e;
}
const BYHAND = new Set(['boots-of-speed', 'armor-of-vulnerability', 'onyx-dog-rare']);   // always-on in the data, but switched on in play
const offFx = (e, f) => f.off || BYHAND.has(e.slug) && !e.brew;
const fxGroups = e => { const g = new Map(); for (const f of arr(e?.fx)) if (isObj(f) && f.key && offFx(e, f)) { const w = f.when || ''; if (!g.has(w)) g.set(w, []); g.get(w).push(f); } return g; };
function activeFx(e, on) {
  const out = arr(e?.fx).filter(f => isObj(f) && f.key && !offFx(e, f));
  if (on) { const g = fxGroups(e); if (typeof on === 'string' && g.has(on)) out.push(...g.get(on)); else if (on === true) { const first = g.values().next().value; if (first) out.push(...first); } }
  return out;
}

// ---------- derive
export function derive(c, R0) {
  const R = full(c, R0), W = walk(c, R), L = W.level, warnings = [];
  const S = { ab: {}, prof: profOf(L) };
  const clsBySlug = {}; for (const k of c.classes) { const e = R.get(k.cls); if (e) clsBySlug[e.slug] = { k, e }; }
  const items = c.items.map(it => ({ it, e: itemOf(c, R, it) })).filter(x => x.e);
  const form = c.now.wild && R.type(c.now.wild) === 'creature' ? R.get(c.now.wild) : null, by = form ? c.now.wildBy || 'wild-shape' : null, poly = by === 'polymorph' || by === 'true-polymorph';
  const on1 = x => x.it.equipped && !form;   // gear melds into the new form
  const incap = ['incapacitated', 'paralyzed', 'petrified', 'stunned', 'unconscious'].some(x => c.now.conditions.includes(x));
  const worn = x => on1(x) && (!x.e.attune || x.it.attuned);
  const has = s => W.slugs.has(s);

  // which armour is worn
  const isArmor = e => e.armor && (e.kind === 'armor' || ['light', 'medium', 'heavy'].includes(e.armor.type)) && e.armor.type !== 'shield' && e.kind !== 'shield';
  const isShield = e => e.kind === 'shield' || e.armor?.type === 'shield';
  const armor = items.filter(x => on1(x) && isArmor(x.e)).sort((a, b) => num(b.e.armor.ac) - num(a.e.armor.ac))[0] || null;
  const shield = items.filter(x => on1(x) && isShield(x.e)).sort((a, b) => num(b.e.armor?.ac) + num(b.e.armor?.magic) - num(a.e.armor?.ac) - num(a.e.armor?.magic))[0] || null;
  const atype = armor?.e.armor.type || null;
  const COND = { defense: !!armor, 'bracers-of-defense': !armor && !shield, 'unarmored-movement': !armor && !shield, 'fast-movement': atype !== 'heavy', roving: atype !== 'heavy', rage: atype !== 'heavy', 'aura-of-protection': !incap, 'danger-sense': !incap };
  for (const l of ['arid-land', 'polar-land', 'temperate-land', 'tropical-land']) COND[l] = has('natures-ward');   // the resistance comes with Nature's Ward at 10
  const rageOn = (W.slugs.get('rage') || []).some(o => c.fxOn[o.ref]) && COND.rage;
  const LINK = { 'mindless-rage': rageOn, 'primal-knowledge': rageOn, 'aura-of-devotion': !incap, 'aura-of-courage': !incap };   // these follow another feature

  // gather effects
  const fx = new Map(), used = new Set(), toggles = [], itemFx = new Map();
  const push = (key, mode, value, src, brew) => { const k = fxKey(key); if (!fx.has(k)) fx.set(k, []); fx.get(k).push({ mode: MODES[mode] || (mode === 'subtract' ? 'subtract' : mode) || 'add', value, src, brew, raw: key }); };
  const BODY = /movement|senses|traits\.(dr|di|dv|ci|size)/;
  const applyEntry = (e, ref, id, ok = true, isItem = false, body = false) => {
    const linked = e.slug in LINK && !e.brew, on = linked ? LINK[e.slug] : c.fxOn[id] ?? c.fxOn[ref], g = fxGroups(e), real = [...g].filter(([, l]) => l.some(f => !ENCHANT.test(f.key)));
    const ench = !isItem ? [] : [...g].filter(([, l]) => l.some(f => ENCHANT.test(f.key)));
    if ((real.length || ench.length) && !linked) toggles.push({ ref, id, name: e.name, type: R.type(ref) || 'item', ...(e.conc ? { conc: true } : {}), on: on || false, choices: [...new Set([...real, ...ench].map(([w]) => w))] });
    if (!ok || COND[e.slug] === false) return;
    const act = activeFx(e, on).filter(f => !(form && body && BODY.test(f.key))), keys = new Set(act.map(f => fxKey(f.key)));
    for (const f of act) { if (ENCHANT.test(f.key)) { if (!isItem && e.brew) push('unusable:' + f.key, f.mode, f.value, e.name, true); if (isItem) { if (!itemFx.has(id)) itemFx.set(id, []); itemFx.get(id).push(f); } } else push(f.key, f.mode, f.value, e.name, !!e.brew); }
    const all = new Set([...keys, ...arr(e.fx).map(f => fxKey(f.key))]);
    if (FALL[e.slug] && !e.brew) for (const [k, v] of FALL[e.slug]) if (!all.has(k) || arr(e.fx).some(f => fxKey(f.key) === k && /\[object/.test(f.value)) || (e.slug === 'aura-of-protection' && !keys.has(k))) push(k, 'add', v, e.name);
  };
  const doneFx = new Set();
  const sp0 = R.get(c.species); if (sp0?.fx) applyEntry(sp0, sp0.id, sp0.id, true, false, true);
  for (const k of c.classes) for (const r of [k.cls, k.sub]) { const e = R.get(r); if (e?.fx) applyEntry(e, r, r); }
  const bg0 = R.get(c.background); if (bg0?.fx) applyEntry(bg0, bg0.id, bg0.id);
  for (const o of W.owned) { if (doneFx.has(o.ref)) continue; doneFx.add(o.ref); applyEntry(o.e, o.ref, o.ref, !poly || /tough/.test(o.e.slug), false, !o.cls && o.type === 'species'); }
  for (const x of items) { applyEntry(x.e.brew || !x.it.custom ? x.e : { ...x.e, brew: true }, x.it.ref || x.it.uid, x.it.uid, worn(x), true); if (x.it.ref) doneFx.add(x.it.ref); }
  const readied = new Set([...W.spells.map(g => g.ref), ...Object.values(c.spells).flatMap(s => Array.isArray(s) ? s.map(x => x.ref) : s.prepared), ...Object.keys(c.fxOn)]);
  for (const id of readied) if (!doneFx.has(id)) { let e = R.get(id); const t = R.type(id); if (!e || t !== 'spell' && !(t === 'item' && c.fxOn[id])) continue; doneFx.add(id); if (HARM.has(e.slug) && !c.fxOn[id]) continue; e = fxOfSpell(e); if (arr(e.fx).length) applyEntry(e, id, id); }
  for (const b of c.bonus) push(b.key, b.mode || 'add', b.value, b.label || 'Bonus', true);

  const look = k => {
    if (own(S.local, k) != null) return S.local[k];
    const p = k.split('.');
    switch (p[0]) {
      case 'prof': return S.prof;
      case 'abilities': { const a = S.ab[p[1]]; return !a ? undefined : p[2] === 'mod' ? a.mod : p[2] === 'save' ? (isObj(a.save) ? a.save.value : a.save) : p[2] === 'dc' ? 8 + S.prof + a.mod : a.score; }
      case 'classes': { const x = clsBySlug[p[1]]; return p[2] === 'levels' || p[2] === 'level' ? (x ? x.k.level : 0) : p[2] === 'hitDice' || p[2] === 'hd' ? (x ? 'd' + x.e.hd : undefined) : undefined; }
      case 'subclasses': { for (const k2 of c.classes) { const s = R.get(k2.sub); if (s?.slug === p[1]) return k2.level; } return 0; }
      case 'scale': {
        const j = p.slice(1).join('.'); if (j in W.scale) return W.scale[j];
        const tail = p[p.length - 1], base = p.slice(1, -1).join('.');
        if (base in W.scale) { const m = /^(\d*)d(\d+)/.exec(String(W.scale[base])); if (tail === 'number') return m ? m[1] || 1 : W.scale[base]; if (tail === 'faces') return m?.[2]; if (tail === 'die' || tail === 'denom') return m ? 'd' + m[2] : undefined; if (tail === 'value') return W.scale[base]; }
        return p.length === 3 ? W.scale[p[2]] : undefined;
      }
      case 'details': return k === 'details.level' ? L : k === 'details.tier' ? (L >= 17 ? 4 : L >= 11 ? 3 : L >= 5 ? 2 : 1) : k === 'details.xp.value' ? c.details.xp : undefined;
      case 'attributes':
        if (k === 'attributes.prof') return S.prof;
        if (p[1] === 'spell') return p[2] === 'mod' || p[2] === 'ability' ? S.spellMod ?? 0 : p[2] === 'dc' ? 8 + S.prof + (S.spellMod ?? 0) : p[2] === 'attack' ? S.prof + (S.spellMod ?? 0) : undefined;
        if (p[1] === 'movement') return S.speed?.[p[2] === 'speed' || p[2] === 'max' ? 'walk' : last(p[p.length - 1])] ?? 0;
        if (p[1] === 'hp') return p[2] === 'max' ? S.hpMax : p[2] === 'temp' ? c.now.temp : S.hpNow;
        if (p[1] === 'exhaustion') return c.now.exhaustion;
        if (p[1] === 'ac') return S.ac;
        if (p[1] === 'hd') return Math.max(0, ...c.classes.map(x => num(R.get(x.cls)?.hd))) || undefined;
        return undefined;
      case 'scaling': return 1;
      case 'mod': return S.spellMod;
      default: return undefined;
    }
  };
  const fnum = v => /\[object/.test(v) && !isObj(v) ? null : fval(v);
  const fval = v => typeof v === 'number' ? v : v === true || v === 'true' ? 1 : v === false || v === 'false' ? 0 : calc(fill(isObj(v) ? v.formula ?? v.value ?? '' : v, look));
  const list = k => { used.add(k); return fx.get(k) || []; };
  const RANK = { custom: 0, multiply: 1, add: 2, subtract: 2, downgrade: 3, upgrade: 4, override: 5 };
  const dice = {};   // non-numeric bonuses such as +1d4
  const bend = (k, base, note) => {
    const l = list(k); if (!l.length) return base;
    delete dice[k];   // a fresh list on every read: several attacks share one key
    let v = base;
    for (const f of [...l].sort((a, b) => (RANK[a.mode] ?? 2) - (RANK[b.mode] ?? 2))) {
      const n = fnum(f.value);
      if (n == null) { const t = tidy(fill(String(f.value ?? ''), look)); if (/\d*d\d+/.test(t)) (dice[k] ||= []).push(t); continue; }
      const w = v;
      if (f.mode === 'multiply') v *= n; else if (f.mode === 'subtract') v -= n; else if (f.mode === 'downgrade') v = Math.min(v, Math.max(n, base)); else if (f.mode === 'upgrade') v = Math.max(v, n); else if (f.mode === 'override') v = n; else v += n;
      if (note && v !== w) note.push(`${f.src}${f.mode === 'add' || f.mode === 'subtract' ? signed(v - w) : ' = ' + v}`);
    }
    return v;
  };
  // keys that are understood even when an override or an earlier rule means they are never read
  for (const a of ABIL) for (const q of ['proficient', 'bonuses.save', 'bonuses.check']) list(`abilities.${a}.${q}`);
  for (const k of ['attributes.prof', 'attributes.init.bonus', 'attributes.attunement.max', 'attributes.ac.flat', ...['level', 'overall'].map(q => 'attributes.hp.bonuses.' + q), 'attributes.hp.max', 'attributes.hp.tempmax', ...[1, 2, 3, 4, 5, 6, 7, 8, 9].flatMap(l => [`spells.spell${l}.max`, `spells.spell${l}.override`])]) list(k);
  const flag = k => list('flags.' + k).some(f => f.value === true || f.value === 'true' || num(f.value) > 0);
  const modeOf = k => { let n = 0; for (const f of list(k)) n += Math.sign(fnum(f.value) ?? 0); return Math.sign(n); };

  // abilities
  const scores = {}, caps = {};
  for (const a of ABIL) { scores[a] = int(c.base[a], 10); caps[a] = 20; }
  const raise = (a, n, max) => { if (!(a in scores) || !(n > 0)) return; caps[a] = Math.max(caps[a], max); const s = scores[a]; scores[a] = s >= max ? s : Math.min(max, s + n); };
  if (c.background) for (const a in c.bgBonus) raise(a, int(c.bgBonus[a], 0, 0, 3), 20);
  for (const x of [...W.asi].sort((a, b) => a.max - b.max)) { let left = x.points; for (const a in x.add) { const n = Math.min(int(x.add[a], 0, 0, x.cap), left); if (n > 0 && !x.locked.includes(a)) { raise(a, n, x.max); left -= n; } } }
  for (const x of W.asiFixed) for (const a in x.add) raise(a, int(x.add[a]), x.max);
  const abilities = {};
  const ovNum = k => { const v = c.over[k]; const n = v == null ? NaN : num(v, NaN); return Number.isFinite(n) ? n : null; };
  const calcProf = () => { S.prof = ovNum('prof') ?? bend('attributes.prof', profOf(L)); };
  calcProf();
  for (const a of ABIL) S.ab[a] = { score: scores[a], mod: mod(scores[a]) };
  for (const a of ABIL) {
    list(`abilities.${a}.max`);
    let s = Math.floor(bend(`abilities.${a}.value`, scores[a])); s = ovNum(`abilities.${a}`) ?? ovNum(`abilities.${a}.score`) ?? s;
    s = Math.max(1, Math.min(30, s)); S.ab[a] = abilities[a] = { score: s, mod: ovNum(`abilities.${a}.mod`) ?? mod(s), save: 0, saveProf: false, base: int(c.base[a], 10), natural: scores[a] };
  }
  const ownCon = abilities.con.mod;   // hit points never change with the shape
  if (form) for (const a of poly ? ABIL : ['str', 'dex', 'con']) { const v = num(form.abilities?.[a], 10); Object.assign(abilities[a], { score: v, mod: mod(v), own: abilities[a].score }); }
  // spellcasting ability, needed early for formulas
  const casters = [];
  for (const k of c.classes) {
    const e = R.get(k.cls), s = R.get(k.sub); if (!e) continue;
    const kind = e.caster && e.caster !== 'none' ? e.caster : s?.caster && s.caster !== 'none' && k.level >= num(e.subLevel, 3) ? s.caster : null;
    if (kind) casters.push({ k, e, s, kind, ability: (e.caster && e.caster !== 'none' ? e.ability : s.ability) || e.ability || 'int' });
  }
  S.spellMod = casters.length ? Math.max(...casters.map(x => abilities[x.ability]?.mod ?? 0)) : 0;

  // proficiencies
  const profs = { armor: [], weapons: [], tools: [], languages: [] }, defenses = { dr: [], di: [], dv: [], ci: [] };
  for (const [t, src] of W.traits) {
    if (form && /^(dr|di|dv|ci):/.test(t) && (poly || src.every(x => x.from === sp0?.name))) continue;
    const [a, b] = [t.slice(0, t.indexOf(':')), last(t)];
    if (a === 'armor') profs.armor.push(b); else if (a === 'weapon') profs.weapons.push(b); else if (a === 'tool') profs.tools.push(b); else if (a === 'languages') profs.languages.push(b); else if (defenses[a]) defenses[a].push(b);
  }
  for (const [k, l] of [['traits.languages.value', profs.languages], ['traits.languages.custom', profs.languages], ['traits.weaponProf.value', profs.weapons], ['traits.armorProf.value', profs.armor], ['traits.toolProf.value', profs.tools], ...['dr', 'di', 'dv', 'ci'].map(x => [`traits.${x}.value`, defenses[x]])])
    for (const f of list(k)) for (const v of String(f.value).split(/[;,]/)) { const x = last(v.trim()).replace('bludegoning', 'bludgeoning'); if (x && x[0] !== '-' && !l.includes(x)) l.push(x); }
  if (!profs.languages.includes('common') && L) profs.languages.unshift('common');

  if (form) for (const k in defenses) for (const v of arr(typeof form[k] === 'string' ? form[k].split(/[,;]\s*/) : form[k])) if (v && !defenses[k].includes(String(v).toLowerCase())) defenses[k].push(String(v).toLowerCase());

  // conditions
  const cond = new Set([...c.now.conditions, ...(flag('invisible') ? ['invisible'] : [])]), ex = c.now.exhaustion, exPen = -2 * ex;
  if (cond.has('petrified') && !defenses.dr.includes('all')) defenses.dr.push('all');
  const badArmor = [armor, shield].filter(x => x && !profs.armor.includes({ light: 'lgt', medium: 'med', heavy: 'hvy', shield: 'shl' }[isShield(x.e) ? 'shield' : x.e.armor.type]) && !(x.e.proficient === true));
  const noArmor = badArmor.some(x => !isShield(x.e));
  for (const x of badArmor) warnings.push(isShield(x.e) ? `No training with ${x.e.name}, so it gives no AC` : `No training with ${x.e.name}: disadvantage on Strength and Dexterity rolls, and no spellcasting`);

  // saves
  const allSave = bend('bonuses.abilities.save', 0), allCheck = bend('bonuses.abilities.check', 0), allSkill = bend('bonuses.abilities.skill', 0), soul = flag('diamondSoul');
  for (const a of ABIL) {
    const x = abilities[a], p = W.traits.has('saves:' + a) || soul || bend(`abilities.${a}.proficient`, 0) > 0;
    x.saveProf = p; x.save = ovNum(`saves.${a}`) ?? ovNum(`abilities.${a}.save`) ?? x.mod + (p ? S.prof : 0) + Math.floor(allSave + bend(`abilities.${a}.bonuses.save`, 0)) + exPen;
    if (form) { const f = own(form.saves, a); if (poly) { x.save = num(f, x.mod) + exPen; x.saveProf = f != null; } else if (f != null) x.save = Math.max(x.save, num(f) + exPen); }
    if (a === 'str' && has('indomitable-might')) x.min = x.score;
    let m = modeOf(`abilities.${a}.save.roll.mode`);
    if (noArmor && (a === 'str' || a === 'dex')) m--; if (cond.has('restrained') && a === 'dex') m--;
    if (m > 0) x.adv = true; if (m < 0) x.dis = true;
    if ((a === 'str' || a === 'dex') && ['paralyzed', 'petrified', 'stunned', 'unconscious'].some(z => cond.has(z))) x.fail = true;
    const cm = modeOf(`abilities.${a}.check.roll.mode`) + (noArmor && (a === 'str' || a === 'dex') ? -1 : 0) + (cond.has('poisoned') || cond.has('frightened') ? -1 : 0);
    x.check = x.mod + Math.floor(allCheck + bend(`abilities.${a}.bonuses.check`, 0)) + exPen; x.checkMode = Math.sign(cm);
  }
  // skills
  const skills = {}, jack = flag('jackOfAllTrades'), sk = isObj(R.misc.skills) ? R.misc.skills : {}, reliable = flag('reliableTalent');
  for (const s of new Set([...Object.keys(SKILL), ...Object.keys(sk)])) {
    const ability = c.over[`skills.${s}.ability`] || sk[s]?.ability || SKILL[s]?.[1] || 'int', a = abilities[ability] || abilities.int;
    let p = W.traits.has('skills:' + s) ? (W.expert.has('skills:' + s) ? 2 : 1) : jack ? .5 : 0;
    p = Math.max(p, Math.min(2, bend(`skills.${s}.value`, 0)));
    const po = ovNum(`skills.${s}.prof`); if (po != null) p = po;
    S.local = { mod: a.mod };
    const b = Math.floor(bend(`skills.${s}.bonuses.check`, 0) + allCheck + allSkill + bend(`abilities.${ability}.bonuses.check`, 0)); S.local = null;
    let m = ovNum(`skills.${s}`) ?? ovNum(`skills.${s}.mod`) ?? a.mod + Math.floor(p * S.prof) + b + exPen;
    if (form) { const f = own(form.skills, s); m = poly ? num(f, a.mod) + exPen : f != null ? Math.max(m, num(f) + exPen) : m; }
    let mo = modeOf(`skills.${s}.roll.mode`) + a.checkMode; if (s === 'ste' && armor?.e.armor.stealthDis) mo--; if (s === 'ath' && flag('remarkableAthlete')) mo++; mo = Math.sign(mo);
    const pas = Math.floor(bend(`skills.${s}.bonuses.passive`, 0));
    skills[s] = { name: sk[s]?.name || SKILL[s]?.[0] || s, mod: m, prof: p, ability, passive: ovNum(`skills.${s}.passive`) ?? 10 + m + mo * 5 + pas, ...(mo > 0 ? { adv: true } : {}), ...(mo < 0 ? { dis: true } : {}), ...(reliable && p >= 1 ? { min: 10 } : {}), ...(ability === 'cha' && flag('glibness') ? { min: 15 } : {}), ...(ability === 'str' && has('indomitable-might') ? { minTotal: a.score } : {}), ...(dice[`skills.${s}.bonuses.check`] ? { dice: dice[`skills.${s}.bonuses.check`] } : {}) };
  }
  const tools = profs.tools.map(t => ({ slug: t, name: arr(R.misc.tools).find(x => last(x.slug).toLowerCase() === t.toLowerCase())?.name || cap1(t), bonus: S.prof * (W.expert.has('tool:' + t) ? 2 : 1) }));

  // size and speed
  const size = (() => { const all = list('traits.size'), step = all.reduce((n, x) => n + (/^[+-]\d$/.test(x.value) ? +x.value : 0), 0), f = all.filter(x => !/^[+-]\d$/.test(x.value)).at(-1); const v0 = form ? { t: 'tiny', s: 'sm', m: 'med', l: 'lg', h: 'huge', g: 'grg' }[String(form.size || 'm')[0].toLowerCase()] : W.size || 'med'; if (step) return SIZES[Math.max(0, Math.min(5, SIZES.indexOf(v0) + step))]; const v = f ? { large: 'lg', medium: 'med', small: 'sm' }[f.value] || f.value : null; return c.over.size || v || v0; })();
  const base = form ? speeds(form.speed) : isObj(sp0?.speed) ? sp0.speed : { walk: 30 };
  const speed = S.speed = { walk: num(base.walk, form ? 0 : 30) };
  speed.walk = bend('attributes.movement.walk', speed.walk);
  const strNeed = num(armor?.e.armor.str); const slow = strNeed && abilities.str.score < strNeed && !(num(armor.e.over?.str) < 0) ? 10 : 0;
  if (slow) warnings.push(`${armor.e.name} needs Strength ${strNeed}: speed is 10 feet slower`);
  speed.walk += bend('attributes.movement.bonus', 0) - slow;
  for (const k of ['fly', 'swim', 'climb', 'burrow']) { const b = base[k] === true ? speed.walk : num(base[k]); const v = bend('attributes.movement.' + k, b); if (v > 0) speed[k] = v; }
  if (list('attributes.movement.hover').length || base.hover) speed.hover = true; if (flag('flyOnly')) for (const k of ['walk', 'swim', 'climb', 'burrow']) if (speed[k]) speed[k] = 0; list('attributes.movement.ignoredDifficultTerrain');
  const still = ['grappled', 'restrained', 'paralyzed', 'petrified', 'unconscious'].some(x => cond.has(x)), mult = bend('attributes.movement.multiplier', 1);
  for (const k of ['walk', 'fly', 'swim', 'climb', 'burrow']) if (speed[k] != null) speed[k] = ovNum(`speed.${k}`) ?? (k === 'walk' ? ovNum('speed') : null) ?? Math.max(0, still ? 0 : Math.floor(speed[k] * mult) - 5 * ex);

  // hit points
  const hd = [], conMod = abilities.con.mod; let max = 0, n0 = 0;
  c.classes.forEach((k, i) => {
    const e = R.get(k.cls), die = num(e?.hd, 8) || 8;
    for (let l = 0; l < k.level; l++) {
      const h = own(k.hp, l); const roll = i === 0 && l === 0 || h === 'max' ? die : typeof h === 'number' ? Math.max(1, Math.min(die, h)) : die / 2 + 1;
      max += Math.max(1, roll + ownCon); n0++;
    }
    const spent = Math.min(k.level, int(c.now.hd[k.cls], 0, 0)); hd.push({ cls: k.cls, name: e?.name || 'Class', die, total: k.level, left: k.level - spent });
  });
  if (n0) max += Math.floor(bend('attributes.hp.bonuses.level', 0) * L + bend('attributes.hp.bonuses.overall', 0) + bend('attributes.hp.max', 0) + bend('attributes.hp.tempmax', 0));
  max = ovNum('hp') ?? ovNum('hp.max') ?? Math.max(n0 ? 1 : 0, max);
  const hp = { max, now: c.now.hp == null ? max : Math.min(max, Math.max(0, c.now.hp)), temp: c.now.temp }; S.hpMax = max; S.hpNow = hp.now;

  // armour class
  const dx = abilities.dex.mod, ways = [];
  const calcs = new Set([...list('attributes.ac.calcs'), ...list('attributes.ac.calc')].map(f => String(f.value)));
  for (const o of W.slugs.get('unarmored-defense') || []) { const s = clsBySlug.monk && o.cls === clsBySlug.monk.e.id ? 'unarmoredMonk' : clsBySlug.barbarian && o.cls === clsBySlug.barbarian.e.id ? 'unarmoredBarb' : null; if (s && !arr(o.e.fx).length) calcs.add(s); }
  const formulas = [...list('attributes.ac.formulas'), ...list('attributes.ac.formula')];
  if (armor) {
    const a = armor.e.armor, mg = Math.max(num(a.magic), num(armor.e.magic), itemBonus(armor, 'armor.magicalBonus')), cap = a.type === 'heavy' ? 0 : a.dex == null ? (a.type === 'medium' ? 2 : Infinity) : num(a.dex), d = a.type === 'heavy' ? 0 : Math.min(dx, cap);
    ways.push({ v: num(a.ac, 10) + mg + d, t: [`${armor.e.name} ${num(a.ac, 10)}`, ...(mg ? [`Magic +${mg}`] : []), ...(d ? [`Dexterity${signed(d)}`] : [])], sh: true });
  } else {
    if (form) ways.push({ v: num(form.ac, 10), t: [`${form.name} ${num(form.ac, 10)}`], sh: false });
    if (!poly) ways.push({ v: 10 + dx, t: ['Base 10', `Dexterity${signed(dx)}`], sh: true });
    if (calcs.has('unarmoredBarb')) ways.push({ v: 10 + dx + conMod, t: ['Unarmored Defense 10', `Dexterity${signed(dx)}`, `Constitution${signed(conMod)}`], sh: true });
    if (calcs.has('unarmoredMonk')) ways.push({ v: 10 + dx + abilities.wis.mod, t: ['Unarmored Defense 10', `Dexterity${signed(dx)}`, `Wisdom${signed(abilities.wis.mod)}`], sh: false });
    if (calcs.has('mage')) ways.push({ v: 13 + dx, t: ['Mage Armor 13', `Dexterity${signed(dx)}`], sh: true });
    if (calcs.has('draconic')) ways.push({ v: 10 + dx + abilities.cha.mod, t: ['Draconic Resilience 10', `Dexterity${signed(dx)}`, `Charisma${signed(abilities.cha.mod)}`], sh: true });
    for (const f of formulas) { const v = fnum(f.value); if (v != null) ways.push({ v, t: [`${f.src} ${v}`], sh: true }); }
    const nat = bend('attributes.ac.flat', 0); if (nat) ways.push({ v: nat, t: [`Natural armor ${nat}`], sh: true });
  }
  const shBad = shield && badArmor.includes(shield);
  const shV = shield && !shBad ? num(shield.e.armor?.ac, 2) + Math.max(num(shield.e.armor?.magic), num(shield.e.magic), itemBonus(shield, 'armor.magicalBonus')) : 0;
  const best = ways.map(w => ({ ...w, tot: w.v + (w.sh ? shV : 0) })).sort((a, b) => b.tot - a.tot)[0];
  const parts = [...best.t]; let acv = best.tot; if (shV && best.sh) parts.push(`${shield.e.name} +${shV}`);
  acv = Math.floor(bend('attributes.ac.bonus', acv, parts)); const acMin = bend('attributes.ac.min', 0); if (acMin > acv) { acv = acMin; parts.push(`At least ${acMin}`); }
  const acO = ovNum('ac') ?? ovNum('ac.value'); const ac = { value: acO ?? acv, parts: acO != null ? [`Set by hand to ${acO}`] : parts }; S.ac = ac.value;
  function itemBonus(x, key) { let v = 0; for (const f of itemFx.get(x.it.uid) || []) if (f.key.replace(/^system\./, '') === key) v = Math.max(v, num(f.value)); return v; }

  // initiative
  const alert = flag('initiativeAlert');
  let im = modeOf('attributes.init.roll.mode') + (flag('initiativeAdv') || flag('remarkableAthlete') ? 1 : 0) + (cond.has('invisible') ? 1 : 0) + (cond.has('incapacitated') ? -1 : 0) + Math.min(0, abilities.dex.checkMode);
  const init = ovNum('init') ?? dx + (alert ? S.prof : 0) + Math.floor(bend('attributes.init.bonus', 0) + allCheck + bend('abilities.dex.bonuses.check', 0)) + exPen;

  // senses
  const senses = {}; for (const k of ['darkvision', 'blindsight', 'tremorsense', 'truesight']) { const v = bend('attributes.senses.' + k, form ? num(new RegExp(k + '\\s+(\\d+)', 'i').exec(String(form.senses || ''))?.[1]) : num(sp0?.[k] ?? sp0?.senses?.[k])); const w = ovNum(`senses.${k}`) ?? v; if (w > 0) senses[k] = w; }
  senses.darkvision ||= 0; const special = list('attributes.senses.special').map(f => String(f.value).replace(/^;/, '')); if (special.length) senses.special = special;

  // slots
  const slots = {}; let row = null;
  const reg = casters.filter(x => x.kind !== 'pact');
  const tab = l => l > 0 ? arr(arr(R.misc.slots)[l - 1]).length ? R.misc.slots[l - 1] : FULL[l - 1] : [];
  if (reg.length === 1) { const { k, kind } = reg[0]; row = tab(kind === 'full' ? k.level : kind === 'half' ? Math.ceil(k.level / 2) : k.level < 3 ? 0 : Math.ceil(k.level / 3)); }
  else if (reg.length) row = tab(Math.min(20, reg.reduce((a, { k, kind }) => a + (kind === 'full' ? k.level : kind === 'half' ? Math.ceil(k.level / 2) : Math.floor(k.level / 3)), 0)));
  const slotO = l => ovNum(`slots.${l}`) ?? ovNum(`slots.${l}.max`);
  for (let l = 1; l <= 9; l++) { const m = slotO(l) ?? Math.max(0, num(row?.[l - 1]) + bend(`spells.spell${l}.max`, 0) + bend(`spells.spell${l}.override`, 0)); if (m > 0) slots[l] = { max: m, left: Math.max(0, m - int(c.now.slots[l], 0)) }; }
  const wl = casters.filter(x => x.kind === 'pact').reduce((a, x) => a + x.k.level, 0); let pact = null;
  if (wl) { const p = arr(R.misc.pact)[wl - 1], q = PACT(wl), m = ovNum('pact') ?? ovNum('pact.max') ?? num(p?.slots, q.max); pact = { level: num(p?.level, q.level), max: m, left: Math.max(0, m - c.now.pact) }; }

  // casting
  const spDC = Math.floor(bend('bonuses.spell.dc', 0)), msA = bend('bonuses.msak.attack', 0), rsA = bend('bonuses.rsak.attack', 0), scm = k => { const v = W.scale[k]; return v == null ? null : num(v, null); };
  const casting = [];
  const statsFor = ability => { const m = abilities[ability]?.mod ?? 0; return { ability, mod: m, dc: 8 + S.prof + m + spDC, atk: S.prof + m + Math.floor(Math.max(msA, rsA)) + exPen }; };
  const freeOf = (g, D0) => { if (!g.uses) return null; const m = Math.floor(calc(fill(g.uses.max, look)) ?? 1), key = `free:${g.ref}`; void D0; return { key, max: m, per: perOf(g.uses.per, look), left: Math.max(0, m - int(c.now.uses[key], 0)) }; };
  const resources = [];
  const evo = l => has('evocation-savant') ? 2 + Math.max(0, Math.min(9, Math.ceil(l / 2)) - 2) : 0;   // free evocation spells: two at 3, one more with each new slot level
  for (const x of casters) {
    const { k, e, s, kind } = x, sl = e.caster && e.caster !== 'none' ? e.slug : s.slug, mine = c.spells[k.cls] || { cantrips: [], book: [], prepared: [] };
    const cBon = bend(`scale.${sl}.cantrips-known.value`, 0), pBon = bend(`scale.${sl}.max-prepared.value`, 0);
    const prepF = e.prepared && !/scale/.test(e.prepared) ? calc(fill(e.prepared, look)) : null;
    const cm = (scm(`${sl}.cantrips-known`) ?? (e.brew || kind === 'third' ? CANT[kind](k.level) : 0)) + cBon, pm = (scm(`${sl}.max-prepared`) ?? prepF ?? PREP[kind][k.level - 1]) + pBon;
    const st = statsFor(x.ability), book = sl === 'wizard' || !!e.book, known = new Map();
    const put = (ref, o) => { const q = known.get(ref); if (!q) known.set(ref, { ref, ...o }); else { if (o.always) { q.always = true; q.prepared = true; q.from = o.from; } if (o.prepared) q.prepared = true; if (o.free && !q.free) q.free = o.free; if (o.atWill) q.atWill = true; } };
    for (const g of W.spells) if (g.cls === k.cls) { const f = freeOf(g); if (f) resources.push(f); put(g.ref, { prepared: true, always: true, from: g.from, ...(g.atWill ? { atWill: true } : {}), ...(f ? { free: f } : {}) }); }
    const alw = new Set(known.keys()), cant = mine.cantrips.filter(r => R.get(r)), prep = mine.prepared.filter(r => R.get(r));
    for (const r of cant) put(r, { prepared: true, always: false, from: e.name });
    if (book) for (const r of mine.book) if (R.get(r)) put(r, { prepared: false, always: false, from: 'Spellbook', book: true });
    for (const r of prep) put(r, { prepared: true, always: false, from: e.name });
    const cb = { cls: k.cls, name: kind === 'third' ? s.name : e.name, ...st, dc: ovNum(`casting.${k.cls}.dc`) ?? ovNum('dc') ?? st.dc, atk: ovNum(`casting.${k.cls}.atk`) ?? ovNum('atk') ?? st.atk, cantrips: { max: cm, have: cant.filter(r => !alw.has(r)).length }, prepared: { max: pm, have: prep.filter(r => !alw.has(r)).length }, ...(book ? { book: true, bookMin: 6 + 2 * (k.level - 1) + evo(k.level), bookEvo: evo(k.level), bookHave: mine.book.length } : {}), top: topLevel(kind, k.level), list: spellList(R, x, k.level), known: [...known.values()] };
    if (cb.cantrips.have > cm) warnings.push(`${cb.name}: ${cb.cantrips.have - cm} too many cantrips`);
    if (cb.prepared.have > pm) warnings.push(`${cb.name}: ${cb.prepared.have - pm} too many prepared spells`);
    casting.push(cb);
  }
  // spells from species, feats, items and by hand
  const groups = new Map();
  const bestAb = l => l.slice().sort((a, b) => (abilities[b]?.mod ?? 0) - (abilities[a]?.mod ?? 0))[0];
  const other = (ref, from, ability, free, key) => { const g = `${from}|${ability}`; if (!groups.has(g)) groups.set(g, { from, ability, known: [], key }); if (!groups.get(g).known.some(z => z.ref === ref)) groups.get(g).known.push({ ref, prepared: true, always: true, from, ...(free ? { free } : {}) }); };
  for (const g of W.spells) if (!g.cls || !casting.some(z => z.cls === g.cls)) {
    const o = W.owned.find(z => z.path === g.path), pick = c.picks[`${g.path}:ability`], opts = g.abil.length ? g.abil : ['int', 'wis', 'cha'], sibling = W.spells.find(z => z.path === g.path && z.abil.length)?.abil;
    const f = freeOf(g); if (f) resources.push(f);
    other(g.ref, o?.e.name || g.from, ABIL.includes(pick) ? pick : bestAb(g.abil.length ? opts : sibling || opts), f, g.path);
  }
  for (const x of c.spells.extra) if (R.get(x.ref)) { const f = x.free ? { key: `free:${x.ref}`, max: 1, per: x.free, left: Math.max(0, 1 - int(c.now.uses[`free:${x.ref}`], 0)) } : null; if (f) resources.push(f); other(x.ref, x.from || 'Other', ABIL.includes(x.ability) ? x.ability : casters[0]?.ability || bestAb(['int', 'wis', 'cha']), f); }
  for (const g of groups.values()) casting.push({ cls: null, other: true, name: g.from, ...statsFor(g.ability), cantrips: { max: 0, have: 0 }, prepared: { max: 0, have: 0 }, list: [], known: g.known });

  // bonus dice on spell attacks (Bless, Bane)
  for (const x of casting) { const d = dice['bonuses.msak.attack'] || dice['bonuses.rsak.attack']; if (d) { x.atkDice = [...d]; x.atkText = `${x.atk >= 0 ? '+' : ''}${x.atk} + ${d.join(' + ')}`; } }

  // features, uses
  const usesOf = (u, key, e, peek) => {
    if (!isObj(u) || !u.max) return null;
    const mx = Math.floor(calc(fill(String(u.max), look)) ?? 0); if (!(mx > 0)) return null;
    let per = u.per, rec = u.sr || null; if (e?.slug === 'bardic-inspiration') per = W.scale['bardic-inspiration.recovery'] || (num(clsBySlug.bard?.k.level) >= 5 ? 'sr' : 'lr'); else if (per === 'charges' && !u.recover) per = 'lr'; if (Array.isArray(rec)) { const s = rec.find(z => z.period === 'sr'); if (s) rec = s.type === 'recoverAll' ? 'all' : s.formula; else rec = null; }
    const r = { max: mx, left: Math.max(0, mx - int(c.now.uses[key], 0)), per: perOf(per, look), key }; if (rec) r.recover = rec; if (u.recover && !u.sr) r.regain = u.recover; if (u.destroy) r.destroy = true;
    if (!peek) resources.push(r); return r;
  };
  const poolOf = s => { const o = W.slugs.get(last(s))?.[0]; return o ? usesOf(o.e.uses, o.path, o.e, true) : null; };
  const breath = e => { const t = e.slug === 'breath-weapon' && W.owned.find(o => /-ancestor$/.test(o.e.slug)), a = t && arr(t.e.adv).flatMap(z => arr(z.fixed)).find(z => z.startsWith('dr:')); return a ? arr(e.act).map(z => ({ ...z, dmg: arr(z.dmg).map(q => ({ ...q, types: [last(a)] })) })) : arr(e.act); };
  const COUNT = { 'relentless-rage': n => `Save DC ${10 + 5 * n}`, overchannel: n => n ? `Next use hurts: ${n + 1}d12 necrotic for each slot level` : 'First use is free' };
  const features = W.owned.map(o => {
    const e = o.e, key = o.path;
    S.local = null; const uses0 = usesOf(e.uses, key, e), tally = !e.brew && uses0 && COUNT[e.slug], uses = tally ? null : uses0, scale = {}; for (const k in W.scale) if (k.startsWith(e.slug + '.') || k.endsWith('.' + e.slug)) scale[k.split('.').slice(-1)[0]] = W.scale[k];
    return { ref: o.ref, key, slug: e.slug, name: e.name, from: o.from, type: o.type, cls: o.cls, level: o.level, desc: e.desc || '', uses, ...(tally ? { count: { key, used: uses0.max - uses0.left, text: tally(uses0.max - uses0.left) } } : {}), ...(W.opt[e.slug] ? { picked: W.opt[e.slug] } : {}), act: breath(e), kind: e.kind || e.cat, ...(Object.keys(scale).length ? { scale } : {}) };
  });

  // attacks
  const attacks = [], equipped = items.filter(x => on1(x) && (x.e.kind === 'weapon' || x.e.dmg && x.e.kind !== 'ammo' && x.e.kind !== 'consumable'));
  const monkDie = clsBySlug.monk && !armor && !shield ? W.scale['monk.die'] ?? W.scale['monk.martial-arts'] ?? null : null, crit = Math.min(20, ...list('flags.weaponCriticalThreshold').map(f => fnum(f.value) ?? 20));
  const extraAtk = has('three-extra-attacks') ? 4 : has('two-extra-attacks') ? 3 : has('extra-attack') || W.owned.some(o => /^extra attack$/i.test(o.e.name)) ? 2 : 1;
  const inv = s => has(s); const melee = equipped.filter(x => !rangedW(x.e));
  const dmgBon = (kind) => { const p = []; let n = 0; for (const f of [...list(`bonuses.${kind}.damage`)]) { if (f.src === 'Rage') continue; const m = /^\+?\s*(.*?)\s*\[(\w+)\]\s*$/.exec(String(f.value)); const t = tidy(fill(m ? m[1] : String(f.value).replace(/^\+/, ''), look)); const v = calc(t); if (m || v == null) p.push({ f: t, type: m?.[2] || '', src: f.src }); else n += f.mode === 'subtract' ? -v : v; } return { n, p }; };
  const atkBon = kind => bend(`bonuses.${kind}.attack`, 0);
  const atkMode = ab => { let m = 0; if (['blinded', 'frightened', 'poisoned', 'prone', 'restrained'].some(z => cond.has(z))) m--; if (cond.has('invisible') || flag('attackAdv')) m++; if (noArmor && (ab === 'str' || ab === 'dex')) m--; return Math.sign(m); };
  const isOn = s => (W.slugs.get(s) || []).some(o => c.fxOn[o.ref]), reckless = isOn('reckless-attack'), innate = isOn('innate-sorcery');
  const finish = a => { const h = ovNum(`attacks.${a.id}.hit`); if (h != null) a.hit = h; const d = c.over[`attacks.${a.id}.dmg`]; if (d) a.dmg = [{ f: String(d), type: a.dmg[0]?.type || '' }]; let m = atkMode(a.ability); if (reckless && a.type === 'melee' && a.ability === 'str') m = Math.sign(m + 1); if (m > 0) a.adv = true; if (m < 0) a.dis = true; if (a.hitDice) a.hitText = `${a.hit >= 0 ? '+' : ''}${a.hit} + ${a.hitDice.join(' + ')}`; attacks.push(a); return a; };
  // pact weapon, Sacred Weapon and weapon spells: which weapon do they sit on?
  const pactOwned = has('pact-of-the-blade'), isPact = x => pactOwned && !rangedW(x.e) && !!(x.e.pact || c.fxOn['pact:' + x.it.uid] || c.fxOn[x.it.uid] === true && !fxGroups(x.e).size);
  if (pactOwned) for (const x of melee) toggles.push({ ref: W.slugs.get('pact-of-the-blade')[0].ref, id: 'pact:' + x.it.uid, name: `Pact weapon: ${x.e.name}`, type: 'feature', on: isPact(x), choices: [''] });
  const sacred = W.slugs.get('sacred-weapon')?.[0]; if (sacred) toggles.push({ ref: sacred.ref, id: sacred.ref, name: 'Sacred Weapon', type: 'feature', on: !!c.fxOn[sacred.ref], choices: [''] });
  const plus = Math.max(0, ...list('flags.weaponMagic').map(f => num(f.value))), shil = flag('shillelagh'), plusOn = plus ? equipped.find(x => !num(x.e.magic) && x.e.dmg)?.it.uid : null, sacredOn = sacred && c.fxOn[sacred.ref] ? melee.find(x => x.e.dmg)?.it.uid : null;
  const tier = L >= 17 ? 3 : L >= 11 ? 2 : L >= 5 ? 1 : 0, strike = casting.find(z => z.known.some(q => R.get(q.ref)?.slug === 'true-strike'));
  const thirst = has('devouring-blade') ? 3 : has('thirsting-blade') ? 2 : 1;
  for (const x of equipped) {
    if (x.e.slug === 'unarmed-strike') continue;
    if (!x.e.dmg && !x.e.brew && x.e.sub !== 'natural') { warnings.push(`Choose what kind of weapon ${x.e.name} is`); continue; }
    const e = x.e, w = e, id = x.it.uid, props = e.props, P = p => props.includes(p), ranged = rangedW(e), sub = String(e.sub || ''), simple = /^sim/.test(sub), martial = /^mar/.test(sub);
    const iFx = itemFx.get(id) || [], magicOk = !e.attune || x.it.attuned;
    const pact1 = isPact(x), shilW = shil && /^(club|quarterstaff)$/.test(last(e.base || e.slug || '')), shilAb = shilW ? bestAb(casters.length ? casters.map(z => z.ability) : ['wis']) : null;
    const monkW = monkDie && !ranged && (simple || martial && P('lgt') || e.slug === 'unarmed-strike');
    let ability = ABIL.includes(e.ability) ? e.ability : null;
    if (!ability) { const o = ranged ? ['dex'] : ['str']; if (P('fin') || monkW) o.push(ranged ? 'str' : 'dex'); if (pact1) o.push('cha'); if (shilW) o.push(shilAb); ability = bestAb(o); }
    const am = abilities[ability].mod, base1 = last(e.base || ''), isBase = z => { const q = z.toLowerCase(); return q === base1.toLowerCase() && !!base1 || q === String(e.slug || '').replace(/-/g, ''); };
    const prof = e.proficient === true || e.proficient === 1 || e.sub === 'natural' || !simple && !martial || simple && profs.weapons.includes('sim') || martial && profs.weapons.includes('mar') || profs.weapons.some(isBase) || pact1;
    if (!prof) warnings.push(`Not proficient with ${e.name}`);
    const mg = Math.max(magicOk ? Math.max(num(e.magic), itemBonus(x, 'magicalBonus')) : 0, plusOn === id ? plus : 0), kind = ranged ? 'rwak' : 'mwak', db = dmgBon(kind), notes = [];
    if (kind === 'mwak' && ability === 'str' && rageOn) db.n += num(W.scale['barbarian.rage-damage'], 0) || 2;
    const twoH = P('two'), otherMelee = melee.filter(z => z !== x).length, off = equipped.some(z => z !== x && z.e.props.includes('lgt')) && P('lgt');
    let stat = am; if (has('dueling') && !ranged && !twoH && !otherMelee) db.n += 2; if (has('thrown-weapon-fighting') && P('thr') && ranged) db.n += 2;
    const types = isObj(e.dmg) ? e.dmg.type || arr(e.dmg.types)[0] || '' : '';
    const dieOf = (n, d) => { let dn = num(n), dd = num(d); if (monkW) { const m = /d(\d+)/.exec(String(monkDie)); if (m && num(m[1]) > dn * dd) { dn = 1; dd = num(m[1]); } } return dd ? `${dn || 1}d${dd}` : ''; };
    const build = (n, d, b, great) => { const die = shilW ? ['1d8', '1d10', '1d12', '2d6'][tier] : e.dmg?.f || dieOf(n, d); const gw = great && has('great-weapon-fighting') && /d/.test(die) && !ranged ? die + 'min3' : die; const bt = tidy(fill(String(e.dmg?.bonus || 0), look)), extra = calc(bt) ?? 0; const t = b + mg + db.n + extra; return [{ f: (gw || '') + (gw ? (t ? signed(t) : '') : String(Math.max(0, t))), type: types, ...(arr(e.dmg?.types).length > 1 ? { types: e.dmg.types } : {}) }, ...db.p, ...(calc(bt) == null ? [{ f: bt, type: types }] : []), ...ownParts]; };
    const ownParts = []; for (const f of iFx) { const k = f.key.replace(/^system\./, ''); if (k === 'damage.parts') { const [ff, ty] = String(isObj(f.value) ? `${f.value.number}d${f.value.denomination},${arr(f.value.types)[0] || ''}` : f.value).split(','); if (ff && ff !== '0') ownParts.push({ f: tidy(fill(ff, look)), type: ty || '' }); } if (k === 'damage.base.bonus') ownParts.push({ f: tidy(fill(String(f.value), look)), type: types }); }
    if (magicOk) for (const p of arr(e.extraDmg)) if (isObj(p) && p.f) ownParts.push({ f: tidy(fill(p.f, look)), type: p.type || '' });
    const mKnown = e.mastery && (W.mastery.has(base1) || W.mastery.has(e.slug) || [...W.mastery.keys()].some(isBase));
    if (P('hvy') && abilities[ranged ? 'dex' : 'str'].score < 13) notes.push(`Heavy: disadvantage, needs ${ranged ? 'Dexterity' : 'Strength'} 13`);
    if (twoH && shield) notes.push('Needs two hands, but a shield is equipped');
    if (P('lod') && extraAtk > 1) notes.push('Loading: one shot per action');
    if (!magicOk) notes.push('Not attuned');
    const r = isObj(e.range) ? e.range : {}, near = num(r.near), reach = num(r.reach) || (P('rch') ? 10 : 5);
    const sac = sacredOn === id ? Math.max(1, abilities.cha.mod) : 0; if (sac) notes.push('Sacred Weapon: normal or radiant damage'); if (pact1) notes.push('Pact weapon: normal, necrotic, psychic or radiant damage'); if (shilW) notes.push('Shillelagh: normal or force damage');
    const hit = am + (prof ? S.prof : 0) + mg + sac + Math.floor(atkBon(kind)) + exPen;
    const hd1 = dice[`bonuses.${kind}.attack`];
    const range = ranged ? `${near || 20}${r.far ? '/' + r.far : ''} ft` : P('thr') && near ? `${reach} ft, thrown ${near}${r.far ? '/' + r.far : ''} ft` : `${reach} ft`;
    const a = { id, item: id, ref: x.it.ref, name: e.name, hit, ability, prof, dmg: build(e.dmg?.n, e.dmg?.d, stat, twoH), range, props, mastery: e.mastery || null, masteryOn: !!mKnown, notes, crit, magic: mg, count: Math.max(extraAtk, pact1 ? thirst : 1), ...(pact1 ? { pact: true } : {}), weapon: true, ...(hd1 ? { hitDice: hd1 } : {}), type: ranged ? 'ranged' : 'melee' };
    if (P('ver') && isObj(e.vers) && e.vers.d) { a.vers = build(e.vers.n || 1, e.vers.d, stat, true); a.hands2 = !shield && !otherMelee; }
    finish(a);
    if (strike && prof && !attacks.some(z => z.strike)) { const st = strike, d0 = abilities[st.ability].mod - am; const b = build(e.dmg?.n, e.dmg?.d, stat + d0, twoH); if (tier) b.push({ f: `${tier}d6`, type: 'radiant' }); finish({ ...a, id: 'strike:' + id, strike: true, name: `True Strike (${e.name})`, ability: st.ability, hit: a.hit + d0, dmg: b, vers: undefined, count: 1, notes: ['Magic action: one attack, normal or radiant damage', ...notes] }); }
    if (off) finish({ ...a, id: id + ':off', name: `${e.name} (extra attack)`, dmg: build(e.dmg?.n, e.dmg?.d, has('two-weapon-fighting') ? stat : Math.min(0, stat), false), vers: undefined, offhand: true, count: 1, notes: [e.mastery === 'nick' && mKnown ? 'Nick: part of the Attack action' : 'Bonus action, after attacking with another Light weapon', ...notes] });
  }
  if (form) { // the creature's own attacks
    let n = 0;
    for (const [when, l] of [['', form.actions], ['Bonus action', form.bonus], ['Reaction', form.reactions]]) for (const q of arr(l)) for (const act of arr(q.act)) {
      if (act.type !== 'attack') continue; const parts0 = scaled({ dmg: act.dmg }, { level: L, _look: look }, { base: 1 }), sm = abilities.str.mod, dm = abilities.dex.mod, m1 = /([+-]) ?(\d+)$/.exec(parts0[0]?.f || ''), fb = m1 ? +(m1[1] + m1[2]) : 0;
      const ranged = act.kind === 'ranged', ability = ABIL.includes(act.ability) ? act.ability : ranged || fb === dm && fb !== sm ? 'dex' : 'str';
      if (rageOn && ability === 'str' && !ranged && parts0[0]) parts0[0] = { ...parts0[0], f: tidy(`${parts0[0].f} + ${num(W.scale['barbarian.rage-damage'], 2)}`) };
      const rg = /(?:reach|range) ([\d/]+ ft)/i.exec(String(q.desc || '').replace(/<[^>]+>/g, '')), hdF = dice[`bonuses.${ranged ? 'rwak' : 'mwak'}.attack`];
      finish({ id: `form:${n++}`, form: true, name: q.name, hit: num(act.hit, S.prof + abilities[ability].mod) + Math.floor(atkBon(ranged ? 'rwak' : 'mwak')) + exPen, ability, prof: true, dmg: parts0, range: rg ? rg[1] : '5 ft', props: [], mastery: null, masteryOn: false, notes: when ? [when] : [], crit: poly ? 20 : crit, magic: 0, count: 1, ...(hdF ? { hitDice: hdF } : {}), type: ranged ? 'ranged' : 'melee' });
    }
    const multi = arr(form.actions).find(q => /^multiattack/i.test(q.name)); if (multi) for (const a of attacks) if (a.form && !a.notes.length) a.notes.push(String(multi.desc || '').replace(/<[^>]+>/g, ' ').trim());
  }
  { // unarmed strike
    const ability = monkDie || clsBySlug.monk && !armor && !shield ? bestAb(['str', 'dex']) : 'str', am = abilities[ability].mod, b = dmgBon('mwak'); let n = am + b.n; if (ability === 'str' && rageOn) n += num(W.scale['barbarian.rage-damage'], 2);
    const die0 = monkDie ? (/^\d/.test(monkDie) ? monkDie : '1' + monkDie) : has('unarmed-fighting') ? (equipped.length || shield ? '1d6' : '1d8') : '';
    const nat = W.owned.map(o => o.e.nat).find(isObj), faces = t => num(/d(\d+)/.exec(t || '')?.[1]), die = nat && faces(nat.die) > faces(die0) ? nat.die : die0;   // claws, horns and the like
    const dt = { f: die ? die + (n ? signed(n) : '') : String(Math.max(0, 1 + n)), type: nat?.type || 'bludgeoning' };
    const hdU = dice['bonuses.mwak.attack'];
    finish({ id: 'unarmed', name: nat ? `Unarmed strike (${nat.name})` : 'Unarmed strike', hit: am + S.prof + Math.floor(atkBon('mwak')) + exPen, ability, prof: true, dmg: [dt, ...b.p], range: '5 ft', count: extraAtk, props: [], mastery: null, masteryOn: false, notes: [`Or grapple or shove: Strength or Dexterity save, DC ${8 + S.prof + Math.max(abilities.str.mod, monkDie ? abilities.dex.mod : -9)}`], crit, magic: 0, ...(hdU ? { hitDice: hdU } : {}), type: 'melee' });
  }
  // cantrips that attack or deal damage
  const shapeCast = !form || by === 'shapechange' || by === 'wild-shape' && has('beast-spells'), canCast = !noArmor && shapeCast;
  const zap = new Set((W.opt['agonizing-blast'] || (has('agonizing-blast') ? [R.spells.find(z => z.slug === 'eldritch-blast')?.id] : [])).filter(Boolean)), far = new Set(W.opt['eldritch-spear'] || []), shove = new Set(W.opt['repelling-blast'] || []), wlv = num(clsBySlug.warlock?.k.level);
  if (shapeCast) for (const cs of casting) for (const q of cs.known) {
    const s = R.get(q.ref); if (!s || s.level !== 0 || attacks.some(a => a.ref === q.ref && a.spell)) continue;
    const act = arr(s.act).find(a => a.type === 'attack' || a.type === 'save' && arr(a.dmg).length); if (!act) continue;
    let add = 0; if (zap.has(q.ref) && R.get(cs.cls)?.slug === 'warlock') add = abilities.cha.mod; if (cs.cls && has('potent-spellcasting') && ['cleric', 'druid'].includes(R.get(cs.cls)?.slug)) add = abilities.wis.mod;
    const D1 = { level: L, _look: k => k === 'scaling' ? 1 : look(k) }, dm = scaled(act, D1, { base: 0, mod: cs.mod }).map((p, i) => i || !add ? p : { ...p, f: tidy(`${p.f} + ${add}`) });
    attacks.push({ id: 'spell:' + q.ref, spell: true, ref: q.ref, name: s.name, ...(act.type === 'attack' ? { hit: cs.atk, ...(dice['bonuses.msak.attack'] ? { hitDice: [...dice['bonuses.msak.attack']], hitText: `${cs.atk >= 0 ? '+' : ''}${cs.atk} + ${dice['bonuses.msak.attack'].join(' + ')}` } : {}) } : { save: { ability: arr(act.dc?.ability), dc: cs.dc } }), ability: cs.ability, prof: true, dmg: dm, range: far.has(q.ref) && /^(\d+) feet/.test(s.range) ? `${parseInt(s.range) + 30 * wlv} feet` : has('improved-elemental-fury') && has('potent-spellcasting') && R.get(cs.cls)?.slug === 'druid' && parseInt(s.range) >= 10 ? `${parseInt(s.range) + 300} feet` : s.range || '', props: [], mastery: null, count: s.slug === 'eldritch-blast' ? tier + 1 : 1, notes: [...(s.slug === 'eldritch-blast' && tier ? [`${tier + 1} beams, one roll each`] : []), ...(shove.has(q.ref) ? ['Repelling Blast: push a Large or smaller target 10 feet'] : []), ...(has('potent-cantrip') && R.get(cs.cls)?.slug === 'wizard' ? ['Half damage on a miss or a successful save'] : [])], crit: 20, magic: 0, type: 'spell', ...(innate && act.type === 'attack' && R.get(cs.cls)?.slug === 'sorcerer' ? { adv: true } : {}) });
  }

  // extra damage you can add to a hit
  const once = 'Once per turn', keyOf = s1 => W.slugs.get(s1)?.[0]?.path, pw = s1 => { let o = null, k = null; for (const cs of casting) for (const q of cs.known) if (q.prepared && R.get(q.ref)?.slug === s1 && !o) { o = q; k = cs; } return o ? { ...o, cs: k } : null; };
  const wt = a => a.dmg[0]?.type || '', markDie = has('foe-slayer') ? '1d10' : '1d6', concSlug = R.get(c.now.conc)?.slug;
  const slotsNow = Object.keys(slots).map(Number), byLevel = (min, n, d, up = 1) => Object.fromEntries(slotsNow.filter(l => l >= min).map(l => [l, `${n + (l - min) * up}d${d}`]));
  const smites = [['divine-smite', 'Divine Smite', 1, 2, 8, 'radiant', 'melee'], ['searing-smite', 'Searing Smite', 1, 1, 6, 'fire', 'weapon'], ['shining-smite', 'Shining Smite', 2, 2, 6, 'radiant', 'weapon']];
  const usesLeft = s1 => { const u = resources.find(z => z.key === keyOf(s1)); return u?.left || 0; };
  const ridersFor = a => {
    const l = [], isW = !!a.weapon, un = a.id === 'unarmed', mel = a.type === 'melee', str1 = a.ability === 'str', add = (id, name, f, type, when, o = {}) => l.push({ id, name, dmg: f ? [{ f, type: arr(type)[0] ?? type, ...(Array.isArray(type) && type.length > 1 ? { types: type } : {}) }] : [], when, auto: false, ...o });
    if (!poly) {
      if (isW && has('sneak-attack') && (a.props.includes('fin') || a.type === 'ranged')) add('sneak-attack', 'Sneak Attack', String(W.scale['rogue.sneak-attack'] || '1d6'), wt(a), 'With advantage, or an ally next to the target', { once: true });
      if (rageOn && str1 && !a.spell && mel && (isW || un || a.form)) { if (has('frenzy')) add('frenzy', 'Frenzy', `${num(W.scale['barbarian.rage-damage'], 2)}d6`, wt(a), 'First hit of your turn while raging and reckless', { once: true, auto: reckless }); }
      if (has('brutal-strike') && str1 && !a.spell && (isW || un || a.form)) add('brutal-strike', 'Brutal Strike', String(W.scale['brutal-strike.damage'] || '1d10'), wt(a), 'Reckless Attack, giving up advantage on this roll', { once: true, ...(reckless ? {} : { needs: 'Reckless Attack' }) });
      if (isW && has('divine-strike')) add('divine-strike', 'Divine Strike', has('improved-blessed-strikes') ? '2d8' : '1d8', ['radiant', 'necrotic'], once, { once: true, auto: true });
      if ((isW || a.form) && has('primal-strike')) add('primal-strike', 'Primal Strike', has('improved-elemental-fury') ? '2d8' : '1d8', ['cold', 'fire', 'lightning', 'thunder'], once, { once: true, auto: true });
      if (isW && has('hunters-prey') && arr(W.opt['hunters-prey'])[0] !== 'horde-breaker') add('colossus-slayer', 'Colossus Slayer', '1d8', wt(a), 'Target is already wounded, once per turn', { once: true });
      if (a.pact) {
        if (has('lifedrinker')) add('lifedrinker', 'Lifedrinker', '1d6', ['necrotic', 'psychic', 'radiant'], `${once}. You may also spend a Hit Die to heal`, { once: true, auto: true });
        if (has('eldritch-smite') && pact) add('eldritch-smite', 'Eldritch Smite', `${1 + pact.level}d8`, 'force', `${once}, and may knock a Huge or smaller target prone`, { once: true, cost: { kind: 'pact' }, left: pact.left });
      }
      if (isW && !a.strike && has('savage-attacker')) add('savage-attacker', 'Savage Attacker', '', '', `${once}: roll the weapon's dice twice and keep either`, { once: true, reroll: 'weapon' });
      if (!a.save) for (const [s1, n1, f, t] of [['fires-burn', "Fire's Burn", '1d10', 'fire'], ['frosts-chill', "Frost's Chill", '1d6', 'cold']]) if (has(s1)) add(s1, n1, f, t, s1 === 'frosts-chill' ? 'On a hit, and the target is 10 feet slower' : 'On a hit', { cost: { kind: 'use', key: keyOf(s1), n: 1 }, left: usesLeft(s1) });
      if ((un || isW && monkDie && !rangedW(items.find(z => z.it.uid === a.item)?.e || {})) && has('stunning-strike')) add('stunning-strike', 'Stunning Strike', '', '', once, { once: true, save: { ability: ['con'], dc: 8 + S.prof + abilities.wis.mod }, cost: { kind: 'use', key: keyOf('monks-focus'), n: 1 }, left: usesLeft('monks-focus') });
      for (const o of W.owned) if (isObj(o.e.rider) && o.e.rider.f) { const q = o.e.rider, w = q.on || 'weapon'; if (w === 'any' || w === 'weapon' && isW || w === a.type) add(o.e.slug || o.ref, o.e.name, tidy(fill(q.f, look)), q.type || wt(a), q.when || (q.once ? once : 'On a hit'), { auto: !!q.auto, ...(q.once ? { once: true } : {}), ...(q.uses && o.e.uses ? { cost: { kind: 'use', key: o.path, n: 1 }, left: resources.find(z => z.key === o.path)?.left || 0 } : {}) }); }
    }
    if (!shapeCast) return l;
    if ((isW || un) && !a.spell) for (const [s1, n1, min, n, d, t, on] of smites) { const q = pw(s1); if (!q || on === 'melee' && !mel || un && s1 !== 'divine-smite') continue; const lv = byLevel(min, n, d); if (!Object.keys(lv).length && !q.free && !pact) continue; if (pact && pact.level >= min && !Object.keys(lv).length) lv[pact.level] = `${n + pact.level - min}d${d}`; add(s1, n1, `${n}d${d}`, t, 'Bonus action right after the hit', { levels: lv, cost: { kind: 'slot', min, ...(q.free ? { free: q.free.key } : {}) }, ...(q.free ? { freeLeft: q.free.left } : {}), ...(s1 === 'divine-smite' ? { extra: { f: '1d8', type: 'radiant', when: 'Fiend or Undead' } } : {}) }); }
    if (!a.save) { if (concSlug === 'hunters-mark' || pw('hunters-mark')) add('hunters-mark', "Hunter's Mark", markDie, 'force', 'Target is marked', { auto: concSlug === 'hunters-mark', ...(has('precise-hunter') ? { adv: true } : {}) }); if (concSlug === 'hex' || pw('hex')) add('hex', 'Hex', '1d6', 'necrotic', 'Target is hexed', { auto: concSlug === 'hex' }); }
    if (a.spell) l.push(...spellRiders({ _riders: riderBase }, R, a.ref, casting.find(z => z.known.some(q => q.ref === a.ref))?.cls).filter(z => z.id !== 'agonizing-blast' && z.id !== 'potent-spellcasting'));
    return l;
  };
  const affinity = W.owned.map(o => /^elemental-affinity-(\w+)$/.exec(o.e.slug || '')?.[1]).find(Boolean);
  const riderBase = { affinity, cha: abilities.cha.mod, int: abilities.int.mod, wis: abilities.wis.mod, zap, evoke: has('empowered-evocation'), potent: has('potent-spellcasting'), life: has('disciple-of-life'), cls: casting.filter(z => z.cls).map(z => ({ slug: R.get(z.cls)?.slug, cls: z.cls, refs: new Set(z.known.map(q => q.ref)) })) };
  for (const a of attacks) a.riders = ridersFor(a);

  // actions
  const actions = { action: [], bonus: [], reaction: [], other: [] };
  const addAct = (e, a, x) => { const b = actions[a.time] ? a.time : a.time ? 'other' : null; if (!b) return; const nm = a.name && a.name !== e.name && !/^(activate|use|heal|cast)$/i.test(a.name) ? `${e.name}: ${a.name}` : e.name; if (actions[b].some(z => z.ref === x.ref && z.name === nm)) return; actions[b].push({ ref: x.ref, key: x.key, name: nm, from: x.from, time: a.time, act: a, uses: a.useOf ? poolOf(a.useOf) : a.use ? x.uses : null, ...(a.use ? { cost: a.use } : {}), ...(x.item ? { item: x.item } : {}) }); };
  for (const f of features) for (const a of f.act) if (isObj(a)) addAct(f, a, f);
  for (const x of items) {
    const key = x.it.uid, u = usesOf(x.e.uses, key, x.e); if (x.e.attune && !x.it.attuned) continue; if (form || !x.it.equipped && x.e.kind !== 'consumable') continue;
    for (const a of arr(x.e.act)) if (isObj(a) && !(a.type === 'attack' && x.e.kind === 'weapon')) addAct(x.e, x.e.uses || x.e.kind !== 'consumable' ? a : { ...a, use: a.use || 1 }, { ref: x.it.ref || key, key, from: 'Item', uses: u || (x.e.kind === 'consumable' ? { max: x.it.qty, left: x.it.qty, per: 'qty', key } : null), item: key });
  }

  if (form) for (const [w, l] of [['action', form.actions], ['bonus', form.bonus], ['reaction', form.reactions], ['other', form.traits]]) for (const q of arr(l)) if (!arr(q.act).some(z => z.type === 'attack')) actions[w].push({ ref: form.id, key: `form:${w}:${q.name}`, name: q.name, from: form.name, time: w, act: arr(q.act)[0] || { type: 'utility', time: w }, uses: null, desc: q.desc || '', form: true });

  // weight and attunement
  const byUid = new Map(items.map(x => [x.it.uid, x])), magicBag = /bag-of-holding|haversack|portable-hole/;
  let now = 0; for (const x of items) { let u = x.it.in, free = false, g = 0; while (u && g++ < 20) { const p = byUid.get(u); if (!p) break; if (magicBag.test(p.e.slug || '')) free = true; u = p.it.in; } if (!free) now += num(x.e.weight) * x.it.qty; }
  now += Object.values(c.coin).reduce((a, b) => a + num(b), 0) / 50;
  let si = SIZES.indexOf(size); if (si < 0) si = 2; if (flag('powerfulBuild')) si++;
  const carry = abilities.str.score * 15 * [.5, 1, 1, 2, 4, 8, 16][si] * (flag('strongBack') ? 4 / 3 : 1), weight = { now: Math.round(now * 100) / 100, max: ovNum('weight') ?? carry };
  if (weight.now > weight.max) { warnings.push('Carrying too much'); if (c.opts.encumbrance) for (const k of ['walk', 'fly', 'swim', 'climb', 'burrow']) if (speed[k] > 5) speed[k] = 5; }
  const attuned = items.filter(x => x.it.attuned && x.e.attune !== false).length, attune = { now: attuned, max: ovNum('attune') ?? bend('attributes.attunement.max', 3) };
  if (attuned > attune.max) warnings.push(`Attuned to ${attuned} items, the limit is ${attune.max}`);

  for (const x of items) if (x.it.equipped && x.e.needsBase === 'armor' && !x.e.armor) warnings.push(`Choose what kind of armor ${x.e.name} is`);

  // multiclass prerequisites
  if (c.classes.length > 1) for (const k of c.classes) { const e = R.get(k.cls), why = e && multiWhy(e, a => scores[a]); if (why) warnings.push(`Multiclassing as ${e.name} needs ${why}`); }
  for (const k of c.classes) if (!R.get(k.cls)) warnings.push('A class this character uses is missing');
  if (W.missing?.length) warnings.push(`${W.missing.length} picked ${W.missing.length === 1 ? 'entry is' : 'entries are'} missing from the rules`);
  if (ex >= 6) warnings.push('Exhaustion 6 means death');

  // concentration, death saves, creature form
  list('attributes.concentration.limit'); const conBon = Math.floor(bend('attributes.concentration.bonuses.save', 0)), cMode = Math.sign(modeOf('attributes.concentration.roll.mode') + (abilities.con.adv ? 1 : 0) - (abilities.con.dis ? 1 : 0));
  const conc = { spell: c.now.conc, save: abilities.con.save + conBon, ...(cMode > 0 ? { adv: true } : cMode < 0 ? { dis: true } : {}) };
  const dMode = modeOf('attributes.death.roll.mode'), death = { ...c.now.death, critOn: has('survivor') ? 18 : 20, mod: Math.floor(allSave + bend('attributes.death.bonuses.save', 0)) + exPen, ...(dMode > 0 ? { adv: true } : {}), dead: c.now.death.bad >= 3 || ex >= 6, stable: hp.now === 0 && c.now.death.ok >= 3 };
  const wild = form;
  if (form && by === 'wild-shape') { const why = formWhy(form, by, L, num(clsBySlug.druid?.k.level), W.scale); if (why) warnings.push(`${form.name}: ${why}`); }

  for (const k of ['abilities.str.min']) list(k);
  if (fx.size) { const bad = new Set(); for (const [k, l] of fx) if (!used.has(k)) for (const f of l) if (f.brew && !/^(flags|token|macro)\b|^scale\.|^bonuses\.([mr]wak\.(attack|damage)|[mr]sak\.attack)$/.test(k)) bad.add(`${f.src}: "${f.raw.replace('unusable:', '')}" is not understood, so it does nothing`); for (const b of bad) warnings.push(b); }

  // "Advantage on saves against being charmed": too narrow for a roll to know about, so the sheet says it next to the saves
  const saveNotes = [];
  for (const f of features) if (f.type === 'species') { const t = String(f.desc || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    const m = /\badvantage on ((?:(?:str|dex|con|int|wis|cha)\w+ |ability checks and )?saving throws[^.,]*)/i.exec(t), w = m ? m[1] : /\bmake (saving throws against [^.,]*?) with advantage/i.exec(t)?.[1];
    if (w) saveNotes.push({ name: f.name, text: w.trim().replace(/ you make to/, ' to') }); }

  const D = {
    saveNotes, level: L, prof: S.prof, abilities, skills, ac, init, speed, hp, hd, senses, size, profs, mastery: [...W.mastery.keys()], defenses, slots, pact, casting, attacks, features, actions, weight, attune,
    conditions: [...cond], warnings, scale: W.scale,
    initMode: Math.sign(im), tools, extraAttacks: extraAtk, conc, death, exhaustion: ex, toggles, resources, canCast, rollBonus: { save: dice['bonuses.abilities.save'] || [], check: dice['bonuses.abilities.check'] || [] }, ...(wild ? { wild, form: { id: wild.id, name: wild.name, by, cr: wild.cr, size, traits: arr(wild.traits), actions: arr(wild.actions), bonus: arr(wild.bonus), reactions: arr(wild.reactions), legendary: arr(wild.legendary), keepsFeatures: !poly, casts: shapeCast } } : {}),
    choicesLeft: 0,
  };
  for (const k in c.over) late(D, k, c.over[k]);
  Object.defineProperty(D, '_look', { value: look, enumerable: false }); Object.defineProperty(D, '_riders', { value: riderBase, enumerable: false }); Object.defineProperty(D, '_walk', { value: W, enumerable: false });
  return D;
}
function speeds(t) { if (isObj(t)) return t; const o = {}; for (const m of String(t || '').matchAll(/(?:(walk|fly|swim|climb|burrow)\s*)?(\d+)\s*(?:ft|feet)\.?(\s*\(hover\))?/gi)) { o[(m[1] || 'walk').toLowerCase()] = +m[2]; if (m[3]) o.hover = true; } return o; }
const crNum = v => typeof v === 'string' && v.includes('/') ? v.split('/')[0] / v.split('/')[1] : num(v);
const isBeast = e => /beast/i.test(e.type || '');
function formWhy(e, by, L, druid, scale) {
  const cr = crNum(e.cr), type = String(e.type || '');
  if (by === 'wild-shape') { const top = num(scale['wild-shape.cr'], druid >= 8 ? 1 : druid >= 4 ? .5 : .25); if (druid < 2) return 'Needs Druid level 2'; if (!isBeast(e) || e.group || /swarm/i.test(type + e.name)) return 'Not a Beast you can become'; if (cr > top) return `Challenge ${e.cr} is above your limit of ${top === .25 ? '1/4' : top === .5 ? '1/2' : top}`; if (druid < 8 && speeds(e.speed).fly) return 'Flying forms need Druid level 8'; return ''; }
  if (by === 'polymorph') return !isBeast(e) ? 'Must be a Beast' : cr > L ? `Challenge above level ${L}` : '';
  if (by === 'animal-shapes') return !isBeast(e) ? 'Must be a Beast' : cr > 4 ? 'Challenge above 4' : /huge|garg/i.test(e.size) ? 'Too big' : '';
  if (by === 'shapechange' && /construct|undead/i.test(type)) return 'Not a Construct or an Undead';
  return cr > L ? `Challenge above level ${L}` : '';
}
/** Creatures to turn into: [{value,label,cr,known,off?}]. by as in shift(). */
export function forms(c, R0, by = 'wild-shape') {
  const R = full(c, R0), D = derive(c, R0), id = R.classes.find(x => x.slug === 'druid')?.id, druid = D._walk.classLv[id] || 0, known = new Set(D._walk.opt['wild-shape'] || []);
  return R.creatures.map(e => { const off = formWhy(e, by, D.level, druid, D.scale); return { value: e.id, label: e.name, cr: e.cr, known: known.has(e.id), ...(off ? { off } : {}) }; }).sort((a, b) => !!a.off - !!b.off || b.known - a.known || crNum(a.cr) - crNum(b.cr) || a.label.localeCompare(b.label));
}
/** Take a creature's shape. Wild Shape spends a use (opt.free to skip) and gives temporary hit points equal to Druid level; spells give the form's hit points. Not allowed or no uses left: nothing changes, unless opt.force. */
export function shift(c0, R0, id, opt = {}) {
  const by = opt.by || 'wild-shape', R = full(c0, R0), e = R.get(id); let c = copy(c0); if (!e || R.type(id) !== 'creature') return c;
  const D = derive(c, R0), druid = D._walk.classLv[R.classes.find(x => x.slug === 'druid')?.id] || 0; if (!opt.force && formWhy(e, by, D.level, druid, D.scale)) return c;
  if (by === 'wild-shape') { const f = D.features.find(x => x.slug === 'wild-shape'); if (!opt.free && f) { if (!f.uses?.left && !opt.force) return c; c = use(c, R0, f.key, 1); } c.now.temp = Math.max(c.now.temp, druid); }
  else c.now.temp = Math.max(c.now.temp, num(e.hp));
  c.now.wild = id; c.now.wildBy = by; return c;
}
export function unshift(c0) { const c = copy(c0); if (c.now.wild && c.now.wildBy && c.now.wildBy !== 'wild-shape') c.now.temp = 0; delete c.now.wild; delete c.now.wildBy; return c; }
/** Extra damage or healing your features add to a spell. Same shape as attack riders. */
export function spellRiders(D, R, ref, cls) {
  const b = D?._riders, s = R.get(ref), l = []; if (!b || !s) return l;
  const types = new Set(arr(s.act).flatMap(a => arr(a.dmg).flatMap(p => arr(p.types)))), mine = b.cls.filter(x => x.refs.has(ref) && (!cls || x.cls === cls)).map(x => x.slug), hurts = arr(s.act).some(a => a.type !== 'heal' && arr(a.dmg).length), heals = arr(s.act).some(a => a.type === 'heal');
  const add = (id, name, n, type, when) => { if (n > 0) l.push({ id, name, dmg: [{ f: String(n), type }], when, auto: true }); };
  if (b.affinity && types.has(b.affinity)) add('elemental-affinity', 'Elemental Affinity', b.cha, b.affinity, `One ${b.affinity} damage roll of this spell`);
  if (b.evoke && s.school === 'evo' && hurts && mine.includes('wizard')) add('empowered-evocation', 'Empowered Evocation', b.int, [...types][0] || '', 'One damage roll of this spell');
  if (s.level === 0 && hurts && b.potent && mine.some(x => x === 'cleric' || x === 'druid')) add('potent-spellcasting', 'Potent Spellcasting', b.wis, [...types][0] || '', 'Every damage roll');
  if (b.zap.has(ref) && mine.includes('warlock')) add('agonizing-blast', 'Agonizing Blast', b.cha, [...types][0] || '', 'Every damage roll');
  if (b.life && heals && s.level > 0) l.push({ id: 'disciple-of-life', name: 'Disciple of Life', dmg: [{ f: String(2 + s.level), type: 'healing' }], when: 'With a slot: 2 + the slot level', auto: true, levels: Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8, 9].filter(n => n >= s.level).map(n => [n, String(2 + n)])) });
  return l;
}
/** Pay for a rider: opt.slot = spell slot level, "pact", or "free" for the once-a-day casting. Returns the character unchanged when it can't be paid. */
export function payRider(c0, R, rider, opt = {}) {
  const k = rider?.cost; if (!k) return copy(c0); const D = derive(c0, R);
  if (k.kind === 'pact') return spendSlot(c0, 'pact', false, R);
  if (k.kind === 'use') return use(c0, R, k.key, num(k.n, 1));
  if (k.kind === 'slot') { if (k.free && (opt.slot === 'free' || opt.slot == null) && D.resources.find(x => x.key === k.free)?.left) return use(c0, R, k.free, 1); if (opt.slot === 'pact') return spendSlot(c0, 'pact', false, R); const l = opt.slot || Object.keys(D.slots).map(Number).find(n => n >= k.min && D.slots[n].left); return l && l !== 'free' && l >= k.min ? spendSlot(c0, l, false, R) : D.pact?.left && D.pact.level >= k.min ? spendSlot(c0, 'pact', false, R) : copy(c0); }
  return copy(c0);
}
const rangedW = e => /R$/.test(e.sub || '') || (e.props || []).includes('amm') || !e.sub && num(e.range?.near) > 0 && !(e.props || []).includes('thr') && !num(e.range?.reach);
const perOf = (p, look) => { const s = String(fill(p || 'lr', look)); return { recharge: 'day', dawn: 'day', dusk: 'day', none: 'none' }[s] || s; };
const DONE = /^(abilities\.\w+(\.(score|mod|save))?|saves\.\w+|skills\.\w+(\.(mod|prof|passive|ability))?|ac(\.value)?|init|speed(\.\w+)?|hp(\.max)?|prof|size|slots\.\d(\.max)?|pact(\.max)?|weight|attune|senses\.\w+|dc|atk|casting\..*|attacks\..*)$/;
function late(D, path, v) { // any other override: set the value at that path
  if (DONE.test(path)) return; const p = path.split('.'); if (!p.every(SAFE)) return; let o = D;
  for (let i = 0; i < p.length - 1; i++) { o = Array.isArray(o) ? o.find(x => x.id === p[i] || x.key === p[i] || x.cls === p[i] || x.ref === p[i]) : own(o, p[i]); if (o == null || typeof o !== 'object') return; }
  const k = p[p.length - 1]; if (own(o, k) === undefined) return; const val = typeof o[k] === 'number' ? num(v, o[k]) : v;
  if (isObj(o[k])) { for (const q of ['max', 'value', 'mod', 'score']) if (q in o[k]) { o[k][q] = num(v, o[k][q]); if (q === 'max' && 'left' in o[k]) o[k].left = Math.min(o[k].left, o[k].max); return; } } else o[k] = val;
}
const topLevel = (kind, l) => kind === 'full' ? Math.min(9, Math.ceil(l / 2)) : kind === 'half' ? Math.min(5, Math.ceil(l / 4)) : kind === 'pact' ? Math.min(5, Math.ceil(l / 2)) : l < 3 ? 0 : Math.min(4, Math.ceil(l / 6) + (l % 6 === 0 && l < 24 ? 0 : 0));
function byClass(R, slug, id) {
  return cached(R, 'spells:' + slug, () => { const s = new Set(R.spells.filter(x => arr(x.classes).some(y => last(y) === slug || y === id)).map(x => x.id)); const e = R.classes.find(x => x.slug === slug); for (const r of arr(e?.spells)) if (R.get(r)) s.add(r); return [...s].map(r => R.get(r)).filter(x => x && x.id).sort((a, b) => a.level - b.level || a.name.localeCompare(b.name)); });
}
function spellList(R, x, lv) {
  const slug = x.kind === 'third' ? (x.s?.spellList || 'wizard') : x.e.spellList || x.e.slug, top = topLevel(x.kind, lv);
  return cached(R, `list:${x.e.id}:${x.s?.id || ''}:${x.kind}:${top}:${lv >= 10}`, () => {
    const l = byClass(R, slug, x.e.id).filter(s => s.level <= top), set = new Set(l.map(s => s.id));
    if (x.e.slug === 'bard' && lv >= 10 && !x.e.brew) for (const o of ['cleric', 'druid', 'wizard']) for (const s of byClass(R, o)) if (s.level > 0 && s.level <= top) set.add(s.id);
    return [...set];
  });
}
const multiGroups = e => { const g = arr(e.multi?.abilities).filter(x => arr(x).length); return g.length ? g : arr(e.primary).length ? [arr(e.primary)] : []; };
function multiWhy(e, score) { const g = multiGroups(e); return !g.length || g.some(a => a.every(x => score(x) >= 13)) ? '' : g.map(a => a.map(x => `${ABIL_NAME[x] || x} 13`).join(' and ')).join(' or '); }

/** Damage or healing parts of an activity. opt: {level, slot, base, mod}. slot and base are spell levels. */
export function scaled(act, D, opt = {}) {
  const lv = opt.level ?? D?.level ?? 1, up = opt.slot && opt.base ? Math.max(0, opt.slot - opt.base) : 0, tier = lv >= 17 ? 3 : lv >= 11 ? 2 : lv >= 5 ? 1 : 0;
  return arr(act?.dmg).filter(isObj).map(p => {
    let f = String(p.f ?? ''); const u = p.up, n = !u ? 0 : u.per === 'cantrip' ? (opt.base ? 0 : tier) : Math.floor(up / (num(u.every, 1) || 1));
    if (n && u.f) { const a = /^(\d+)d(\d+)(.*)$/.exec(f), b = /^(\d*)d(\d+)$/.exec(String(u.f).trim()); f = a && b && a[2] === b[2] ? `${+a[1] + (num(b[1], 1) || 1) * n}d${a[2]}${a[3]}` : `${f} + ${b ? `${(num(b[1], 1) || 1) * n}d${b[2]}` : num(u.f) ? num(u.f) * n : Array(n).fill(`(${u.f})`).join(' + ')}`; }
    const m = opt.mod ?? D?.casting?.[0]?.mod ?? 0;
    return { f: formula(f, D, { mod: m, 'attributes.spell.mod': m }).replace(/x\d*=\d+/, '!'), type: arr(p.types)[0] || p.type || '', ...(arr(p.types).length > 1 ? { types: p.types } : {}) };
  });
}

// ---------- check: every choice
const weaponBases = R => cached(R, 'bases', () => { const m = new Map(); for (const i of R.items) if (i.kind === 'weapon' && i.mastery && i.base && !i.magic && !i.rarity && !m.has(i.base)) m.set(i.base, i); return [...m.values()].sort((a, b) => a.name.localeCompare(b.name)); });
function traitOptions(R, pat, W) {
  const p = String(pat).split(':'), star = p[p.length - 1] === '*', kind = p[0] === 'tools' ? 'tool' : p[0];
  if (kind === 'skills') { const sk = isObj(R.misc.skills) && Object.keys(R.misc.skills).length ? R.misc.skills : Object.fromEntries(Object.entries(SKILL).map(([k, v]) => [k, { name: v[0] }])); return (star ? Object.keys(sk) : [p[1]]).map(k => ({ value: 'skills:' + k, label: sk[k]?.name || k })); }
  if (kind === 'saves') return (star ? ABIL : [p[1]]).map(k => ({ value: 'saves:' + k, label: ABIL_NAME[k] || k }));
  if (kind === 'languages') { const l = arr(R.misc.languages); return (star ? l.filter(x => p.length < 3 || (p[1] === 'standard' ? !x.rare : p[1] === 'exotic' ? !!x.rare : true)) : [l.find(x => last(x.slug) === last(pat)) || { slug: last(pat), name: cap1(last(pat).replace(/-/g, ' ')) }]).map(x => ({ value: 'languages:' + last(x.slug), label: x.name })); }
  if (kind === 'tool') { const l = arr(R.misc.tools), cat = x => { const s = String(x.slug).replace(/^tools?:/, '').split(':'); return x.group || x.type || (s.length > 1 ? s[0] : TOOLCAT[s[0].toLowerCase()]); }; const want = p.length > 2 ? p[1] : TOOLS[p[1]] ? p[1] : null; return (star || want && p.length === 2 ? l.filter(x => !(TOOLS[last(x.slug)]) && (!want || cat(x) === want)) : [l.find(x => last(x.slug) === last(pat)) || { slug: last(pat), name: cap1(last(pat)) }]).map(x => ({ value: x.key || `tool:${cat(x) ? cat(x) + ':' : ''}${last(x.slug)}`, label: x.name })); }
  if (kind === 'weapon') {
    if (!star && ['sim', 'mar'].includes(p[1]) && p.length < 3) return [{ value: pat, label: { sim: 'Simple weapons', mar: 'Martial weapons' }[p[1]] || cap1(p[1]) }];
    return weaponBases(R).filter(i => star ? p.length < 3 || (p[1] === 'sim') === /^sim/.test(i.sub) : last(i.base) === last(pat)).map(i => ({ value: star ? `weapon:${last(i.base)}` : pat, label: i.name, desc: arr([R.misc.masteries?.[i.mastery]?.name]).filter(Boolean).map(n => `Mastery: ${n}`)[0], item: i }));
  }
  if (star) return arr(R.misc.damage).map(x => typeof x === 'string' ? x : x.slug).map(x => ({ value: `${kind}:${x}`, label: cap1(x) }));
  void W; return [{ value: pat, label: cap1(last(pat)) }];
}
const NEEDS = { 'eldritch-smite': ['pact-of-the-blade'], 'devouring-blade': ['thirsting-blade'], lifedrinker: ['pact-of-the-blade'], 'thirsting-blade': ['pact-of-the-blade'], 'gift-of-the-protectors': ['pact-of-the-tome'], 'investment-of-the-chain-master': ['pact-of-the-chain'] };
function unmet(e, D, W, R, at, cls) {
  const L = D.level, t = String(e.prereq || ''), lv = num(e.level), low = t.toLowerCase();
  const m = /level (\d+)\+?\s*([a-z]*)/i.exec(t), need = Math.max(e.cat ? lv : 0, m ? +m[1] : 0, !e.cat ? lv : 0);
  if (need) { const k = m && m[2] ? R.classes.find(x => x.name.toLowerCase() === m[2].toLowerCase()) : null; const have = k ? W.classLv[k.id] || 0 : cls && !e.cat ? W.classLv[cls] || 0 : L; if (Math.min(have, at || have) < need) return `Needs ${k ? k.name + ' ' : ''}level ${need}`; }
  const ab = [...t.matchAll(/((?:strength|dexterity|constitution|intelligence|wisdom|charisma)(?:(?:,| or|, or)\s*(?:strength|dexterity|constitution|intelligence|wisdom|charisma))*)\s+(\d+)/gi)];
  for (const x of ab) { const l = x[1].toLowerCase().match(/strength|dexterity|constitution|intelligence|wisdom|charisma/g).map(y => y.slice(0, 3)); if (!l.some(a => D.abilities[a].score >= +x[2])) return `Needs ${x[0]}`; }
  if (/spellcasting|pact magic/.test(low) && !D.casting.some(x => x.cls)) return 'Needs spellcasting';
  if (/fighting style/.test(low) && ![...W.slugs.keys()].some(s => /fighting-style/.test(s))) return 'Needs the Fighting Style feature';
  for (const n of arr(e.needs || NEEDS[e.slug])) { const q = last(n); if (q !== 'fighting-style' && !W.slugs.has(q)) return `Needs ${cap1(q.replace(/-/g, ' '))}`; }
  for (const x of t.matchAll(/(Pact of the \w+)/g)) if (!W.slugs.has(slugify(x[1]))) return `Needs ${x[1]}`;
  if (/heavy armor training/.test(low) && !D.profs.armor.includes('hvy')) return 'Needs heavy armor training';
  if (/medium armor training/.test(low) && !D.profs.armor.includes('med')) return 'Needs medium armor training';
  if (/shield training/.test(low) && !D.profs.armor.includes('shl')) return 'Needs shield training';
  return '';
}
function choicePool(R, a, W, D, d) {
  const out = new Map(); for (const r of arr(a.from)) { const id = typeof r === 'string' ? r : r?.ref; const e = R.get(id); if (e) out.set(id, e); }
  const f = isObj(a.filter) ? a.filter : isObj(a.from) ? a.from : null;
  if (f) {
    const lists = arr(typeof f.list === 'string' ? [f.list] : f.list).map(last);
    if (f.spellLevel != null && f.spellLevel !== '' || lists.length || f.school && String(f.school).length || f.kind === 'spell') {
      const cs = D.casting.find(x => x.cls === d.cls), top = f.spellLevel === 'available' ? cs?.top ?? Math.min(9, Math.ceil((W.classLv[d.cls] || D.level) / 2)) : null;
      const sch = arr(typeof f.school === 'string' ? (f.school ? [f.school] : []) : f.school);
      const set = lists.length ? cached(R, 'lists:' + lists, () => new Set(lists.flatMap(s => byClass(R, s).map(x => x.id)))) : null;
      const inBook = f.book ? new Set(arr(D.casting.find(x => x.cls === d.cls)?.known).filter(k => k.book || k.always).map(k => k.ref)) : null;
      const lvl = f.spellLevel == null || f.spellLevel === '' ? null : top == null ? num(f.spellLevel) : null;
      for (const s of R.spells) if ((lvl == null || s.level === lvl) && (top == null || s.level > 0 && s.level <= top) && (!set || set.has(s.id)) && (!sch.length || sch.includes(s.school)) && (!f.book || inBook.has(s.id)) && (!f.action || s.timeType === 'action')) out.set(s.id, s);
    } else if (f.featCat) for (const e of R.feats) { if (arr([].concat(f.featCat)).includes(e.cat)) out.set(e.id, e); }
    else if (f.kind) { for (const e of R.features) if (e.kind === f.kind) out.set(e.id, e); for (const e of R.feats) if (e.cat === f.kind) out.set(e.id, e); }
  }
  return [...out.values()];
}
const STEP = { class: 0, species: 1, background: 2, abilities: 3, level: 4, spells: 5, equipment: 6 };

/** Adds have (picks in place), left (picks still to make) and also (options they already have from somewhere else, which don't use up a pick). */
function tally(o) {
  const opts = arr(o.options), off = v => opts.find(x => x.value === v)?.off, vals = Array.isArray(o.value) ? o.value : o.value ? [o.value] : [];
  if (o.type === 'trait') o.have = arr(o.groups).reduce((n, g) => n + g.value.filter(v => { const x = g.options.find(z => z.value === v || traitKey(z.value) === traitKey(v)); return x && !x.off; }).length, 0);
  else if (o.type === 'choice') o.have = vals.filter(v => opts.some(x => x.value === v) && !off(v)).length;
  else if (o.type !== 'spells') o.have = o.done ? 1 : 0;
  o.left = o.done || o.optional ? 0 : ['trait', 'choice', 'spells'].includes(o.type) ? Math.max(1, Math.min(o.count - o.have, opts.filter(x => !x.off && !vals.includes(x.value)).length)) : 1;
  o.also = ['trait', 'choice', 'spells'].includes(o.type) ? opts.filter(x => /^Already (from|have expertise)|^Always ready|^Already have it/.test(x.off || '') && !vals.includes(x.value)).map(x => ({ value: x.value, label: x.label, from: (/from (.+)$/.exec(x.off) || [])[1] || '' })) : [];
}
/** An imported sheet already holds the numbers and the gear, so starting equipment and the background's score boost are never asked for again. A pick that comes up short because the sheet spent it on something they also have from elsewhere is kept as it is. Picks the sheet really leaves open, and levels gained later, still ask. */
export function settleImport(c, R) {
  const s = { ...(c.settled || {}) }; let n = 0;
  for (const q of check(c, R)) if (!q.done && !q.optional && (q.type === 'equipment' || q.type === 'bgBonus' || ['trait', 'choice'].includes(q.type) && q.also.length >= q.left)) { s[q.key] = num(q.count) || 1; n++; }
  return n || !c.settled ? { ...c, settled: s } : c;
}
/** Moves loose copies (training or spells an import couldn't place) into picks that are still open, so nobody is asked for something they already have. */
export function absorb(c0, R0) {
  if (c0.src === 'Import' && !c0.settled) c0 = tidyImport(c0, R0);
  const c1 = fillLoose(c0, R0); return c1.src === 'Import' && !c1.settled && c1.classes.length ? settleImport(c1, R0) : c1;
}
/** Early imports copied a class's own features into the subclass and kept some picks (Divine Order: Protector) as loose feats. This puts both right, once. */
function tidyImport(c0, R0) {
  let c = copy(c0); const key = s => String(s || '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim(), R = R0.root || R0;
  for (const k of c.classes) {
    const e = R.get(k.cls), s = c.brew.subclasses.find(x => x.id === k.sub); if (!e || !s) continue;
    const theirs = new Set(arr(e.adv).flatMap(a => arr(a.refs)).map(r => key(R.get(r)?.name))), drop = new Set(c.brew.features.filter(x => theirs.has(key(x.name)) || /^(core .+ traits|.+ subclass)$/i.test(x.name)).map(x => x.id)), gone = new Set();
    for (const a of arr(s.adv)) if (a.refs) { const l = a.refs.filter(r => !drop.has(r)); if (l.length < a.refs.length && (l.length || s.adv.some(b => b !== a && arr(b.refs).some(r => !drop.has(r))))) { a.refs.forEach(r => drop.has(r) && gone.add(r)); a.refs = l; } }
    s.adv = s.adv.filter(a => !a.refs || a.refs.length); c.brew.features = c.brew.features.filter(x => !gone.has(x.id));
  }
  const picked = new Set(check(c, R0).filter(q => q.type === 'choice').flatMap(q => arr(q.value)).map(v => key(String(R.get(v)?.name || '').replace(/^[^:]+:\s+/, '')))), twice = new Set(c.brew.feats.filter(x => c.extraFeats.includes(x.id) && x.name && picked.has(key(x.name))).map(x => x.id));
  c.extraFeats = c.extraFeats.filter(x => !twice.has(x)); c.brew.feats = c.brew.feats.filter(x => !twice.has(x.id));
  for (let i = 0; i < 20; i++) {
    let next = null;
    for (const q of check(c, R0)) if (!q.done && q.type === 'choice') for (const o of q.options) {
      const f = !o.off && c.brew.feats.find(x => c.extraFeats.includes(x.id) && key(x.name) === key(String(o.label).replace(/^[^:]+:\s+/, ''))); if (!f || next) continue;
      const d = copy(c); d.extraFeats = d.extraFeats.filter(x => x !== f.id); d.brew.feats = d.brew.feats.filter(x => x.id !== f.id); next = choose(d, R0, q.key, [...arr(q.value), o.value]);
    }
    if (!next) break; c = next;
  }
  return c;
}
function fillLoose(c0, R0) {
  let c = c0; const NAME = 'Training from the imported sheet';
  for (let pass = 0; pass < 40; pass++) {
    const feat = arr(c.brew?.feats).find(e => e.name === NAME && c.extraFeats.includes(e.id)), extra = arr(c.spells?.extra), loose = !!feat || extra.length; if (!loose) return c;
    let next = null;
    for (const q of check(c, R0)) {
      if (q.done || q.optional || !q.left) continue;
      if (q.type === 'trait' && feat && q.groups.length === 1) {
        const same = v => q.mode === 'mastery' ? last(v) : traitKey(v), held = new Set(feat.adv.filter(a => (a.mode || 'default') === (q.mode || 'default')).flatMap(a => arr(a.fixed)).map(same));
        const hit = q.options.find(o => o.off && held.has(same(o.value)) && !arr(q.value).includes(o.value)); if (!hit) continue;
        const d = copy(c), e = d.brew.feats.find(x => x.id === feat.id), k = same(hit.value); let gone = false;
        for (const a of e.adv) if ((a.mode || 'default') === (q.mode || 'default')) { const n = arr(a.fixed).filter(v => same(v) !== k); if (n.length < arr(a.fixed).length) gone = true; a.fixed = n; }
        if (!gone) continue; e.adv = e.adv.filter(a => a.type !== 'trait' || arr(a.fixed).length);
        if (!e.adv.length && !arr(e.fx).length) { d.extraFeats = d.extraFeats.filter(x => x !== e.id); d.brew.feats = d.brew.feats.filter(x => x !== e); }
        next = choose(d, R0, q.key, [...arr(q.value), hit.value]);
      } else if ((q.type === 'choice' && q.options.some(o => R0Type(R0, o.value) === 'spell') || q.type === 'spells') && extra.length) {
        const hit = q.options.find(o => (!o.off || /^Al(ready|ways)/.test(o.off)) && extra.some(x => x.ref === o.value && !x.free) && !arr(q.value).includes(o.value)); if (!hit) continue;
        const d = copy(c); d.spells.extra = d.spells.extra.filter(x => x.ref !== hit.value); next = choose(d, R0, q.key, [...arr(q.value), hit.value]);
      }
      if (next) { const a = check(next, R0).find(x => x.key === q.key); if (a && a.have > q.have) break; next = null; }
    }
    if (!next) return c; c = next;
  }
  return c;
}
const R0Type = (R0, id) => (R0.root || R0).type?.(id);
export function check(c, R0) {
  const R = full(c, R0), D = derive(c, R0), W = D._walk, L = D.level, out = [];
  const push = o => { out.push({ adv: null, owner: null, ownerName: '', level: 0, count: 1, value: null, options: [], ...o }); return out[out.length - 1]; };
  const opt = (e, off) => ({ value: e.id, label: e.name, desc: e.desc || '', ...(off ? { off } : {}) });
  const first = c.classes[0];
  push({ step: 'class', key: 'class', type: 'class', text: 'Pick a class', value: first?.cls || null, done: !!(first && R.get(first.cls)), options: R.classes.map(e => opt(e)) });
  if (first && c.opts.multi !== false && L < 20) {
    const sc = a => D.abilities[a].score, bad = R.get(first.cls) && multiWhy(R.get(first.cls), sc);
    push({ step: 'class', key: 'multiclass', type: 'multiclass', optional: true, text: 'Add another class', value: c.classes.slice(1).map(k => k.cls), count: 0, done: true, options: R.classes.map(e => { const w = multiWhy(e, sc); return opt(e, W.classLv[e.id] ? 'Already have it' : bad ? `Your ${R.get(first.cls).name} needs ${bad}` : w ? `Needs ${w}` : ''); }) });
  }
  push({ step: 'species', key: 'species', type: 'species', text: 'Pick a species', value: c.species, done: R.type(c.species) === 'species', options: R.species.map(e => opt(e)) });
  push({ step: 'background', key: 'background', type: 'background', text: 'Pick a background', value: c.background, done: R.type(c.background) === 'background', options: R.backgrounds.map(e => opt(e)) });
  const bg = R.get(c.background);
  if (bg) {
    const open = W.bgAsi ? ABIL.filter(a => !W.bgAsi.locked.includes(a)) : arr(bg.abilities).length ? arr(bg.abilities) : ABIL, pts = W.bgAsi?.points ?? 3, tot = ABIL.reduce((s, a) => s + num(c.bgBonus[a]), 0);
    push({ step: 'background', key: 'bgBonus', type: 'bgBonus', owner: bg.id, ownerName: bg.name, text: `Raise your scores by ${pts} in total: +2 and +1, or +1 to three`, points: pts, cap: 2, value: c.bgBonus, done: tot === pts && ABIL.every(a => !c.bgBonus[a] || open.includes(a) && c.bgBonus[a] <= 2), options: ABIL.map(a => ({ value: a, label: ABIL_NAME[a], ...(open.includes(a) ? {} : { off: `Not one of ${bg.name}'s abilities` }) })) });
  }
  const touched = c.method === 'manual' || ABIL.some(a => c.base[a] !== 10);
  push({ step: 'abilities', key: 'base', type: 'abilities', text: 'Set your ability scores', value: c.base, done: touched, options: ABIL.map(a => ({ value: a, label: ABIL_NAME[a] })) });

  const order = new Map(W.dec.map((d, i) => [d.key, i]));
  for (const d of W.dec) {
    const a = d.adv, r = { step: d.step === 'level' || d.level > 1 && d.cls ? 'level' : d.step, key: d.key, adv: a, owner: d.owner, ownerName: d.ownerName, cls: d.cls, level: d.level, type: d.type, count: d.count, value: d.value };
    const name = a?.title || d.ownerName;
    if (d.type === 'trait') {
      const seen = new Map(); let bad = false;
      const mine = new Set(d.value.map(traitKey));
      // Each pick goes to the group its place in the list points at, if that group offers it, and otherwise to one that does: a group they can't use (both skills already known) must not swallow the next group's pick.
      const slots = d.picks.flatMap((p, g) => Array(int(p.count)).fill(g)), has = d.picks.map(p => new Set(arr(p.from).flatMap(f => traitOptions(R, f, W)).map(o => traitKey(o.value)))), into = d.picks.map(() => []);
      const spare = d.value.filter((v, n) => { const g = slots[n]; if (g == null || !has[g].has(traitKey(v))) return true; into[g].push(v); return false; });
      for (const v of spare) { const g = d.picks.findIndex((p, n) => has[n].has(traitKey(v)) && into[n].length < int(p.count)); if (g >= 0) into[g].push(v); else bad = true; }
      r.groups = d.picks.map((p, at) => {
        const opts = [...new Map(arr(p.from).flatMap(f => traitOptions(R, f, W)).map(o => [o.value, o])).values()].map(o => {
          const k = traitKey(o.value); let off = '';
          if (d.mode === 'mastery') { const m = W.mastery.get(last(o.value)); if (m && m !== d.key) off = 'Already picked'; else if (!D.profs.weapons.some(w => w === last(o.value) || w === (/^sim/.test(o.item?.sub) ? 'sim' : 'mar'))) off = 'Not proficient'; else if (R.get(d.cls)?.slug === 'barbarian' && o.item && rangedW(o.item)) off = 'Melee weapons only'; }
          else if (d.mode === 'expertise') { const x = W.expert.get(k)?.find(z => z.key !== d.key); if (x) off = `Already have expertise from ${x.from}`; else if (!W.traits.has(k)) off = 'Not proficient'; }
          else if (d.mode !== 'upgrade') { const x = W.traits.get(k)?.find(z => z.key !== d.key && !(order.get(z.key) > order.get(d.key) && mine.has(k))); if (x) off = `Already from ${x.from}`; }
          const { item, ...q } = o; void item; return off ? { ...q, off } : q;
        });
        const got = into[at];
        const need = Math.min(int(p.count), opts.filter(o => !o.off || got.includes(o.value)).length); let ok = 0;
        for (const g of got) { const o = opts.find(z => z.value === g || traitKey(z.value) === traitKey(g)); if (!o || o.off || seen.has(g)) bad = true; else ok++; seen.set(g, 1); }
        return { count: int(p.count), options: opts, value: got, done: ok >= need };
      });
      r.mode = d.mode; r.options = r.groups.length === 1 ? r.groups[0].options : [...new Map(r.groups.flatMap(g => g.options).map(o => [o.value, o])).values()];
      if (!r.options.length) continue;
      r.done = !bad && r.groups.every(g => g.done);
      const what = d.mode === 'mastery' ? 'weapon to master' : d.mode === 'expertise' ? 'skill for expertise' : /skills/.test(arr(d.picks[0].from)[0]) ? 'skill' : /lang/.test(d.picks[0].from[0]) ? 'language' : /^tool/.test(d.picks[0].from[0]) ? 'tool' : 'option';
      r.text = `Pick ${d.count} ${d.count === 1 ? what : what === 'weapon to master' ? 'weapons to master' : what === 'skill for expertise' ? 'skills for expertise' : what + 's'}`; r.what = what;
    } else if (d.sub) {   // a cantrip, one of two named options, or known animal forms
      let pool = arr(a.options).map(o => ({ ...o }));
      if (a.pool) {
        const taken = new Set(W.dec.filter(z => z.sub && z.key !== d.key && z.slug === d.slug).flatMap(z => z.value)), cs = D.casting.find(x => x.cls === d.cls);
        pool = arr(cs?.known).map(k => R.get(k.ref)).filter(e => e?.level === 0 && arr(e.act).some(z => a.pool === 'repelling-blast' ? z.type === 'attack' : ['attack', 'save', 'damage'].includes(z.type) && arr(z.dmg).length)).map(e => opt(e, taken.has(e.id) ? 'Already picked' : ''));
      }
      if (d.sub === 'forms') { r.count = d.count = num(D.scale['wild-shape.forms'], 4); r.what = 'form'; pool = forms(c, R0).filter(o => !o.off || d.value.includes(o.value)).map(o => ({ value: o.value, label: o.label, desc: `Challenge ${{ .125: '1/8', .25: '1/4', .5: '1/2' }[o.cr] || o.cr}`, ...(o.off ? { off: o.off } : {}) })); }
      r.options = pool; r.sub = d.sub; r.text = d.sub === 'forms' ? `Pick ${r.count} animal forms you know` : `${d.ownerName}: pick ${a.pool ? 'its cantrip' : 'one'}`; r.rest = !!a.rest;
      const good = new Set(d.value.filter(v => pool.some(o => o.value === v && !o.off)));
      r.done = good.size >= Math.min(r.count, pool.filter(o => !o.off).length) && good.size === d.value.length && d.value.length <= r.count; if (!pool.length) { r.empty = true; r.done = true; r.text += ' (learn a cantrip that deals damage first)'; }
    } else if (d.type === 'choice') {
      const pool = choicePool(R, a, W, D, d), isSpell = !!pool[0] && R.type(pool[0].id) === 'spell', lists = arr(a.filter?.list).map(last);
      let only = null;
      if (isSpell && lists.length > 1) { const sib = W.dec.filter(z => z.owner === d.owner && z.key !== d.key && z.type === 'choice').flatMap(z => z.value), got = [...sib]; if (got.length) only = lists.filter(l => { const s = new Set(byClass(R, l).map(x => x.id)); return got.every(g => s.has(g)); }); }
      const bgList = bg?.featList && d.owner === bg.feat && d.ownerName ? [last(bg.featList)] : null; if (bgList && lists.includes(bgList[0])) only = bgList;
      const knownSpell = isSpell ? new Map(D.casting.flatMap(x => x.known.map(k => [k.ref, k.from]))) : null, always = new Set(isSpell ? D.casting.flatMap(x => x.known.filter(k => k.always).map(k => k.ref)) : []), dropped = new Set(W.dec.filter(z => z.owner === d.owner && z.drop).map(z => z.drop));
      const okLists = only && only.length ? new Set(only.flatMap(l => byClass(R, l).map(x => x.id))) : null;
      r.options = pool.map(e => {
        let off = ''; const mineN = d.value.includes(e.id);
        if (!mineN && !e.repeat && !dropped.has(e.id) && (isSpell ? (a.filter?.book ? always.has(e.id) : knownSpell.has(e.id)) : W.has.has(e.id))) off = 'Already have it';
        else if (okLists && !okLists.has(e.id)) off = bgList ? `${bg.name} uses the ${cap1(bgList[0])} list` : 'Pick from one spell list';
        else if (!isSpell) off = unmet(e, D, W, R, d.cls && !arr(a.swap).length ? d.level : 0, d.cls);
        return opt(e, off);
      });
      if (!r.options.length) { if (!d.base) continue; r.done = true; r.empty = true; r.text = `${name}: nothing to pick from yet`; out.push(r); continue; }
      r.replace = d.replace; r.swap = arr(a.swap); r.drop = d.drop; r.spell = d.spell || null;
      if (d.replace) { r.droppable = W.dec.filter(z => z.owner === d.owner && z.type === 'choice' && z.level < d.level && String(z.adv?.title) === String(a.title)).flatMap(z => z.value); r.optional = !d.base; }
      const ok = new Set(d.value.filter(v => r.options.some(o => o.value === v && !o.off))), rep = d.value.filter(v => R.get(v)?.repeat).length;
      r.done = d.value.every(v => r.options.some(o => o.value === v && !o.off)) && Math.max(ok.size, rep) >= Math.min(d.count, r.options.filter(o => !o.off || d.value.includes(o.value)).length);
      r.text = d.base ? `${name}: pick ${d.count}` : `${name}: you may swap one`;
      if (!d.base && !d.value.length && !d.drop) r.done = true;
    } else if (d.type === 'asi') {
      const v = isObj(d.value) ? d.value : {}, s = isObj(v.asi) ? v.asi : null, epic = d.level >= 19 && d.feat;
      Object.assign(r, { points: d.points, cap: d.cap, max: d.max });
      r.options = ABIL.map(x => ({ value: x, label: ABIL_NAME[x], ...(d.locked.includes(x) ? { off: 'Not part of this' } : D.abilities[x].natural >= d.max && !(s?.[x]) ? { off: `Already ${d.max}` } : {}) }));
      if (d.feat && c.opts.feats !== false) r.feats = R.feats.filter(e => e.slug !== 'ability-score-improvement').map(e => opt(e, v.feat !== e.id && W.has.has(e.id) && !e.repeat ? 'Already have it' : e.cat === 'epicBoon' && d.level < 19 ? 'Needs level 19' : unmet(e, D, W, R, 0, null)));
      const fs = v.feat && r.feats?.find(o => o.value === v.feat);
      const open = r.options.filter(o => !o.off).length;
      r.done = v.feat ? !!fs && !fs.off : s ? ABIL.reduce((t, x) => t + num(s[x]), 0) === d.points && ABIL.every(x => !s[x] || s[x] <= d.cap && !d.locked.includes(x)) : !open && !r.feats;
      r.text = d.feat ? epic ? 'Pick an epic boon or another feat, or raise your scores' : `Raise your scores by ${d.points}, or pick a feat` : `Raise ${d.points === 1 ? 'one score by 1' : `your scores by ${d.points}`}`; r.epic = epic;
    } else if (d.type === 'size') { r.options = d.options0.map(x => ({ value: x, label: { sm: 'Small', med: 'Medium', lg: 'Large', tiny: 'Tiny' }[x] || x })); r.done = d.options0.includes(d.value); r.text = 'Pick a size'; }
    else if (d.type === 'ability') { r.options = d.options0.map(x => ({ value: x, label: ABIL_NAME[x] })); r.done = d.options0.includes(d.value); r.text = `${d.ownerName}: pick its spellcasting ability`; }
    else if (d.type === 'subclass') { const k = c.classes.find(x => x.cls === d.cls); r.options = R.subclasses.filter(s => clsOfSub(R, s, k)).map(e => opt(e)); if (!r.options.length) continue; r.done = r.options.some(o => o.value === d.value); r.text = `Pick a ${d.ownerName} subclass`; r.step = 'level'; }
    out.push(r);
  }
  // hit points that need a number
  if (c.hpMode !== 'avg') c.classes.forEach((k, i) => { const e = R.get(k.cls); if (!e) return; for (let l = i ? 0 : 1; l < k.level; l++) { const v = own(k.hp, l); push({ step: 'level', key: `hp:${k.cls}:${l + 1}`, type: 'hp', cls: k.cls, owner: k.cls, ownerName: e.name, level: l + 1, die: e.hd, text: `Hit points for ${e.name} level ${l + 1} (d${e.hd})`, value: v ?? null, done: v != null, options: [] }); } });
  // spells
  for (const cs of D.casting) if (cs.cls) {
    const mine = c.spells[cs.cls] || { cantrips: [], book: [], prepared: [] }, alw = new Map(cs.known.filter(k => k.always).map(k => [k.ref, k.from])), sp0 = cs.list.map(id => R.get(id)).filter(Boolean),
      // An imported or homebrew class may have no list of its own, or a shorter one: whatever was already picked for it counts.
      own1 = arr(c.brew?.classes).some(e => e.id === cs.cls) ? [...mine.cantrips, ...mine.book, ...mine.prepared].filter(r => !cs.list.includes(r)).map(r => R.get(r)).filter(Boolean) : [], sp = [...sp0, ...own1];
    const make = (kind, count, pool, text) => {
      if (!count) return; const got = mine[kind];
      const options = pool.map(e => ({ ...opt(e, alw.has(e.id) ? `Always ready from ${alw.get(e.id)}` : ''), spell: e.level })), bad = got.filter(g => !alw.has(g) && !pool.some(e => e.id === g)), have = got.filter(g => !alw.has(g)).length - bad.length, need = Math.min(count, options.filter(o => !o.off).length);
      const evoN = kind === 'book' ? cs.bookEvo || 0 : 0, evoHave = evoN ? got.filter(g => R.get(g)?.school === 'evo').length : 0; if (evoN) text += `, at least ${evoN} of them evocation`;
      push({ ...(evoN ? { school: 'evo', schoolMin: evoN, schoolHave: evoHave } : {}), step: 'spells', key: `spells:${cs.cls}:${kind}`, type: 'spells', cls: cs.cls, owner: cs.cls, ownerName: cs.name, text, count, value: got, have, options, done: have >= need && evoHave >= Math.min(evoN, pool.filter(e => e.school === 'evo').length) && (kind === 'book' || have <= count) && !bad.length, ...(bad.length ? { bad } : {}) });
    };
    make('cantrips', cs.cantrips.max, sp.filter(s => s.level === 0), `Pick ${cs.cantrips.max} ${cs.name} cantrips`);
    if (cs.book) make('book', cs.bookMin, sp.filter(s => s.level > 0), `Put ${cs.bookMin} spells in your spellbook`);
    make('prepared', cs.prepared.max, cs.book ? sp.filter(s => s.level > 0 && mine.book.includes(s.id)) : sp.filter(s => s.level > 0), `Prepare ${cs.prepared.max} ${cs.name} spells`);
  }
  // swaps: one earlier pick for another, at a new level or after a long rest
  const swap = (key, d, text, from, options, when, extra) => { if (!from.length) return; const rec = c.picks[key], v = isObj(rec) && rec.swap ? { drop: rec.drop, add: rec.list[0] } : null; push({ step: 'level', key, type: 'swap', optional: true, done: true, count: 1, when, cls: d.cls, owner: d.owner, ownerName: d.ownerName, level: d.level, text, value: v, from: from.map(x => ({ value: x, label: options.find(o => o.value === x)?.label || R.get(x)?.name || cap1(last(x)) })), options: options.map(o => from.includes(o.value) && !o.off && !R.get(o.value)?.repeat ? { ...o, off: 'Already have it' } : o), ...extra }); };
  const groups = new Map();
  for (const o of out) { if (!o.adv || !(o.type === 'choice' || o.mode === 'mastery')) continue; const g = `${o.owner}:${o.mode === 'mastery' ? 'mastery' : o.adv.id}`; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(o); }
  for (const [g, l] of groups) {
    const o = l[l.length - 1], a = o.adv, lv = o.cls ? W.classLv[o.cls] : L, from = l.flatMap(x => arr(x.value)), d = { ...o, level: lv }, all = [...new Map(l.flatMap(x => x.options).map(x => [x.value, x])).values()];
    if (o.mode === 'mastery') swap(`swap:${g}:rest`, d, `${o.ownerName}: change ${['fighter', 'barbarian'].includes(R.get(o.cls)?.slug) ? 'one weapon' : 'your weapons'} after a long rest`, from, all, 'long');
    else if (a.rest) swap(`swap:${g}:rest`, d, `${a.title}: swap after a ${o.sub === 'option' ? 'short or long' : 'long'} rest`, from, all, 'long');
    else if (l.some(x => arr(x.adv.swap).includes(lv) || x.adv.replace && x.level === lv && lv > 1)) swap(`swap:${g}:${lv}`, d, `${a.title || o.ownerName}: you may swap one at level ${lv}`, from, all, 'level');
  }
  for (const cs of D.casting) if (cs.cls) {
    const slug = R.get(cs.cls)?.slug, lv = W.classLv[cs.cls], known1 = { cleric: 1, druid: 1, paladin: 1, ranger: 1, wizard: 1 }[slug];
    for (const kind of ['cantrips', 'prepared']) {
      const o = out.find(x => x.key === `spells:${cs.cls}:${kind}`); if (!o) continue; const long = kind === 'cantrips' ? slug === 'wizard' : !!known1; if (!long && lv < 2) continue;
      swap(`swap:spells:${cs.cls}:${kind}:${long ? 'rest' : lv}`, { ...o, level: lv }, kind === 'cantrips' ? `You may swap one ${cs.name} cantrip${long ? ' after a long rest' : ` at level ${lv}`}` : long ? `Change ${['paladin', 'ranger'].includes(slug) ? 'one prepared spell' : 'your prepared spells'} after a long rest` : `You may swap one ${cs.name} spell at level ${lv}`, arr(o.value), o.options, long ? 'long' : 'level');
    }
  }
  // starting equipment
  const eq = (e, where) => { if (!arr(e?.equip).length) return; const key = `equip:${e.id}`, v = typeof c.picks[key] === 'string' ? c.picks[key] : null; push({ step: 'equipment', key, type: 'equipment', owner: e.id, ownerName: e.name, text: `Starting equipment from ${e.name}`, value: v, done: !!v, options: e.equip.map((o, i) => ({ value: o.label || String(i), label: o.label || `Option ${i + 1}`, desc: [...arr(o.items).map(x => `${num(x.qty, 1) > 1 ? x.qty + ' ' : ''}${x.name || R.get(x.ref)?.name || 'item'}`), ...(num(o.gp) ? [`${o.gp} gp`] : [])].join(', '), items: arr(o.items), gp: num(o.gp) })) }); void where; };
  if (first) eq(R.get(first.cls)); eq(bg);
  for (const o of out) { const s = c.settled; if (s && !o.done && !o.optional && SAFE(o.key) && Object.hasOwn(s, o.key) && s[o.key] >= (num(o.count) || 1)) { o.optional = true; o.settled = true; } tally(o); }
  return out.map((o, i) => [o, i]).sort((a, b) => (STEP[a[0].step] ?? 9) - (STEP[b[0].step] ?? 9) || (a[0].step === 'level' ? a[0].level - b[0].level : 0) || a[1] - b[1]).map(x => x[0]);
}

/** Write one check() answer. value has the shape that entry's `value` has. */
export function choose(c0, R0, key, value) {
  let c = copy(c0); const R = full(c, R0), p = key.split(':');
  if (key === 'class') { if (value && c.classes[0]?.cls !== value) { const rest = c.classes.slice(1).filter(k => k.cls !== value), old = c.classes[0]; c.classes = [{ cls: value, sub: null, level: old?.level || 1, hp: ['max'] }, ...rest]; if (old) prune(c, R, old.cls); } }
  else if (key === 'multiclass') { for (const id of pickList(value)) if (!c.classes.some(k => k.cls === id)) c = setLevel(c, R0, id, 1); }
  else if (key === 'species' || key === 'background') { if (c[key] !== value) { const old = c[key]; c[key] = value; if (old) for (const k in c.picks) if (k.startsWith(old + ':')) delete c.picks[k]; if (key === 'background') { const b = R.get(value), l = arr(b?.abilities); if (l.length && Object.keys(c.bgBonus).some(a => !l.includes(a))) c.bgBonus = {}; } } }
  else if (key === 'bgBonus' || key === 'base') { c[key] = { ...(key === 'base' ? c.base : {}), ...value }; for (const a in c[key]) if (!c[key][a]) delete c[key][a]; }
  else if (p[0] === 'swap') doSwap(c, key, p, value);
  else if (p[0] === 'sub') return setSub(c, key.slice(4), value);
  else if (p[0] === 'hp') { const k = c.classes.find(x => x.cls === p[1]); if (k) { const l = int(p[2], 1) - 1; while (k.hp.length < l) k.hp.push(k.hp.length || c.classes[0] !== k ? 'avg' : 'max'); k.hp[l] = value; } }
  else if (p[0] === 'spells') { const s = c.spells[p[1]] ||= { cantrips: [], book: [], prepared: [] }; s[p[2]] = ids(value); if (p[2] === 'book') s.prepared = s.prepared.filter(r => s.book.includes(r)); }
  else if (value == null || Array.isArray(value) && !value.length) delete c.picks[key]; else c.picks[key] = value;
  return c;
}
/** value {drop, add}, or null to take a level-up swap back. One swap per key; after-rest swaps (":rest") are not remembered. */
function doSwap(c, key, p, value) {
  const put = (drop, add) => {
    if (p[1] === 'spells') { const l = c.spells[p[2]]?.[p[3]], i = l ? l.indexOf(drop) : -1; if (i < 0 || l.includes(add)) return false; l[i] = add; return true; }
    const mine = Object.keys(c.picks).filter(k => k.startsWith(p[1] + ':') && (p[2] === 'mastery' || k.split(':')[1] === p[2])), lists = mine.map(k => [k, pickList(c.picks[k])]);
    if (p[2] === 'mastery' && !/^weapon:/.test(add)) return false;
    const hit = lists.find(([, l]) => l.includes(drop)); if (!hit) return false; const l = hit[1].map(x => x === drop ? add : x); c.picks[hit[0]] = isObj(c.picks[hit[0]]) ? { ...c.picks[hit[0]], list: l } : l;
    if (!Object.values(c.picks).some(v => pickList(v).includes(drop))) for (const k in c.picks) if (k.startsWith(drop + ':')) delete c.picks[k];
    return true;
  };
  const old = c.picks[key]; if (isObj(old) && old.swap) { delete c.picks[key]; put(old.list[0], old.drop); }
  if (isObj(value) && typeof value.drop === 'string' && typeof value.add === 'string' && value.drop !== value.add && put(value.drop, value.add) && p[p.length - 1] !== 'rest') c.picks[key] = { swap: true, drop: value.drop, list: [value.add] };
}
export function setSub(c0, clsId, subId) { const c = copy(c0), k = c.classes.find(x => x.cls === clsId); if (k && k.sub !== subId) { if (k.sub) for (const q in c.picks) if (q.startsWith(k.sub + ':')) delete c.picks[q]; k.sub = subId || null; } return c; }
function prune(c, R, clsId) {
  if (c.classes.some(k => k.cls === clsId)) return; delete c.spells[clsId]; delete c.now.hd[clsId]; delete c.picks['equip:' + clsId];
  for (const k in c.picks) if (k.startsWith(clsId + ':')) delete c.picks[k];
}
/** Answer everything still open with the first sensible option. */
export function autofill(c0, R0) {
  let c = copy(c0); const R = full(c, R0);
  if (!c.classes.length && R.classes[0]) c = choose(c, R0, 'class', R.classes[0].id);
  if (ABIL.every(a => c.base[a] === 10) && c.method !== 'manual') { const e = R.get(c.classes[0]?.cls), want = [...new Set([...arr(e?.primary).slice(0, 1), ...(e?.ability ? [e.ability] : []), ...arr(e?.primary), 'con', 'dex', 'wis', 'str', 'cha', 'int'])]; [15, 14, 13, 12, 10, 8].forEach((n, i) => c.base[want[i]] = n); }
  for (let pass = 0; pass < 60; pass++) {
    const open = check(c, R0).filter(x => !x.done); if (!open.length) break;
    let did = false;
    for (const d of open) {   // independent answers can go in one pass, dependent ones wait for the next
      const all = d.options.filter(o => !o.off), core = all.filter(o => !(R0.root || R0).more?.has(o.value)), free = core.length >= (d.count || 1) ? core : all; let v;
      if (d.type === 'trait') { const used = new Set(); v = d.groups.flatMap(g => { const keep = g.value.filter(x => g.options.some(o => o.value === x && !o.off) && !used.has(x) && used.add(x)); for (const o of g.options) if (keep.length < g.count && !o.off && !used.has(o.value)) { used.add(o.value); keep.push(o.value); } return keep; }); }
      else if (d.type === 'choice' || d.type === 'spells') { v = d.value.filter(x => all.some(o => o.value === x)); const add = d.type === 'spells' ? [...free].sort((a, b) => (d.schoolMin ? (R.get(b.value)?.school === 'evo') - (R.get(a.value)?.school === 'evo') : 0) || (b.spell || 0) - (a.spell || 0)) : free; for (const o of add) if (v.length < d.count && !v.includes(o.value)) v.push(o.value); v = v.slice(0, d.count); if (d.drop) v = { list: v, drop: d.drop }; }
      else if (d.type === 'asi' || d.type === 'bgBonus') {
        const D = derive(c, R0), e = R.get(c.classes[0]?.cls), pri = [...arr(e?.primary), ...(e?.ability ? [e.ability] : []), 'con', 'dex'], s = {}; let left = d.points;
        const l = [...free].sort((a, b) => ((pri.indexOf(a.value) + 99) % 99) - ((pri.indexOf(b.value) + 99) % 99));
        for (const o of l) { const room = Math.max(0, (d.max || 20) - D.abilities[o.value].natural), n = Math.min(left, d.cap, room); if (n > 0) { s[o.value] = n; left -= n; } }
        if (d.type === 'asi' && left && d.feats) { const f = d.feats.find(o => !o.off); if (f) { c = choose(c, R0, d.key, { feat: f.value }); did = true; break; } }
        for (const o of l) { while (left && num(s[o.value]) < d.cap) { s[o.value] = num(s[o.value]) + 1; left--; } }
        v = d.type === 'asi' ? { asi: s } : s;
      } else if (d.type === 'hp') v = d.die / 2 + 1;
      else if (d.type === 'abilities') { c.method = 'manual'; did = true; break; }
      else v = free[0]?.value;
      if (v == null || JSON.stringify(v) === JSON.stringify(d.value)) continue;
      c = choose(c, R0, d.key, v); did = true; break;
    }
    if (!did) break;
  }
  return c;
}

// ---------- changes, each returns a new character
const LONGER = new Set(['fiendish-resilience']);
/** Stop concentrating: the spell's switched-on effect ends too. */
const dropConc = c => { if (c.now.conc) for (const k in c.fxOn) if (k === c.now.conc) delete c.fxOn[k]; c.now.conc = null; };
/** Effects that run out: every spell shorter than the rest, features such as Rage, and potions. Pact weapons, worn items and "until you choose again" stay. */
function runOut(c, R0, long) {
  const R = full(c, R0); for (const id in c.fxOn) {
    if (id.startsWith('pact:') || c.items.some(i => i.uid === id && itemOf(c, R, i)?.kind !== 'consumable')) continue;
    const e = R.get(id), t = R.type(id); if (!e || LONGER.has(e.slug) || t === 'item' && e.kind !== 'consumable') continue;
    if (t === 'spell' && !long && /(\d+) hours|day|until dispelled/i.test(e.dur || '') && !(/(\d+) hours/.exec(e.dur)?.[1] < 2)) continue;
    delete c.fxOn[id];
  }
}
export const concDC = n => Math.min(30, Math.max(10, Math.floor(n / 2)));
export function condition(c0, slug, on) { const c = copy(c0), s = new Set(c.now.conditions), w = on ?? !s.has(slug); if (w) s.add(slug); else s.delete(slug); if (w && ['incapacitated', 'paralyzed', 'petrified', 'stunned', 'unconscious'].includes(slug)) { dropConc(c); if (c.now.wildBy !== 'polymorph' && c.now.wildBy !== 'true-polymorph' && c.now.wildBy !== 'shapechange') { delete c.now.wild; delete c.now.wildBy; } } if (w && slug === 'unconscious') s.add('prone'); c.now.conditions = [...s]; return c; }
export const toggleCondition = condition;
export function exhaust(c0, n) { const c = copy(c0); c.now.exhaustion = int(c.now.exhaustion + n, 0, 0, 6); return c; }
export function concentrate(c0, ref) { const c = copy(c0); if (c.now.conc !== (ref || null)) dropConc(c); c.now.conc = ref || null; return c; }
/** Pass R (4th) for spells you cast yourself: a concentration spell then also becomes the one you concentrate on. */
export function toggleFx(c0, id, on, R) { let c = copy(c0); const v = on ?? !c.fxOn[id], e = R && full(c, R).get(id); if (e?.conc && R.type(id) === 'spell') { if (v) c = concentrate(c, id); else if (c.now.conc === id) c.now.conc = null; } if (v) c.fxOn[id] = v; else delete c.fxOn[id]; return c; }
/** Lose n hit points. opt.type applies resistance, immunity and vulnerability; opt.crit counts two failed death saves. */
export function damage(c0, R, n, opt = {}) {
  const c = copy(c0), D = derive(c, R); n = Math.max(0, Math.floor(num(n)));
  if (opt.type) { const d = D.defenses; if (d.di.includes(opt.type)) n = 0; else { if (d.dr.includes(opt.type) || d.dr.includes('all')) n = Math.floor(n / 2); if (d.dv.includes(opt.type)) n *= 2; } }
  if (!n) return c;
  const t = Math.min(c.now.temp, n), morph = c.now.wild && /polymorph/.test(c.now.wildBy || ''); c.now.temp -= t; n -= t; if (morph && !c.now.temp) { delete c.now.wild; delete c.now.wildBy; } if (!n) return c;
  if (D.hp.now === 0) { c.now.hp = 0; c.now.death.ok = 0; c.now.death.bad = n >= D.hp.max ? 3 : Math.min(3, c.now.death.bad + (opt.crit ? 2 : 1)); return c; }
  c.now.hp = Math.max(0, D.hp.now - n);
  if (c.now.hp === 0) { dropConc(c); delete c.now.wild; delete c.now.wildBy; c.now.death = { ok: 0, bad: n - D.hp.now >= D.hp.max ? 3 : 0 }; c.now.conditions = [...new Set([...c.now.conditions, 'unconscious', 'prone'])]; }
  return c;
}
export function heal(c0, R, n) {
  const c = copy(c0), D = derive(c, R); n = Math.max(0, Math.floor(num(n))); if (!n || c.now.death.bad >= 3) return c;
  const up = D.hp.now === 0, v = Math.min(D.hp.max, D.hp.now + n); c.now.hp = v >= D.hp.max ? null : v; c.now.death = { ok: 0, bad: 0 }; if (up) c.now.conditions = c.now.conditions.filter(x => x !== 'unconscious');
  return c;
}
/** Temporary hit points never add up: the higher number stays. Pass set=true to force a value. */
export function temp(c0, n, set) { const c = copy(c0); n = int(n, 0, 0, 9999); c.now.temp = set ? n : Math.max(c.now.temp, n); return c; }
export function deathSave(c0, R, d20) {
  const c = copy(c0), D = derive(c, R); if (D.hp.now > 0 || c.now.death.bad >= 3) return c; const d = c.now.death;
  if (d20 >= D.death.critOn) return heal(c, R, 1); if (d20 === 1) d.bad = Math.min(3, d.bad + 2); else if (d20 + D.death.mod >= 10) d.ok = Math.min(3, d.ok + 1); else d.bad = Math.min(3, d.bad + 1);
  return c;
}
/** lvl 1-9, or "pact". back=true gives one back. With R, spending more than the character has does nothing. */
export function spendSlot(c0, lvl, back, R) {
  const c = copy(c0), step = back ? -1 : 1; if (R && !back) { const D = derive(c, R), s = lvl === 'pact' ? D.pact : D.slots[lvl]; if (!s || s.left < 1) return c; }
  if (lvl === 'pact') c.now.pact = Math.max(0, c.now.pact + step); else { const l = int(lvl, 1, 1, 9), v = Math.max(0, num(c.now.slots[l]) + step); if (v) c.now.slots[l] = v; else delete c.now.slots[l]; }
  return c;
}
export function use(c0, R, key, n = 1) {
  const c = copy(c0), D = derive(c, R), r = D.resources.find(x => x.key === key) || D.resources.find(x => x.key.split('#')[0] === key), it = c.items.find(x => x.uid === key);
  if (!r && it) { it.qty = Math.max(0, it.qty - n); return c; }
  const k = r?.key || key, v = Math.max(0, Math.min(r ? r.max : 9999, num(c.now.uses[k]) + n)); if (v) c.now.uses[k] = v; else delete c.now.uses[k]; return c;
}
export function hitDie(c0, R, clsId, rolled) {
  const D = derive(c0, R), h = D.hd.find(x => x.cls === clsId); if (!h || h.left < 1) return copy(c0);
  const c = heal(c0, R, Math.max(1, num(rolled, h.die / 2 + 1) + D.abilities.con.mod)); c.now.hd[clsId] = num(c.now.hd[clsId]) + 1; return c;
}
const giveBack = (c, D, ok) => { for (const r of D.resources) { const m = ok(r); if (!m || !c.now.uses[r.key]) continue; const v = m === true ? 0 : Math.max(0, c.now.uses[r.key] - m); if (v) c.now.uses[r.key] = v; else delete c.now.uses[r.key]; } };
/** opt.dice {clsId: how many}, opt.rolls {clsId: [rolled dice]} or one flat list; without rolls the average is used. */
export function shortRest(c0, R, opt = {}) {
  let c = copy(c0); const flat = Array.isArray(opt.rolls) ? [...opt.rolls] : null; if (derive(c, R).hp.now === 0) return c;
  for (const id in opt.dice || {}) { const own1 = [...arr(opt.rolls?.[id])]; for (let i = 0; i < int(opt.dice[id], 0, 0, 20); i++) c = hitDie(c, R, id, flat ? flat.shift() : own1.shift()); }
  runOut(c, R, false); if (c.now.conc) { const e = full(c, R).get(c.now.conc); if (!/hours|day/i.test(e?.dur || '')) dropConc(c); }
  if (c.now.wild && c.now.wildBy && c.now.wildBy !== 'wild-shape') c = unshift(c);
  const D = derive(c, R); c.now.pact = 0;
  giveBack(c, D, r => r.per === 'sr' || (r.recover ? r.recover === 'all' || Math.max(0, Math.floor(calc(fill(r.recover, D._look)) ?? 0)) : false));
  return c;
}
/** Items that regain a rolled number of charges are rolled (opt.rng for tests), or take opt.regain {key: number}. */
export function longRest(c0, R, opt = {}) {
  const c = copy(c0), D = derive(c, R); if (c.now.death.bad >= 3) return c;
  dropConc(c); runOut(c, R, true);
  Object.assign(c.now, { hp: null, temp: 0, death: { ok: 0, bad: 0 }, slots: {}, pact: 0, hd: {}, conc: null, exhaustion: Math.max(0, c.now.exhaustion - 1) }); delete c.now.wild; delete c.now.wildBy;
  c.now.conditions = c.now.conditions.filter(x => x !== 'unconscious');
  giveBack(c, D, r => ['none', 'qty', 'never'].includes(r.per) || r.destroy ? false : r.regain ? Math.max(0, Math.floor(num(opt.regain?.[r.key] ?? tryRoll(formula(r.regain, D), { rng: opt.rng })?.total, 999))) : true);
  for (const k in c.now.uses) if (!D.resources.some(r => r.key === k)) delete c.now.uses[k];
  if (D._walk.slugs.has('resourceful')) c.now.inspiration = true;
  return c;
}
export function addItem(c0, R0, what, qty = 1) {
  const c = copy(c0), R = full(c, R0), ref = typeof what === 'string' ? what : null, e = ref ? R.get(ref) : mendEntry(copy(what || {}), 'items'); if (!e) return c;
  const solo = ['weapon', 'armor', 'shield', 'container', 'magic'].includes(e.kind) || e.uses || arr(e.pack).length;
  if (ref && !solo) { const same = c.items.find(i => i.ref === ref && !i.over && !i.name && !i.in); if (same) { same.qty += qty; return c; } }
  const row = (r, q, more) => { const it = { uid: uid('i-'), ref: typeof r === 'string' ? r : null, custom: typeof r === 'string' ? null : r, qty: q, equipped: false, attuned: false, ...more }; c.items.push(it); return it; };
  const box = row(ref || e, qty); for (const p of arr(e.pack)) if (R.get(p.ref) && p.ref !== ref) row(p.ref, num(p.qty, 1) * qty, { in: box.uid });
  return c;
}
/** Give the items and gold of a starting equipment option, and remember the pick. */
export function takeEquipment(c0, R0, ownerId, label, picks = {}) {   // picks {index: ref} for entries with `from`
  let c = copy(c0); const e = full(c, R0).get(ownerId), o = arr(e?.equip).find((x, i) => (x.label || String(i)) === label); if (!o) return c;
  for (const [i, x] of arr(o.items).entries()) if (x.ref) c = addItem(c, R0, arr(x.from).includes(picks[i]) ? picks[i] : x.ref, num(x.qty, 1)); else if (x.name) c = addItem(c, R0, { name: x.name, kind: 'gear' }, num(x.qty, 1));
  c.coin.gp += num(o.gp); c.picks[`equip:${ownerId}`] = label;
  const R = full(c, R0), worn = {}; for (const i of c.items) { const k = itemOf(c, R, i)?.kind; if (['armor', 'shield', 'weapon'].includes(k)) { if (!c.items.some(z => z.equipped && itemOf(c, R, z)?.kind === k) && !worn[k]) { i.equipped = true; worn[k] = 1; } } }
  return c;
}
export function setLevel(c0, R0, clsId, n) {
  const c = copy(c0), R = full(c, R0); let k = c.classes.find(x => x.cls === clsId); const others = level(c) - (k?.level || 0); n = Math.max(0, Math.min(20 - others, int(n)));
  if (!n) { c.classes = c.classes.filter(x => x.cls !== clsId); prune(c, R, clsId); return c; }
  if (!k) { k = { cls: clsId, sub: null, level: 0, hp: [] }; c.classes.push(k); }
  const old = k.level; k.level = n; k.hp = arr(k.hp).slice(0, n); if (c.classes[0] === k && !k.hp.length) k.hp = ['max'];
  if (c.hpMode === 'avg') while (k.hp.length < n) k.hp.push('avg');
  if (n < old) {
    const e = R.get(clsId), before = new Set(walk(c0, full(c0, R0)).dec.map(d => d.key)), after = new Set(walk(c, R).dec.map(d => d.key));
    for (const q of before) if (!after.has(q)) delete c.picks[q];
    const owners = new Map(walk(c0, full(c0, R0)).dec.map(d => [d.owner, d.cls]));
    for (const q in c.picks) if (q.startsWith('swap:')) { const z = q.split(':'); if ((z[1] === 'spells' ? z[2] : owners.get(z[1])) === clsId && +z[z.length - 1] > n) delete c.picks[q]; }
    if (n < num(e?.subLevel, 3)) k.sub = null; if (num(c.now.hd[clsId]) > n) c.now.hd[clsId] = n;
  }
  return c;
}
export const removeItem = (c0, id) => { const c = copy(c0), it = c.items.find(x => x.uid === id); c.items = c.items.filter(x => x.uid !== id); for (const x of c.items) if (x.in === id) { if (it?.in) x.in = it.in; else delete x.in; } return c; };
