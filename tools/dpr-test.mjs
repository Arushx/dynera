// Tests for the damage per round maths: node tools/dpr-test.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';
import * as E from '../public/js/pc/engine.js';
import * as P from '../public/js/pc/dpr.js';
import { roll } from '../public/js/pc/dice.js';

const R = await E.loadRules(p => fs.readFileSync(new URL('../public' + p, import.meta.url), 'utf8'));
const G = (list, slug) => { const e = R[list].find(x => x.slug === slug); assert(e, `${list} has ${slug}`); return e; };
let ok = 0; const bad = [];
const test = (name, fn) => { try { fn(); ok++; } catch (e) { bad.push(`${name}: ${String(e.message).split('\n').slice(0, 4).join(' ')}`); } };
const near = (a, b, m = '', d = 1e-6) => assert(Math.abs(a - b) <= d, `${m} got ${a}, wanted ${b}`);
const atk = (o = {}) => ({ id: 'a', name: 'A', kind: 'attack', hit: 5, hitDice: [], crit: 20, count: 1, shots: 1, parts: [{ f: '1d8 + 3', type: 'slashing' }], riders: [], ...o });
const rid = (o = {}) => ({ id: 'r', name: 'R', per: 'hit', max: Infinity, auto: true, dmg: [{ f: '1d6', type: 'force' }], ...o });
const S = (o = {}) => ({ ac: 15, save: 2, mode: 0, targets: 1, round: { a: 1 }, riders: {}, slots: {}, resist: {}, ...o });
const dpr = (L, s) => P.evaluate([].concat(L), S(s)).dpr;

// ---------- worked by hand
test('one attack', () => near(dpr(atk()), .5 * 7.5 + .05 * 12));
test('advantage is 1-(1-p)^2', () => { const h = P.toHit(5, 15, { mode: 1 }); near(h.hit, 1 - .45 ** 2); near(h.crit, 1 - .95 ** 2); near(dpr(atk(), { mode: 1 }), .7 * 7.5 + .0975 * 12); });
test('disadvantage is p^2', () => { const h = P.toHit(5, 15, { mode: -1 }); near(h.hit, .55 ** 2); near(h.crit, .0025); });
test('1 always misses, 20 always hits', () => { near(P.toHit(30, 10).hit, .95); near(P.toHit(-5, 30).hit, .05); near(P.toHit(-5, 30, { crit: 19 }).crit, .05); });
test('critical on 19', () => near(dpr(atk({ crit: 19 })), .45 * 7.5 + .1 * 12));
test('extra to-hit die', () => near(P.toHit(5, 15, { dice: ['1d4'] }).hit, .675));
test('advantage and disadvantage cancel', () => near(dpr(atk({ adv: true }), { mode: -1 }), 4.35));
test('great weapon fighting', () => { near(P.average('2d6min3'), 8); near(P.average('1d12min3'), 6.75); near(P.average('2d6min3 + 4', true), 20); });
test('dice formulas', () => { near(P.average('4d6kh3'), 15869 / 1296); near(P.average('2d20kl1'), 7.175); near(P.average('1d10r1'), 5.95); near(P.average('(1d4 + 1) * 2'), 7); assert.equal(P.dist('2d'), null); assert.equal(P.dist('@x'), null); });
test('graze', () => near(dpr(atk({ parts: [{ f: '2d6 + 4', type: 'slashing' }], graze: 4 })), .5 * 11 + .05 * 18 + .45 * 4));
test('never below 0', () => near(P.evaluate([atk({ parts: [{ f: '1d4 - 2', type: '' }] })], S(), 15, { all: true }).dpr, .75));
test('resist, immune, weak', () => { const o = atk({ parts: [{ f: '1d6', type: 'fire' }] }), all = m => P.evaluate([o], S({ resist: { fire: m } }), 15, { all: true }).dpr; near(all(.5), 1.5); near(all(0), 0); near(all(2), 7); });
test('same type rounds down once', () => near(P.evaluate([atk({ parts: [{ f: '1', type: 'fire' }], riders: [rid({ dmg: [{ f: '1', type: 'fire' }] })] })], S({ resist: { fire: .5 } }), 15, { all: true }).dpr, 1));
test('every hit rider', () => near(dpr(atk({ riders: [rid()] })), 4.35 + .5 * 3.5 + .05 * 7));
test('once a round, two attacks', () => near(dpr(atk({ riders: [rid({ per: 'round', dmg: [{ f: '3d6', type: 'x' }] })] }), { round: { a: 2 } }), 8.7 + .725 * 10.5 + .0725 * 21));
test('limited uses', () => { const f = (max, n) => dpr(atk({ riders: [rid({ max })] }), { round: { a: n } }); near(f(2, 2), f(Infinity, 2)); assert(f(1, 3) < f(2, 3) && f(2, 3) < f(3, 3)); });
test('best of two weapon rolls', () => near(P.evaluate([atk({ parts: [{ f: '1d6', type: 'x' }], riders: [rid({ per: 'round', reroll: true, dmg: [] })] })], S(), 15, { all: true }).dpr, 161 / 36));
test('no sneak attack with disadvantage', () => near(dpr(atk({ riders: [rid({ clean: true })] }), { mode: -1 }), dpr(atk(), { mode: -1 })));
test('vex gives the next attack advantage', () => { const r = P.evaluate([atk({ vex: true })], S({ round: { a: 2 } })); near(r.hit * 2, .55 + .55 * .7975 + .45 * .55); near(dpr(atk({ vex: true }), { vex: false, round: { a: 2 } }), 8.7); });
test('save for half', () => { const f = atk({ kind: 'save', save: { dc: 15 }, half: true, parts: [{ f: '8d6', type: 'fire' }] }); near(dpr(f), .6 * 28 + .4 * 13.75); near(dpr({ ...f, area: true }, { targets: 3 }), 3 * 22.3); near(dpr(f, { targets: 3 }), 22.3); near(P.failSave(15, 20), 0); near(P.failSave(15, -10), 1); });
test('at least one', () => { const r = P.evaluate([atk()], S({ round: { a: 3 } })); near(r.any, 1 - .45 ** 3); near(r.crit, 1 - .95 ** 3); near(r.hit, .55); });
test('the working matches the answer', () => { const o = atk({ vex: true, crit: 19, riders: [rid(), rid({ id: 'q', per: 'round' })] }), q = S({ round: { a: 3 } }), r = P.evaluate([o], q), l = r.lines[0], x = P.explain(o, q, 15, l); near(x.need, 10); near(x.parts.reduce((a, p) => a + p.avg, 0), l.hitAvg); near(x.parts.reduce((a, p) => a + p.critAvg, 0), l.critAvg); assert.equal(x.parts[0].critF, '2d8 + 3'); near(x.modes.reduce((a, m) => a + m.rolls, 0), 3); near(x.modes.reduce((a, m) => a + m.rolls * m.hit, 0), l.hits + l.crits); near(x.modes.reduce((a, m) => a + m.rolls * m.crit, 0), l.crits);
  for (const e of r.riders) { near(e.hitSum + e.critSum, e.total); near(e.hits + e.crits, e.times); const d = P.riderDice([o], q, e.id); near(d.parts[0].avg * e.hits + d.parts[0].critAvg * e.crits, e.total); } });
