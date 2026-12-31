// Tests for the character engine and dice: node tools/pc-test.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';
import * as E from '../public/js/pc/engine.js';
import { roll, tryRoll, average } from '../public/js/pc/dice.js';

const R = await E.loadRules(p => fs.readFileSync(new URL('../public' + p, import.meta.url), 'utf8'));
const G = (list, slug) => { const e = R[list].find(x => x.slug === slug); assert(e, `${list} has ${slug}`); return e; };
const cls = s => G('classes', s).id, item = s => G('items', s).id, spell = s => G('spells', s).id;
let ok = 0; const bad = [], group = {};
let current = ''; const section = s => { current = s; group[s] = [0, 0]; };
function test(name, fn) { group[current][1]++; try { fn(); ok++; group[current][0]++; } catch (e) { bad.push(`${name}: ${e.message.split('\n').slice(0, 6).join(' ')}`); } }
const eq = (a, b, m) => m ? assert.deepEqual(a, b, m) : assert.deepEqual(a, b);

/** make([['fighter',1]], {base, species, background}) with nothing filled in */
function make(list, o = {}) {
  let c = E.blank('Test'); c.method = 'manual'; c.base = { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10, ...o.base };
  for (const [s, n, sub] of list) { c = E.setLevel(c, R, cls(s), n); if (sub) c = E.setSub(c, cls(s), G('subclasses', sub).id); }
  if (o.species) c.species = G('species', o.species).id; if (o.background) c.background = G('backgrounds', o.background).id;
  return c;
}
const give = (c, s, extra = {}) => { c = E.addItem(c, R, item(s)); Object.assign(c.items.at(-1), { equipped: true }, extra); return c; };
const D = c => E.derive(c, R);
const slots = d => Object.values(d.slots).map(s => s.max).join('/');
const noNaN = (x, p = 'D') => { if (typeof x === 'number') assert(Number.isFinite(x), `${p} is ${x}`); else if (x && typeof x === 'object') for (const k in x) if (!['act', 'desc', 'wild'].includes(k)) noNaN(x[k], p + '.' + k); };
/** pick options by label in the first matching open decision */
function pick(c, rx, ...labels) {
  const d = E.check(c, R).find(x => rx.test(`${x.ownerName}|${x.text}`) && !x.done); assert(d, `open decision ${rx}`);
  const v = labels.map(l => { const o = d.options.find(x => x.label === l); assert(o, `${rx} offers ${l}`); assert(!o.off, `${l} is off: ${o.off}`); return o.value; });
  return E.choose(c, R, d.key, ['size', 'ability', 'subclass'].includes(d.type) ? v[0] : v);
}

section('classes built to 1, 5, 11, 20');
const species = R.species, backs = R.backgrounds; let turn = 0;
for (const k of R.classes) for (const lv of [1, 5, 11, 20]) test(`${k.slug} ${lv}`, () => {
  let c = E.choose(E.blank('Auto'), R, 'class', k.id); c = E.setLevel(c, R, k.id, lv);
  c.species = species[turn % species.length].id; c.background = backs[turn++ % backs.length].id;
  c = E.autofill(c, R); const open = E.check(c, R).filter(x => !x.done);
  eq(open.map(x => x.key + ' ' + x.text), [], 'nothing left open');
  for (const s of [k.id, c.background]) c = E.takeEquipment(c, R, s, 'A');
  const d = D(c); noNaN(d); eq(d.level, lv); eq(d.prof, 2 + Math.floor((lv - 1) / 4));
  assert(d.hp.max >= lv * (k.hd / 2 + 1) && d.hp.max <= lv * (k.hd + 8), `hp ${d.hp.max}`);
  assert(d.ac.value >= 9 && d.ac.value <= 24, `ac ${d.ac.value}`); assert(d.attacks.length >= 1); assert(d.speed.walk >= 25);
  for (const a of ['str', 'dex', 'con', 'int', 'wis', 'cha']) assert(d.abilities[a].score >= 8 && d.abilities[a].score <= 30);
  if (lv >= 3) assert(c.classes[0].sub, 'has a subclass');
  for (const x of d.casting) { assert(x.cantrips.have <= x.cantrips.max || x.other); if (x.cls) eq(x.prepared.have, x.prepared.max, 'prepared'); }
  assert(d.features.every(f => f.name && f.from)); eq(E.mend(JSON.parse(JSON.stringify(c))), JSON.parse(JSON.stringify(c)), 'mend leaves a good character alone');
  for (const f of d.actions.action.concat(d.actions.bonus, d.actions.reaction)) for (const p of E.scaled(f.act, d)) assert(!/@|NaN|undefined/.test(p.f), p.f);
  for (const a of d.attacks) for (const p of a.dmg) assert(tryRoll(p.f), `${a.name} ${p.f} rolls`);
});

