// Turns a D&D Beyond character sheet (JSON) into a character here. No DOM, works in node.
//   ddbId(text) -> "12345678" or ""          fetchDDB(id) -> the sheet, or an Error with a message for the player
//   looksLikeDDB(obj)                        fromDDB(json, R) -> { character, report: { matched, custom, notes } }
// The sheet is untrusted: text is stripped to a few safe tags, numbers are clamped and only known fields are read.
// Whatever the open rules have is linked to. Everything else on the sheet becomes a homebrew entry inside this one character.
// The final numbers are then compared with the sheet, and differences become labelled bonuses.
import { absorb, settleImport, ABIL, blank, check, choose, derive, mend, withBrew } from './engine.js';

// ---------- small helpers
const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
const arr = (x, max = 600) => Array.isArray(x) ? x.filter(y => y != null).slice(0, max) : [];
const objs = (x, max) => arr(x, max).filter(isObj);
const num = (x, d = 0) => { const n = typeof x === 'number' ? x : typeof x === 'string' && x.trim() !== '' ? Number(x) : NaN; return Number.isFinite(n) ? n : d; };
const int = (x, d = 0, lo = -999, hi = 999999) => Math.max(lo, Math.min(hi, Math.trunc(num(x, d))));
const has = (x) => x !== null && x !== undefined && x !== '' && Number.isFinite(Number(x));
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined;
const mod = s => Math.floor((s - 10) / 2);
const uniq = l => [...new Set(l)];
const slugify = s => String(s || '').toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);
const fold = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['’`]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9+]+/g, ' ').trim();
const rnd = n => { const a = new Uint8Array(n); globalThis.crypto.getRandomValues(a); return [...a].map(x => 'abcdefghijklmnopqrstuvwxyz0123456789'[x % 36]).join(''); };
const hb = () => 'hb-' + rnd(8);
const signed = n => (n < 0 ? '-' : '+') + Math.abs(n);

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', ndash: '–', mdash: '-', hellip: '…', bull: '•', times: '×', eacute: 'é' };
const decode = s => s.replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|[a-z]{2,8});/gi, (m, k) => {
  if (k[0] !== '#') return own(ENT, k.toLowerCase()) ?? m;
  const n = /^#x/i.test(k) ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10); return n > 31 && n < 0x110000 && !(n >= 0xd800 && n < 0xe000) ? String.fromCodePoint(n) : ' ';
});
/** Plain text on one line, for names and labels. */
const plain = (s, max = 160) => typeof s === 'string' || typeof s === 'number' ? decode(String(s).slice(0, 20000).replace(/<[^>]*>/g, ' ')).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max) : '';
/** Plain text that keeps its lines, for notes. */
const lines = (s, max = 12000) => typeof s === 'string' || typeof s === 'number' ? decode(String(s).slice(0, max * 2).replace(/<\s*(br|\/p|\/li|\/h\d)[^>]*>/gi, '\n').replace(/<[^>]*>/g, '')).replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').replace(/[<>]/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, max) : '';
const TAG = { p: 'p', div: 'p', strong: 'strong', b: 'strong', em: 'em', i: 'em', ul: 'ul', ol: 'ol', li: 'li', table: 'table', thead: 'thead', tbody: 'tbody', tr: 'tr', th: 'th', td: 'td', h1: 'h3', h2: 'h3', h3: 'h3', h4: 'h4', h5: 'h4', h6: 'h4', br: 'br' };
/** Keeps a short list of tags with no attributes at all; every other < or > ends up as text or is dropped. */
export function safeHTML(src, max = 6000) {
  if (typeof src !== 'string') return '';
  let s = src.slice(0, 60000).replace(/<!--[\s\S]*?(-->|$)/g, '').replace(/<(script|style|iframe|object|svg|math|template|noscript|title|textarea)\b[\s\S]*?(<\/\1\s*>|$)/gi, '');
  // The sheet's own shorthand: [spell]Shield[/spell], {{savedc:int}}, {{scalevalue}}
  s = s.replace(/\[\/?[a-z]+(;[^\]]*)?\]/gi, '').replace(/\{\{([^{}]{0,200})\}\}/g, (m, k) => /savedc/i.test(k) ? 'your save DC' : /scalevalue/i.test(k) ? 'your current value' : /proficiency/i.test(k) ? 'your Proficiency Bonus' : /modifier:(\w+)/i.test(k) ? `your ${/modifier:(\w+)/i.exec(k)[1].toUpperCase()} modifier` : /classlevel|characterlevel/i.test(k) ? 'your level' : '').replace(/([.,;:]) (?=[.,;:])/g, '$1');
  const out = [], open = []; let n = 0;
  const text = t => { t = t.replace(/\s+/g, ' ').replace(/&(?!(#\d{1,7}|#x[0-9a-f]{1,6}|[a-z]{2,8});)/gi, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); if (n + t.length > max) { t = t.slice(0, Math.max(0, max - n)).replace(/&[^;]*$/, '') + '…'; n = Infinity; } else n += t.length; out.push(t); };
  for (const m of s.matchAll(/<(\/?)([a-z][a-z0-9]*)\b[^<>]*>|([^<]+|<)/gi)) {
    if (n === Infinity) break;
    if (m[3] !== undefined) { text(m[3]); continue; }
    const t = own(TAG, m[2].toLowerCase()); if (!t) continue;
    if (t === 'br') { if (!m[1]) out.push('<br>'); continue; }
    if (!m[1]) { if (t === 'p' && open.includes('p')) { while (open.length) { const q = open.pop(); out.push(`</${q}>`); if (q === 'p') break; } } if (open.length < 40) { out.push(`<${t}>`); open.push(t); } continue; }
    if (!open.includes(t)) continue; let q; do { q = open.pop(); out.push(`</${q}>`); } while (q !== t);
  }
  while (open.length) out.push(`</${open.pop()}>`);
  return out.join('').replace(/<(p|strong|em|li|h3|h4)>\s*<\/\1>/g, '').trim();
}

// ---------- the sheet's own numbers for things
const LONG = { str: 'strength', dex: 'dexterity', con: 'constitution', int: 'intelligence', wis: 'wisdom', cha: 'charisma' };
const abOf = id => ABIL[int(id) - 1] || null;
const SKILL = { acrobatics: 'acr', 'animal-handling': 'ani', arcana: 'arc', athletics: 'ath', deception: 'dec', history: 'his', insight: 'ins', intimidation: 'itm', investigation: 'inv', medicine: 'med', nature: 'nat', perception: 'prc', performance: 'prf', persuasion: 'per', religion: 'rel', 'sleight-of-hand': 'slt', stealth: 'ste', survival: 'sur' };
const SKILL_ID = { 2: 'ath', 3: 'acr', 4: 'slt', 5: 'ste', 6: 'arc', 7: 'his', 8: 'inv', 9: 'nat', 10: 'rel', 11: 'ani', 12: 'ins', 13: 'med', 14: 'prc', 15: 'sur', 16: 'dec', 17: 'itm', 18: 'prf', 19: 'per' };
const ALIGN = ['', 'Lawful Good', 'Neutral Good', 'Chaotic Good', 'Lawful Neutral', 'Neutral', 'Chaotic Neutral', 'Lawful Evil', 'Neutral Evil', 'Chaotic Evil'];
const COND = ['', 'blinded', 'charmed', 'deafened', 'exhaustion', 'frightened', 'grappled', 'incapacitated', 'invisible', 'paralyzed', 'petrified', 'poisoned', 'prone', 'restrained', 'stunned', 'unconscious'];
const DMG_ID = ['', 'bludgeoning', 'piercing', 'slashing', 'necrotic', 'acid', 'cold', 'fire', 'lightning', 'thunder', 'poison', 'psychic', 'radiant', 'force'];
const ADJ = ['bludgeoning', 'piercing', 'slashing', 'lightning', 'thunder', 'poison', 'cold', 'radiant', 'fire', 'necrotic', 'acid', 'psychic'];
const DMG = DMG_ID.slice(1);
const MOVE = ['', 'walk', 'burrow', 'climb', 'fly', 'swim'], INNATE = { walking: 'walk', burrowing: 'burrow', climbing: 'climb', flying: 'fly', swimming: 'swim' };
const SENSE = ['', 'blindsight', 'darkvision', 'tremorsense', 'truesight'];
const SIZE = { 2: 'tiny', 3: 'sm', 4: 'med', 5: 'lg', 6: 'huge', 7: 'grg' }, SIZE_NAME = { tiny: 'tiny', small: 'sm', medium: 'med', large: 'lg', huge: 'huge', gargantuan: 'grg' };
const ACT_TIME = { 1: 'action', 2: 'special', 3: 'bonus', 4: 'reaction', 6: 'minute', 7: 'hour', 8: 'special' };
const RESET = { 1: 'sr', 2: 'lr', 3: 'day', 4: 'charges' };
const perOf = v => typeof v === 'number' ? RESET[v] || 'lr' : /short/i.test(v) ? 'sr' : /long/i.test(v) ? 'lr' : /day|dawn|dusk/i.test(v) ? 'day' : v ? 'charges' : 'lr';
const ARMOR = { 'light-armor': 'lgt', 'medium-armor': 'med', 'heavy-armor': 'hvy', shields: 'shl' };
const KIND = { race: 'species', class: 'class', background: 'background', feat: 'feat', item: 'item' };

// ---------- getting hold of a sheet
/** The number in a pasted link, or the number itself. Only links to the real site count. */
export function ddbId(text) {
  const t = String(text ?? '').trim().slice(0, 400); if (/^\d{6,12}$/.test(t)) return t;
  const m = /^(?:https?:\/\/)?(?:www\.)?(?:dndbeyond\.com|ddb\.ac)\/(?:profile\/[^/?#]+\/)?characters\/(\d{6,12})(?=[/?#]|$)/i.exec(t)
    || /^(?:https?:\/\/)?character-service\.dndbeyond\.com\/character\/v\d+\/character\/(\d{6,12})(?=[/?#]|$)/i.exec(t);
  return m ? m[1] : '';
}
export async function fetchDDB(id) {
  const n = ddbId(id); if (!n) throw new Error('Paste the link to your character, or its number.');
  let r, j = null; try { r = await fetch('/api/ddb?id=' + n, { headers: { accept: 'application/json' } }); } catch { throw new Error('The sheet could not be fetched. Check your connection and try again.'); }
  try { j = await r.json(); } catch { /* not JSON: handled below */ }
  if (!r.ok || !isObj(j?.data)) throw Object.assign(new Error(plain(j?.error, 300) || 'The sheet could not be fetched. Try again later.'), { why: j?.why });
  return j.data;
}
function unwrap(j) {
  for (let i = 0; i < 4 && isObj(j); i++) {
    if (Array.isArray(j.stats) && Array.isArray(j.classes) && (isObj(j.modifiers) || isObj(j.race))) return j;
    j = isObj(j.data) ? j.data : isObj(j.character) ? j.character : isObj(j.ddb) ? j.ddb : null;
  }
  return null;
}
/** Also true for the answer the service gives for a private sheet, so the player gets the right message. */
export const looksLikeDDB = j => !!unwrap(j) || refusal(j);
const refusal = j => isObj(j) && j.success === false && typeof j.message === 'string' && 'data' in j;

// ---------- the import
export function fromDDB(json, R0) {
  const d = unwrap(json);
  if (!d) throw new Error(refusal(json) && /unauthor|private|permission|forbid/i.test(json.message) ? "That sheet is private. In the character's settings, set its privacy to Public, save, then try again." : refusal(json) ? 'There is no character in that file.' : "That doesn't look like a character sheet.");
  const X = new Import(d, R0); return X.run();
}

class Import {
  constructor(d, R0) {
    this.d = d; this.R0 = R0.root || R0; this.c = blank(plain(d.name, 100) || 'Imported character'); this.c.method = 'manual'; this.c.src = 'Import';
    this.report = { matched: [], custom: [], notes: [] }; this.index = new Map(); this.used = new Set();
    this.vals = objs(d.characterValues, 2000); this.placed = new Set();
  }
  R() { return withBrew(this.R0, this.c.brew); }
  note(t) { if (!this.report.notes.includes(t)) this.report.notes.push(t); }
  hit(kind, name) { this.report.matched.push(`${kind}: ${name}`); }
  brew(type, e, kind) {
    const x = { id: hb(), slug: slugify(e.name) || 'custom', ...e }; this.c.brew[type].push(x);
    // withBrew remembers a result by list lengths, and every addition changes a length, so nothing stale is served.
    if (kind) this.report.custom.push(`${kind}: ${x.name}`); return x;
  }
  /** Finds a rules entry by name. Tries the name as written, "X, Y" as "Y X", a singular, and without brackets. */
  find(type, name) {
    if (!this.index.has(type)) { const m = new Map(); for (const e of this.R0[type] || []) for (const k of this.keys(e.name, type)) if (!m.has(k)) m.set(k, e); this.index.set(type, m); }
    const m = this.index.get(type); for (const k of this.keys(name, type)) if (m.has(k)) return m.get(k); return null;
  }
  keys(name, type) {
    const n = plain(name, 200), o = [fold(n)];
    const p = /^([^,(]+),\s*([^,(]+)$/.exec(n); if (p) o.push(fold(`${p[2]} ${p[1]}`));
    if (type === 'items') { o.push(...o.map(x => x.replace(/s$/, '')).filter(x => x.length > 2)); if (/^crossbow bolts?$/.test(o[0])) o.push('bolts'); const q = /^potion of (greater|superior|supreme) healing$/.exec(o[0]); if (q) o.push(`potion of healing ${q[1]}`); }
    if (type === 'feats') { const b = fold(n.replace(/\s*\(.*\)\s*$/, '')); if (b) o.push(b); }
    // The open rules leave out the wizards' names.
    if (type === 'spells') { const q = /^[^\s]+['’]s\s+(.+)$/.exec(n); if (q) { const r = fold(q[1]); o.push(r === 'hand' ? 'arcane hand' : r === 'sword' ? 'arcane sword' : r); } }
    return uniq(o.filter(Boolean));
  }

  run() {
    const { d, c } = this;
    this.sheet();
    this.details();
    this.species();
    this.background();
    this.classes();
    this.feats();
    this.items();
    this.custom();
    c.base = { ...this.base };
    this.answer();
    this.leftovers();
    this.hitPoints();
    this.spells();
    this.settle();
    this.state();
    if (arr(d.creatures).length) this.creatures();
    this.fit();
    const done = settleImport(absorb(mend(this.c), this.R0), this.R0), left = check(done, this.R0).filter(x => !x.done && !x.optional).length;
    if (left) this.note(`${left} ${left === 1 ? 'choice was' : 'choices were'} not made on the sheet yet. Open Edit to finish.`);
    for (const k of ['matched', 'custom']) this.report[k] = uniq(this.report[k]);
    return { character: done, report: this.report };
  }

  // ---------- what the sheet says
  sheet() {
    const { d } = this, M = isObj(d.modifiers) ? d.modifiers : {};
    this.cls = objs(d.classes, 12).filter(k => isObj(k.definition) && int(k.level) > 0).sort((a, b) => (b.isStartingClass === true) - (a.isStartingClass === true));
    let room = 20; for (const k of this.cls) { k.lv = Math.min(room, int(k.level, 1, 1, 20)); room -= k.lv; } this.cls = this.cls.filter(k => k.lv > 0);
    this.level = this.cls.reduce((a, k) => a + k.lv, 0); this.prof = 2 + Math.floor((Math.max(1, this.level) - 1) / 4);
    // The sheet lists class modifiers for every level and for single-class starts too. Keep the ones that apply.
    this.featOf = new Map();
    for (const k of this.cls) for (const f of this.clsFeatures(k)) this.featOf.set(num(f.id), { k, f, lv: int(f.requiredLevel, 1, 0, 20) });
    const ok = m => { const o = this.featOf.get(num(m.componentId)); return !o || o.lv <= o.k.lv && (m.availableToMulticlass !== false || o.k === this.cls[0]); };
    this.mods = [];
    for (const s of ['race', 'class', 'background', 'feat', 'condition']) for (const m of objs(M[s], 3000)) if (s !== 'class' || ok(m)) this.mods.push({ ...m, from: s });
    this.inv = objs(d.inventory, 500).filter(i => isObj(i.definition));
    this.active = i => { const x = i.definition; return x.canAttune ? !!i.isAttuned && (!!i.equipped || !x.canEquip) : !!i.equipped || !x.canEquip && !x.isConsumable; };
    this.itemMods = this.inv.filter(this.active).flatMap(i => objs(i.definition.grantedModifiers, 60).map(m => ({ ...m, from: 'item' })));
    this.all = [...this.mods, ...this.itemMods];
    this.free = m => !m.restriction || !String(m.restriction).trim();
    this.sum = (type, sub, l = this.all) => l.filter(m => m.type === type && m.subType === sub && this.free(m)).reduce((a, m) => a + this.val(m), 0);

    // final ability scores
    const stat = (l, i) => { const v = objs(l, 12).find(x => int(x.id) === i + 1)?.value; return has(v) ? int(v, 0, -30, 30) : null; };
    this.base = {}; this.score = {}; this.over = {};
    ABIL.forEach((a, i) => {
      const sub = LONG[a] + '-score', b = Math.max(1, stat(d.stats, i) ?? 10); let cap = 20;
      for (const m of this.all) if (m.type === 'bonus' && m.subType === 'ability-score-maximum' && int(m.statId) === i + 1) cap += num(m.value) > 20 ? num(m.value) - 20 : num(m.value);
      let add = 0; for (const m of this.all) if (m.type === 'bonus' && m.subType === sub && has(m.value)) { add += int(m.value, 0, -10, 10); const q = /maximum (?:is now |of )(\d+)/i.exec(m.restriction || ''); if (q) cap = Math.max(cap, Math.min(30, +q[1])); }
      // Epic boons may raise a score past 20.
      if (this.mods.some(m => m.from === 'feat' && m.subType === sub && objs(d.feats).some(f => num(f.definition?.id) === num(m.componentId) && /^boon of/i.test(f.definition.name)))) cap = 30;
      const set = Math.max(0, ...this.all.filter(m => m.type === 'set' && m.subType === sub).map(m => num(m.value)));
      this.base[a] = b; const o = stat(d.overrideStats, i); if (o) this.over[a] = Math.max(1, o);
      this.score[a] = o ? Math.max(1, o) : Math.max(1, Math.min(30, Math.max(Math.min(Math.max(cap, b), b + add) + (stat(d.bonusStats, i) ?? 0), set)));
    });
    this.am = a => mod(this.score[a]);

    // hit points: the stored base leaves Constitution out
    const perLevel = this.all.filter(m => m.type === 'bonus' && m.subType === 'hit-points-per-level' && this.free(m)).reduce((a, m) => a + this.val(m) * (this.featOf.get(num(m.componentId))?.k.lv ?? this.level), 0);
    this.hpBase = int(d.baseHitPoints, 0, 0, 9999);
    const fixed = this.all.filter(m => m.type === 'bonus' && m.subType === 'hit-points' && has(m.value ?? m.fixedValue) && this.free(m)).reduce((a, m) => a + this.val(m), 0);
    this.hpOver = num(d.overrideHitPoints) > 0 ? int(d.overrideHitPoints, 0, 1, 9999) : null;
    this.hpMax = this.hpOver ?? Math.max(1, this.hpBase + this.am('con') * this.level + perLevel + fixed + int(d.bonusHitPoints, 0, -999, 9999));

    // proficiencies
    this.traits = new Set(); this.expert = new Set(); this.mastery = new Set(); this.half = false;
    for (const m of this.all) { const t = this.trait(m); if (t && m.type === 'expertise') { this.expert.add(t); this.traits.add(t); } else if (t && m.type !== 'half-proficiency') this.traits.add(t); if (m.type === 'weapon-mastery') { const w = this.weapon(m); if (w) this.mastery.add(w); } if (/^half-proficiency/.test(m.type || '') && /ability-checks/.test(m.subType || '')) this.half = true; }
    for (const a of objs(d.customDefenseAdjustments, 200)) {
      const id = int(a.adjustmentId);
      if (a.type === 1 && COND[id]) this.traits.add('ci:' + COND[id]);
      else if (a.type === 2) { const t = id >= 1 && id <= 12 ? 'dr:' + ADJ[id - 1] : id >= 17 && id <= 28 ? 'di:' + ADJ[id - 17] : id >= 33 && id <= 44 ? 'dv:' + ADJ[id - 33] : id === 47 ? 'dr:force' : null; if (t) this.traits.add(t); else this.note('A resistance or immunity added by hand on the sheet could not be read. Add it here if it matters.'); }
    }
    // skills changed by hand on the sheet
    this.handSkill = {}; for (const v of this.vals) if (num(v.typeId) === 26 && SKILL_ID[num(v.valueId)] && has(v.value)) this.handSkill[SKILL_ID[num(v.valueId)]] = { 1: 0, 2: .5, 3: 1, 4: 2 }[num(v.value)];
    this.names = new Set();
    for (const f of objs(d.feats)) this.names.add(f.definition?.name); for (const k in KIND) for (const o of objs(d.options?.[k])) this.names.add(o.definition?.name);
    const defs = new Map(objs(d.choices?.choiceDefinitions).flatMap(x => objs(x.options, 3000)).map(o => [num(o.id), o]));
    this.choices = []; for (const k in KIND) for (const q of objs(d.choices?.[k])) if (has(q.optionValue)) { const o = defs.get(num(q.optionValue)); const feat = this.featOf.get(num(q.componentId)); if (feat && feat.lv > feat.k.lv) continue; if (o?.label) { this.choices.push({ ...q, name: plain(o.label), desc: o.description }); this.names.add(o.label); } }
    this.names.add(d.race?.fullName); this.names.add(d.race?.subRaceShortName);
    this.nameKeys = new Set([...this.names].filter(Boolean).flatMap(n => this.optKeys(n)));
  }
  val(m) { let v = has(m.value) ? num(m.value) : has(m.fixedValue) ? num(m.fixedValue) : 0; if (!has(m.value) && !has(m.fixedValue) && m.statId && abOf(m.statId) && this.score?.[abOf(m.statId)]) v = mod(this.score[abOf(m.statId)]); return Math.max(-999, Math.min(9999, v)); }
  clsFeatures(k) {
    const own1 = objs(k.classFeatures, 200).map(f => isObj(f.definition) ? { ...f.definition, scale: f.levelScale } : f), base = own1.length ? own1 : [...objs(k.definition.classFeatures, 200)];
    // D&D Beyond often lists the class's own features inside the subclass as well, after the subclass's. Those belong to the class.
    const inSub = objs(k.subclassDefinition?.classFeatures, 100), e = this.find('classes', plain(k.definition.name)), theirs = new Set((e?.adv || []).flatMap(a => a.refs || []).map(r => fold(this.R0.get(r)?.name)).filter(Boolean)), isCore = f => /^(core .+ traits|proficiencies|hit points)$/i.test(plain(f.name)), at = inSub.findIndex(isCore);
    const ofClass = (f, i) => f.isSubClassFeature !== true && at >= 0 && (at > 0 && i >= at || isCore(f) || theirs.has(fold(f.name)) || this.SKIP.test(plain(f.name)));
    const ids = new Set(inSub.filter((f, i) => !ofClass(f, i)).map(f => num(f.id)));
    if (at >= 0) { const have = new Set(base.map(f => num(f.id))); base.push(...inSub.filter(f => !ids.has(num(f.id)) && !have.has(num(f.id)))); }
    return [...base.filter(f => !ids.has(num(f.id))).map(f => ({ ...f, sub: f.isSubClassFeature === true })), ...inSub.filter(f => ids.has(num(f.id))).map(f => ({ ...f, scale: base.find(b => num(b.id) === num(f.id))?.scale, sub: true }))];
  }
  /** A proficiency, language, resistance or immunity modifier as one of our trait keys. */
  trait(m) {
    const s = String(m.subType || ''), t = m.type; if (!s || /^choose/.test(s)) return null;
    if (t === 'resistance' || t === 'immunity' || t === 'vulnerability') { const c = COND.includes(s) && s; if (c) return t === 'immunity' ? 'ci:' + c : null; if (DMG.includes(s)) return { resistance: 'dr:', immunity: 'di:', vulnerability: 'dv:' }[t] + s; return null; }
    if (t === 'language') { const l = this.lang(m.friendlySubtypeName || s); return l && 'languages:' + l; }
    if (t !== 'proficiency' && t !== 'expertise' && t !== 'half-proficiency') return null;
    if (SKILL[s]) return 'skills:' + SKILL[s];
    const sv = ABIL.find(a => s === LONG[a] + '-saving-throws'); if (sv) return 'saves:' + sv;
    if (ARMOR[s]) return 'armor:' + ARMOR[s]; if (s === 'simple-weapons') return 'weapon:sim'; if (s === 'martial-weapons') return 'weapon:mar';
    if (/ability-checks|saving-throws|initiative|self|attacks/.test(s)) return null;
    const w = this.weapon(m); if (w) return 'weapon:' + w;
    const name = plain(m.friendlySubtypeName || s, 60), tool = arr(this.R0.misc.tools).find(x => fold(x.name) === fold(name) || slugify(x.name) === s);
    return tool ? 'tool:' + String(tool.slug).split(':').pop() : 'tool:' + name.replace(/[:;,]/g, '');
  }
  lang(name) {
    const f = fold(name).replace(/^common sign language$/, 'sign').replace(/^thieves cant$/, 'cant').replace(/^deep speech$/, 'deep'); if (!f || /^choose/.test(f)) return '';
    const l = arr(this.R0.misc.languages).find(x => fold(x.name) === f || x.slug === f); return l ? String(l.slug).split(':').pop() : plain(name, 40).replace(/[:;,]/g, '');
  }
  weapon(m) {
    const n = plain(m.friendlySubtypeName || m.subType, 80).replace(/\s*\([^()]*\)\s*$/, ''), e = this.find('items', n) || this.find('items', String(m.subType || '').replace(/-/g, ' '));
    return e && e.kind === 'weapon' && e.base ? e.base : null;
  }

  // ---------- turning the sheet's modifiers into effects of a homebrew entry
  traitAdv(mods, level = 0) {
    const plainT = [], ex = [], ma = [];
    for (const m of mods) { const t = this.trait(m); if (t && m.type !== 'half-proficiency') (m.type === 'expertise' ? ex : plainT).push(t); if (m.type === 'expertise' && t) plainT.push(t); if (m.type === 'weapon-mastery') { const w = this.weapon(m); if (w) ma.push('weapon:' + w); } }
    const a = (fixed, mode) => fixed.length ? [{ id: rnd(8), level, type: 'trait', title: '', fixed: uniq(fixed), pick: [], mode }] : [];
    return [...a(plainT, 'default'), ...a(ex, 'expertise'), ...a(ma, 'mastery')];
  }
  asiAdv(mods, level = 0) {
    const fixed = {}; for (const m of mods) { const a = m.type === 'bonus' && ABIL.find(x => m.subType === LONG[x] + '-score'); if (a && num(m.value) > 0) fixed[a] = (fixed[a] || 0) + int(m.value, 0, 0, 10); }
    return Object.keys(fixed).length ? [{ id: rnd(8), level, type: 'asi', title: 'Ability scores', points: 0, cap: 2, fixed, locked: [], feat: false, max: 20 }] : [];
  }
  fx(mods, clsSlug) {
    const o = [], add = (key, value, mode = 'add') => o.push({ key, mode, value: String(value) });
    for (const m of mods) {
      const s = String(m.subType || ''), t = m.type, when = !this.free(m); let v = has(m.value) ? int(m.value) : has(m.fixedValue) ? int(m.fixedValue) : null;
      const st = abOf(m.statId), f = v != null ? String(v) : st ? `@abilities.${st}.mod` : null, n0 = o.length;
      if (t === 'bonus' && f != null) {
        const sv = ABIL.find(a => s === LONG[a] + '-saving-throws'), ck = ABIL.find(a => s === LONG[a] + '-ability-checks');
        if (s === 'armor-class' || s === 'armored-armor-class' || s === 'unarmored-armor-class') add('system.attributes.ac.bonus', f);
        else if (s === 'speed' || s === 'unarmored-movement' || s === 'speed-walking') add('system.attributes.movement.bonus', f);
        else if (s === 'initiative') add('system.attributes.init.bonus', f);
        else if (s === 'hit-points-per-level') clsSlug ? add('system.attributes.hp.bonuses.overall', `${f} * @classes.${clsSlug}.levels`) : add('system.attributes.hp.bonuses.level', f);
        else if (s === 'hit-points') add('system.attributes.hp.bonuses.overall', f);
        else if (s === 'saving-throws') add('system.bonuses.abilities.save', f); else if (sv) add(`system.abilities.${sv}.bonuses.save`, f);
        else if (s === 'ability-checks') add('system.bonuses.abilities.check', f); else if (ck) add(`system.abilities.${ck}.bonuses.check`, f);
        else if (SKILL[s]) add(`system.skills.${SKILL[s]}.bonuses.check`, f);
        else if (/^passive-/.test(s) && SKILL[s.slice(8)]) add(`system.skills.${SKILL[s.slice(8)]}.bonuses.passive`, f);
        else if (s === 'spell-save-dc') add('system.bonuses.spell.dc', f);
        else if (s === 'spell-attacks') { add('system.bonuses.msak.attack', f); add('system.bonuses.rsak.attack', f); }
        else if (s === 'melee-weapon-attacks') add('system.bonuses.mwak.attack', f); else if (s === 'ranged-weapon-attacks') add('system.bonuses.rwak.attack', f);
        else if (s === 'proficiency-bonus') add('system.attributes.prof', f);
      } else if (t === 'set' || t === 'set-base') {
        const ab = ABIL.find(a => s === LONG[a] + '-score'), mv = /^innate-speed-(\w+)$/.exec(s);
        if (SENSE.includes(s) && v) add(`system.attributes.senses.${s}`, v, 'upgrade');
        else if (ab && v) add(`system.abilities.${ab}.value`, v, 'upgrade');
        else if (mv && INNATE[mv[1]]) { if (INNATE[mv[1]] !== 'walk' || v) add(`system.attributes.movement.${INNATE[mv[1]]}`, v || '@attributes.movement.walk', 'upgrade'); }
        else if (s === 'unarmored-armor-class') add('system.attributes.ac.formulas', `10 + @abilities.dex.mod${st ? ` + @abilities.${st}.mod` : ''}${v ? ' + ' + v : ''}`);
        else if (s === 'minimum-base-armor' && v) add('system.attributes.ac.min', v, 'upgrade');
      } else if (/^half-proficiency/.test(t || '') && s === 'ability-checks') add('flags.dnd5e.jackOfAllTrades', 'true', 'custom');
      else if (t === 'advantage' || t === 'disadvantage') {
        const n = t === 'advantage' ? 1 : -1, sv = ABIL.find(a => s === LONG[a] + '-saving-throws'), ck = ABIL.find(a => s === LONG[a] + '-ability-checks');
        if (s === 'initiative') add('system.attributes.init.roll.mode', n); else if (SKILL[s]) add(`system.skills.${SKILL[s]}.roll.mode`, n); else if (sv) add(`system.abilities.${sv}.save.roll.mode`, n); else if (ck) add(`system.abilities.${ck}.check.roll.mode`, n);
        else if (s === 'saving-throws') for (const a of ABIL) add(`system.abilities.${a}.save.roll.mode`, n);
        else if (s === 'death-saving-throws') add('system.attributes.death.roll.mode', n);
      }
      // A modifier that only counts sometimes is kept, switched off, with its condition.
      if (when) for (const x of o.slice(n0)) { x.off = true; x.when = plain(m.restriction, 100); }
    }
    return o;
  }
  uses(u) {
    if (!isObj(u)) return null; const st = abOf(u.statModifierUsesId), mx = int(u.maxUses, 0, -1, 999); let f = mx > 0 ? String(mx) : '';
    const join = (a, b, op) => !a ? b : op === 2 ? `(${a}) * ${b}` : `${a} + ${b}`;
    if (st) f = join(f, `@abilities.${st}.mod`, u.operator); if (u.useProficiencyBonus) f = join(f, '@prof', u.proficiencyBonusOperator);
    if (!f) return null; return { max: st ? `max(1, ${f})` : f, per: perOf(u.resetType) };
  }
  act(a) {
    const time = ACT_TIME[num(a.activation?.activationType ?? a.activationType)] || 'special', dice = a.dice || a.die || (num(a.diceCount) && num(a.diceType) ? { diceCount: a.diceCount, diceValue: a.diceType, fixedValue: a.fixedValue } : null), ty = DMG_ID[num(a.damageTypeId)] || '';
    const st = abOf(a.abilityModifierStatId ?? a.statId); let f = this.dice(dice); if (!f && num(a.value) > 0 && ty) f = String(int(a.value)); if (f && st && (a.displayAsAttack || num(a.actionType) === 1)) f += ' + @mod';
    const dmg = f ? [{ f, types: ty ? [ty] : [] }] : [], sv = abOf(a.saveStatId), o = { id: rnd(8), name: plain(a.name, 100), time, ability: st || '', dmg };
    if (sv) return { ...o, type: 'save', dc: { ability: [sv], calc: has(a.fixedSaveDc) ? 'flat' : st || 'spellcasting', ...(has(a.fixedSaveDc) ? { flat: int(a.fixedSaveDc, 10, 1, 40) } : {}) }, half: /half/i.test(a.saveSuccessDescription || a.description || a.snippet || '') };
    if (num(a.attackTypeRange) || num(a.rangeId) || a.toHitBonus != null && a.displayAsAttack) return { ...o, type: 'attack', kind: num(a.attackTypeRange ?? a.rangeId) === 2 ? 'ranged' : 'melee' };
    return { ...o, type: dmg.length ? (ty ? 'damage' : 'heal') : 'utility' };
  }
  dice(x) { if (!isObj(x)) return ''; const n = int(x.diceCount, 0, 0, 100), s = int(x.diceValue, 0, 0, 1000), v = int(x.fixedValue, 0, -999, 999); return n && s ? `${n}d${s}${v ? (v > 0 ? ' + ' : ' - ') + Math.abs(v) : ''}` : v > 0 ? String(v) : ''; }

  /** One homebrew feature from a trait, class feature, feat or option on the sheet. */
  feature(def, src, of, mods, clsSlug) {
    const id = num(def.id), acts = Object.values(isObj(this.d.actions) ? this.d.actions : {}).flatMap(l => objs(l)).filter(a => num(a.componentId) === id && id), lu = acts.find(a => a.limitedUse)?.limitedUse, name = plain(def.name) || 'Feature';
    const scales = objs(def.levelScales, 40).filter(s => int(s.level) > 0), vals = {}; for (const s of scales) { const v = this.dice(s.dice || s.die) || (has(s.fixedValue) ? int(s.fixedValue) : ''); if (v) vals[int(s.level, 1, 1, 20)] = v; }
    const dieS = Object.values(vals).some(v => typeof v === 'string');
    const u = this.uses(lu);
    return { name, src, of, level: int(def.requiredLevel, 0, 0, 20), desc: safeHTML(def.description) || safeHTML(def.snippet), uses: u, act: acts.slice(0, 12).map(a => this.act(a)), fx: this.fx(mods, clsSlug),
      adv: [...this.traitAdv(mods), ...this.asiAdv(mods), ...(Object.keys(vals).length ? [{ id: rnd(8), level: 0, type: 'scale', title: name, slug: 'value', kind: dieS ? 'dice' : 'number', values: vals }] : [])] };
  }
  modsOf(id, from) { return this.mods.filter(m => num(m.componentId) === num(id) && (!from || m.from === from) && num(id)); }
  /** Options chosen inside a feature or trait, as extra homebrew features. The open rules' own version wins. */
  optionsOf(id, from, src, of, clsSlug) {
    return objs(this.d.options?.[from]).filter(o => num(o.componentId) === num(id) && isObj(o.definition)).map(o => {
      this.placed.add(fold(o.definition.name)); const e = src === 'class' && this.find('features', o.definition.name); if (e && e.kind) return e.id;
      return this.brew('features', this.feature(o.definition, src, of, this.modsOf(o.definition.id, from), clsSlug)).id;
    });
  }

  // ---------- pieces of the character
  details() {
    const { d, c } = this, t = isObj(d.traits) ? d.traits : {}, n = isObj(d.notes) ? d.notes : {}, D = c.details, one = k => plain(d[k], 100);
    Object.assign(D, { alignment: ALIGN[int(d.alignmentId)] || '', age: one('age'), height: one('height'), weight: one('weight'), eyes: one('eyes'), skin: one('skin'), hair: one('hair'), gender: one('gender'), faith: one('faith'), look: lines(t.appearance), trait: lines(t.personalityTraits), ideal: lines(t.ideals), bond: lines(t.bonds), flaw: lines(t.flaws), story: lines(n.backstory, 19000), xp: int(d.currentXp, 0, 0, 1e7) });
    const parts = l => l.filter(([, v]) => lines(v)).map(([k, v]) => `${k}:\n${lines(v, 6000)}`).join('\n\n');
    D.allies = lines(n.allies) && !lines(n.organizations) && !lines(n.enemies) ? lines(n.allies) : parts([['Allies', n.allies], ['Organizations', n.organizations], ['Enemies', n.enemies]]);
    D.notes = lines(n.otherNotes) && !lines(n.personalPossessions) && !lines(n.otherHoldings) ? lines(n.otherNotes) : parts([['Notes', n.otherNotes], ['Possessions', n.personalPossessions], ['Holdings', n.otherHoldings]]);
    // The two older ways of tracking levels don't matter here, experience only shows when it is in use.
    if (D.xp > 0 && num(d.preferences?.progressionType) === 2) c.opts.xp = true;
  }
  species() {
    const r = this.d.race; if (!isObj(r)) return void this.note('The sheet has no species.');
    const names = uniq([r.fullName, r.baseName, r.baseRaceName].map(x => plain(x)).filter(Boolean)), name = names[0] || 'Species';
    const e = r.isLegacy !== true && !r.isHomebrew && names.map(n => this.find('species', n)).find(Boolean);
    if (e) { this.c.species = e.id; this.hit('Species', e.name); const sz = this.mods.find(m => m.from === 'race' && m.type === 'size'); this.size = SIZE_NAME[fold(sz?.subType)] || SIZE[int(r.sizeId)] || null; return; }
    const w = isObj(r.weightSpeeds?.normal) ? r.weightSpeeds.normal : {}, speed = { walk: int(w.walk, 30, 0, 500) || 30 }; for (const k of MOVE.slice(2)) if (num(w[k]) > 0) speed[k] = int(w[k], 0, 0, 500);
    const refs = [], done = new Set();
    for (const { definition: t } of objs(r.racialTraits, 60)) {
      if (!isObj(t)) continue; done.add(num(t.id)); const mods = this.modsOf(t.id, 'race');
      if (/^(ability score increases?|age|alignment|size|speed|languages?|creature type)$/i.test(plain(t.name)) && !mods.some(m => !this.trait(m) && !/-score$/.test(m.subType || ''))) { for (const m of mods) this.loose(m); continue; }
      refs.push(this.brew('features', this.feature(t, 'species', slugify(name), mods)).id, ...this.optionsOf(t.id, 'race', 'species', slugify(name)));
    }
    const rest = [...(this.looseMods || []), ...this.mods.filter(m => m.from === 'race' && !done.has(num(m.componentId)) && !objs(this.d.options?.race).some(o => num(o.definition?.id) === num(m.componentId)))]; this.looseMods = [];
    const sm = this.mods.find(m => m.from === 'race' && m.type === 'size'), size = SIZE_NAME[fold(sm?.subType)] || SIZE_NAME[fold(r.size)] || SIZE[int(r.sizeId)] || 'med';
    this.c.species = this.brew('species', { name, desc: safeHTML(r.description), size: [size], speed, darkvision: 0, fx: this.fx(rest), adv: [...this.traitAdv(rest), ...this.asiAdv(rest), ...(refs.length ? [{ id: rnd(8), level: 0, type: 'grant', title: 'Traits', refs }] : [])] }, 'Species').id;
  }
  loose(m) { (this.looseMods ||= []).push(m); }
  background() {
    const b = isObj(this.d.background) ? this.d.background : {}, q = b.hasCustomBackground && isObj(b.customBackground) ? b.customBackground : null, f = isObj(b.definition) ? b.definition : null;
    if (!q && !f) return void this.note('The sheet has no background.');
    const name = plain(q?.name || f?.name) || 'Custom background', mods = this.mods.filter(m => m.from === 'background'), now = arr(f?.primaryAbilities).length || objs(f?.grantedFeats).length;
    // Newer backgrounds hand out their scores through a hidden feat.
    this.bgFeats = new Set(objs(f?.grantedFeats).filter(g => /ability score/i.test(g.name || '')).flatMap(g => arr(g.featIds)).map(Number));
    const asi = [...mods, ...this.mods.filter(m => m.from === 'feat' && (this.bgFeats.has(num(m.componentId)) || /ability score improvements?$/i.test(this.featName(m.componentId)) && fold(this.featName(m.componentId)).startsWith(fold(name))))];
    for (const m of asi) { const a = m.type === 'bonus' && ABIL.find(x => m.subType === LONG[x] + '-score'); if (a) this.c.bgBonus[a] = Math.min(3, (this.c.bgBonus[a] || 0) + int(m.value, 0, 0, 3)); if (a && m.from === 'feat') this.bgFeats.add(num(m.componentId)); }
    const e = !q && now && !f.isHomebrew && this.find('backgrounds', name); if (e) { this.c.background = e.id; this.hit('Background', e.name); return; }
    const refs = []; if (f && plain(f.featureName) && f.featureDescription) refs.push(this.brew('features', { name: plain(f.featureName), src: 'background', of: slugify(name), level: 0, desc: safeHTML(f.featureDescription), uses: null, act: [], fx: [], adv: [] }).id);
    this.c.background = this.brew('backgrounds', { name, desc: safeHTML(q?.description || f?.shortDescription || f?.description, 4000), abilities: Object.keys(this.c.bgBonus), feat: null, skills: mods.map(m => this.trait(m)).filter(t => t?.startsWith('skills:')).map(t => t.slice(7)), tools: [], equip: [], fx: this.fx(mods), adv: [...this.traitAdv(mods), ...(refs.length ? [{ id: rnd(8), level: 0, type: 'grant', title: 'Feature', refs }] : [])] }, 'Background').id;
    // Old backgrounds give no scores, so there is nothing to ask for. The engine asks for three points when a background is new to it.
    if (!Object.keys(this.c.bgBonus).length) { const x = this.c.brew.backgrounds.at(-1); x.adv.push({ id: rnd(8), level: 0, type: 'asi', title: '', points: 0, cap: 0, fixed: {}, locked: [], feat: false, max: 20 }); }
  }
  featName(id) { return plain(objs(this.d.feats).find(f => num(f.definition?.id) === num(id))?.definition?.name); }

  classes() {
    this.map = new Map();
    for (const k of this.cls) {
      const f = k.definition, name = plain(f.name) || 'Class', all = this.clsFeatures(k), e = !f.isHomebrew && this.find('classes', name);
      const now = all.some(x => /^core .+ traits$/i.test(plain(x.name))) || arr(f.primaryAbilities).length && !all.some(x => /^(proficiencies|hit points)$/i.test(plain(x.name)));
      let cls, sub = null; const main = all.filter(x => !x.sub), subs = all.filter(x => x.sub);
      if (e && now) { cls = e; this.hit('Class', e.name); } else cls = this.makeClass(k, main, e);
      if (isObj(k.subclassDefinition)) {
        const sn = plain(k.subclassDefinition.name) || 'Subclass', s = cls === e && !k.subclassDefinition.isHomebrew && this.R0.subclasses.find(x => x.cls === e.slug && this.optKeys(x.name).some(q => this.optKeys(sn).includes(q)));
        // Older subclasses can share a name, so the features have to agree as well.
        const native = s && s.adv.flatMap(a => a.refs || []).map(r => this.R0.get(r)?.name).filter(Boolean).map(fold), same = s && native.filter(n => subs.some(x => fold(x.name) === n)).length >= native.length * .5;
        if (s && (same || !subs.length)) { sub = s; this.hit('Subclass', s.name); } else sub = this.makeSub(k, cls, subs, sn);
      }
      this.c.classes.push({ cls: cls.id, sub: sub?.id || null, level: k.lv, hp: [] }); this.map.set(num(k.id), { k, cls, sub, native: cls === e });
      // Optional features and picks from books that the open rules don't have.
      const known = [cls === e ? main : [], sub && !sub.id.startsWith('hb-') ? subs : []].flat();
      for (const x of known) if (int(x.requiredLevel) <= k.lv) for (const o of objs(this.d.options?.class).filter(o => num(o.componentId) === num(x.id) && isObj(o.definition))) this.options1(o, name, cls);
    }
    if (!this.cls.length) this.note('The sheet has no class yet.');
  }
  options1(o, name, cls) { // an option of a class the rules know: usually it is one of the choices, otherwise it is kept as a feature
    const n = plain(o.definition.name), kn = this.optKeys(n), e = this.R0.features.find(x => (x.kind || /:\s/.test(x.name) && x.of === cls.slug) && this.optKeys(x.name).some(q => kn.includes(q))) || this.R0.feats.find(x => this.optKeys(x.name).some(q => kn.includes(q)));
    if (e) return; const mods = this.modsOf(o.definition.id, 'class'), sk = !o.definition.description && mods.every(m => this.trait(m)); if (sk) return;
    (this.more ||= []).push(this.brew('feats', { ...this.feature(o.definition, 'feat', '', mods, cls.slug), cat: 'general', level: 0, prereq: '', repeat: false }, `${name} option`).id);
  }
  SKIP = /^(core .+ traits|proficiencies|hit points|equipment|quick build|starting equipment|(\d+: )?ability score improvement|(\d+: )?epic boon|.+ subclass|subclass feature|(martial|roguish) archetype|creating an? .+|.+ spell list)$/i;
  makeClass(k, main, e) {
    const f = k.definition, name = plain(f.name), slug = e ? e.slug : slugify(name), nm = e && !f.isHomebrew ? `${name} (2014)` : name, r = isObj(f.spellRules) ? f.spellRules : {}, refs = {}, tr = [];
    if (e) this.note(`${name} follows the 2014 rules on your sheet, so its features were brought over as they are instead of the 5.5e ones.`);
    let subLevel = 3; for (const x of objs(k.subclassDefinition?.classFeatures)) subLevel = Math.min(subLevel, int(x.requiredLevel, 3, 1, 20));
    const asi = new Set();
    for (const x of main) {
      const n = plain(x.name), lv = int(x.requiredLevel, 1, 1, 20), mods = lv <= k.lv ? this.modsOf(x.id, 'class') : [];
      if (/ability score improvement|^(\d+: )?epic boon$/i.test(n)) { asi.add(lv); continue; }
      if (this.SKIP.test(n)) { tr.push(...mods); const o = this.optionsOf(x.id, 'class', 'class', slug, slug); if (o.length) (refs[lv] ||= []).push(...o); continue; }
      const id = this.brew('features', this.feature(x, 'class', slug, mods, slug)).id; (refs[lv] ||= []).push(id, ...this.optionsOf(x.id, 'class', 'class', slug, slug));
    }
    if (asi.size === 1 && asi.has(4)) [8, 12, 16, 19].forEach(x => asi.add(x));
    // Skills and saves are already decided, so they are written in rather than asked again.
    const ability = abOf(f.spellCastingAbilityId), casts = f.canCastSpells === true && ability, caster = casts ? this.casterKind(r, name) : 'none', fixedT = this.traitAdv(tr, 1);
    const adv = [{ id: rnd(8), level: 1, type: 'hp', title: '' }, ...fixedT, ...this.asiAdv(tr, 1), ...Object.entries(refs).map(([lv, l]) => ({ id: rnd(8), level: +lv, type: 'grant', title: '', refs: l })), { id: rnd(8), level: subLevel, type: 'subclass', title: 'Subclass' },
      ...[...asi].sort((a, b) => a - b).map(lv => ({ id: rnd(8), level: lv, type: 'asi', title: 'Ability Score Improvement', points: 2, cap: 2, fixed: {}, locked: [], feat: true, max: 20 })), ...(casts ? this.spellScales(r) : [])];
    const T = p => fixedT.flatMap(a => a.fixed).filter(t => t.startsWith(p)).map(t => t.slice(p.length));
    const saves = T('saves:');
    const x = this.brew('classes', { slug, name: nm, desc: safeHTML(f.description, 3000), hd: [4, 6, 8, 10, 12].includes(num(f.hitDice)) ? num(f.hitDice) : 8, primary: arr(f.primaryAbilities).map(abOf).filter(Boolean).concat(e ? e.primary : []).filter((a, i, l) => l.indexOf(a) === i).slice(0, 2), saves, armor: T('armor:'), weapons: T('weapon:'),
      caster, ability: ability || null, prepared: casts ? this.prepFormula(f, ability, slug) : null, subLevel, equip: [], multi: { abilities: e?.multi?.abilities || [], armor: [], weapons: [], skills: 0 }, adv, fx: this.fx(tr, slug), spells: e ? [...arr(e.spells, 2000)] : [], ...(e?.slug === 'wizard' || /spellbook/i.test(f.spellContainerName || '') ? { book: true } : {}) }, 'Class');
    return x;
  }
  casterKind(r, name) {
    const row = arr(arr(r.levelSpellSlots)[9]), n = row.filter(x => num(x) > 0).length; if (/^warlock$/i.test(name) || n === 1) return 'pact';
    const v = num(r.multiClassSpellSlotDivisor, 1); return v >= 3 ? 'third' : v === 2 ? 'half' : 'full';
  }
  spellScales(r) {
    const tab = (l, slug, title) => { const v = {}; let p = null; arr(l, 21).forEach((n, i) => { if (i && num(n) !== p) { v[i] = p = int(n, 0, 0, 99); } }); return Object.values(v).some(Boolean) ? [{ id: rnd(8), level: 1, type: 'scale', title, slug, kind: 'number', values: v }] : []; };
    const pr = tab(r.levelPreparedSpellMaxes, 'max-prepared', 'Prepared Spells');
    return [...tab(r.levelCantripsKnownMaxes, 'cantrips-known', 'Cantrips'), ...(pr.length ? pr : tab(r.levelSpellKnownMaxes, 'max-prepared', 'Spells Known'))];
  }
  prepFormula(f, a, slug) { if (arr(f.spellRules?.levelPreparedSpellMaxes).some(x => num(x))) return `@scale.${slug}.max-prepared`; if (arr(f.spellRules?.levelSpellKnownMaxes).some(x => num(x))) return `@scale.${slug}.max-prepared`; return `max(1, @abilities.${a}.mod + ${num(f.spellRules?.multiClassSpellSlotDivisor, 1) === 2 ? `floor(@classes.${slug}.levels / 2)` : `@classes.${slug}.levels`})`; }
  makeSub(k, cls, subs, name) {
    const s = k.subclassDefinition, slug = slugify(name), refs = {}, r = isObj(s.spellRules) ? s.spellRules : {}, ability = abOf(s.spellCastingAbilityId) || abOf(k.definition.spellCastingAbilityId), casts = s.canCastSpells === true && k.definition.canCastSpells !== true && ability;
    for (const x of subs) { const lv = Math.max(num(cls.subLevel, 3), int(x.requiredLevel, 3, 1, 20)); if (this.SKIP.test(plain(x.name)) && !this.modsOf(x.id).length) continue; const id = this.brew('features', this.feature(x, 'subclass', slug, lv <= k.lv ? this.modsOf(x.id, 'class') : [], cls.slug)).id; (refs[lv] ||= []).push(id, ...this.optionsOf(x.id, 'class', 'subclass', slug, cls.slug)); }
    return this.brew('subclasses', { slug, name, cls: cls.slug, desc: safeHTML(s.description, 3000), ...(casts ? { caster: 'third', ability } : {}), fx: [], adv: [...Object.entries(refs).map(([lv, l]) => ({ id: rnd(8), level: +lv, type: 'grant', title: '', refs: l })), ...(casts ? this.spellScales(r) : [])] }, 'Subclass');
  }

  // ---------- feats
  feats() {
    this.asiMods = []; this.takeFeats = [];
    const g = new Set(); { const b = this.R0.get(this.c.background); if (b?.feat) g.add(b.feat); }
    for (const f of objs(this.d.feats, 80)) {
      const x = f.definition; if (!isObj(x)) continue; const id = num(x.id), name = plain(x.name) || 'Feat'; if (this.bgFeats?.has(id)) continue;
      // D&D Beyond puts this one on every new character and hides it. It only counts once a bargain has been picked.
      if (/(^|: )dark bargain$/i.test(name) && !this.bargain(id)) continue;
      const mods = this.modsOf(id, 'feat');
      if (/ability score improvement/i.test(name)) { this.asiMods.push({ from: num(f.componentId), mods, seen: id }); continue; }
      const e = x.isLegacy !== true && !x.isHomebrew && this.find('feats', name), at = this.featOf.get(num(f.componentId));
      if (e) { this.hit('Feat', e.name); if (g.delete(e.id)) continue; this.takeFeats.push({ ref: e.id, name, at, mods }); continue; }
      // Rows the sheet uses for its own bookkeeping have nothing to show.
      if (!x.description && !x.snippet && !mods.length) continue;
      const o = this.optionsOf(id, 'feat', 'feat', ''), b = this.feature(x, 'feat', '', mods); if (o.length) b.adv.push({ id: rnd(8), level: 0, type: 'grant', title: '', refs: o });
      this.takeFeats.push({ ref: this.brew('feats', { ...b, cat: /^boon of/i.test(name) ? 'epicBoon' : 'general', level: 0, prereq: '', repeat: !!x.isRepeatable }, 'Feat').id, name, at, mods, brew: true });
    }
    // Repeated Ability Score Improvement entries share an id, so their modifiers are only counted once.
    const seen = new Set(); this.pool = {};
    const put = m => { const a = m.type === 'bonus' && ABIL.find(x => m.subType === LONG[x] + '-score'); if (a && !seen.has(m)) { seen.add(m); this.pool[a] = (this.pool[a] || 0) + int(m.value, 0, 0, 10); } };
    this.asiMods.forEach(a => a.mods.forEach(put));
    for (const m of this.mods) if (m.from === 'class') { const o = this.featOf.get(num(m.componentId)); if (o && /ability score improvement/i.test(plain(o.f.name))) put(m); }
  }

  // ---------- choices the rules ask about, answered from the sheet
  optKeys(n) {
    const s = plain(n), a = [fold(s), fold(s.replace(/\s*\(.*\)\s*/g, ' '))], b = /\(([^)]+)\)/.exec(s); if (b) a.push(fold(b[1])); const c2 = /^[^:]+:\s+(.+)$/.exec(s); if (c2) a.push(fold(c2[1]));
    const cut = x => x.replace(/^(eldritch invocation|invocation|metamagic|maneuver|fighting style|druidic warrior|circle of the|school of|oath of|path of the|college of|way of the|warrior of the|order of the|the)\s+/, '').replace(/\s+(lineage|legacy|ancestor|ancestry|heritage|spell|patron|sorcery|domain|metamagic)$/, '').replace(/\s+dragon$/, '');
    return uniq([...a, ...a.map(cut)].filter(x => x.length > 2));
  }
  answer() {
    const feats = [...this.takeFeats], pool = this.pool, tried = new Set();
    for (let pass = 0; pass < 80; pass++) {
      const open = check(this.c, this.R0).filter(x => !x.done && !tried.has(x.key + '|' + x.type) && !['abilities', 'equipment', 'spells', 'class', 'species', 'background', 'bgBonus', 'multiclass', 'hp', 'subclass'].includes(x.type)); if (!open.length) break;
      let did = false;
      for (const q of open) {
        let v = null;
        if (q.type === 'asi' && q.feats) {
          // Feats the sheet ties to this level first, then the ones it doesn't place anywhere.
          const own1 = x => this.map.get(num(x.k.id))?.cls.id === q.cls && x.lv === q.level, ok = x => { const t = q.feats.find(o => o.value === x.ref); return !!t; };
          let i = feats.findIndex(x => x.at && own1(x.at) && ok(x)); const later = Object.values(pool).reduce((a, b) => a + b, 0), slots = open.filter(z => z.type === 'asi' && z.feats).length;
          if (i < 0 && later < slots * 2) i = feats.findIndex(x => ok(x) && !(x.at && !/ability score|epic boon|feat/i.test(plain(x.at.f.name))) && !this.originFeat(x));
          if (i >= 0) v = { feat: feats.splice(i, 1)[0].ref };
          else { const s = {}; let left = q.points; for (const a of ABIL.filter(x => pool[x] > 0).sort((x, y) => pool[y] - pool[x])) { const n = Math.min(left, q.cap, pool[a]); if (n > 0) { s[a] = n; pool[a] -= n; left -= n; } } if (Object.keys(s).length) v = { asi: s }; }
        } else if (q.type === 'asi') {
          const f = this.takeFeats.find(x => x.ref === String(q.owner).split('#')[0]), s = {}; let left = q.points; for (const m of f?.mods || []) { const a = ABIL.find(x => m.subType === LONG[x] + '-score'); if (a && left > 0 && m.type === 'bonus') { const n = Math.min(left, q.cap, int(m.value, 0, 0, 5)); s[a] = n; left -= n; } } if (Object.keys(s).length) v = { asi: s };
        } else if (q.type === 'choice') {
          this.taken1 ||= new Set(); const fit = q.options.filter(o => !o.off && !q.value.includes(o.value) && !(this.taken1.has(o.value) && this.timesOn(o.label) < 2) && (q.options[0].spell !== undefined || this.optKeys(o.label).some(k => this.nameKeys.has(k)))), spell = q.options.some(o => this.R0.type(o.value) === 'spell');
          const l = (spell ? this.grantedSpells(q, fit) : fit.sort((a, b) => this.closest(b.label) - this.closest(a.label))).slice(0, Math.max(0, q.count - q.value.length)).map(o => o.value);
          if (!l.length && q.sub === 'option' && q.count - q.value.length === 1) { const only = q.options.filter(o => !o.off && !q.value.includes(o.value)); if (only.length === 1) l.push(only[0].value); }
          if (l.length) { l.forEach(x => this.taken1.add(x)); v = [...q.value, ...l]; const got = new Set(l); for (let i = feats.length; i--;) if (got.has(feats[i].ref)) feats.splice(i, 1); }
        } else if (q.type === 'trait') {
          v = []; const taken = new Set(q.value); for (const g of q.groups) { const l = g.options.filter(o => !o.off && this.owns(o.value, q.mode) && !taken.has(o.value)); const mine = [...g.value]; for (const o of l) if (mine.length < g.count) { mine.push(o.value); taken.add(o.value); } if (mine.length < g.count && g !== q.groups.at(-1)) { v = null; break; } v.push(...mine); }
          if (v && v.length <= q.value.length) v = null;
        } else if (q.type === 'size') v = q.options.some(o => o.value === this.size) ? this.size : null;
        else if (q.type === 'ability') { const n = fold(this.R().get(String(q.owner).split('#')[0])?.name), s = this.outside().find(x => fold(x.from).startsWith(n) || n.startsWith(fold(x.from))) || this.outside().find(x => x.src === 'race'); v = s?.ability && q.options.some(o => o.value === s.ability) ? s.ability : null; }
        tried.add(q.key + '|' + q.type); if (!v) continue;
        this.c = choose(this.c, this.R0, q.key, v); did = true; break;
      }
      if (!did) { if (open.every(q => tried.has(q.key + '|' + q.type))) break; }
    }
    const ownd = new Set(derive(this.c, this.R0).features.map(f => f.ref));
    for (const x of feats) if (!ownd.has(x.ref) || this.R0.get(x.ref)?.repeat && feats.filter(y => y.ref === x.ref).indexOf(x) > 0) this.c.extraFeats.push(x.ref);
    for (const id of this.more || []) this.c.extraFeats.push(id);
    // Feats added here can ask questions of their own.
    if (!this.again && this.c.extraFeats.length) { this.again = true; this.takeFeats = this.takeFeats.filter(x => this.c.extraFeats.includes(x.ref)); const keep = [...this.c.extraFeats]; const t = this.takeFeats; this.takeFeats = t.map(x => ({ ...x })); this.answerOnly(); this.c.extraFeats = keep; }
  }
  answerOnly() { const l = this.more; this.more = []; const f = this.takeFeats; const real = this.c.extraFeats; this.answer(); this.c.extraFeats = real; this.more = l; this.takeFeats = f; }
  originFeat(x) { return this.R0.get(x.ref)?.cat === 'origin' && this.level < 4; }
  bargain(id) { return objs(this.d.options?.feat).some(x => num(x.componentId) === id) || objs(this.d.choices?.feat).some(q => num(q.componentId) === id && has(q.optionValue)); }
  timesOn(label) { const k = fold(label); return Object.values(isObj(this.d.options) ? this.d.options : {}).flatMap(l => objs(l)).filter(x => fold(plain(x.definition?.name)) === k).length; }
  closest(label) { return this.names.has(label) || [...this.names].some(n => fold(n) === fold(label)) ? 1 : 0; }
  owns(v, mode) { const p = String(v).split(':'), k = p[0] === 'weapon' && p.length > 2 || p[0] === 'tool' || p[0] === 'languages' ? `${p[0]}:${p.at(-1)}` : v; if (mode === 'mastery') return this.mastery.has(p.at(-1)); if (p[0] === 'skills' && own(this.handSkill, p[1]) === 0) return false; return mode === 'expertise' ? this.expert.has(k) : this.traits.has(k); }
  /** Spells that a feat, species or feature hands out, as the sheet lists them. */
  outside() {
    if (this._out) return this._out; const o = [], S = isObj(this.d.spells) ? this.d.spells : {};
    const nameOf = (src, id) => { const l = { feat: objs(this.d.feats).map(f => f.definition), race: objs(this.d.race?.racialTraits).map(t => t.definition), class: [...this.featOf.values()].map(x => x.f), item: this.inv.map(i => i.definition), background: [this.d.background?.definition] }[src] || []; const opt = objs(this.d.options?.[src]).find(x => num(x.definition?.id) === num(id)); return plain(l.find(x => num(x?.id) === num(id))?.name || opt?.definition?.name) || { race: plain(this.d.race?.fullName), item: 'Item', class: 'Class feature', feat: 'Feat', background: 'Background' }[src]; };
    for (const src of ['race', 'class', 'background', 'feat', 'item']) for (const s of objs(S[src], 200)) if (isObj(s.definition)) { if (src === 'item') { const i = this.inv.find(z => num(z.definition.id) === num(s.componentId)); if (i && !this.active(i)) continue; } const at = this.featOf.get(num(s.componentId)); if (at && at.lv > at.k.lv) continue; o.push({ src, s, from: nameOf(src, s.componentId), ability: abOf(s.spellCastingAbilityId) }); }
    return this._out = o;
  }
  grantedSpells(q, _fit) { const l = this.outside().filter(x => x.src !== 'item').map(x => this.find('spells', x.s.definition.name)?.id).filter(Boolean); return q.options.filter(o => !o.off && l.includes(o.value) && !q.value.includes(o.value)); }

  // ---------- things
  itemEntry(i) {
    const x = i.definition, w = plain(x.name) || 'Item', b = Math.max(1, num(x.bundleSize, 1)), props = objs(x.properties).map(p => fold(p.name)), P = { ammunition: 'amm', finesse: 'fin', heavy: 'hvy', light: 'lgt', loading: 'lod', reach: 'rch', special: 'spc', thrown: 'thr', 'two handed': 'two', versatile: 'ver' };
    const ft = fold(x.filterType), weapon = ft === 'weapon' || isObj(x.damage) && num(x.attackType) > 0, armor = ft === 'armor' || num(x.armorTypeId) > 0 && num(x.armorClass) > 0, shield = armor && (num(x.armorTypeId) === 4 || /shield/i.test(x.type || x.baseArmorName || ''));
    const g = objs(x.grantedModifiers, 60), magic = Math.max(0, ...g.filter(m => m.type === 'bonus' && m.subType === (armor ? 'armor-class' : 'magic')).map(m => int(m.value, 0, 0, 10))), fxm = g.filter(m => !(m.type === 'bonus' && m.subType === 'magic') && !(armor && m.type === 'bonus' && m.subType === 'armor-class'));
    const dice = isObj(x.damage) ? x.damage : null, base = this.find('items', x.type || x.baseArmorName) , vers = objs(x.properties).find(p => fold(p.name) === 'versatile'), vd = /(\d+)d(\d+)/.exec(vers?.notes || ''), type = fold(x.damageType), ranged = num(x.attackType) === 2;
    const e = { name: w, kind: weapon ? 'weapon' : shield ? 'shield' : armor ? 'armor' : x.isContainer ? 'container' : x.isConsumable || /potion|scroll/.test(ft) ? 'consumable' : fold(x.subType) === 'tool' ? 'tool' : x.magic ? 'magic' : 'gear', sub: '', base: '', desc: safeHTML(x.description), weight: Math.round(num(x.weight) / b * 1000) / 1000, cost: Math.round(num(x.cost) / b * 1000) / 1000, rarity: /^common$/i.test(x.rarity || '') && !x.magic ? '' : fold(x.rarity).replace('varies', ''), attune: x.canAttune === true, dmg: null, vers: null, range: null, props: uniq([...props.map(p => P[p]).filter(Boolean), ...(x.magic ? ['mgc'] : [])]), mastery: null, armor: null, magic, uses: this.uses(i.limitedUse), act: [], fx: this.fx(fxm) };
    if (weapon) {
      e.sub = `${num(x.categoryId) === 1 ? 'simple' : num(x.categoryId) === 2 ? 'martial' : base?.kind === 'weapon' ? base.sub.slice(0, -1) : 'martial'}${ranged ? 'R' : 'M'}`; e.base = base?.kind === 'weapon' ? base.base : ''; e.mastery = base?.mastery || null;
      const extra = g.filter(m => m.type === 'damage' && this.free(m) && (m.dice || has(m.value))).map(m => ({ f: this.dice(m.dice) || String(int(m.value)), type: DMG.includes(m.subType) ? m.subType : '' })); if (extra.length) e.extraDmg = extra;
      e.dmg = dice || has(x.fixedDamage) ? { n: int(dice?.diceCount, 0, 0, 40), d: int(dice?.diceValue, 0, 0, 100), type: DMG.includes(type) ? type : '', ...(num(dice?.fixedValue ?? x.fixedDamage) ? { bonus: String(int(dice?.fixedValue ?? x.fixedDamage)) } : {}) } : { n: 0, d: 0, type: '' }; if (vd) e.vers = { n: +vd[1], d: +vd[2] };
      e.range = ranged ? { near: int(x.range, 20), far: int(x.longRange, 0) } : { reach: e.props.includes('rch') ? 10 : 5, ...(e.props.includes('thr') ? { near: int(x.range, 20), far: int(x.longRange, 60) } : {}) }; e.act = [{ id: rnd(8), type: 'attack', time: 'action', ability: '', kind: ranged ? 'ranged' : 'melee', base: true }];
    }
    if (armor) { const t = shield ? 'shield' : num(x.armorTypeId) === 1 || /light/i.test(x.type || '') ? 'light' : num(x.armorTypeId) === 2 || /medium/i.test(x.type || '') ? 'medium' : 'heavy'; e.sub = t; e.base = base?.kind === 'armor' ? base.base : ''; e.armor = { ac: int(x.armorClass, shield ? 2 : 10, 0, 40), dex: t === 'light' ? null : t === 'medium' ? 2 : 0, type: t, str: int(x.strengthRequirement, 0, 0, 30), stealthDis: num(x.stealthCheck) === 2, magic }; }
    if (e.uses && !e.act.length) e.act = [{ id: rnd(8), type: 'utility', name: w, time: 'action', use: 1 }];
    return e;
  }
  items() {
    const { c, d } = this, uid = new Map(), made = new Map(), hand = (id, t) => this.vals.find(v => num(v.typeId) === t && num(v.valueId) === num(id) && v.value !== null && v.value !== '')?.value;
    for (const i of this.inv) uid.set(num(i.id), 'i-' + rnd(10)); this.uid = uid; const known = new Set();
    for (const i of this.inv) {
      const x = i.definition, name = plain(x.name) || 'Item'; known.add(fold(name)); let e = !x.isHomebrew && !x.isCustomItem && this.find('items', name), over = null, kn = null;
      if (e && /\+1, \+2/.test(e.name)) e = null;
      if (!e && !x.isHomebrew && !x.isCustomItem) { // "Longsword, +1" is a longsword with a bonus
        const m = /^(.*?),?\s*\+([123])$/.exec(name) || (/^\+([123])\s+(.*)$/.exec(name) ? [0, name.slice(3), name[1]] : null), b = m && this.find('items', m[1]);
        if (b && !b.rarity && ['weapon', 'armor', 'shield', 'ammo'].includes(b.kind)) { e = b; kn = name; over = { magic: +m[2], rarity: fold(x.rarity) || ['', 'uncommon', 'rare', 'very rare'][+m[2]], props: uniq([...arr(b.props), 'mgc']), ...(b.armor ? { armor: { magic: +m[2] } } : {}), ...(x.canAttune ? { attune: true } : {}) }; }
      }
      const it = { uid: uid.get(num(i.id)), ref: null, custom: null, qty: int(i.quantity, 1, 0, 99999), equipped: !!i.equipped, attuned: !!i.isAttuned };
      if (e) { it.ref = e.id; this.hit('Item', name); }
      else { const k = num(x.id) + '|' + name; if (!made.has(k)) made.set(k, this.brew('items', this.itemEntry(i), 'Item').id); it.ref = made.get(k); }
      if (kn) it.name = kn; const nm = plain(hand(i.id, 8), 120), nt = lines(hand(i.id, 9), 2000), wt = hand(i.id, 22), ct = hand(i.id, 19); if (nm) it.name = nm; if (nt) it.notes = nt;
      if (has(wt)) over = { ...over, weight: Math.max(0, num(wt)) }; if (has(ct)) over = { ...over, cost: Math.max(0, num(ct)) };
      if (has(hand(i.id, 12)) || has(hand(i.id, 10))) this.note(`${it.name || name} had a hand-made attack or damage bonus on the sheet. Check its numbers.`);
      if (over) it.over = over;
      const box = uid.get(num(i.containerEntityId)); if (box && box !== it.uid) it.in = box;
      const spent = int(i.limitedUse?.numberUsed ?? i.chargesUsed, 0, 0, 999); if (spent) c.now.uses[it.uid] = spent;
      if (isObj(i.currency)) this.coin(i.currency); c.items.push(it);
    }
    for (const x of objs(d.customItems, 200)) { const name = plain(x.name) || 'Custom item'; if (this.inv.some(i => i.definition.isCustomItem && fold(i.definition.name) === fold(name))) continue; const e = this.brew('items', { name, kind: 'gear', sub: '', base: '', desc: safeHTML(x.description), weight: Math.max(0, num(x.weight)), cost: Math.max(0, num(x.cost)), rarity: '', attune: false, dmg: null, vers: null, range: null, props: [], mastery: null, armor: null, magic: 0, uses: null, act: [], fx: [] }, 'Item'); c.items.push({ uid: 'i-' + rnd(10), ref: e.id, custom: null, qty: int(x.quantity, 1, 0, 99999), equipped: false, attuned: false, ...(lines(x.notes) ? { notes: lines(x.notes, 2000) } : {}) }); }
    this.coin(d.currencies);
  }
  coin(x) { if (isObj(x)) for (const k in this.c.coin) this.c.coin[k] += int(x[k], 0, 0, 1e8); }
  custom() { // actions and proficiencies the player wrote in themselves
    for (const a of objs(this.d.customActions, 40)) { const name = plain(a.name) || 'Custom action', act = this.act(a), e = this.brew('feats', { name, cat: 'general', level: 0, prereq: '', repeat: false, desc: safeHTML(a.description) || safeHTML(a.snippet), uses: null, act: [act], fx: [], adv: [] }, 'Custom action'); (this.more ||= []).push(e.id); }
    for (const p of objs(this.d.customProficiencies, 60)) { const n = plain(p.name, 60).replace(/[:;,]/g, ''); if (!n) continue; const t = num(p.type); if (t === 3) this.traits.add('languages:' + this.lang(n)); else if (t === 2 || t === 4 || t === 5) this.traits.add('tool:' + n); else if (t === 1) this.note(`The custom skill ${n} has no place on this sheet. It was added to the notes.`), this.c.details.notes = (this.c.details.notes + `\n\nCustom skill: ${n}`).trim(); else this.traits.add('tool:' + n); }
  }

  // ---------- making the numbers agree
  /** Proficiencies the sheet has and nothing here explains go into one feat, so they stay visible and can be removed. */
  leftovers() {
    const D = derive(this.c, this.R0), W = D._walk, miss = [...this.traits].filter(t => !W.traits.has(t) && !(t.startsWith('skills:') && own(this.handSkill, t.slice(7)) !== undefined));
    const got = { armor: D.profs.armor, weapon: D.profs.weapons, tool: D.profs.tools, languages: D.profs.languages, dr: D.defenses.dr, di: D.defenses.di, dv: D.defenses.dv, ci: D.defenses.ci };
    const covered = t => { const [k, v] = [t.slice(0, t.indexOf(':')), t.slice(t.indexOf(':') + 1)]; if (k === 'saves') return D.abilities[v]?.saveProf; if (k === 'weapon' && !['sim', 'mar'].includes(v)) { const e = this.R0.items.find(x => x.base === v && x.kind === 'weapon'); if (e && D.profs.weapons.includes(e.sub.slice(0, 3))) return true; } return got[k]?.includes(v); };
    const more = miss.filter(t => !covered(t)), ex = [...this.expert].filter(t => !W.expert.has(t) && !(t.startsWith('skills:') && own(this.handSkill, t.slice(7)) !== undefined)), ma = [...this.mastery].filter(w => !D.mastery.includes(w));
    if (!more.length && !ex.length && !ma.length) return;
    const a = (fixed, mode) => fixed.length ? [{ id: rnd(8), level: 0, type: 'trait', title: '', fixed, pick: [], mode }] : [];
    const e = this.brew('feats', { name: 'Training from the imported sheet', cat: 'general', level: 0, prereq: '', repeat: false, desc: '<p>Proficiencies, languages and resistances that were on the imported sheet and don’t come from anything else here.</p>', uses: null, act: [], fx: [], adv: [...a(more, 'default'), ...a(ex, 'expertise'), ...a(ma.map(w => 'weapon:' + w), 'mastery')] }); this.c.extraFeats.push(e.id);
  }
  hitPoints() { // fits the sheet's rolled total into one number per level
    const die = this.c.classes.map(k => num(this.R().get(k.cls)?.hd, 8)), n = this.level; if (!n) return;
    const avg = this.c.classes.reduce((a, k, i) => a + (i ? 0 : die[0]) + (k.level - (i ? 0 : 1)) * (die[i] / 2 + 1), 0);
    if (this.hpOver || !this.hpBase || avg === this.hpBase) { this.c.classes.forEach((k, i) => { k.hp = Array.from({ length: k.level }, (_, l) => !i && !l ? 'max' : 'avg'); }); return; }
    this.c.hpMode = 'manual'; let left = this.hpBase - die[0], slots = n - 1;
    this.c.classes.forEach((k, i) => { k.hp = Array.from({ length: k.level }, (_, l) => { if (!i && !l) return 'max'; const rest = slots - 1, v = Math.max(1, Math.min(die[i], Math.round(left / slots), left - rest)); slots--; left -= v; return v; }); });
    // Uneven dice can leave a remainder; hand it to levels with room.
    for (let i = 0; i < 400 && left; i++) { let moved = false; this.c.classes.forEach((k, ci) => k.hp.forEach((v, l) => { if (typeof v !== 'number' || !left) return; const w = v + Math.sign(left); if (w >= 1 && w <= die[ci]) { k.hp[l] = w; left -= Math.sign(left); moved = true; } })); if (!moved) break; }
  }
  bonus(key, value, label = 'From the imported sheet', mode) { if (value) this.c.bonus.push({ key, value, label, ...(mode ? { mode } : {}) }); }
  settle() {
    const { c, d } = this, D = () => derive(this.c, this.R0); let x = D();
    for (const a of ABIL) { if (this.over[a]) { c.over['abilities.' + a] = this.over[a]; if (x.abilities[a].score !== this.over[a]) this.note(`${LONG[a][0].toUpperCase() + LONG[a].slice(1)} was set by hand to ${this.over[a]} on the sheet, so it is set by hand here too.`); } else { const n = this.score[a] - x.abilities[a].score; if (n) { this.bonus(a, n); this.note(`${LONG[a][0].toUpperCase() + LONG[a].slice(1)} needed ${signed(n)} to match the sheet's ${this.score[a]}.`); } } }
    // skills and saves changed by hand
    for (const s in this.handSkill) { const p = this.handSkill[s]; if (x.skills[s] && p !== undefined && x.skills[s].prof !== p) c.over[`skills.${s}.prof`] = p; }
    for (const s in SKILL) { const k = SKILL[s], want = own(this.handSkill, k) ?? (this.expert.has('skills:' + k) ? 2 : this.traits.has('skills:' + k) ? 1 : 0), now = x.skills[k].prof; if (own(this.handSkill, k) === undefined && now > want && now >= 1) { c.over[`skills.${k}.prof`] = want || (this.half ? .5 : 0); this.note(`${x.skills[k].name} is not trained on the sheet, so it was turned off here.`); } }
    for (const v of this.vals) {
      const t = num(v.typeId), k = SKILL_ID[num(v.valueId)], a = abOf(v.valueId), n = int(v.value, 0, -99, 99), lab = plain(v.notes, 60) || 'From the imported sheet'; if (!has(v.value)) continue;
      if ((t === 24 || t === 25) && k) this.bonus('skills.' + k, n, lab); else if (t === 23 && k) c.over['skills.' + k] = n; else if (t === 27 && k && abOf(v.value)) c.over[`skills.${k}.ability`] = abOf(v.value);
      else if ((t === 39 || t === 40) && a) this.bonus('saves.' + a, n, lab); else if (t === 38 && a) c.over['saves.' + a] = n;
      else if (t === 41 && a) { const p = num(v.value) >= 3; if (p && !x.abilities[a].saveProf) this.bonus(`system.abilities.${a}.proficient`, 1, lab); }
    }
    x = D();
    // speeds and senses only go up: a lower number usually means the rules here know something the sheet's data doesn't say
    const sp = this.speeds(), walk = sp.walk - x.speed.walk; if (walk > 0) this.bonus('speed', walk); for (const k of ['fly', 'swim', 'climb', 'burrow']) if (sp[k] > (x.speed[k] || 0) + (walk > 0 && x.speed[k] ? walk : 0)) this.bonus('system.attributes.movement.' + k, sp[k], undefined, 'upgrade');
    for (const s of objs(d.customSpeeds, 10)) { const k = MOVE[int(s.movementId)], v = int(s.distance, 0, 0, 1000); if (k === 'walk' && v) c.over['speed.walk'] = v; else if (k && v) this.bonus('system.attributes.movement.' + k, v, undefined, 'override'); }
    for (const s of SENSE.slice(1)) { const v = Math.max(0, ...this.all.filter(m => /^set/.test(m.type || '') && m.subType === s).map(m => num(m.value)), 0) + this.sum('bonus', s); if (v > (x.senses[s] || 0)) c.over['senses.' + s] = v; }
    for (const s of objs(d.customSenses, 10)) if (SENSE[int(s.senseId)] && num(s.distance) > 0) c.over['senses.' + SENSE[int(s.senseId)]] = int(s.distance, 0, 0, 2000);
    // armour class
    const byHand = this.vals.find(v => num(v.typeId) === 1 && has(v.value)), acx = this.vals.filter(v => [2, 3].includes(num(v.typeId)) && num(v.value)); for (const v of acx) this.bonus('ac', int(v.value, 0, -20, 20), plain(v.notes, 60) || 'From the imported sheet');
    if (byHand) { c.over.ac = int(byHand.value, 10, 0, 60); this.note(`Armor Class was set by hand to ${c.over.ac} on the sheet, so it is set by hand here too.`); }
    else { const want = this.ac(), now = D().ac.value; if (want > now) { this.bonus('ac', want - now); this.note(`Armor Class needed ${signed(want - now)} to match the sheet's ${want}.`); } else if (want < now) this.note(`Armor Class comes to ${now} here and about ${want} on the sheet. Check which is right.`); }
    // hit points
    if (this.hpOver) { c.over['hp.max'] = this.hpOver; this.note(`Maximum hit points were set by hand to ${this.hpOver} on the sheet, so they are set by hand here too.`); }
    else { const n = this.hpMax - D().hp.max, b = int(d.bonusHitPoints, 0, -999, 9999); if (n) { this.bonus('hp', n, n === b ? 'Bonus from the imported sheet' : undefined); if (n !== b) this.note(`Maximum hit points needed ${signed(n)} to match the sheet's ${this.hpMax}.`); } }
    // spell slots, only when the class table differs
    const cast = [...this.map.values()].filter(m => m.k.definition.canCastSpells || m.k.subclassDefinition?.canCastSpells);
    if (cast.length === 1) { const { k } = cast[0], r = (k.definition.canCastSpells ? k.definition : k.subclassDefinition).spellRules, row = arr(arr(r?.levelSpellSlots)[k.lv]), y = D(); if (row.length && !y.pact) for (let l = 1; l <= 9; l++) if (num(row[l - 1]) !== (y.slots[l]?.max || 0)) { c.over['slots.' + l] = int(row[l - 1], 0, 0, 20); this.note(`Level ${l} spell slots were set to ${int(row[l - 1], 0, 0, 20)} to match the sheet. Clear that when you level up.`); } }
  }
  speeds() {
    const w = isObj(this.d.race?.weightSpeeds?.normal) ? this.d.race.weightSpeeds.normal : {}, o = {}; for (const k of MOVE.slice(1)) o[k] = num(w[k]); o.walk ||= 30;
    const arm = this.inv.some(i => i.equipped && num(i.definition.armorClass) && num(i.definition.armorTypeId) !== 4), heavy = this.inv.some(i => i.equipped && num(i.definition.armorTypeId) === 3), ok = m => this.free(m) || !heavy && /heavy armor/i.test(m.restriction);
    const add = this.all.filter(m => m.type === 'bonus' && (m.subType === 'speed' || m.subType === 'unarmored-movement' && !arm) && ok(m)).reduce((a, m) => a + this.val(m), 0);
    for (const m of this.all) { const q = m.type === 'set' && /^innate-speed-(\w+)$/.exec(m.subType || ''); if (q && INNATE[q[1]] && ok(m)) { const k = INNATE[q[1]]; o[k] = Math.max(o[k], num(m.value) || (k === 'walk' ? 0 : -1)); if (!num(m.value) && k !== 'walk') o[k] = Math.max(o[k], o.walk); } }
    for (const k in o) if (o[k] > 0) o[k] += add; return o;
  }
  ac() {
    const dx = this.am('dex'), on = this.inv.filter(i => i.equipped && num(i.definition.armorClass)), plus = i => !i.definition.canAttune || i.isAttuned ? objs(i.definition.grantedModifiers).filter(m => m.type === 'bonus' && m.subType === 'armor-class').reduce((a, m) => a + num(m.value), 0) : 0, v = i => num(i.definition.armorClass) + plus(i);
    const arm = on.filter(i => num(i.definition.armorTypeId) !== 4), shield = Math.max(0, ...on.filter(i => num(i.definition.armorTypeId) === 4).map(v)); let best;
    if (arm.length) best = Math.max(...arm.map(i => { const t = num(i.definition.armorTypeId), cap = Math.max(2, ...this.all.filter(m => m.type === 'set' && m.subType === 'ac-max-dex-armored-modifier').map(m => num(m.value))); return v(i) + (t === 1 ? dx : t === 2 ? Math.min(cap, dx) : 0); })) + this.sum('bonus', 'armored-armor-class');
    else { const noDex = this.all.some(m => m.type === 'ignore' && m.subType === 'unarmored-dex-ac-bonus'); best = Math.max(10 + dx, ...this.mods.concat(this.itemMods).filter(m => m.type === 'set' && m.subType === 'unarmored-armor-class').map(m => 10 + (noDex ? 0 : dx) + (abOf(m.statId) ? this.am(abOf(m.statId)) : 0) + num(m.value)), ...this.all.filter(m => m.type === 'set' && m.subType === 'minimum-base-armor').map(m => num(m.value))) + this.sum('bonus', 'unarmored-armor-class'); }
    const other = this.inv.filter(i => this.active(i) && !num(i.definition.armorClass)).reduce((a, i) => a + objs(i.definition.grantedModifiers).filter(m => m.type === 'bonus' && m.subType === 'armor-class' && this.free(m)).reduce((b, m) => b + num(m.value), 0), 0);
    return best + shield + this.sum('bonus', 'armor-class', this.mods) + other + this.vals.filter(z => [2, 3].includes(num(z.typeId))).reduce((a, z) => a + int(z.value, 0, -20, 20), 0);
  }

  // ---------- spells
  spellEntry(s, cls) {
    const SCH = { abjuration: 'abj', conjuration: 'con', divination: 'div', enchantment: 'enc', evocation: 'evo', illusion: 'ill', necromancy: 'nec', transmutation: 'trs' }, name = plain(s.name) || 'Spell', lv = int(s.level, 0, 0, 9), t = num(s.activation?.activationType), n = int(s.activation?.activationTime, 1, 0, 999), tt = { 1: 'action', 3: 'bonus', 4: 'reaction', 6: 'minute', 7: 'hour' }[t] || 'special';
    const r = isObj(s.range) ? s.range : {}, comp = arr(s.components).map(Number), du = isObj(s.duration) ? s.duration : {}, di = int(du.durationInterval, 0, 0, 9999), unit = plain(du.durationUnit, 20).toLowerCase(), m = plain(s.componentsDescription, 300), cost = /([\d,]+)\+?\s*gp/i.exec(m), kind = num(s.attackType), sv = s.requiresSavingThrow && abOf(s.saveDcAbilityId);
    const dmg = objs(s.modifiers, 30).filter(x => (x.type === 'damage' || x.type === 'bonus' && x.subType === 'hit-points') && this.dice(x.die || x.dice)).map(x => {
      const f = this.dice(x.die || x.dice), hi = objs(x.atHigherLevels?.higherLevelDefinitions, 30).filter(h => this.dice(h.dice)), up = !hi.length ? null : s.scaleType === 'characterlevel' || !lv ? { per: 'cantrip', f: /^\d+d\d+/.exec(f)?.[0].replace(/^\d+/, '1') || f } : { per: 'slot', f: this.dice(hi[0].dice), ...(num(hi[0].level) > 1 ? { every: int(hi[0].level, 1, 1, 9) } : {}) }; return { heal: x.type === 'bonus', p: { f: f + (x.usePrimaryStat ? ' + @mod' : ''), types: DMG.includes(x.subType) ? [x.subType] : [], ...(up ? { up } : {}) } }; });
    const hurt = dmg.filter(x => !x.heal).map(x => x.p), heal = dmg.filter(x => x.heal).map(x => x.p), act = [], A = x => act.push({ id: rnd(8), time: ['action', 'bonus', 'reaction'].includes(tt) ? tt : 'special', ability: '', ...x });
    if (s.requiresAttackRoll && kind) A({ type: 'attack', ability: 'spell', kind: kind === 1 ? 'mspell' : 'rspell', dmg: sv ? hurt.slice(0, 1) : hurt }); if (sv) A({ type: 'save', dc: { ability: [sv], calc: 'spellcasting' }, half: /half (as much )?damage/i.test(s.description || ''), dmg: act.length ? hurt.slice(1) : hurt }); if (!act.length && hurt.length) A({ type: 'damage', dmg: hurt }); if (heal.length) A({ type: 'heal', dmg: heal }); if (!act.length) A({ type: 'utility' });
    return { name, level: lv, school: SCH[fold(s.school)] || 'evo', time: { action: 'Action', bonus: 'Bonus action', reaction: 'Reaction', minute: `${n} minute${n === 1 ? '' : 's'}`, hour: `${n} hour${n === 1 ? '' : 's'}` }[tt] || 'Special', timeType: tt, range: num(r.rangeValue) > 0 ? `${int(r.rangeValue)} feet` : plain(r.origin, 30) || 'Self', ...(num(r.aoeValue) > 0 && r.aoeType ? { area: `${int(r.aoeValue)}-foot ${plain(r.aoeType, 30)}` } : {}), v: comp.includes(1), s: comp.includes(2), m: comp.includes(3) ? m || 'material' : '', cost: cost ? num(cost[1].replace(/,/g, '')) : 0, consumed: /consume/i.test(m), dur: di && unit ? `${di} ${unit}${di === 1 || /s$/.test(unit) ? '' : 's'}` : plain(du.durationType, 40) || 'Instantaneous', conc: s.concentration === true, ritual: s.ritual === true, desc: safeHTML(s.description), act, classes: cls ? [cls] : [] };
  }
  spellRef(s, cls) {
    const name = plain(s.name), e = !s.isHomebrew && this.find('spells', name); if (e) { this.hit('Spell', e.name); if (s.isLegacy) this.oldSpells = true; return e.id; }
    const had = this.c.brew.spells.find(x => fold(x.name) === fold(name)); if (had) { if (cls && !had.classes.includes(cls)) had.classes.push(cls); return had.id; }
    const x = this.brew('spells', this.spellEntry(s, cls), 'Spell'); return x.id;
  }
  spells() {
    const { c, d } = this, extra = [], always = [];
    for (const b of objs(d.classSpells, 20)) {
      const m = this.map.get(num(b.characterClassId)) || (this.map.size === 1 ? [...this.map.values()][0] : null); if (!m) continue; const { cls, sub, k } = m, slug = cls.caster && cls.caster !== 'none' ? cls.slug : 'wizard', f = k.definition, S = c.spells[cls.id] ||= { cantrips: [], book: [], prepared: [] }, book = cls.slug === 'wizard' || cls.book === true;
      // Classes that prepare a list mark what is prepared; the others simply know their spells.
      const prepares = book || num(f.spellPrepareType) > 0 || num(k.subclassDefinition?.spellPrepareType) > 0;
      const all = [...objs(b.spells, 800), ...objs(b.cantrips, 100), ...objs(b.alwaysPreparedSpells, 200).map(s => ({ ...s, alwaysPrepared: true })), ...objs(b.alwaysKnownSpells, 200).map(s => ({ ...s, countsAsKnownSpell: true }))].filter(s => isObj(s.definition));
      const any = all.some(s => s.prepared && num(s.definition.level) > 0);
      for (const s of all) {
        const q = s.definition, lv = int(q.level, 0, 0, 9), known = s.countsAsKnownSpell !== false;
        if (lv && !book && !s.prepared && !s.alwaysPrepared && prepares && any && !(q.isHomebrew || !this.find('spells', q.name))) continue;
        const ref = this.spellRef(q, slug);
        if (s.alwaysPrepared) { always.push({ ref, from: plain(k.subclassDefinition?.name) || cls.name, ability: abOf(s.spellCastingAbilityId) || cls.ability || sub?.ability }); continue; }
        if (!lv) { if (known) S.cantrips.push(ref); continue; }
        if (book) S.book.push(ref); if (s.prepared || !book && (!prepares || !any)) S.prepared.push(ref);
      }
      for (const z of ['cantrips', 'book', 'prepared']) S[z] = uniq(S[z]);
    }
    const know = () => new Set(derive(this.c, this.R0).casting.flatMap(x => x.known.filter(z => z.always || !z.book).map(z => z.ref))); let have = know();
    for (const a of always) if (!have.has(a.ref)) { extra.push({ ref: a.ref, from: a.from, ability: a.ability || 'int' }); have.add(a.ref); }
    const ownAlways = new Set(derive(this.c, this.R0).casting.flatMap(x => x.known.filter(z => z.always).map(z => z.ref)));
    for (const o of this.outside()) {
      const ref = this.spellRef(o.s.definition), u = isObj(o.s.limitedUse) ? o.s.limitedUse : null, used = int(u?.numberUsed, 0, 0, 99);
      if (!ownAlways.has(ref) && !extra.some(x => x.ref === ref)) extra.push({ ref, from: o.from, ability: o.ability || [...this.map.values()][0]?.cls.ability || 'cha', ...(u && num(u.maxUses) > 0 ? { free: perOf(u.resetType) } : {}) });
      if (used) c.now.uses['free:' + ref] = used;
    }
    c.spells.extra = extra.filter((x, i, l) => l.findIndex(y => y.ref === x.ref) === i).slice(0, 200);
    if (this.oldSpells) this.note('Spells from the 2014 rules that the open rules also have now show their 5.5e text.');
  }

  // ---------- where the character stands right now
  state() {
    const { c, d } = this, N = c.now, D = derive(c, this.R0), gone = int(d.removedHitPoints, 0, 0, 9999); N.hp = gone > 0 ? Math.max(0, D.hp.max - gone) : null; N.temp = int(d.temporaryHitPoints, 0, 0, 9999);
    N.death = { ok: int(d.deathSaves?.successCount, 0, 0, 3), bad: int(d.deathSaves?.failCount, 0, 0, 3) }; N.inspiration = d.inspiration === true;
    for (const q of objs(d.conditions, 30)) { const id = int(q.id); if (id === 4) N.exhaustion = int(q.level, 1, 0, 6); else if (COND[id]) N.conditions.push(COND[id]); }
    for (const [, m] of this.map) if (num(m.k.hitDiceUsed) > 0) N.hd[m.cls.id] = int(m.k.hitDiceUsed, 0, 0, m.k.lv);
    for (const s of objs(d.spellSlots, 12)) if (num(s.used) > 0 && D.slots[num(s.level)]) N.slots[num(s.level)] = Math.min(D.slots[num(s.level)].max, int(s.used)); if (D.pact) N.pact = Math.min(D.pact.max, objs(d.pactMagic, 12).reduce((a, s) => a + int(s.used, 0, 0, 9), 0));
    const lost = [];
    for (const src of ['race', 'class', 'background', 'feat', 'item']) for (const a of objs(d.actions?.[src], 400)) {
      const n = int(a.limitedUse?.numberUsed, 0, 0, 999); if (!n) continue; const at = this.featOf.get(num(a.componentId)); if (at && at.lv > at.k.lv) continue;
      const names = [a.name, at?.f.name, this.featName(a.componentId), objs(d.race?.racialTraits).find(t => num(t.definition?.id) === num(a.componentId))?.definition?.name].filter(Boolean).flatMap(x => [fold(x), fold(String(x).split(':')[0])]);
      const f = D.features.find(x => x.uses && names.includes(fold(x.name))); if (f) N.uses[f.uses.key] = Math.min(f.uses.max, Math.max(n, N.uses[f.uses.key] || 0)); else lost.push(plain(a.name) || 'a feature');
    }
    if (lost.length) this.note(`Uses already spent could not be carried over for: ${uniq(lost).slice(0, 8).join(', ')}.`);
  }
  creatures() { for (const x of objs(this.d.creatures, 30)) { const n = plain(x.name || x.definition?.name) || 'Companion', e = this.find('creatures', x.definition?.name), hp = int(x.definition?.averageHitPoints, 0, 0, 9999); this.c.extras.push({ uid: 'x-' + rnd(10), ...(e ? { ref: e.id } : { custom: null }), name: n, hp: Math.max(0, (hp || num(e?.hp)) - int(x.removedHitPoints, 0, 0, 9999)), notes: e ? '' : plain(x.definition?.name) }); } }
  /** An account holds 300 KB per character, so very long texts are shortened, features of later levels first. */
  fit() {
    const size = () => new TextEncoder().encode(JSON.stringify(this.c)).length, MAX = 250000; if (size() < MAX) return;
    const cut = (e, n) => { if (e.desc.length > n) e.desc = safeHTML(e.desc, n); };
    for (const e of this.c.brew.features) if (num(e.level) > this.level) cut(e, 200);
    for (const n of [2500, 1200, 500, 150]) { if (size() < MAX) break; for (const k in this.c.brew) for (const e of this.c.brew[k]) cut(e, n); }
    for (const k of ['story', 'notes', 'allies']) if (size() >= MAX) this.c.details[k] = this.c.details[k].slice(0, 4000);
    this.note('This sheet has a lot of text, so some long descriptions were shortened.');
  }
}