test('the steps add up', () => { const r = P.evaluate([atk({ graze: 3, vex: true, riders: [rid(), rid({ id: 'q', per: 'round' })] })], S({ round: { a: 4 } })), l = r.lines[0]; near(l.hits * l.hitAvg + l.crits * l.critAvg + l.misses * l.missAvg, l.total); near(l.total + r.riders.reduce((a, x) => a + x.total, 0), r.dpr); });

// ---------- against real rolls, from a repeatable list of random numbers
let seed = 20261231; const rng = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const N = 300000;
test('random rolls: advantage, 19s, vex, graze, great weapon, sneak attack, mark, resistance', () => {
  const o = atk({ hit: 7, crit: 19, graze: 4, vex: true, parts: [{ f: '2d6min3 + 4', type: 'slashing' }], riders: [rid(), rid({ id: 's', per: 'round', dmg: [{ f: '3d6', type: 'slashing' }] })] }), set = S({ ac: 17, round: { a: 3 }, resist: { slashing: .5 } });
  let sum = 0; for (let i = 0; i < N; i++) { let vex = false, sneak = true; for (let k = 0; k < 3; k++) { const d = roll('1d20', { rng, adv: vex ? 1 : 0 }).nat, crit = d >= 19, hit = d === 20 || d > 1 && d + 7 >= 17; vex = hit; if (!hit) { sum += 2; continue; } let x = roll('2d6min3+4', { rng, crit }).total; if (sneak) { x += roll('3d6', { rng, crit }).total; sneak = false; } sum += Math.floor(x / 2) + roll('1d6', { rng, crit }).total; } }
  const want = dpr(o, set); near(sum / N, want, 'rolled', want * .01);
});
test('random rolls: a spell that halves two types', () => { const f = atk({ kind: 'save', save: { dc: 16 }, half: true, parts: [{ f: '2d10', type: 'bludgeoning' }, { f: '4d6', type: 'cold' }] }); let sum = 0; for (let i = 0; i < N; i++) { const x = roll('2d10+4d6', { rng }).total; sum += roll('1d20+2', { rng }).total >= 16 ? Math.floor(x / 2) : x; } const want = dpr(f); near(sum / N, want, 'rolled', want * .01); });