section('hand calculated');
test('Fighter 1, chain mail and shield: AC 18', () => { let c = make([['fighter', 1]], { base: { str: 16, dex: 14 } }); c = give(give(c, 'chain-mail'), 'shield'); eq(D(c).ac.value, 18); assert(D(c).skills.ste.dis); });
test('Defense style adds 1 with armor only', () => { let c = make([['fighter', 1]], { base: { dex: 14 } }); c = pick(c, /Fighting Style/, 'Defense'); eq(D(c).ac.value, 12); eq(D(give(c, 'chain-mail')).ac.value, 17); });
test('medium armor caps Dexterity at 2', () => { eq(D(give(make([['fighter', 1]], { base: { dex: 18 } }), 'scale-mail')).ac.value, 16); });
test('magic armor +2', () => { eq(D(give(make([['fighter', 1]]), 'chain-mail', { over: { armor: { magic: 2 } } })).ac.value, 18); });
test('weak in heavy armor: 10 feet slower', () => { eq(D(give(make([['fighter', 1]], { base: { str: 10 } }), 'chain-mail')).speed.walk, 20); });
test('no armor training', () => { const d = D(give(make([['wizard', 1]]), 'chain-mail')); assert(d.abilities.str.dis && !d.canCast && d.warnings.length); });
test('Wizard 5 slots 4/3/2, 9 prepared, 4 cantrips, 14 in the book', () => { const d = D(make([['wizard', 5]], { base: { int: 16 } })); eq(slots(d), '4/3/2'); eq([d.casting[0].prepared.max, d.casting[0].cantrips.max, d.casting[0].bookMin, d.casting[0].dc, d.casting[0].atk], [9, 4, 14, 14, 6]); });
test('Paladin 5 alone 4/2; with Sorcerer 3: caster level 6, 4/3/3', () => { eq(slots(D(make([['paladin', 5]]))), '4/2'); eq(slots(D(make([['paladin', 5], ['sorcerer', 3]]))), '4/3/3'); });
test('Paladin 1 has two level 1 slots', () => eq(slots(D(make([['paladin', 1]]))), '2'));
test('Wizard 3/Cleric 2: caster level 5, but each prepares by its own level', () => { const d = D(make([['wizard', 3], ['cleric', 2]])); eq(slots(d), '4/3/2'); eq(d.casting.map(x => x.top), [2, 1]); });
test('Warlock 5: two level 3 pact slots, no others', () => { const d = D(make([['warlock', 5]])); eq(d.pact, { level: 3, max: 2, left: 2 }); eq(slots(d), ''); });
test('Warlock 2/Bard 3 keeps the pools apart', () => { const d = D(make([['warlock', 2], ['bard', 3]])); eq([d.pact.level, d.pact.max, slots(d)], [1, 2, '4/2']); });
test('Barbarian: AC 10 + 2 + 3, 17 with a shield, armor turns it off', () => { let c = make([['barbarian', 1]], { base: { dex: 14, con: 16 } }); eq(D(c).ac.value, 15); eq(D(give(c, 'shield')).ac.value, 17); eq(D(give(c, 'leather-armor')).ac.value, 13); });
test('Barbarian 5: speed 40, not in heavy armor', () => { let c = make([['barbarian', 5]], { base: { str: 16 } }); eq(D(c).speed.walk, 40); eq(D(give(c, 'chain-mail')).speed.walk, 30); });
test('rage: +2 damage, resistance, advantage', () => { let c = give(make([['barbarian', 1]], { base: { str: 16 } }), 'greataxe'); const r = D(c).features.find(f => f.slug === 'rage'); eq(r.uses.max, 2); c = E.toggleFx(c, r.ref, true); const d = D(c); eq(d.attacks[0].dmg[0].f, '1d12 + 5'); assert(d.defenses.dr.includes('slashing') && d.abilities.str.adv); });
test('Monk 5: speed 40, d8, AC with Wisdom, no shield', () => { const c = make([['monk', 5]], { base: { dex: 16, wis: 14 } }), d = D(c); eq([d.speed.walk, d.ac.value], [40, 15]); eq(d.attacks.find(a => a.id === 'unarmed').dmg[0].f, '1d8 + 3'); eq(D(give(c, 'dagger')).attacks[0].dmg[0].f, '1d8 + 3'); eq(D(give(c, 'shield')).speed.walk, 30); });
test('Rogue: expertise doubles, sneak attack scales', () => { let c = make([['rogue', 1]], { base: { dex: 16 } }); c = pick(c, /Rogue.*skills/, 'Stealth', 'Acrobatics', 'Deception', 'Insight'); c = pick(c, /Expertise/, 'Stealth', 'Acrobatics'); const d = D(c); eq([d.skills.ste.mod, d.skills.ste.prof, d.skills.ste.passive, d.skills.ins.mod], [7, 2, 17, 2]); eq(D(E.setLevel(c, R, cls('rogue'), 5)).scale['rogue.sneak-attack'], '3d6'); });
test('Dwarf Fighter 3 with Con 14: 12 + 8 + 8 + 3 = 31', () => { const d = D(make([['fighter', 3]], { species: 'dwarf', base: { con: 14 } })); eq(d.hp.max, 31); eq(d.senses.darkvision, 120); assert(d.defenses.dr.includes('poison')); });
test('rolled hit points', () => { const c = make([['fighter', 3]]); c.classes[0].hp = ['max', 3, 7]; eq(D(c).hp.max, 20); });
test('Draconic Sorcerer 3: AC with Charisma and +3 hit points', () => { const a = make([['sorcerer', 3, 'draconic-sorcery']], { base: { dex: 14, cha: 16 } }), b = make([['sorcerer', 3]], { base: { dex: 14, cha: 16 } }); eq(D(a).ac.value, 15); eq(D(a).hp.max - D(b).hp.max, 3); });
test('Mage Armor and Shield switched on', () => { let c = make([['wizard', 1]], { base: { dex: 16 } }); c = E.toggleFx(c, spell('mage-armor'), true); eq(D(c).ac.value, 16); eq(D(E.toggleFx(c, spell('shield'), true)).ac.value, 21); });
test('Bard 2: half proficiency in skills, not in initiative or saves', () => { const d = D(make([['bard', 2]])); eq([d.skills.arc.prof, d.skills.arc.mod, d.init, d.abilities.str.save], [.5, 1, 0, 0]); });
test('Alert adds proficiency to initiative', () => eq(D(make([['fighter', 5]], { background: 'criminal', base: { dex: 14 } })).init, 5));
test('Paladin 6 aura on own saves', () => { const d = D(make([['paladin', 6]], { base: { cha: 16 } })); eq([d.abilities.str.save, d.abilities.cha.save], [3, 9]); });
test('background raises scores, never past 20', () => { let c = make([['fighter', 1]], { background: 'soldier', base: { str: 19, con: 13 } }); c.bgBonus = { str: 2, con: 1 }; const d = D(c); eq([d.abilities.str.score, d.abilities.con.score], [20, 14]); });
test('ASI and Grappler', () => { let c = make([['fighter', 6]], { base: { str: 15 } }); const l = E.check(c, R).filter(x => x.type === 'asi'); eq(l.length, 2); c = E.choose(c, R, l[0].key, { asi: { str: 2 } }); c = E.choose(c, R, l[1].key, { feat: G('feats', 'grappler').id }); c = pick0(c); eq(D(c).abilities.str.score, 18); });
function pick0(c) { const d = E.check(c, R).find(x => x.type === 'asi' && x.points === 1); assert(d && d.options.find(o => o.value === 'int').off); return E.choose(c, R, d.key, { asi: { str: 1 } }); }
test('level 19: a plain increase stops at 20, an epic boon goes to 30', () => {
  const at19 = c => E.check(c, R).find(x => x.type === 'asi' && x.level === 19); let c = make([['fighter', 19]], { base: { str: 19 } }); eq(at19(c).max, 20);
  eq(D(E.choose(c, R, at19(c).key, { asi: { str: 2 } })).abilities.str.score, 20); c.base.str = 20; assert(at19(c).options.find(o => o.value === 'str').off);
  c = E.choose(c, R, at19(c).key, { feat: G('feats', 'boon-of-combat-prowess').id }); const b = E.check(c, R).find(x => x.type === 'asi' && x.points === 1); eq(b.max, 30); c = E.choose(c, R, b.key, { asi: { str: 1 } }); eq(D(c).abilities.str.score, 21);
  const first = E.check(c, R).find(x => x.type === 'asi' && x.level === 4); c = E.choose(c, R, first.key, { asi: { str: 1, con: 1 } }); eq([D(c).abilities.str.score, D(c).abilities.con.score], [21, 11]);   // 21 is not lowered
});
test('a belt of strength neither blocks nor is lowered by an increase', () => { let c = give(make([['fighter', 19]], { base: { str: 16 } }), 'gauntlets-of-ogre-power', { attuned: true, over: { fx: [{ key: 'system.abilities.str.value', mode: 'upgrade', value: '25' }] } }); for (const d of E.check(c, R).filter(x => x.type === 'asi')) { assert(!d.options.find(o => o.value === 'str').off); } c = E.choose(c, R, E.check(c, R).find(x => x.type === 'asi' && x.level === 19).key, { asi: { str: 2 } }); eq([D(c).abilities.str.score, D(c).abilities.str.natural], [25, 18]); });
test('Monk 20 Body and Mind can pass 20', () => { const d = D(make([['monk', 20]], { base: { dex: 20, wis: 18 } })); eq([d.abilities.dex.score, d.abilities.wis.score], [24, 22]); });
test('finesse, versatile, thrown, off hand', () => {
  let c = make([['fighter', 1]], { base: { str: 12, dex: 16 } }); c = give(give(c, 'dagger'), 'shortsword'); let d = D(c);
  const a = d.attacks.find(x => x.name === 'Dagger'); eq([a.hit, a.dmg[0].f, a.range], [5, '1d4 + 3', '5 ft, thrown 20/60 ft']); eq(d.attacks.filter(x => x.offhand).map(x => x.dmg[0].f), ['1d4', '1d6']);
  c = pick(c, /Fighting Style/, 'Two-Weapon Fighting'); eq(D(c).attacks.filter(x => x.offhand).map(x => x.dmg[0].f), ['1d4 + 3', '1d6 + 3']);
  d = D(give(make([['fighter', 1]], { base: { str: 16 } }), 'longsword')); eq([d.attacks[0].dmg[0].f, d.attacks[0].vers[0].f, d.attacks[0].mastery, d.attacks[0].masteryOn], ['1d8 + 3', '1d10 + 3', 'sap', false]);
});
test('Archery, magic bow, Great Weapon Fighting', () => { let c = pick(make([['fighter', 1]], { base: { dex: 16 } }), /Fighting Style/, 'Archery'); eq(D(give(c, 'longbow', { over: { magic: 1 } })).attacks[0].hit, 8); c = pick(make([['fighter', 1]], { base: { str: 16 } }), /Fighting Style/, 'Great Weapon Fighting'); eq(D(give(c, 'greatsword')).attacks[0].dmg[0].f, '2d6min3 + 3'); });
test('weapon mastery', () => { let c = pick(make([['fighter', 1]]), /Weapon Mastery/, 'Longsword', 'Dagger', 'Longbow'); assert(D(give(c, 'longsword')).attacks[0].masteryOn); });
test('no proficiency: no bonus', () => { const d = D(give(make([['wizard', 1]], { base: { str: 14 } }), 'greatsword')); eq(d.attacks[0].hit, 2); });
test('Flame Tongue on a longsword', () => { let c = give(make([['fighter', 1]], { base: { str: 16 } }), 'flame-tongue', { attuned: true, over: { base: 'longsword' } }); eq(D(c).attacks[0].dmg.map(x => x.f + ' ' + x.type), ['1d8 + 3 slashing']); c = E.toggleFx(c, c.items[0].uid, true); eq(D(c).attacks[0].dmg.map(x => x.f + ' ' + x.type), ['1d8 + 3 slashing', '2d6 fire']); });
test('attunement: ring works only when attuned', () => { const c = make([['fighter', 1]]); eq(D(give(c, 'ring-of-protection')).ac.value, 10); eq(D(give(c, 'ring-of-protection', { attuned: true })).ac.value, 11); });
test('Fire Bolt 1d10, 2d10, 3d10, 4d10', () => eq([1, 5, 11, 17].map(l => E.scaled(G('spells', 'fire-bolt').act[0], D(make([['wizard', l]])), { base: 0 })[0].f), ['1d10', '2d10', '3d10', '4d10']));
test('Fireball with a level 5 slot: 10d6', () => eq(E.scaled(G('spells', 'fireball').act[0], D(make([['wizard', 9]])), { base: 3, slot: 5 })[0].f, '10d6'));
test('always prepared: Life Cleric 3, Elf lineage', () => { const d = D(make([['cleric', 3, 'life-domain']])); assert(d.casting[0].known.some(k => k.always && k.ref === spell('bless'))); eq(d.casting[0].prepared.have, 0); });
test('Champion crits on 19', () => eq(D(give(make([['fighter', 3, 'champion']]), 'longsword')).attacks[0].crit, 19));
test('exhaustion 2: -4 to rolls, 10 feet slower', () => { const c = make([['fighter', 1]]), d = D(E.exhaust(c, 2)); eq([d.abilities.str.save, d.skills.acr.mod, d.speed.walk, d.attacks[0].hit], [-2, -4, 20, -2]); });
test('multiclass: limited training, no second class saves, warning below 13', () => { const d = D(make([['wizard', 1], ['fighter', 1]], { base: { int: 13 } })); assert(!d.profs.armor.includes('hvy') && d.profs.armor.includes('med')); assert(!d.abilities.con.saveProf); assert(d.warnings.some(w => /Multiclassing/.test(w))); });
test('carrying capacity and coins', () => { let c = make([['fighter', 1]], { base: { str: 10 } }); c.coin.gp = 100; eq(D(c).weight, { now: 2, max: 150 }); });
test('overrides win', () => { const c = make([['fighter', 1]]); Object.assign(c.over, { ac: 25, hp: 99, 'skills.acr': 12, 'abilities.str': 18, 'speed.walk': 5 }); const d = D(c); eq([d.ac.value, d.hp.max, d.skills.acr.mod, d.abilities.str.mod, d.speed.walk], [25, 99, 12, 4, 5]); });

