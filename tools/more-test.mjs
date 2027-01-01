// Checks public/rules/more-*.json against the core rules and the engine. node tools/more-test.mjs
import fs from 'node:fs';
import * as E from '../public/js/pc/engine.js';
const P = new URL('../public', import.meta.url).pathname.replace(/%20/g, ' '), get = p => JSON.parse(fs.readFileSync(P + p, 'utf8')), J = f => get(`/rules/${f}.json`);
let ok = 0; const bad = []; const t = (name, v, more = '') => { if (v) ok++; else bad.push(name + (more ? ': ' + more : '')); };
const core = {}; for (const f of ['classes', 'features', 'origins', 'spells', 'items', 'creatures']) for (const [k, v] of Object.entries(J(f))) core[k] = v;
const O = J('more-options'), more = { ...O, spells: J('more-spells').spells, items: J('more-items').items, creatures: J('more-creatures').creatures }, src = J('sources'), codes = new Map(src.sources.map(s => [s.code, s]));
const key = s => String(s).toLowerCase().replace(/[^a-z0-9+]/g, '');

// ids, names, sources
const ids = new Set(Object.values(core).flat().map(e => e.id)), kind = new Map(Object.entries({ ...core }).flatMap(([k, l]) => l.map(e => [e.id, k])));
for (const [k, l] of Object.entries(more)) {
  const names = new Set((core[k] || []).map(e => key(e.name))), slugs = new Set((core[k] || []).map(e => e.slug));
  for (const e of l) {
    t(`${k} id is new`, !ids.has(e.id), e.id); ids.add(e.id); kind.set(e.id, k); t('id shape', /^x[a-z0-9]{15}$/.test(e.id), e.id);
    if (k !== 'features') t(`${k} name is new`, !names.has(key(e.name)), e.name);
    if (k !== 'creatures') { t(`${k} slug is new`, !slugs.has(e.slug), e.slug); slugs.add(e.slug); }
    t('has a known source', codes.has(k === 'features' ? e.book : e.src), e.id);
  }
}
for (const s of src.sources) { t('allowed licence', ['CC-BY-4.0', 'OGL-1.0a'].includes(s.licence), s.code); t('has attribution', !!s.attribution, s.code); if (s.licence === 'OGL-1.0a') t('in Section 15', src.ogl.section15.includes(s.attribution), s.code); if (s.code !== 'core') for (const [k, n] of Object.entries(s.counts)) t('count is right', more[k].filter(e => (e.book || e.src) === s.code).length === n, `${s.code} ${k}`); }
t('no unresolved book', ![...codes.keys()].some(c => ['bfrd', 'kp', 'deepmx', 'tdcs', 'wz'].includes(c))); t('full OGL', /15\s*\.?\s*COPYRIGHT NOTICE/i.test(src.ogl.text) && /1\. Definitions/.test(src.ogl.text));

// references
const ref = (r, k, w) => t('reference exists', ids.has(r) && (!k || kind.get(r) === k), `${w} -> ${r}`), sizes = new Set(['sm', 'med', 'lg', 'tiny']), traitOk = s => /^(skills|languages|weapon|armor|tool|dr|di|ci|saves):[a-z0-9:-]+$/i.test(s);
for (const [k, l] of Object.entries(more)) for (const e of l) {
  for (const a of e.adv || []) { for (const r of a.refs || []) ref(r, null, e.id); for (const r of a.from || []) if (a.type === 'choice') ref(r, null, e.id); else if (a.type === 'size') t('size', sizes.has(r), e.id); for (const x of [...(a.fixed instanceof Array ? a.fixed : []), ...(a.pick || []).flatMap(p => p.from)]) t('trait key', traitOk(x), `${e.id} ${x}`); for (const p of a.pick || []) t('enough to pick from', p.from.length >= p.count, e.id); }
  if (new Set((e.adv || []).map(a => `${a.id}:${a.level}`)).size !== (e.adv || []).length) t('adv ids differ', false, e.id);
  for (const o of e.equip || []) for (const i of o.items) { t('kit item has a name', !!i.name, e.id); if (i.ref) ref(i.ref, 'items', e.id); for (const r of i.from || []) ref(r, 'items', e.id); }
  for (const a of e.act || []) { t('act type', ['attack', 'save', 'heal', 'utility', 'damage', 'cast', 'check'].includes(a.type), e.id); if (a.type === 'save') t('save has a DC', a.dc?.ability?.length && a.dc.calc, e.id); for (const d of a.dmg || []) t('damage is a formula', /\d/.test(d.f) && d.types.length > 0 && !/undefined|null|NaN/.test(d.f), `${e.id} ${d.f}`); }
}
for (const s of O.subclasses) t('subclass has a class', core.classes.some(c => c.slug === s.cls), s.id);
for (const s of O.subclasses) t('subclass starts at 3', Math.min(...s.adv.map(a => a.level)) === 3, s.id);
for (const f of O.features) t('feature owner exists', [...O.species, ...O.subclasses, ...O.backgrounds].some(x => x.slug === f.of), f.id);
const used = new Set([...O.species, ...O.subclasses, ...O.backgrounds, ...O.features].flatMap(e => e.adv.flatMap(a => [...(a.refs || []), ...(a.type === 'choice' ? a.from : [])]))); for (const f of O.features) t('feature is used', used.has(f.id), f.id);
for (const c of more.creatures) t('creature numbers', [c.cr, c.ac, c.hp, ...Object.values(c.abilities)].every(Number.isFinite) && c.name && c.size && c.type, c.id);