// ---------- real characters
const level = (slug, lv, sub) => { const k = G('classes', slug); let c = E.choose(E.blank('Auto'), R, 'class', k.id); c = E.setLevel(c, R, k.id, lv); if (sub) c = E.setSub(c, k.id, G('subclasses', sub).id); c.species = R.species[0].id; c.background = R.backgrounds[0].id; c = E.autofill(c, R); c = E.takeEquipment(c, R, k.id, 'A'); for (const i of c.items) if (R.get(i.ref)?.kind === 'weapon') i.equipped = true; return c; };
const base = D => ({ ac: P.typicalAC(D.level), save: P.typicalSave(D.level), mode: 0, targets: 2, riders: {}, slots: {}, resist: {} });
for (const k of R.classes) for (const lv of [1, 5, 11, 20]) test(`${k.slug} ${lv}`, () => {
  const D = E.derive(level(k.slug, lv), R), set = base(D), L = P.options(D, R, set); assert(L.length, 'has options'); assert.equal(new Set(L.map(o => o.id)).size, L.length, 'ids are unique');
  set.round = P.startRound(L, set); const r = P.evaluate(L, set); assert(r.dpr > 0 && Number.isFinite(r.dpr), `average ${r.dpr}`);
  const on = { ...set, riders: Object.fromEntries(P.riderList(L).map(x => [x.id, '1'])), round: Object.fromEntries(L.map(o => [o.id, 1])) }, q = P.evaluate(L, on); assert(Number.isFinite(q.dpr) && q.dpr >= r.dpr / 3);
  for (const x of P.rank(L, set)) assert(Number.isFinite(x.dpr) && x.dpr >= 0, x.o.name); const C = P.curve(L, set); assert.equal(C.length, 16); C.forEach((p, i) => assert(!i || p.dpr <= C[i - 1].dpr + 1e-9, 'falls as AC rises'));
  assert(P.evaluate(L, set, set.ac, { all: true }).dpr >= 0); P.usage(L, on);
});
test('champion hits critically on 19', () => { const D = E.derive(level('fighter', 5, 'champion'), R), o = P.options(D, R).find(x => x.weapon); assert.equal(o.crit, 19); assert.equal(o.count, 2); });
test('eldritch blast is one action with three beams at 11', () => { const D = E.derive(level('warlock', 11), R), a = D.attacks.find(x => /Eldritch Blast/.test(x.name)); if (!a) return; const o = P.options(D, R).find(x => x.id === a.id); assert.equal(o.shots, 3); assert.equal(o.count, 1); });
test("Hunter's Mark counts once", () => {
  let c = level('ranger', 5); const s = G('spells', 'hunters-mark'); const run = (c, v) => { const D = E.derive(c, R), set = { ...base(D), riders: v === undefined ? {} : { 'hunters-mark': v } }, L = P.options(D, R, set), o = L.find(x => x.weapon && x.riders.some(r => r.id === 'hunters-mark')); assert(o, 'has the rider'); return P.evaluate(L, { ...set, round: { [o.id]: 1 } }).dpr; };
  const off = run(c, ''), on = run(c, '1'), conc = E.concentrate(c, s.id); near(run(conc), on, 'already up'); near(run(conc, ''), off, 'switched off'); assert(on > off);
});
test('slot level raises a spell', () => { const D = E.derive(level('wizard', 11), R), L0 = P.options(D, R).filter(o => o.levels?.length > 1); assert(L0.length, 'has spells'); let up = 0; for (const o of L0) { const hi = o.levels.at(-1), q = P.options(D, R, { slots: { [o.id]: hi } }).find(x => x.id === o.id); assert.equal(q.level, hi); if (P.evaluate([q], { ...base(D), round: { [o.id]: 1 } }).dpr > P.evaluate([o], { ...base(D), round: { [o.id]: 1 } }).dpr) up++; } assert(up, 'some grow'); });

console.log(`${ok} passed, ${bad.length} failed`); for (const b of bad) console.log(' - ' + b); process.exit(bad.length ? 1 : 0);