section('decisions');
test('a skill from the background is marked off', () => { const c = make([['fighter', 1]], { background: 'soldier' }), d = E.check(c, R).find(x => x.what === 'skill' && x.ownerName === 'Fighter'); assert.match(d.options.find(o => o.label === 'Athletics').off, /Soldier/); });
test('prerequisites', () => { const c = make([['warlock', 5]]); const d = E.check(c, R).find(x => /Invocation/.test(x.text)); assert.match(d.options.find(o => o.label === 'Thirsting Blade').off, /Pact/); assert.match(d.options.find(o => o.label === 'Witch Sight').off, /15/); });
test('Extra lineage spells arrive with level', () => { let c = make([['fighter', 5]], { species: 'elf' }); c = pick(c, /Lineage/, G('features', 'high-elf').name); const k = D(c).casting.find(x => x.other).known.map(x => x.ref); eq(k.length, 3); const f = D(c).casting.find(x => x.other).known.find(x => x.ref === spell('misty-step')); eq(f.free.left, 1); eq(D(E.use(c, R, f.free.key, 1)).casting.find(x => x.other).known.find(x => x.ref === spell('misty-step')).free.left, 0); });
test('levelling down removes later choices', () => { let c = E.autofill(make([['fighter', 8]], { species: 'orc', background: 'soldier' }), R); c = E.setLevel(c, R, cls('fighter'), 2); eq(c.classes[0].sub, null); eq(E.check(c, R).filter(x => !x.done), []); assert(D(c).level === 2 && !Object.keys(c.picks).some(k => k.endsWith(':8'))); });