// HTML: only the tags core uses, balanced, nothing executable
const TAGS = new Set(['p', 'strong', 'em', 'ul', 'ol', 'li', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'h3', 'h4', 'br']);
const walk = (x, id) => { if (typeof x === 'string') { const st = []; for (const m of x.matchAll(/<(\/?)([a-z0-9]*)([^>]*)>/gi)) { if (!TAGS.has(m[2]) || m[3]) return t('tag is allowed', false, `${id} ${m[0]}`); if (m[2] === 'br') continue; if (!m[1]) st.push(m[2]); else if (st.pop() !== m[2]) return t('tags are balanced', false, `${id} ${x.slice(Math.max(0, m.index - 60), m.index + 20)}`); } t('tags are closed', !st.length, id); } else if (x && typeof x === 'object') for (const v of Object.values(x)) walk(v, id); };
for (const l of Object.values(more)) for (const e of l) walk(e, e.id);
t('no leftover macros or markdown', !/@(?:UUID|Embed|mod\])|&Reference|\[\[|\*\*|#{3,}/.test(JSON.stringify(more)));

// loading
const file = async p => get(p), gone = async p => { if (/more-/.test(p)) throw Error('missing'); return get(p); };
const R0 = await E.loadRules(gone); t('works without the extra files', R0.spells.length === core.spells.length && R0.more.size === 0); t('late list says no when missing', await E.loadMore(R0, 'items') === false);
const R = await E.loadRules(file); for (const k of ['species', 'backgrounds', 'feats', 'subclasses', 'features', 'spells']) t(`${k}: core first, then the rest`, R[k].length === core[k].length + more[k].length && R[k].slice(0, core[k].length).every((e, i) => e.id === core[k][i].id));
t('items wait', R.items.length === core.items.length && R.creatures.length === core.creatures.length);
{ const c = { ...E.blank('x'), items: [{ uid: 'a', ref: more.items[0].id }], now: { ...E.blank().now, wild: more.creatures[0].id } }; t('knows what is needed', E.needsMore(c, R).join() === 'items,creatures'); await Promise.all([E.loadMore(R, 'items'), E.loadMore(R, 'items'), E.loadMore(R, 'creatures')]); t('late lists arrive once', R.items.length === core.items.length + more.items.length && R.creatures.length === core.creatures.length + more.creatures.length); t('nothing more needed', !E.needsMore(c, R).length); }

// every option through the engine
const run = (name, f) => { try { f(); ok++; } catch (e) { bad.push(`${name} threw: ${e.message} ${String(e.stack).split('\n')[1]}`); } };
const fill = c => { const n = E.autofill(c, R); const D = E.derive(n, R); if (!(D.hp.max > 0)) throw Error('no hit points'); const miss = (D._walk.missing || []); if (miss.length) throw Error('missing ' + miss[0]); JSON.stringify(E.check(n, R)); return n; };
const cls = s => R.classes.find(c => c.slug === s), start = (k, lv) => E.setLevel(E.choose(E.blank('Test'), R, 'class', k.id), R, k.id, lv), open = (c, id) => E.check(c, R).filter(q => !q.done && !q.optional && (!id || q.owner === id || q.key === id)).map(q => q.text);
const base = {}; for (const lv of [1, 5, 20]) base[lv] = fill(start(cls('fighter'), lv));
for (const lv of [1, 5, 20]) {
  for (const s of O.species) run(`${s.name} ${lv}`, () => { const n = fill(E.choose(base[lv], R, 'species', s.id)); if (n.species !== s.id) throw Error('was replaced'); const o = open(n); if (o.length) throw Error('still open: ' + o[0]); });
  for (const b of O.backgrounds) run(`${b.name} ${lv}`, () => { const n = fill(E.choose({ ...base[lv], bgBonus: {} }, R, 'background', b.id)); if (n.background !== b.id) throw Error('was replaced'); const o = open(n); if (o.length) throw Error('still open: ' + o[0]); for (const q of b.equip) E.derive(E.takeEquipment(n, R, b.id, q.label), R); });
  for (const f of O.feats) run(`${f.name} ${lv}`, () => { const n = { ...base[lv], extraFeats: [f.id] }; fill(n); });
}
// lineages, one by one
// race traits have to reach the numbers on the sheet, not only the list of features
{ const full = (slug, ...want) => { let c = E.choose(base[5], R, 'species', O.species.find(x => x.slug === slug).id);
    for (const w of want) { const q = E.check(c, R).find(x => x.options?.some(o => o.label === w && !o.off) && x.step === 'species'); if (!q) throw Error('no choice of ' + w); c = E.choose(c, R, q.key, [w].map(l => q.options.find(o => o.label === l).value)); }
    return E.derive(c, R); }, has = (l, ...v) => { for (const x of v) if (!l.includes(x)) throw Error(`${x} missing from ${l}`); };
  for (const s of O.species) run(`${s.name}: traits reach the sheet`, () => { const d = full(s.slug), names = d.features.filter(f => f.type === 'species').map(f => f.name);
    for (const a of s.adv) for (const r of a.refs || []) has(names, R.get(r).name);
    if (/Languages/.test(s.desc) && !s.adv.some(a => a.title === 'Languages')) throw Error('languages are only text'); });
  for (const f of O.features.filter(f => f.src === 'species')) run(`${f.of} ${f.name}: resistances apply`, () => { if (f.adv.some(a => a.refs || a.from)) return; const m = /^(?:.*?\. )?[^.]*you have resistance (?:to|against) (\w+) damage(?: and (\w+) damage)?/i.exec(f.desc.replace(/<[^>]+>/g, '')); if (!m || /until|minute|action/i.test(m[0])) return; has(f.adv.flatMap(a => a.fixed || []), ...m.slice(1).filter(Boolean).map(x => 'dr:' + x)); });
  run('half-elf languages', () => has(full('half-elf', 'Giant').profs.languages, 'common', 'elvish', 'giant'));
  run('darakhul resistances', () => has(full('darakhul').defenses.dr, 'poison', 'necrotic'));
  run('save notes', () => has(full('half-elf').saveNotes.map(x => x.text), 'saving throws against being charmed'));
  for (const [s, n, t] of [['catfolk', 'claws', 'slashing'], ['darakhul', 'bite', 'piercing'], ['minotaur', 'horns', 'piercing']]) run(`${s} ${n}`, () => { const a = full(s).attacks.find(x => x.id === 'unarmed'); if (!a.name.includes(n) || a.dmg[0].type !== t || !/^1d/.test(a.dmg[0].f)) throw Error(JSON.stringify(a)); });
  run('derro tenebrous flesh', () => { const a = full('derro', 'Mutated'), b = full('derro', 'Mutated', 'Tenebrous Flesh'); if (b.ac.value !== a.ac.value + 1) throw Error(`${a.ac.value} then ${b.ac.value}`); });
}
for (const f of O.features.filter(f => f.kind === 'lineage')) run(`lineage ${f.name}`, () => { const s = O.species.find(x => x.slug === f.of), c = E.choose(base[5], R, 'species', s.id), q = E.check(c, R).find(x => x.options?.some(o => o.value === f.id)); const n = fill(E.choose(c, R, q.key, [f.id])); if (!E.derive(n, R)._walk.has.has(f.id)) throw Error('not taken'); });
for (const s of O.subclasses) for (const lv of [1, 5, 20]) run(`${s.name} ${lv}`, () => { const k = cls(s.cls); let n = start(k, lv); if (lv > 2) n = E.setSub(n, k.id, s.id); n = fill(n); if (lv > 2 && n.classes[0].sub !== s.id) throw Error('was replaced'); const D = E.derive(n, R), W = D._walk; if (lv === 20) for (const a of s.adv) for (const r of a.refs) if (!W.has.has(r)) throw Error('feature missing ' + r); const o = open(n); if (o.length) throw Error('still open: ' + o[0]); for (const f of [...W.has.keys()].map(R.get)) for (const a of f?.act || []) for (const d of a.dmg || []) if (/@|undefined|NaN/.test(E.formula(d.f, D, { mod: 3 }))) throw Error(`formula ${d.f}`); });
// quick fill keeps to the core rules
for (const k of R.classes) for (const lv of [1, 5, 20]) run(`autofill ${k.name} ${lv}`, () => { const n = fill(start(k, lv)), x = [...JSON.stringify([n.species, n.background, n.classes, n.picks, n.spells]).matchAll(/"([a-z0-9]{16})"/g)].map(m => m[1]).filter(i => R.more.has(i)); if (x.length) throw Error(`picked ${x.length} from other books, e.g. ${x[0]}`); });
// items on a sheet
for (const i of more.items) run(`item ${i.name}`, () => { let c = E.addItem(base[5], R, i.id); const it = c.items.find(x => x.ref === i.id); it.equipped = it.attuned = true; if (Array.isArray(i.needsBase)) it.over = { base: i.needsBase[0] }; const D = E.derive(c, R); if (!Number.isFinite(D.ac?.value ?? D.ac)) throw Error('armor class'); });
console.log(`${ok} checks passed, ${bad.length} failed`); const n = {}; for (const b of bad) { const k = b.split(':')[0].replace(/ \d+ threw.*/, ''); n[k] = (n[k] || 0) + 1; if (n[k] < 6) console.log(' -', b); }
process.exit(bad.length ? 1 : 0);