section('play');
const f5 = make([['fighter', 5]], { base: { con: 14 } });   // 12 + 4 x 8 = 44
test('temporary hit points go first and do not add up', () => { let c = E.temp(E.temp(f5, 8), 5); eq(c.now.temp, 8); c = E.damage(c, R, 10); eq([c.now.temp, D(c).hp.now], [0, 42]); eq(f5.now.hp, null); });
test('down, failed saves, back up', () => { let c = E.damage(f5, R, 44); eq([D(c).hp.now, c.now.death.bad], [0, 0]); assert(c.now.conditions.includes('unconscious')); c = E.damage(c, R, 3, { crit: true }); eq(c.now.death.bad, 2); c = E.heal(c, R, 5); eq([D(c).hp.now, c.now.death.bad, c.now.conditions.includes('unconscious')], [5, 0, false]); });
test('massive damage kills', () => { assert(D(E.damage(f5, R, 88)).death.dead); assert(!D(E.damage(f5, R, 87)).death.dead); });
test('death saves', () => { let c = E.damage(f5, R, 44); eq(E.deathSave(c, R, 1).now.death.bad, 2); eq(D(E.deathSave(c, R, 20)).hp.now, 1); eq(E.deathSave(c, R, 10).now.death.ok, 1); });
test('resistance halves', () => { const c = make([['fighter', 5]], { species: 'dwarf' }); eq(D(c).hp.max - D(E.damage(c, R, 11, { type: 'poison' })).hp.now, 5); });
test('short rest: hit dice, Second Wind +1, Action Surge back', () => {
  let c = E.damage(f5, R, 30), d = D(c); const key = s => d.features.find(f => f.slug === s).key;
  c = E.use(E.use(c, R, key('second-wind'), 2), R, key('action-surge'), 1); c = E.shortRest(c, R, { dice: { [cls('fighter')]: 2 }, rolls: { [cls('fighter')]: [6, 1] } });
  d = D(c); eq([d.hp.now, d.hd[0].left], [14 + 8 + 3, 3]); eq([d.features.find(f => f.slug === 'second-wind').uses.left, d.features.find(f => f.slug === 'action-surge').uses.left], [2, 1]);
});
test('Warlock short rest gives pact slots, slots stay spent', () => { let c = make([['warlock', 3], ['wizard', 2]]); c = E.spendSlot(E.spendSlot(c, 'pact'), 1); eq([D(c).pact.left, D(c).slots[1].left], [1, 2]); const d = D(E.shortRest(c, R)); eq([d.pact.left, d.slots[1].left], [2, 2]); });
test('long rest restores all, one exhaustion', () => { let c = make([['wizard', 5]]); c = E.exhaust(E.spendSlot(E.damage(E.temp(c, 5), R, 12), 3), 2); c.now.hd[cls('wizard')] = 5; const n = E.longRest(c, R), d = D(n); eq([d.hp.now, n.now.temp, d.slots[3].left, d.hd[0].left, n.now.exhaustion], [d.hp.max, 0, 2, 5, 1]); });
test('Bardic Inspiration: long rest at 4, short rest at 5', () => eq([4, 5].map(l => D(make([['bard', l]], { base: { cha: 16 } })).features.find(f => f.slug === 'bardic-inspiration').uses.per), ['lr', 'sr']));
test('wand charges: not on a short rest, some on a long rest; Boots of Speed only when clicked', () => {
  let c = give(give(make([['wizard', 5]]), 'wand-of-fireballs', { attuned: true }), 'boots-of-speed', { attuned: true }); const w = c.items[0].uid, left = x => D(x).resources.find(r => r.key === w).left; eq(D(c).speed.walk, 30); eq(D(E.toggleFx(c, c.items[1].uid, true)).speed.walk, 60);
  c = E.use(c, R, w, 7); eq([left(c), left(E.shortRest(c, R)), left(E.longRest(c, R, { rng: () => .5 }))], [0, 0, 5]);
});
test('dragonborn breath: dice by level, one damage type', () => { let c = make([['fighter', 5]], { species: 'dragonborn' }); c = pick(c, /Ancestry/, G('features', 'black-dragon-ancestor').name); const d = D(c), b = d.features.find(f => f.slug === 'breath-weapon'); eq(E.scaled(b.act[0], d), [{ f: '2d10', type: 'acid' }]); eq(b.uses.max, 3); });
test('concentration DC', () => eq([5, 23, 100].map(E.concDC), [10, 11, 30]));
test('a pack unpacks', () => { const c = E.addItem(E.blank(), R, item('explorers-pack')); assert(c.items.length > 4 && c.items.slice(1).every(i => i.in === c.items[0].uid)); });

section('shapes');
const druid = (n, o) => make([['druid', n]], { base: { str: 8, dex: 12, con: 14, wis: 16 }, ...o }), beast = n => R.creatures.find(x => x.name === n).id;
test('Wolf at Druid 2: its body, your mind, temporary hit points', () => {
  let c = give(druid(2, { species: 'dwarf' }), 'shield'); const own = D(c); c = E.shift(c, R, beast('Wolf')); const d = D(c), w = R.get(beast('Wolf'));
  eq([d.abilities.str.score, d.abilities.dex.score, d.abilities.wis.score], [w.abilities.str, w.abilities.dex, 16]); eq([d.hp.max, d.hp.temp, d.ac.value, d.speed.walk], [own.hp.max, 2, w.ac, 40]);
  eq(d.features.find(f => f.slug === 'wild-shape').uses.left, 1); assert(!d.canCast && d.abilities.wis.saveProf && d.abilities.wis.save === 5); assert(!d.defenses.dr.includes('poison'), 'dwarf body is gone'); eq(d.skills.prc.mod, 5);
  const b = d.attacks[0]; eq([b.name, b.hit, b.dmg[0].type], ['Bite', w.actions.find(a => a.name === 'Bite').act[0].hit, 'piercing']); assert(!d.attacks.some(a => a.spell)); eq(D(E.unshift(c)).ac.value, own.ac.value);
});
test('limits by level: challenge, flying, not a beast', () => {
  const off = (n, l) => E.forms(druid(l), R).find(x => x.value === beast(n)).off || ''; assert.match(off('Brown Bear', 7), /1\/2/); eq(off('Brown Bear', 8), ''); assert.match(off('Owl', 7), /level 8/); eq(off('Owl', 8), ''); eq(off('Black Bear', 4), ''); assert.match(off('Black Bear', 3), /1\/4/); assert.match(off('Aboleth', 20), /Beast/);
  const c = druid(3); eq(E.shift(c, R, beast('Brown Bear')), c); assert(D({ ...c, now: { ...c.now, wild: beast('Brown Bear') } }).warnings.some(w => /limit/.test(w)));
});
test('no uses left: no change; long rest ends the shape', () => { let c = druid(2); c = E.unshift(E.shift(c, R, beast('Wolf'))); c = E.unshift(E.shift(c, R, beast('Wolf'))); eq(E.shift(c, R, beast('Wolf')).now.wild, undefined); c = E.longRest(E.shift(c, R, beast('Wolf'), { free: true }), R); eq(c.now.wild, undefined); });
test('dropping to 0 ends Wild Shape', () => { const c = E.damage(E.shift(druid(2), R, beast('Wolf')), R, 500); eq([c.now.wild, c.now.hp], [undefined, 0]); });
test('Beast Spells at 18, Primal Strike on a bite', () => { let c = druid(18); c = pick(c, /Elemental Fury/, 'Elemental Fury: Primal Strike'); const d = D(E.shift(c, R, beast('Wolf'))); assert(d.canCast); eq(d.attacks[0].riders.find(x => x.id === 'primal-strike').dmg[0].f, '2d8'); });
test('raging Barbarian Druid bites harder', () => { let c = make([['druid', 2], ['barbarian', 1]], { base: { wis: 13, str: 13 } }); c = E.shift(c, R, beast('Draft Horse')); const a = D(c).attacks[0].dmg[0].f; c = E.toggleFx(c, D(c).features.find(f => f.slug === 'rage').ref, true); eq(D(c).attacks[0].dmg[0].f, a.replace(/\d+$/, n => +n + 2)); });
test('Polymorph replaces the mind too, and ends with its temporary hit points', () => { const T = beast('Tyrannosaurus Rex'), t = R.get(T); let c = E.shift(make([['wizard', 8]], { base: { int: 18 } }), R, T, { by: 'polymorph' }); const d = D(c); eq([d.abilities.int.score, d.hp.temp, d.attacks.some(a => a.riders.length)], [t.abilities.int, t.hp, false]); assert(!d.canCast); c = E.damage(c, R, t.hp + 3); eq([c.now.wild, D(c).hp.max - D(c).hp.now], [undefined, 3]); });

section('riders');
const rid = (c, name, id) => D(c).attacks.find(a => a.name === name || a.id === name)?.riders.find(x => x.id === id);
test('Sneak Attack only on finesse or ranged', () => { const c = give(give(make([['rogue', 5]]), 'dagger'), 'mace'); eq(rid(c, 'Dagger', 'sneak-attack').dmg, [{ f: '3d6', type: 'piercing' }]); eq(rid(c, 'Mace', 'sneak-attack'), undefined); });
test('Divine Smite by slot, free once a day', () => {
  let c = give(make([['paladin', 5]]), 'longsword'); const s = rid(c, 'Longsword', 'divine-smite'); eq(s.levels, { 1: '2d8', 2: '3d8' }); eq(s.freeLeft, 1); c = E.payRider(c, R, s); eq([rid(c, 'Longsword', 'divine-smite').freeLeft, D(c).slots[1].left], [0, 4]); c = E.payRider(c, R, s, { slot: 2 }); eq(D(c).slots[2].left, 1); eq(D(c).slots[1].left, 4);
  assert(rid(c, 'unarmed', 'divine-smite')); eq(rid(give(c, 'longbow'), 'Longbow', 'divine-smite'), undefined);
});
test('Radiant Strikes at 11 is always on, Sacred Weapon adds Charisma to hit', () => { let c = give(make([['paladin', 11, 'oath-devotion']], { base: { cha: 16 } }), 'longsword'); const d = D(c); eq(d.attacks[0].dmg[1], { f: '1d8', type: 'radiant', src: 'Radiant Strikes' }); c = E.toggleFx(c, d.toggles.find(t => t.name === 'Sacred Weapon').id, true); eq(D(c).attacks[0].hit, d.attacks[0].hit + 3); });
test('Frenzy and Brutal Strike', () => { let c = give(make([['barbarian', 9, 'path-berserker']]), 'greataxe'); const f = s => D(c).features.find(x => x.slug === s).ref; eq(rid(c, 'Greataxe', 'frenzy'), undefined); eq(rid(c, 'Greataxe', 'brutal-strike').dmg[0].f, '1d10'); c = E.toggleFx(E.toggleFx(c, f('rage'), true), f('reckless-attack'), true); const z = rid(c, 'Greataxe', 'frenzy'); eq([z.dmg[0].f, z.auto], ['3d6', true]); assert(D(c).attacks[0].adv && D(c).defenses.ci.includes('charmed')); });
test("Hunter's Mark: d6, d10 at 20, ticked while concentrating", () => { let c = give(make([['ranger', 20, 'hunter']]), 'longbow'); eq([rid(c, 'Longbow', 'hunters-mark').dmg[0].f, rid(c, 'Longbow', 'hunters-mark').auto], ['1d10', false]); c = E.concentrate(c, spell('hunters-mark')); eq(rid(c, 'Longbow', 'hunters-mark').auto, true); eq(rid(c, 'Longbow', 'colossus-slayer').dmg[0].f, '1d8'); });
test('Elemental Affinity and Empowered Evocation', () => {
  let c = make([['sorcerer', 6, 'draconic-sorcery']], { base: { cha: 18 } }); c = pick(c, /Elemental Affinity/, G('features', 'elemental-affinity-fire').name); assert(D(c).defenses.dr.includes('fire')); const x = E.spellRiders(D(c), R, spell('fireball')); eq(x.map(z => z.dmg[0]), [{ f: '4', type: 'fire' }]); eq(E.spellRiders(D(c), R, spell('ray-of-frost')), []);
  c = make([['wizard', 10, 'evoker']], { base: { int: 18 } }); c.spells[cls('wizard')] = { cantrips: [], book: [spell('fireball')], prepared: [spell('fireball')] }; eq(E.spellRiders(D(c), R, spell('fireball')).map(z => z.id), ['empowered-evocation']);
});
test('Life Cleric heals more', () => eq(E.spellRiders(D(make([['cleric', 3, 'life-domain']])), R, spell('cure-wounds'))[0].levels[3], '5'));
test('Pact weapon: Charisma, two then three attacks, Lifedrinker, Eldritch Smite', () => {
  let c = make([['warlock', 12]], { base: { cha: 18 } }); const k = E.check(c, R).filter(x => /Invocation/.test(x.text)), want = ['pact-of-the-blade', 'thirsting-blade', 'lifedrinker', 'eldritch-smite', 'devouring-blade'].map(s => G('features', s).id); let i = 0; for (const x of k) { c = E.choose(c, R, x.key, want.slice(i, i + x.count)); i += x.count; }
  c = give(c, 'longsword'); eq(D(c).attacks[0].count, 1); c = E.toggleFx(c, D(c).toggles.find(t => /^Pact weapon/.test(t.name)).id, true); const a = D(c).attacks[0]; eq([a.ability, a.count, a.hit], ['cha', 3, 8]); eq(a.riders.find(x => x.id === 'eldritch-smite').dmg[0].f, '6d8'); eq(a.riders.find(x => x.id === 'lifedrinker').dmg[0].types.length, 3);
  c = E.payRider(c, R, a.riders.find(x => x.id === 'eldritch-smite')); eq(D(c).pact.left, 2); c.classes[0].level = 5; eq(D(c).attacks[0].count >= 2, true);
});
test('Agonizing Blast on the picked cantrip only', () => {
  let c = make([['warlock', 2]], { base: { cha: 16 } }); const w = cls('warlock'); c.spells[w] = { cantrips: [spell('eldritch-blast'), spell('chill-touch')], book: [], prepared: [] };
  const k = E.check(c, R).find(x => /Invocation/.test(x.text) && x.count === 2); c = E.choose(c, R, k.key, [G('features', 'agonizing-blast').id, G('features', 'devils-sight').id]); const o = E.check(c, R).find(x => x.sub === 'option'); assert(!o.done); eq(o.options.map(x => x.label).sort(), ['Chill Touch', 'Eldritch Blast']);
  c = E.choose(c, R, o.key, [spell('chill-touch')]); const f = s => D(c).attacks.find(a => a.ref === spell(s)).dmg[0].f; eq([f('chill-touch'), f('eldritch-blast')], ['1d10 + 3', '1d10']);
});
test('Savage Attacker, Stunning Strike, goliath gift', () => { let c = give(make([['monk', 5]], { background: 'soldier', species: 'goliath' }), 'dagger'); c = pick(c, /Ancestry/, G('features', 'fires-burn').name); eq(rid(c, 'Dagger', 'savage-attacker').reroll, 'weapon'); const s = rid(c, 'unarmed', 'stunning-strike'); eq(s.left, 5); c = E.payRider(c, R, s); eq(rid(c, 'unarmed', 'stunning-strike').left, 4); eq(rid(c, 'Dagger', 'fires-burn').dmg[0].f, '1d10'); });
test('homebrew rider', () => { const c = give(make([['fighter', 1]]), 'mace'); c.brew.feats.push({ id: 'hb-r', slug: 'spark', name: 'Spark', rider: { f: '@prof', type: 'lightning', on: 'weapon', once: true } }); c.extraFeats = ['hb-r']; eq(rid(c, 'Mace', 'spark').dmg, [{ f: '2', type: 'lightning' }]); });

section('spell effects');
test('every one changes something, and none is unknown', () => { const base = give(make([['fighter', 5]], { base: { str: 14 } }), 'club'), a = JSON.stringify({ ...D(base), toggles: 0 }), l = E.buffs(R); assert(l.length > 45, l.length + ' effects'); for (const b of l) for (const w of b.choices) { const d = D(E.toggleFx(base, b.ref, w)); assert.notEqual(JSON.stringify({ ...d, toggles: 0 }), a, `${b.name} ${w}`); noNaN(d); eq(d.warnings, D(base).warnings); } });
test('numbers', () => {
  const c = give(make([['wizard', 5]], { base: { dex: 14, str: 8, wis: 16 } }), 'quarterstaff'), t = (s, v = true) => D(E.toggleFx(c, spell(s), v)); eq([t('fly').speed.fly, t('haste').speed.walk, t('haste').ac.value, t('barkskin').ac.value, t('pass-without-trace').skills.ste.mod, t('aid').hp.max - D(c).hp.max, t('invisibility').attacks[0].adv, t('enlarge-reduce').size], [60, 60, 14, 17, 12, 5, true, 'lg']);
  eq(t('bless').rollBonus.save, ['1d4']); eq(t('guidance', 'Stealth').skills.ste.dice, ['1d4']); eq(t('magic-weapon').attacks[0].hit, D(c).attacks[0].hit + 1);
  const s = D(E.toggleFx(give(make([['druid', 5]], { base: { wis: 16 } }), 'club'), spell('shillelagh'), true)).attacks[0]; eq([s.ability, s.dmg[0].f, s.hit], ['wis', '1d10 + 3', 6]);
});
test('Bless adds one 1d4 to every attack, save and check roll', () => {
  let c = give(give(give(make([['paladin', 5]], { base: { str: 16 } }), 'longsword'), 'javelin'), 'longbow'); c = E.toggleFx(c, spell('bless'), true, R); c.bonus.push({ key: 'check', value: '1d6', label: 'Song' }, { key: 'skills.ste', value: '1d8', label: 'Boots' }, { key: 'dex', value: 0, label: 'x' });
  const d = D(c), a = d.attacks.filter(x => !x.spell); assert(a.length >= 4); for (const x of a) { eq(x.hitDice, ['1d4'], x.name); assert(x.hitText.endsWith('+ 1d4')); } assert.notEqual(a[0].hitDice, a[1].hitDice, 'own lists');
  let w = make([['wizard', 1]]); w.spells[cls('wizard')] = { cantrips: [spell('fire-bolt'), spell('acid-splash')], book: [], prepared: [] }; w = D(E.toggleFx(w, spell('bless'), true)); eq(w.attacks.filter(x => x.spell).map(x => x.hitDice), [undefined, ['1d4']].slice(w.attacks.find(x => x.spell).save ? 0 : 1).concat(w.attacks.find(x => x.spell).save ? [] : [undefined]));
  eq(d.rollBonus, { save: ['1d4'], check: ['1d6'] }); eq(d.skills.ste.dice, ['1d8']);
});
test('Bless reaches every spell attack, and goes away again', () => {
  const c = make([['wizard', 5], ['cleric', 1]], { species: 'elf', base: { int: 16, wis: 14 } }), b = E.toggleFx(c, spell('bless'), true); assert(D(c).casting.length >= 2 && D(c).casting.every(x => !('atkDice' in x) && !('atkText' in x)));
  for (const x of D(b).casting) { eq(x.atkDice, ['1d4']); eq(x.atkText, `+${x.atk} + 1d4`); } eq(D(b).casting.map(x => x.atk), D(c).casting.map(x => x.atk)); eq(D(E.toggleFx(c, spell('bane'), true)).casting[0].atkDice, ['-1d4']);
});
test('concentration ends the effect; rests end them too', () => {
  const f = spell('fly'), m = spell('mage-armor'); let c = make([['wizard', 5]]); c = E.toggleFx(E.toggleFx(c, f, true, R), m, true, R); eq([c.now.conc, D(c).speed.fly], [f, 60]); eq(D(E.concentrate(c, spell('haste'))).speed.fly, undefined); eq(D(E.damage(c, R, 999)).speed.fly, undefined);
  const s = E.shortRest(c, R); eq([s.fxOn[f], s.fxOn[m]], [undefined, true]); eq(E.longRest(c, R).fxOn, {}); const b = make([['barbarian', 1]]); eq(E.shortRest(E.toggleFx(b, G('features', 'rage').id, true), R).fxOn, {});
});

section('swaps');
const sw = (c, rx) => E.check(c, R).find(x => x.type === 'swap' && rx.test(x.text));
test('one sorcerer spell, cantrip and Metamagic at a new level', () => {
  let c = E.autofill(make([['sorcerer', 5]], { species: 'orc', background: 'criminal' }), R); const id = cls('sorcerer');
  for (const rx of [/swap one Sorcerer spell/, /swap one Sorcerer cantrip/, /Metamagic/]) {
    const s = sw(c, rx); assert(s && s.done && s.when === 'level', String(rx)); const drop = s.from[0].value, [a1, a2] = s.options.filter(o => !o.off).map(o => o.value), all = x => JSON.stringify([x.spells[id], Object.entries(x.picks).filter(([k]) => !k.startsWith('swap'))]);
    const n = E.choose(c, R, s.key, { drop, add: a1 }); assert(all(n).includes(a1) && !all(n).includes(drop)); eq(sw(n, rx).value, { drop, add: a1 }); const n2 = E.choose(n, R, s.key, { drop, add: a2 }); assert(all(n2).includes(a2) && !all(n2).includes(a1), 'only one swap'); eq(all(E.choose(n2, R, s.key, null)), all(c)); eq(E.check(n, R).filter(x => !x.done), []); eq(E.mend(n), n);
  }
});
test('invocations: a level 5 one may replace a level 1 pick', () => { let c = E.autofill(make([['warlock', 5]], { species: 'orc', background: 'criminal' }), R); const s = sw(c, /Invocation/), add = G('features', 'ascendant-step').id; if (s.from.some(x => x.value === add)) return; c = E.choose(c, R, s.key, { drop: s.from[0].value, add }); assert(D(c).features.some(f => f.slug === 'ascendant-step')); });
test('fighting style and mastery', () => { let c = E.autofill(make([['fighter', 4]], { species: 'orc', background: 'soldier' }), R); let s = sw(c, /Fighting Style/); c = E.choose(c, R, s.key, { drop: s.from[0].value, add: G('feats', 'defense').id }); assert(D(c).features.some(f => f.slug === 'defense')); s = sw(c, /after a long rest/); eq([s.when, s.from.length], ['long', 4]); const add = s.options.find(o => !o.off).value; c = E.choose(c, R, s.key, { drop: s.from[3].value, add }); assert(D(c).mastery.includes(add.split(':').pop())); eq(D(c).mastery.length, 4); });
test('no level-up swaps at level 1; levelling down forgets them', () => { eq(E.check(E.autofill(make([['sorcerer', 1]]), R), R).filter(x => x.type === 'swap' && x.when === 'level'), []); let c = E.autofill(make([['sorcerer', 5]]), R); const s = sw(c, /Sorcerer spell/); c = E.choose(c, R, s.key, { drop: s.from[0].value, add: s.options.find(o => !o.off).value }); assert(!Object.keys(E.setLevel(c, R, cls('sorcerer'), 4).picks).some(k => k.startsWith('swap'))); });

section('class tables at every level');
// from the free 5.2 rules, levels 1 to 20
const T = { barbarian: { 'barbarian.rages': '2 2 3 3 3 4 4 4 4 4 4 5 5 5 5 5 6 6 6 6', 'barbarian.rage-damage': '2 2 2 2 2 2 2 2 3 3 3 3 3 3 3 4 4 4 4 4' }, monk: { 'monk.unarmored-movement': '0 10 10 10 10 15 15 15 15 20 20 20 20 25 25 25 25 30 30 30', 'monk.die': '1d6 1d6 1d6 1d6 1d8 1d8 1d8 1d8 1d8 1d8 1d10 1d10 1d10 1d10 1d10 1d10 1d12 1d12 1d12 1d12' }, bard: { 'bard.inspiration': '1d6 1d6 1d6 1d6 1d8 1d8 1d8 1d8 1d8 1d10 1d10 1d10 1d10 1d10 1d12 1d12 1d12 1d12 1d12 1d12' } };
const PREP = { bard: '4 5 6 7 9 10 11 12 14 15 16 16 17 17 18 18 19 20 21 22', cleric: '4 5 6 7 9 10 11 12 14 15 16 16 17 17 18 18 19 20 21 22', druid: '4 5 6 7 9 10 11 12 14 15 16 16 17 17 18 18 19 20 21 22', paladin: '2 3 4 5 6 6 7 7 9 9 10 10 11 11 12 12 14 14 15 15', ranger: '2 3 4 5 6 6 7 7 9 9 10 10 11 11 12 12 14 14 15 15', sorcerer: '2 4 6 7 9 10 11 12 14 15 16 16 17 17 18 18 19 20 21 22', warlock: '2 3 4 5 6 7 8 9 10 10 11 11 12 12 13 13 14 14 15 15', wizard: '4 5 6 7 9 10 11 12 14 15 16 16 17 18 19 21 22 23 24 25' };
const CAN = { bard: [2, 3, 4], cleric: [3, 4, 5], druid: [2, 3, 4], sorcerer: [4, 5, 6], warlock: [2, 3, 4], wizard: [3, 4, 5] };
const ATK = { barbarian: [5], fighter: [5, 11, 20], monk: [5], paladin: [5], ranger: [5] }, USES = { fighter: { 'second-wind': l => l >= 10 ? 4 : l >= 4 ? 3 : 2, 'action-surge': l => l >= 17 ? 2 : l >= 2 ? 1 : 0, indomitable: l => l >= 17 ? 3 : l >= 13 ? 2 : l >= 9 ? 1 : 0 }, monk: { 'monks-focus': l => l >= 2 ? l : 0 }, paladin: { 'lay-on-hands': l => 5 * l, 'channel-divinity-paladin': l => l >= 11 ? 3 : l >= 3 ? 2 : 0 }, cleric: { 'channel-divinity-cleric': l => l >= 18 ? 4 : l >= 6 ? 3 : l >= 2 ? 2 : 0 }, druid: { 'wild-shape': l => l >= 17 ? 4 : l >= 6 ? 3 : l >= 2 ? 2 : 0 }, ranger: { 'favored-enemy': l => 2 + Math.floor((l - 1) / 4) }, sorcerer: { 'font-of-magic': l => l >= 2 ? l : 0, 'innate-sorcery': () => 2 }, warlock: { 'magical-cunning': l => l >= 2 ? 1 : 0 } };
for (const k of R.classes) test(k.slug, () => { for (let l = 1; l <= 20; l++) {
  const d = D(make([[k.slug, l]])), at = `level ${l}`; for (const q in T[k.slug] || {}) eq(String(d.scale[q] ?? 0), T[k.slug][q].split(' ')[l - 1], `${q} ${at}`);
  if (PREP[k.slug]) eq(d.casting[0].prepared.max, +PREP[k.slug].split(' ')[l - 1], `prepared ${at}`); if (CAN[k.slug]) eq(d.casting[0].cantrips.max, CAN[k.slug][l >= 10 ? 2 : l >= 4 ? 1 : 0], `cantrips ${at}`);
  eq(d.extraAttacks, 1 + (ATK[k.slug] || []).filter(x => x <= l).length, `attacks ${at}`); for (const u in USES[k.slug] || {}) eq(d.features.find(f => f.slug === u)?.uses.max || 0, USES[k.slug][u](l), `${u} ${at}`);
} });

section('subclasses at every level');
for (const s of R.subclasses) test(s.slug, () => { const k = R.classes.find(x => x.slug === s.cls); for (let l = 3; l <= 20; l++) {
  const c = E.autofill(make([[s.cls, l, s.slug]], { species: 'orc', background: 'criminal' }), R), d = D(c); noNaN(d); eq(E.check(c, R).filter(x => !x.done).map(x => x.text), [], `open at ${l}`); eq(d.warnings, [], `warnings at ${l}`); const due = s.adv.filter(a => a.type === 'grant' && a.level <= l).flatMap(a => a.refs); for (const r of due) assert(d.features.some(f => f.ref === r), `${R.get(r)?.name} at ${l}`); for (const f of d.features) if (f.uses) assert(f.uses.max > 0 && f.uses.max <= 100, `${f.name} ${f.uses.max}`); void k;
} });
test('land resistance only from 10', () => eq([9, 10].map(l => { const c = pick(druid(l, {}), /subclass/, 'Circle of the Land'); return D(pick(c, /Land Type/, 'Arid Land')).defenses.dr.includes('fire'); }), [false, true]));
test('auras protect yourself', () => { const d = D(make([['paladin', 10, 'oath-devotion']])); assert(d.defenses.ci.includes('charmed') && d.defenses.ci.includes('frightened')); eq(D(E.condition(make([['paladin', 6]], { base: { cha: 16 } }), 'stunned', true)).abilities.str.save, 0); });
test('Champion 18: a death save of 18 stands you up', () => { const c = E.damage(make([['fighter', 18, 'champion']]), R, 0 + D(make([['fighter', 18, 'champion']])).hp.max); eq(D(E.deathSave(c, R, 18)).hp.now, 1); assert(D(c).death.adv); });
test('Relentless Rage and Overchannel count up', () => { let c = make([['barbarian', 11]]); const f = () => D(c).features.find(x => x.slug === 'relentless-rage'); eq([f().uses, f().count.text], [null, 'Save DC 10']); c = E.use(c, R, f().count.key, 1); eq(f().count.text, 'Save DC 15'); c = E.shortRest(c, R); eq(f().count.used, 0); });
test('Evoker spellbook, Spell Mastery, Signature Spells', () => { const d = D(make([['wizard', 5, 'evoker']])); eq([d.casting[0].bookMin, d.casting[0].bookEvo], [17, 3]); const c = E.autofill(make([['wizard', 20, 'evoker']]), R), k = D(c).casting[0].known; eq(k.filter(x => x.atWill).map(x => R.get(x.ref).level).sort(), [1, 2]); eq(k.filter(x => x.free?.per === 'sr').map(x => R.get(x.ref).level), [3, 3]); });
test('Indomitable Might and Primal Knowledge', () => { let c = make([['barbarian', 18]], { base: { str: 20 } }); eq(D(c).abilities.str.min, 20); const s = D(c).skills.ste.mod; c = E.toggleFx(c, G('features', 'rage').id, true); eq(D(c).skills.ste.mod, s + 5); });

section('homebrew');
test('item, species, feat, spell, background', () => {
  let c = make([['wizard', 1]]);
  c.brew.items.push({ id: 'hb-ring', slug: 'big-ring', name: 'Big Ring', kind: 'magic', attune: false, fx: [{ key: 'system.attributes.ac.bonus', mode: 'add', value: '2' }, { key: 'system.nonsense.key', mode: 'add', value: '1' }] });
  c.brew.species.push({ id: 'hb-sp', slug: 'mothfolk', name: 'Mothfolk', size: ['sm'], speed: { walk: 25, fly: 40 }, darkvision: 60, adv: [{ id: 'a', level: 0, type: 'trait', mode: 'default', fixed: ['skills:ste'], pick: [] }, { id: 'b', level: 0, type: 'grant', refs: ['hb-f'] }] });
  c.brew.features.push({ id: 'hb-f', slug: 'dust', name: 'Dust', src: 'species', uses: { max: '@prof', per: 'sr' }, act: [], fx: [] });
  c.brew.spells.push({ id: 'hb-s', slug: 'zap', name: 'Zap', level: 1, school: 'evo', classes: ['wizard'], act: [] });
  c.species = 'hb-sp'; c.items.push({ uid: 'u1', ref: 'hb-ring', qty: 1, equipped: true });
  const d = D(E.mend(c)); eq([d.ac.value, d.speed.fly, d.skills.ste.prof, d.size], [12, 40, 1, 'sm']); eq(d.features.find(f => f.name === 'Dust').uses.max, 2); assert(d.warnings.some(w => /nonsense/.test(w))); assert(d.casting[0].list.includes('hb-s'));
  const s = E.check(c, R).find(x => x.key.endsWith(':book')); assert(s.options.some(o => o.value === 'hb-s'));
});
test('a save proficiency you already have is accepted quietly', () => {
  const c = make([['fighter', 1]]); c.brew.feats.push({ id: 'hb-p', slug: 'steady', name: 'Steady', fx: [{ key: 'system.abilities.str.proficient', mode: 'upgrade', value: '1' }, { key: 'system.abilities.wis.proficient', mode: 'upgrade', value: '1' }, { key: 'system.attributes.init.bonus', mode: 'add', value: '2' }] }); c.extraFeats = ['hb-p'];
  const d = D(c); eq([d.abilities.str.save, d.abilities.wis.save, d.init, d.warnings], [2, 2, 2, []]); c.over.init = 7; eq(D(c).warnings, []);
});
test('class and subclass with no tables', () => {
  let c = E.blank(); c.brew.classes.push({ id: 'hb-c', slug: 'tinker', name: 'Tinker', hd: 8, primary: ['int'], saves: ['int', 'con'], armor: ['lgt'], weapons: ['sim'], caster: 'half', ability: 'int', adv: [{ id: 'x', level: 3, type: 'subclass' }] }); c.brew.subclasses.push({ id: 'hb-sc', slug: 'gears', name: 'Gears', cls: 'tinker', adv: [] });
  c = E.setSub(E.setLevel(c, R, 'hb-c', 5), 'hb-c', 'hb-sc'); const d = D(c); eq([slots(d), d.abilities.int.saveProf, d.casting[0].prepared.max, d.hp.max], ['4/2', true, 6, 28]); assert(E.check(c, R).find(x => x.key === 'sub:hb-c').done);
});

section('mend and speed');
test('garbage', () => { for (const g of [null, 5, 'x', [], {}, { classes: 'no', base: { str: 'NaN' }, now: [], items: [null, 3, { ref: 5 }], picks: { a: null, b: 5 }, spells: 7, over: [], brew: { items: [null, {}], classes: [{ adv: 'x', hd: 'z' }] } }, { classes: [{ cls: 'nope', level: 1e9 }, { cls: 'nope' }], species: {}, coin: { gp: -4 }, now: { hp: 'x', slots: { 1: 'x' }, conditions: 'a', exhaustion: 99 }, bonus: [{ key: 'ac', value: '((((' }], fxOn: { a: true } }]) { const c = E.mend(g); noNaN(D(c)); E.check(c, R); E.longRest(c, R); eq(E.mend(c), c); } });
test('random damage to a good character', () => {
  const src = JSON.stringify(E.autofill(make([['wizard', 5], ['fighter', 3]], { species: 'elf', background: 'sage' }), R)); let s = 99; const rnd = n => (s = (s * 48271) % 2147483647) % n, junk = [null, 'zz', -1, [], {}, 1e99, true, [[]], { a: 1 }];
  for (let i = 0; i < 300; i++) { const c = JSON.parse(src); for (let j = 0; j < 4; j++) { let o = c; for (let d = 0; d < 5; d++) { const k = Object.keys(o); if (!k.length) break; const q = k[rnd(k.length)]; if (o[q] && typeof o[q] === 'object' && rnd(3)) o = o[q]; else { o[q] = junk[rnd(junk.length)]; break; } } } const m = E.mend(c); noNaN(D(m)); E.check(m, R); }
});
let speed = '';
test('derive under 15 ms at level 20', () => { let c = E.autofill(make([['wizard', 10], ['cleric', 10]], { species: 'elf', background: 'sage' }), R); for (const i of R.items.slice(0, 80)) c.items.push({ uid: i.id, ref: i.id, qty: 1, equipped: true, attuned: false }); D(c); const t = performance.now(); for (let i = 0; i < 100; i++) D(c); const a = (performance.now() - t) / 100, t2 = performance.now(); for (let i = 0; i < 20; i++) E.check(c, R); speed = `derive ${a.toFixed(2)} ms, check ${((performance.now() - t2) / 20).toFixed(2)} ms`; assert(a < 15, speed); });
test('derive changes nothing', () => { const c = E.autofill(make([['paladin', 7]], { species: 'human', background: 'acolyte' }), R), a = JSON.stringify(c); D(c); E.check(c, R); E.damage(c, R, 5); E.longRest(c, R); eq(JSON.stringify(c), a); });

section('dice');
const seq = (...v) => { let i = 0; return () => v[i++ % v.length]; }, face = (n, d) => (n - .5) / d;
test('d20 is even', () => { const n = Array(21).fill(0); for (let i = 0; i < 40000; i++) n[roll('d20').total]++; for (let f = 1; f <= 20; f++) assert(Math.abs(n[f] - 2000) < 260, `${f}: ${n[f]}`); eq(n[0], 0); });
test('2d6 averages 7', () => { let t = 0; for (let i = 0; i < 20000; i++) t += roll('2d6').total; assert(Math.abs(t / 20000 - 7) < .1); });
test('advantage, disadvantage, natural', () => { const r = f => ({ rng: seq(face(4, 20), face(17, 20)), adv: f }); eq([roll('1d20+5', r(1)).total, roll('1d20+5', r(-1)).total, roll('1d20+5', r(0)).total], [22, 9, 9]); eq(roll('1d20+5', r(1)).nat, 17); eq(roll('1d20', r(1)).dice.map(d => d.kept), [false, true]); });
test('critical doubles dice, not the bonus', () => { const r = roll('2d6+3 [fire]', { crit: true, rng: () => .999 }); eq([r.dice.length, r.total], [4, 27]); });
test('keep, drop, reroll, explode, at least', () => { const g = (f, ...v) => roll(f, { rng: seq(...v.map(x => face(x, 6))) }).total; eq([g('4d6kh3', 1, 4, 5, 6), g('4d6kl1', 2, 4, 5, 6), g('4d6dl1', 1, 4, 5, 6), g('1d6r<3', 2, 5), g('1d6!', 6, 3), g('2d6min3', 1, 5)], [15, 2, 15, 5, 9, 8]); });
test('maths', () => { eq(['2+3*4', '(2+3)*4', 'max(1, 3)', 'min(2,9)-5', '-3+1', '7/2'].map(f => roll(f).total), [14, 20, 3, -3, -2, 3]); eq(average('8d6'), 28); });
test('bad text is refused', () => { for (const f of ['', 'abc', '2d', '1d6+', '(1', '99999d6', '1d0', 'alert(1)', '1d6;2']) { assert.throws(() => roll(f), undefined, f); eq(tryRoll(f), null); } });

for (const k in group) console.log(`${group[k][0] === group[k][1] ? 'ok ' : 'BAD'} ${k}: ${group[k][0]}/${group[k][1]}`);
console.log(speed);
if (bad.length) { console.log('\n' + bad.map(b => ' - ' + b).join('\n')); process.exitCode = 1; }
console.log(`${ok} passed, ${bad.length} failed`);
