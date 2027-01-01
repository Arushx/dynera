// Builds public/rules/more-*.json and sources.json from openly licensed fifth edition books in the open5e-api repo.
// node tools/more.mjs <path to open5e-api>      (DEBUG=1 lists everything that was left out)
// The repo is only read as data. Each book's own Document.json decides whether it may be used at all.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { raceFix } from './racefix.mjs';

const ROOT = process.argv[2]; if (!ROOT) { console.error('Usage: node tools/more.mjs <path to open5e-api>'); process.exit(2); }
const OUT = fileURLToPath(new URL('../public/rules/', import.meta.url)), DATA = ROOT.replace(/\/$/, '') + '/data/';
const json = f => JSON.parse(fs.readFileSync(f, 'utf8')), core = f => json(OUT + f + '.json');
const load = (dir, f) => fs.existsSync(`${DATA}${dir}/${f}.json`) ? json(`${DATA}${dir}/${f}.json`).map(x => ({ pk: x.pk, ...x.fields })) : [];

// ---------- books. cc = the notice its licence asks for; v1 = where the repo keeps the book's copyright line for Section 15
const EN = { v1: 'a5e' };
const BOOKS = [
  { code: 'srd-2014', dir: 'wizards-of-the-coast/srd-2014', cc: 'This work includes material taken from the System Reference Document 5.1 ("SRD 5.1") by Wizards of the Coast LLC and available at https://dnd.wizards.com/resources/systems-reference-document. The SRD 5.1 is licensed under the Creative Commons Attribution 4.0 International License available at https://creativecommons.org/licenses/by/4.0/legalcode.' },
  { code: 'toh', dir: 'kobold-press/toh', v1: 'toh' },
  { code: 'open5e', dir: 'open5e/open5e', v1: 'o5e', name: 'Open5e Originals' },
  { code: 'open5e-2024', dir: 'open5e/open5e-2024', v1: 'o5e', name: 'Open5e Originals (2024)' },
  { code: 'a5e-ag', dir: 'en-publishing/a5e-ag', cc: EN },
  { code: 'a5e-ddg', dir: 'en-publishing/a5e-ddg', cc: EN },
  { code: 'a5e-gpg', dir: 'en-publishing/a5e-gpg', cc: EN },
  { code: 'stds', dir: 'somanyrobots/spells-that-dont-suck', cc: 'Spells That Don\'t Suck by somanyrobots and Omega Ankh, licensed under the Creative Commons Attribution 4.0 International License available at https://creativecommons.org/licenses/by/4.0/legalcode.' },
  { code: 'deepm', dir: 'kobold-press/deepm', v1: 'dmag' },
  { code: 'vom', dir: 'kobold-press/vom', v1: 'vom' },
  { code: 'tob-2023', dir: 'kobold-press/tob-2023', v1: 'tob-2023' },
  { code: 'tob', dir: 'kobold-press/tob', v1: 'tob' },
  { code: 'tob2', dir: 'kobold-press/tob2', v1: 'tob2' },
  { code: 'tob3', dir: 'kobold-press/tob3', v1: 'tob3' },
  { code: 'ccdx', dir: 'kobold-press/ccdx', v1: 'cc' },
  { code: 'a5e-mm', dir: 'en-publishing/a5e-mm', v1: 'menagerie' },
];
for (const b of BOOKS) {
  const d = load('v2/' + b.dir, 'Document')[0], l = d.licenses.map(String); b.doc = d; b.tags = l;
  if (!l.length || l.some(x => !['cc-by-40', 'ogl-10a'].includes(x))) throw Error(`${b.code}: licence ${l} is not one we may use`);
  b.licence = b.cc && l.includes('cc-by-40') ? 'CC-BY-4.0' : 'OGL-1.0a';
  if (b.licence === 'OGL-1.0a' && !l.includes('ogl-10a')) throw Error(`${b.code}: no OGL tag`);
  if (b.v1) { b.line = load('v1/' + b.v1, 'Document')[0].copyright; if (!b.line) throw Error(`${b.code}: no copyright line`); }
  if (b.cc === EN) b.cc = load('v1/a5e', 'Document')[0].copyright;
}
const BOOK = Object.fromEntries(BOOKS.map(b => [b.code, b]));
const from = (code, f) => load('v2/' + BOOK[code].dir, f);

// ---------- what is left out
const left = {}, names = {};
const skip = (code, kind, why, name) => { const k = `${code} ${kind}: ${why}`; left[k] = (left[k] || 0) + 1; (names[k] ||= []).push(name); };
// Names of places, people and gods a publisher keeps for itself, and Wizards names that are in no SRD.
const PI = /\b(Arbeyach|Mechuiti|Moonlit King|Akyishigal|Midgard|Nemthyr|Qorgeth|Alquam|Derendian|Varrus|Lugax|Kennich|Rhopalocerex|Hriggala|Finnigan|Faustin|Leoninos|Gustafson|Phidjetz|Parzelon|Yorama|Underland|Avestruzi|Fulminars?|Tintager|Zobeck|Margreve|Nuria|Krakova|Morgau|Doresh|Evermaw|Beldestan|Dornig|Mharoti|Kariv|Rothenian|Perunalia|Verrayne|Ankeshel|Siwal|Khandiria|Marena|Mavros|Vardesain|Anu-Akma|Sarastra|Winterlands|Western Wastes|Wasted West|Ironcrags?|Courlandia|Magdar|Domovogrod|Salzbach|Bemmea|Barsella|Trombei|Neimheim|Triolo|Crossroads|Bourgund|Cassadega|Capleon|Kammae|Zelekhut|White Lady|Queen of Night and Magic|Queen of Witches|Black Sorceress|Great Mover|Cult of Ozzul|Haresha|Holmgard|Koralia|Raguza|Skaldholm|Stannasgard|Tosculi Queen|Valera|Vidim|Voivode|Wolfmark|Red Goddess|Goat of the Woods|Justicars? of|Omen Pass|Rhoetian|Shibai|Parszan|Cinnabar|Maskyr|Zygmunt)\b/;
const WOTC = /\b(Bigby|Melf|Tasha|Mordenkainen|Otiluke|Tenser|Rary|Drawmij|Evard|Leomund|Nystul|Otto|Tashas|Volo|Xanathar|Strahd|Eberron|Faer[uû]n|Forgotten Realms|Greyhawk|Ravenloft|Dragonlance|Waterdeep|Baldur|Vecna|Drizzt|Elminster|Raven Queen|Lolth|beholders?|mind flayers?|illithids?|githyanki|githzerai|displacer beasts?|yuan-ti|umber hulks?|carrion crawlers?|slaad(?:i|s)?|kuo-toa|warforged|D&D|Dungeons (?:&|and) Dragons)\b/i;
// Rules that only exist in the A5E game.
const A5E = /\b(exertion|expertise die|expertise dice|(?:combat )?maneuvers?|combat traditions?|supply|strife|fatigued?|rattled|prestige|stronghold|destiny|doomed|exploration (?:challenge|knack)s?|skill tricks?|divine lessons?|specialt(?:y|ies)|rare weapons?|bloodied|critical success(?:es)?|journey activit\w+|inspiration through|psionic|(?:elite|minor|major) (?:recovery|detrimental)|followers?)\b/i;

// ---------- text
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '"');
const inline = s => esc(s).replace(/\\([*_|])/g, (m, c) => ({ '*': '&#42;', _: '&#95;', '|': '&#124;' })[c])
  .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
  .replace(/(\*\*\*|\*\*_|_\*\*|___)(?=\S)(.+?)(?<=\S)(\*\*\*|_\*\*|\*\*_|___)/g, '<strong><em>$2</em></strong>').replace(/(\*\*|__)(?=\S)(.+?)(?<=\S)\1/g, '<strong>$2</strong>')
  .replace(/\*(?=[^\s*])([^*<>]+?)(?<=[^\s*])\*/g, '<em>$1</em>').replace(/(^|[\s(“])_(?=\S)([^_<>]+?)(?<=\S)_(?=$|[\s,.;:)”’'])/g, '$1<em>$2</em>').replace(/\*{2,}/g, '').trim();
const plainFix = s => String(s || '').replace(/\r/g, '').replace(/\u00a0/g, ' ').replace(/<br ?\/?>/gi, '\n').replace(/<[a-z/][^>]*>/gi, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
  .replace(/\b(don|can|isn|doesn|won|aren|wouldn|didn|hasn|haven|couldn|shouldn|wasn)-t\b/g, "$1't").replace(/\b(you|they|we)-(re|ve|ll)\b/gi, "$1'$2").replace(/\b(thieves|allies|creatures|others|targets)- (?=[a-z])/g, "$1' ").replace(/([a-z])-s (?=[a-z])/g, "$1's ").replace(/\bRouge Level/g, 'Rogue Level').replace(/turns 118 that/, 'turns that')
  .replace(/\s*\((?:see|as (?:described|detailed) in) (?:the |chapter )?[^()]*\b(?:chapter|page|appendix|sidebar)\b[^()]*\)/gi, '').replace(/ — /g, ', ').replace(/[ \t]+$/gm, '').replace(/^[|\s:—–-]*[—–]{2,}[|\s:—–-]*$/gm, m => m.replace(/[—–]/g, '-')).replace(/(?:^|(?<=[.!?)*] ))[^.!?\n]*\b(?:Magic and Spells chapter|Mythos Magic Chapter|Deep Magic for 5th Edition)[^.!?\n]*[.!?:]/gm, '');
/** Older wording brought up to the current rules. */
const now = s => plainFix(s).replace(/\bki points?\b/gi, m => /s$/i.test(m) ? 'Focus Points' : 'Focus Point').replace(/\bki save DC\b/gi, 'Focus save DC').replace(/\bthe Ki (class )?feature\b/gi, "the Monk's Focus feature").replace(/\bki\b/g, 'focus').replace(/\b(your|whose|another|playable|character's|original|creature's|smaller|same|any|its|a) race\b/gi, '$1 species').replace(/\brace\b(?! (?:to|toward|towards|through|across|against|past|around|down|between|track|course))/g, 'species').replace(/\bspecies or species\b/g, 'species').replace(/\braces\b(?! (?:to|through|across|toward))/g, 'species').replace(/\bsubrace\b/gi, 'lineage').replace(/\bheralds?\b/g, m => m === 'herald' ? 'paladin' : 'paladins');
const cells = l => l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => inline(c.trim()));
const isRule = l => /^\s*\|?\s*:?-{2,}/.test(l) && /^[\s|:-]+$/.test(l);
function md(text) {
  const L = String(text || '').split('\n'), out = []; let p = [];
  const flush = () => { const t = p.join(' ').replace(/\s+/g, ' ').trim(); if (t) out.push(`<p>${inline(t)}</p>`); p = []; };
  for (let i = 0; i < L.length; i++) {
    const l = L[i]; let m;
    if (!l.trim()) { flush(); continue; }
    if (l.includes('|') && L[i + 1] != null && isRule(L[i + 1])) {
      flush(); const head = cells(l), rows = []; i += 2;
      while (i < L.length && L[i].includes('|') && L[i].trim()) { rows.push(cells(L[i])); i++; } i--;
      out.push(`<table><thead><tr>${head.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${head.map((_, k) => `<td>${r[k] ?? ''}</td>`).join('')}</tr>`).join('')}</tbody></table>`); continue;
    }
    if (isRule(l)) continue;
    if (/^\s*\|.*\|\s*$/.test(l)) { flush(); const rows = []; while (i < L.length && /^\s*\|.*\|\s*$/.test(L[i])) rows.push(cells(L[i++])); i--; out.push(`<table><tbody>${rows.map(c => `<tr>${c.map(x => `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table>`); continue; }
    if ((m = /^\s*#{1,6}\s*(.+?)\s*#*$/.exec(l))) { flush(); out.push(`<h4>${inline(m[1])}</h4>`); continue; }
    if (/^\s*(?:[*•-]|\d+[.)])\s+\S/.test(l) && !/^\s*\*[^\s*]/.test(l)) {
      flush(); const num = /^\s*\d/.test(l), re = num ? /^\s*\d+[.)]\s+(.*)$/ : /^\s*[*•-]\s+(.*)$/, items = [];
      for (; i < L.length; i++) { const x = re.exec(L[i]); if (x) items.push(x[1]); else if (!L[i].trim()) { if (L[i + 1] == null || !re.test(L[i + 1])) break; } else if (/^\s{2,}\S/.test(L[i]) && items.length && !/^\s*[*•-]\s/.test(L[i])) items[items.length - 1] += ' ' + L[i].trim(); else break; } i--;
      const tag = num ? 'ol' : 'ul'; out.push(`<${tag}>${items.map(x => `<li>${inline(x)}</li>`).join('')}</${tag}>`); continue;
    }
    if (/^\s{2,}\S/.test(l) || /^\s*\*\*\*?[^*]+\*\*/.test(l)) flush();
    p.push(l.trim().replace(/^\|\s*|\s*\|$/g, ''));
  }
  flush(); return out.join('');
}
const plain = s => String(s || '').replace(/[*_#]+/g, m => m === '_' ? ' ' : '').replace(/\s+/g, ' ').trim();
const sentences = s => plain(s).split(/(?<=[.!?])\s+(?=[A-Z“"])/);
/** Flavour text with sentences that use protected names taken out. */
const flavour = s => { const t = now(s).replace(/\[No description provided\]/g, '').replace(/^\s*[*_]+Compare to[^\n]*$/gim, ''); return t.split('\n').map(l => PI.test(l) || WOTC.test(l) || /https?:|www\./.test(l) ? l.split(/(?<=[.!?])\s+/).filter(x => !PI.test(x) && !WOTC.test(x) && !/https?:|www\./.test(x)).join(' ') : l).join('\n'); };
const bad = s => PI.test(s) || WOTC.test(s);
const key = s => String(s || '').toLowerCase().replace(/[’'`]/g, '').replace(/\(.*?\)/g, '').replace(/[^a-z0-9+]+/g, '');
const keyAll = s => key(String(s || '').replace(/[()]/g, ' '));
const slug = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : '';
const title = s => String(s).trim().replace(/’/g, "'").replace(/\.$/, '');
// Ids are 16 letters and digits, like the core ones (Foundry needs that): x, a letter for the kind, part of the name, a hash. They only depend on book, kind and name, so saved characters keep working after a rebuild.
const KIND = { sp: 'p', bg: 'b', ft: 't', sc: 'u', f: 'f', s: 's', i: 'i', c: 'c' }, used = new Set();
const mkId = (code, t, s) => { for (let n = 0; ; n++) { let h = 0xcbf29ce484222325n; for (const c of `${code}|${t}|${s}|${n || ''}`) h = BigInt.asUintN(64, (h ^ BigInt(c.codePointAt(0))) * 0x100000001b3n); const id = 'x' + KIND[t] + s.replace(/[^a-z0-9]/g, '').slice(-5).padStart(5, '0') + h.toString(36).slice(-9).padStart(9, '0'); if (!used.has(id)) { used.add(id); return id; } } };

// ---------- core tables
const O = core('origins'), C = core('classes'), CF = core('features').features, CS = core('spells').spells, CI = core('items').items, CC = core('creatures').creatures, M = core('misc');
const have = (l, x) => new Set(l.map(e => key(e.name)).concat(x || []));
const AB = { strength: 'str', dexterity: 'dex', constitution: 'con', intelligence: 'int', wisdom: 'wis', charisma: 'cha', str: 'str', dex: 'dex', con: 'con', int: 'int', wis: 'wis', cha: 'cha' }, ABS = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
const SK = Object.fromEntries(Object.entries(M.skills).map(([k, v]) => [(v.name || v).toLowerCase(), k])), ALLSK = Object.values(SK).map(k => 'skills:' + k);
const LANG = Object.fromEntries(M.languages.map(l => [l.name.toLowerCase(), 'languages:' + l.slug]));
const TOOL = {}; for (const t of M.tools) TOOL[t.name.toLowerCase().replace(/’/g, "'")] = t.key;
Object.assign(TOOL, { 'herbalist kit': TOOL['herbalism kit'], 'navigator\'s kit': TOOL["navigator's tools"], 'cook\'s utensils': TOOL["cook's utensils"], 'alchemist\'s supplies': TOOL["alchemist's supplies"] });
const group = g => M.tools.filter(t => t.group === g || t.key.startsWith(`tool:${g}:`)).map(t => t.key);
const ART = group('art'), GAME = group('game'), MUSIC = group('music'), ALLTOOL = M.tools.map(t => t.key);
const baseWeapons = CI.filter(i => i.kind === 'weapon' && i.base && !i.rarity && !i.magic && /^(simple|martial)/.test(i.sub));
const WEP = {}; for (const w of baseWeapons) WEP[w.name.toLowerCase()] ??= 'weapon:' + w.base;
const MARTIAL = [...new Set(baseWeapons.filter(w => /^martial/.test(w.sub)).map(w => 'weapon:' + w.base))], ANYWEP = [...new Set(baseWeapons.map(w => 'weapon:' + w.base))];
const DMG = 'acid|bludgeoning|cold|fire|force|lightning|necrotic|piercing|poison|psychic|radiant|slashing|thunder';
const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
const CLS = Object.fromEntries(C.classes.map(c => [c.slug, c]));
// core spells under the names older books use
const OLD = { feeblemind: 'befuddlement', brandingsmite: 'shiningsmite', hideouslaughter: 'hideouslaughter', blindnessdeafness: 'blindnessdeafness', enlargereduce: 'enlargereduce', tinyhut: 'tinyhut', arcanehand: 'arcanehand', magearmour: 'magearmor', irresistibledance: 'irresistibledance', secretchest: 'secretchest', faithfulhound: 'faithfulhound', calllightening: 'calllightning', summonfamiliar: 'findfamiliar', sorcererswaltz: '' };
const SPELL = new Map(CS.map(s => [key(s.name), s]));
const spellBy = n => { const k = key(n); return SPELL.get(k) || SPELL.get(OLD[k]) || SPELL.get(k.replace(/s$/, '')) || null; };

// ---------- reading mechanics out of plain sentences. Anything not clearly understood stays text only.
let aid = 0; const adv = x => ({ id: 'm' + (++aid).toString(36), level: 0, title: '', ...x });
const list = (o, map) => { const t = o.toLowerCase().replace(/’/g, "'"), hit = []; for (const n of Object.keys(map).sort((a, b) => b.length - a.length)) { const i = t.search(new RegExp(`(?<![a-z])${n.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}s?(?![a-z])`)); if (i >= 0 && map[n] && !hit.some(h => h.i <= i && h.i + h.n.length >= i + n.length)) hit.push({ i, n, v: map[n] }); } return hit.sort((a, b) => a.i - b.i).map(h => h.v).filter((v, i, l) => l.indexOf(v) === i); };
/** "Insight, and either History or Nature" -> {fixed, pick} */
function training(o) {
  const t = o.toLowerCase().replace(/’/g, "'").replace(/if you don'?t already have it/g, ''), fixed = [], pick = []; let m;
  const all = { ...SK && Object.fromEntries(Object.entries(SK).map(([n, k]) => [n, 'skills:' + k])), ...TOOL, ...WEP };
  const armor = [[/\blight\b[^.]*\barmor/, 'lgt'], [/\bmedium\b[^.]*\barmor/, 'med'], [/\bheavy armor|\bheavy\b[^.]*\barmor/, 'hvy'], [/\bshields?\b/, 'shl']];
  if (/\bor (?:one )?(?:martial|rare|shield)/.test(t)) return { fixed, pick };
  if ((m = /\b(one|two|three|four)\b (?:additional )?(?:of the following )?(?:skills?|tools?|weapons?|musical instruments?|languages?)?(?: of your choice)?(?: from)?(?: among)?:?\s*(.*)$/.exec(t)) && /of the following|from among|from the following/.test(t)) {
    const l = list(t, all); if (l.length > NUM[m[1]]) { pick.push({ count: NUM[m[1]], from: l }); return { fixed, pick }; }
  }
  if ((m = /\b(one|two|three) skills or tools of your choice/.exec(t))) return { fixed, pick: [{ count: NUM[m[1]], from: [...ALLSK, ...ALLTOOL] }] };
  for (const [re, l] of [[/\b(one|two|three|four)(?: additional| other)? skills?(?: and one tool)? of your choice/, ALLSK], [/\b(one|two|three)(?: other)? tools? of your choice/, ALLTOOL], [/\b(one|two|three|four) martial weapons? of your choice/, MARTIAL], [/\b(one|two|three|four) weapons of your choice/, ANYWEP]]) if ((m = re.exec(t))) pick.push({ count: NUM[m[1]], from: l });
  for (const [re, l] of [[/(?:one|a) (?:type|set) of gaming set|one gaming set|one type of gaming|a gaming set/, GAME], [/one(?: type of)? musical instrument|a musical instrument/, MUSIC], [/(?:one|a) (?:type|set) of artisan's tools|one artisan's tools|artisan's tools set of your choice/, ART]]) if (re.test(t) && !/either|\bor\b/.test(t)) pick.push({ count: 1, from: l });
  if (pick.length && /of your choice/.test(t) && !/either/.test(t)) { if (/light and medium armor|light armor/.test(t)) fixed.push('armor:lgt'); if (/medium armor/.test(t)) fixed.push('armor:med'); if (/\bshields\b/.test(t)) fixed.push('armor:shl'); fixed.push(...list(t, SK).map(k => 'skills:' + k)); return { fixed, pick }; }
  const either = /\beither (.+)$/.exec(t); let head = t;
  if (either) { head = t.slice(0, either.index); const l = list(either[1], all); if (l.length > 1) pick.push({ count: 1, from: l }); else fixed.push(...l); }
  else if (/ or /.test(t) && !pick.length) { const l = list(t, all); return l.length > 1 ? { fixed, pick: [{ count: 1, from: l }] } : { fixed: [], pick }; }
  fixed.push(...list(head, all)); if (/\bmartial weapons\b/.test(head) && !/of your choice|martial weapons that/.test(head)) fixed.push('weapon:mar'); if (/\bsimple weapons\b/.test(head)) fixed.push('weapon:sim');
  for (const [re, k] of armor) if (re.test(head)) fixed.push('armor:' + k);
  return { fixed: [...new Set(fixed)], pick };
}
const NOTFLAT = /\b(while|when(?! you (?:choose|take|gain|reach|adopt|join))|whenever|until|if (?!you don'?t already)|for \d|for the (?:next|duration)|once you|as an action|bonus action|reaction|expend|spend|during|against)\b/i;
/** Permanent benefits: training, resistances, speeds, languages, hit points, known cantrips. */
function passive(text, o = {}) {
  const A = [], F = [], fixed = [], pick = []; let temp = false;   // temp: from here on the text is about something you switch on or pick
  for (const s of sentences(text)) {
    if (/\bfollowing (?:benefits|options|effects|forms|abilities)|\b(?:choose|gain) one (?:of|benefit)|\btransform|\bassume|\b\w+ form\b|\bfor \d+ (?:minute|hour|round)|\bis active\b|\b(?:as|use|using) (?:an?|your) (?:bonus )?action|\bblessing|\blasts? until|\bwhile you/i.test(s)) temp = true;
    const cond = NOTFLAT.test(s.replace(/^(?:(?:also )?(?:at|starting at|beginning at|starting when|when) [^,]*level,|when you choose [^,]*,|starting when [^,]*,)/i, ''));
    for (const c of s.split(/,? (?:and|but) (?=(?:your?|you're) )|; |, (?=you (?:have|gain|are) )/i)) {
      const t = c.replace(/^(?:also |in addition,? |finally,? )/i, '').replace(/^(?:also )?(?:at|starting at|beginning at|starting when|when you|starting|beginning) [^,]{0,90}, /i, '').replace(/^(?:also |in addition,? )/i, ''); let m;
      if (!cond && (m = /^you (?:also )?(?:gain|have|are) proficien(?:cy|t) (?:in|with) (.+)$/i.exec(t))) { const r = training(m[1]); fixed.push(...r.fixed); pick.push(...r.pick); continue; }
      if (!temp && !cond) {
        if ((m = new RegExp(`^you (?:have|gain|are|also have|become) resistan(?:ce|t) to ((?:${DMG})(?:(?:,| and|, and| damage and) (?:${DMG}))*) damage`, 'i').exec(t)) && !/from nonmagical|\bor\b/.test(t)) { fixed.push(...m[1].toLowerCase().match(new RegExp(DMG, 'g')).map(d => 'dr:' + d)); continue; }
      }
      if (cond || temp) continue;
      if ((m = new RegExp(`^you (?:are|become) immune to ((?:${DMG})(?:(?:,| and|, and) (?:${DMG}))*) damage`, 'i').exec(t))) fixed.push(...m[1].toLowerCase().match(new RegExp(DMG, 'g')).map(d => 'di:' + d));
      if ((m = /^you (?:can|learn to) speak, read, and write ([A-Z][a-z]+)\b/.exec(t)) && !o.noLang) { const l = LANG[m[1].toLowerCase()]; if (l && l !== 'languages:common') fixed.push(l); }
      if ((m = /^you learn (one|two|three) languages? of your choice/i.exec(t))) pick.push({ count: NUM[m[1].toLowerCase()], from: Object.values(LANG) });
      if ((m = /^your (?:walking |base walking )?speed increases by (\d+) feet/i.exec(t))) F.push({ key: 'system.attributes.movement.bonus', mode: 'add', value: m[1] });
      if ((m = /^you (?:have|gain) a (swim|climb|fly|burrow)(?:ming|bing|ing)? speed (?:of (\d+) feet|equal to your walking speed)/i.exec(t))) F.push({ key: `system.attributes.movement.speeds.${m[1].toLowerCase()}`, mode: 'upgrade', value: m[2] || '@attributes.movement.speed' });
      if (/^your hit point maximum increases by 1$/i.test(t) && /every time you gain a level/.test(s)) F.push({ key: 'system.attributes.hp.bonuses.level', mode: 'add', value: '1' });
    }
    for (const m of s.matchAll(/\byou (?:also )?(?:know|learn) the ([a-z' /-]+?)(?: \([^)]*\))? cantrip/gi)) { const x = spellBy(m[1]); if (x?.level === 0) A.push({ spell: x, level: o.at || 0 }); }
    for (const m of s.matchAll(/\b(one|two|three)(?: other| additional)? (?:cantrips? of your choice (?:from )?the (\w+)(?:'s)? spell list|(\w+) cantrips? of your choice|cantrips? of your choice from the (\w+) spell list)/gi)) { const c = (m[2] || m[3] || m[4]).toLowerCase(); if (CLS[c] && !o.noPick) A.push({ pick: c, count: NUM[m[1].toLowerCase()], level: o.at || 0 }); }
    if (o.innate) for (const m of s.matchAll(/(?:reach|at|starting at|when you reach) (\d+)(?:st|nd|rd|th) level,?(?: you can)? (?:also )?cast the ([a-z' /-]+?) spell|(?:reach|at) (\d+)(?:st|nd|rd|th) level, you can cast ([a-z' /-]+?) once/gi)) { const x = spellBy(m[2] || m[4]); if (x) A.push({ spell: x, level: +(m[1] || m[3]), once: true }); }
  }
  const f = [...new Set(fixed)]; if (f.length || pick.length) A.unshift(adv({ level: o.at || 0, type: 'trait', fixed: f, pick, mode: 'default' }));
  const ab = [...plain(text).matchAll(/(Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma) is your spellcasting ability/gi)].map(m => AB[m[1].toLowerCase()]);
  const ability = o.cls ? [] : ab.length ? ab : ['int', 'wis', 'cha'];
  return { adv: A.map(a => a.type ? a : a.pick ? adv({ level: a.level, type: 'choice', title: `${cap(a.pick)} Cantrips`, from: [], filter: { kind: 'spell', spellLevel: '0', list: [a.pick] }, count: a.count, replace: false, spell: { ability, uses: { max: '', per: '' }, prepared: 2, method: 'spell' } }) : adv({ level: a.level, type: 'grant', title: a.spell.name, refs: [a.spell.id], spell: { ability, uses: a.once ? { max: '1', per: 'lr' } : { max: '', per: '' }, prepared: 2, method: 'spell' } })), fx: F };
}
function uses(text) {
  const t = plain(text).replace(/’/g, "'"); let m;
  const rest = x => /short or (?:a )?long|short or long/i.test(x) ? 'sr' : /long rest/i.test(x) ? 'lr' : /short rest/i.test(x) ? 'sr' : null;
  const n = [...t.matchAll(/number of times (?:per day )?equal to (?:(your proficiency bonus)|(?:1 \+ )?your (\w+) modifier)([^.]*\.)([^.]*\.)?/gi)];
  if (n.length === 1 && /^[^.]{0,30}\+ (?:your|1)/.test(n[0][3])) return null;
  if (n.length === 1) { const p = rest((n[0][3] || '') + (n[0][4] || '')); if (!p || n[0][2] && !AB[n[0][2].toLowerCase()]) return null; return { max: n[0][1] ? '@prof' : `max(1, @abilities.${AB[n[0][2].toLowerCase()]}.mod)`, per: p }; }
  if (n.length) return null;
  const one = [...t.matchAll(/(?:can't|cannot|can not) (?:use|do|cast|take|benefit|activate)[^.]*? again until you (?:finish|complete|take) (a (?:short|long)[^.]*)|must finish (a [^.]*? rest) before you can use|only use this (?:feature|trait|ability) once per ([^.]* rest)|(?:once|one time) (?:between|per) (long|short)[^.]* rests?/gi)];
  if (one.length === 1) { const p = rest(one[0][1] || one[0][2] || one[0][3] || (one[0][4] ? one[0][4] + ' rest' : '')); return p ? { max: '1', per: p } : null; }
  return null;
}
const DICE = `(\\d+d\\d+)(?: ?\\+ ?(\\d+))?(?: ?(?:\\+|plus) your (spellcasting ability|spellcasting|strength|dexterity|constitution|intelligence|wisdom|charisma)(?: ability)? modifier)?`;
const TYPES = `((?:${DMG})(?:(?:,| or|, or) (?:${DMG}))*)`;
/** Damage in one stretch of text: "2d8 cold damage and 2d8 fire damage" */
function damage(t) {
  const re = new RegExp(`${DICE} (?:points of )?(?:extra |additional |magical )?${TYPES} damage`, 'gi'), l = [...t.matchAll(re)]; if (!l.length) return [];
  const out = [l[0]]; for (let i = 1; i < l.length; i++) { const p = out[out.length - 1], gap = t.slice(p.index + p[0].length, l[i].index); if (/^,? (?:and|plus)(?: an(?: extra| additional)?)?(?: extra)? $/i.test(gap)) out.push(l[i]); else break; }
  return out.map(m => ({ f: [m[1], m[2], m[3] && (/^spell/i.test(m[3]) ? '@mod' : `@abilities.${AB[m[3].toLowerCase()]}.mod`)].filter(Boolean).join(' + '), types: m[4].toLowerCase().match(new RegExp(DMG, 'g')) }));
}
const TIME = [[/\b(?:as|use|using|take) (?:an?|your) (?:magic )?action\b/i, 'action'], [/\b(?:as|use|using|take) (?:a|your) bonus action\b/i, 'bonus'], [/\b(?:as|use|using|take) (?:a|your) reaction\b/i, 'reaction']];
const POOL = { cleric: 'feat:channel-divinity-cleric', paladin: 'feat:channel-divinity-paladin', monk: 'feat:monks-focus', bard: 'feat:bardic-inspiration', druid: 'feat:wild-shape', sorcerer: 'feat:font-of-magic' };
/** One button for a feature that plainly is one thing you do. */
function activity(text, o = {}) {
  const t = plain(text).replace(/’/g, "'"), times = TIME.filter(([re]) => re.test(t)).map(x => x[1]); if (times.length > 1) return { act: [], uses: uses(text) };
  const u = uses(text), saves = [...t.matchAll(/\b(Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma) saving throw/gi)].filter(m => !/\byou (?:must )?(?:make|fail|succeed on) an? $/i.test(t.slice(0, m.index))), kinds = new Set(saves.map(m => m[1].toLowerCase())), a = { id: 'a1', type: 'utility', time: times[0] || 'special' }; let m, scaled = false;
  if (kinds.size === 1 && /\b(?:must|makes?|succeed)\b/.test(t)) {
    const ab = AB[[...kinds][0]]; let dc = null;
    if ((m = /DC (?:for this saving throw )?(?:=|equals?|equal to|is)? ?\(?(?:to )?8 ?\+ ?your (?:proficiency bonus \+ your (\w+) modifier|(\w+) modifier \+ your proficiency bonus)/i.exec(t))) dc = AB[(m[1] || m[2]).toLowerCase()];
    else if (/spell save DC/i.test(t)) dc = 'spellcasting'; else if (/(?:ki|focus) save DC/i.test(t)) dc = 'wis';
    if (dc) { const near = t.slice(saves[0].index), d = damage(near.slice(0, 420)); a.type = 'save'; a.dc = { ability: [ab], calc: dc }; if (d.length) { a.dmg = d; if (/half (?:as much|the)? ?damage|half as much/i.test(near)) a.half = true; } }
  }
  const start = times.length ? t.search(TIME.find(x => x[1] === times[0])[0]) : -1; if (a.type === 'save' && start > saves[0].index) a.time = 'special';
  if (a.type === 'utility' && times.length && (m = new RegExp(`(?:regains?|restores?|heals?)[^.]{0,40}?hit points equal to ${DICE}`, 'i').exec(t))) { a.type = 'heal'; a.dmg = [{ f: [m[1], m[2], m[3] && `@abilities.${AB[m[3].toLowerCase()]}.mod`].filter(Boolean).join(' + '), types: ['healing'] }]; }
  if (a.type === 'utility' && times.length && (m = /(?:gain|gains) temporary hit points equal to (?:(twice) )?your (proficiency bonus|(\w+) level|(\w+) modifier)(?=[.,]| \(minimum| for)/i.exec(t)) && m.index > start) { const v = m[3] ? CLS[m[3].toLowerCase()] ? `@classes.${m[3].toLowerCase()}.levels` : null : m[4] ? AB[m[4].toLowerCase()] && `@abilities.${AB[m[4].toLowerCase()]}.mod` : '@prof'; if (v) { a.type = 'heal'; a.dmg = [{ f: `max(1, ${m[1] ? '2 * ' : ''}${v})`, types: ['temphp'] }]; } }
  // dice that grow at later class levels
  if (a.dmg?.length === 1 && o.cls && (m = /^(\d+)d(\d+)(.*)$/.exec(a.dmg[0].f))) {
    const st = [...t.matchAll(new RegExp(`(?:increases? to|becomes) (\\d+)d${m[2]}[^.]{0,40}?(?:at|reach) (\\d+)(?:st|nd|rd|th) level|(?:at|reach) (\\d+)(?:st|nd|rd|th) level[^.]{0,80}?(?:increases? to|becomes) (\\d+)d${m[2]}`, 'gi'))].map(x => x[1] ? [+x[2], +x[1]] : [+x[3], +x[4]]).sort((p, q) => p[0] - q[0]);
    if (st.length) { let at = +m[1]; const parts = [at]; for (const [l, n] of st) { parts.push(`${n - at > 1 ? `${n - at} * ` : ''}min(1, floor(@classes.${o.cls}.levels / ${l}))`); at = n; } a.dmg[0].f = `(${parts.join(' + ')})d${m[2]}${m[3]}`; scaled = true; }
    else if (/(?:damage|dice|die)[^.]*increases?|increases? (?:by|to) \d+d/i.test(t)) delete a.dmg;   // grows in a way we did not understand: say nothing instead of something wrong
  }
  void scaled;
  if (o.cls && POOL[o.cls]) {
    if (/channel divinity/i.test(t) && !/^(?:cleric|paladin)$/.test(o.cls) === false && /use your Channel Divinity|Channel Divinity to/i.test(t)) { a.use = 1; a.useOf = POOL[o.cls]; }
    else if (o.cls === 'monk' && (m = /spend (\d+|a|one|two|three|four) (?:extra )?(?:ki|focus) points?/i.exec(t))) { a.use = +m[1] || NUM[m[1].toLowerCase()]; a.useOf = POOL.monk; }
    else if (o.cls === 'druid' && /expend (?:one|a) use of (?:your )?Wild Shape/i.test(t)) { a.use = 1; a.useOf = POOL.druid; }
    else if (o.cls === 'bard' && /expend (?:one|a) (?:use of (?:your )?Bardic Inspiration|bardic inspiration die)/i.test(t)) { a.use = 1; a.useOf = POOL.bard; }
    else if (o.cls === 'sorcerer' && (m = /spend (\d+|a|one|two|three|four|five) sorcery points?/i.exec(t))) { a.use = +m[1] || NUM[m[1].toLowerCase()]; a.useOf = POOL.sorcerer; }
  }
  if (a.half && !a.dmg) delete a.half;
  if (u && !a.useOf) a.use = 1;
  if (a.type === 'utility' && !times.length && !u) return { act: [], uses: null };
  if (a.type === 'save' && !times.length && !a.dmg) return { act: u ? [{ id: 'a1', type: 'utility', time: 'special', use: 1 }] : [], uses: u };
  return { act: [a], uses: a.useOf ? null : u };
}
function feature(code, name, text, o) {
  const s = `${slug(o.of)}-${slug(name)}`, t = now(text), P = o.quiet ? { adv: [], fx: [] } : passive(t, { at: o.at || 0, innate: o.innate, noLang: o.noLang, cls: o.cls }), A = o.quiet ? { act: [], uses: null } : activity(t, o);
  return { id: mkId(code, 'f', s), slug: s, name: title(name), src: o.src, of: o.of, level: o.at || 0, desc: md(t), uses: A.uses, act: A.act, fx: P.fx, adv: P.adv, ...(o.kind ? { kind: o.kind } : {}), book: code };
}

// ---------- spells
const spells = [];
const SPT = { action: ['Action', 'action'], 'bonus-action': ['Bonus Action', 'bonus'], reaction: ['Reaction', 'reaction'], turn: ['Special', 'special'], round: ['1 round', 'special'] };
const spellTime = (t, r) => { if (SPT[t]) return t === 'reaction' && r ? [`Reaction, ${r.replace(/^,?\s*(?:which you take )?/i, '').replace(/\.$/, '')}`, 'reaction'] : SPT[t]; const m = /^(\d+)(minute|hour|day|week)s?$/.exec(t); if (!m) return ['Special', 'special']; const n = +m[1]; return [`${n} ${m[2]}${n > 1 ? 's' : ''}`, m[2] === 'minute' ? 'minute' : m[2] === 'hour' ? 'hour' : 'special']; };
const SCH = Object.fromEntries(Object.entries(M.schools).map(([k, v]) => [String(v.name || v).toLowerCase(), k]));
function spellAct(x, text, time) {
  const t = plain(text).replace(/’/g, "'"), hi = plain(x.higher_level), a = { id: 'a1', type: 'utility', time }; let m; const atk = /make (?:a|one) (melee|ranged) spell attack/i.exec(t) || /\b(melee|ranged) spell attack (?:against|roll)/i.exec(t), sv = [...t.matchAll(/\b(Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma) saving throw/gi)];
  if (atk) { a.type = 'attack'; a.ability = ''; a.kind = atk[1].toLowerCase(); a.dmg = damage(t.slice(atk.index)); if (!a.dmg.length) a.dmg = damage(t).slice(0, 1); }
  else if (sv.length && !/\b(?:advantage|bonus|disadvantage) (?:on|to) (?:\w+ )*$/i.test(t.slice(Math.max(0, sv[0].index - 30), sv[0].index)) && /\b(?:must|makes?|succeed|succeeds|attempt|on a (?:failed|successful) save|fails?)\b/i.test(t)) {
    a.type = 'save'; a.dc = { ability: [AB[sv[0][1].toLowerCase()]], calc: 'spellcasting' }; const st = t.lastIndexOf('. ', sv[0].index) + 1, d = damage(t.slice(Math.max(0, st))); const p = damage(t.slice(sv[0].index).split(/(?<=[.!?]) /).slice(0, 4).join(' ')); a.dmg = p.length ? p : d.length && t.slice(st, st + 260).includes(d[0].f.split(' ')[0]) ? d : []; if (a.dmg.length && /half (?:as much|the|that)? ?(?:damage)?/i.test(t.slice(sv[0].index))) a.half = true; if (!a.dmg.length) delete a.dmg;
  } else if ((m = new RegExp(`(?:regains?|restores?|heals?)[^.]{0,60}?${DICE}(?: hit points)?`, 'i').exec(t)) && /hit points/i.test(t)) { a.type = 'heal'; a.dmg = [{ f: [m[1], m[2], m[3] && '@mod'].filter(Boolean).join(' + ') + (!m[3] && /plus your spellcasting ability modifier|\+ your spellcasting ability modifier|equal to \d+d\d+ \+ your/.test(t.slice(m.index, m.index + 200)) ? ' + @mod' : ''), types: ['healing'] }]; }
  if (a.dmg?.length) {
    const [n, d] = /^(\d+)d(\d+)/.exec(a.dmg[0].f).slice(1);
    if (x.level === 0) { if ((m = new RegExp(`(?:increases?|by) (?:by )?(\\d+d\\d+)[^.]*(?:when you reach|at) (?:5th|levels? 5)`, 'i').exec(hi + ' ' + t)) || /5th level \(2d\d+\)|\(2d\d+\)/.test(hi + t)) a.dmg[0].up = { per: 'cantrip', f: m ? m[1] : `${n}d${d}` }; }
    else if ((m = /(?:damage|healing|amount healed|hit points (?:regained|restored))[^.]*?increases? by (\d+d\d+(?: ?\+ ?\d+)?)[^.]*? (?:for )?(?:each|every) (?:spell )?(two )?(?:slot levels?|spell slot levels?|levels?)/i.exec(hi)) && !/each type|both|all types/i.test(hi)) a.dmg[0].up = { per: 'slot', f: m[1].replace(/ ?\+ ?/, ' + '), ...(m[2] ? { every: 2 } : {}) };
  } else delete a.dmg;
  return [a];
}
const coreSpell = have(CS), v1cls = code => new Map(load('v1/' + ({ toh: 'toh', deepm: 'dmag', open5e: 'o5e', 'a5e-ag': 'a5e' })[code], 'Spell').map(s => [key(s.name), String(s.dnd_class || '')]));
for (const code of ['stds', 'toh', 'deepm', 'open5e', 'a5e-ag']) {
  const V = code === 'stds' ? new Map() : v1cls(code);
  for (const x of from(code, 'Spell').sort((a, b) => a.name.localeCompare(b.name))) {
    const name = title(x.name).replace(/\s*\(A5E\)$/i, ''), all = [name, x.desc, x.higher_level, x.material_specified].join(' ');
    if (coreSpell.has(key(name)) || OLD[key(name)]) { skip(code, 'spells', 'same name as a core spell', name); continue; }
    if (SPELL.has(key(name))) { skip(code, 'spells', 'same name as one already added', name); continue; }
    if (bad(all)) { skip(code, 'spells', 'protected names', name); continue; }
    if (/^a5e/.test(code) && A5E.test(all)) { skip(code, 'spells', 'needs A5E-only rules', name); continue; }
    if (!x.desc || !SCH[x.school]) { skip(code, 'spells', 'incomplete', name); continue; }
    const cls = [...new Set([...x.classes.map(c => c.replace(/^srd(?:-2024)?_/, '')), ...(V.get(key(name)) || '').toLowerCase().split(/[,;/]\s*/).map(c => c.trim() === 'herald' ? 'paladin' : c.trim())])].filter(c => CLS[c]).sort();
    const [time, timeType] = spellTime(x.casting_time, x.reaction_condition), text = now(x.desc.replace(/^Deep Magic: [a-z ]+? (?=[A-Z])/, '')), hi = now(x.higher_level).trim(), dur = cap(String(x.duration || 'Special').replace(/^permanent$/, 'Permanent').replace(/^up to /, '')), cost = +x.material_cost || +(/worth (?:at least )?([\d,]+) ?gp/i.exec(x.material_specified || '')?.[1] || '0').replace(/,/g, ''), range = String(x.range_text || 'Special').trim().replace(/\bft\b\.?/, 'feet');
    const area = x.shape_type && x.shape_size ? `${x.shape_size}-foot${/sphere|cylinder/.test(x.shape_type) ? '-radius' : ''} ${cap(x.shape_type)}` : '';
    const e = { id: mkId(code, 's', slug(name)), slug: slug(name), name, level: x.level, school: SCH[x.school], time, timeType, range: range === 'anys' ? 'Special' : range, ...(area ? { area } : {}), v: !!x.verbal, s: !!x.somatic, m: x.material ? plainFix(x.material_specified).trim().replace(/\.$/, '') || 'a material component' : '', cost, consumed: !!x.material_consumed, dur: x.concentration ? `Concentration, up to ${dur.toLowerCase()}` : dur, conc: !!x.concentration, ritual: !!x.ritual, desc: md(text) + (hi ? `<p><strong>${x.level ? 'Using a Higher-Level Spell Slot.' : 'Cantrip Upgrade.'}</strong> ${md(hi).replace(/^<p>/, '')}` : ''), act: spellAct(x, text, timeType), classes: cls, src: code };
    spells.push(e); SPELL.set(key(name), e);
  }
}

// ---------- species
const species = [], features = [], backgrounds = [], feats = [], subclasses = [];
const coreSp = have(O.species);
const speciesOf = (code, sp, traits) => {
  const T = traits.filter(t => t.parent === sp.pk), by = re => T.find(t => re.test(t.name)), txt = re => plain(by(re)?.desc), size = txt(/^size/i), sp0 = txt(/^speed/i);
  return { size: /\bLarge\b/.test(size) ? ['lg'] : /Your size is Small/.test(size) || /\bis Small\b/.test(size) ? ['sm'] : /Medium/.test(size) ? ['med'] : ['med', 'sm'], walk: +(/(\d+) feet/.exec(sp0)?.[1] || 30), dark: +(/within (\d+) feet/.exec(txt(/darkvision/i))?.[1] || 0), lang: plain(by(/^languages/i)?.desc).split(/(?<=\.) /)[0], rest: T.filter(t => !/^(age|size|speed|alignment|languages?|(superior )?darkvision|ability score increase|subrace|heritage subrace|race chassis|draconic ancestry table)$/i.test(t.name.trim())) };
};
const NOTE = '<p><em>From an older rules set. Ability score increases come from your background now, so this species gives none.</em></p>';
function addSpecies(code, name, desc, S, extra = [], lin = []) {
  const s = slug(name), n = [...extra], own = S.rest.map(t => feature(code, t.name, t.desc, { src: 'species', of: s, innate: true, noLang: true }));
  if (/advantage on saving throws|Darkvision/.test('')) return;
  const langs = [...new Set([...S.lang.matchAll(/\b([A-Z][a-z]+)\b/g)].map(m => LANG[m[1].toLowerCase()]).filter(l => l && l !== 'languages:common'))], sure = /choice|one of|or /.test(S.lang) ? [] : langs;
  features.push(...own);
  const kids = lin.map(([ln, traits, d]) => { const kid = feature(code, ln, traits.map(t => `***${t.name}.*** ${t.desc}`).join('\n\n'), { src: 'species', of: s, kind: 'lineage', quiet: true }), refs = [];
    for (const t of traits) { const f = feature(code, `${ln} ${t.name}`, t.desc, { src: 'species', of: s, innate: true, noLang: true }); f.name = title(t.name); refs.push(f); }
    // a lineage with a single trait simply is that trait
    if (refs.length === 1) { const f = refs[0]; Object.assign(kid, { uses: f.uses, act: f.act, fx: f.fx, adv: f.adv }); used.delete(f.id); } else { features.push(...refs); kid.adv = [adv({ type: 'grant', title: 'Traits', refs: refs.map(f => f.id) })]; }
    void d; features.push(kid); return kid; });
  let pickF = null;
  if (kids.length) { pickF = { id: mkId(code, 'f', `${s}-lineage`), slug: `${s}-lineage`, name: `${name} Lineage`, src: 'species', of: s, level: 0, desc: `<p>Choose a lineage: ${kids.map(k => esc(k.name)).join(', ').replace(/, ([^,]*)$/, ' or $1')}.</p>`, uses: null, act: [], fx: [], adv: [adv({ type: 'choice', title: 'Choose Lineage', from: kids.map(k => k.id), count: 1, replace: false })], book: code }; features.push(pickF); }
  const e = { id: mkId(code, 'sp', s), slug: s, name, desc: md(flavour(desc)) + `<h3>${esc(name)} Traits</h3><p><strong>Creature Type:</strong> Humanoid<br><strong>Size:</strong> ${S.size.map(z => ({ sm: 'Small', med: 'Medium', lg: 'Large' })[z]).reverse().join(' or ')}<br><strong>Speed:</strong> ${S.walk} feet</p>` + (S.dark ? `<p><strong><em>Darkvision.</em></strong> You have Darkvision with a range of ${S.dark} feet.</p>` : '') + (S.lang ? `<p><strong><em>Languages.</em></strong> ${inline(now(S.lang))}</p>` : '') + own.concat(pickF || []).map(f => `<p><strong><em>${esc(f.name)}.</em></strong> ${f.desc.replace(/^<p>/, '')}`).join('') + NOTE, size: S.size, speed: { walk: S.walk }, darkvision: S.dark,
    adv: [adv({ type: 'size', from: S.size }), ...(sure.length ? [adv({ type: 'trait', title: 'Languages', fixed: sure, pick: [], mode: 'default' })] : []), adv({ type: 'grant', title: `${name} Traits`, refs: [...n, ...own.map(f => f.id), ...(pickF ? [pickF.id] : [])] })], src: code };
  species.push(e); return e;
}
const DESC = { 'half-elf': 'People with both human and elven family, at home in both worlds and never quite only in one.', 'half-orc': 'People with both human and orc family, known for their strength and for refusing to stay down.', shade: 'A person who died and stayed, half spirit and half memory of who they were.' };
for (const code of ['srd-2014', 'toh', 'open5e']) {
  const S = from(code, 'Species'), T = from(code, 'SpeciesTrait');
  for (const sp of S) {
    if (sp.subspecies_of) { if (!S.some(p => p.pk === sp.subspecies_of) && !/^srd_/.test(sp.subspecies_of)) skip(code, 'species', 'parent not found', sp.name); if (/^srd/.test(sp.subspecies_of) && code !== 'open5e') skip(code, 'species', 'covered by the core species', sp.name); continue; }
    if (coreSp.has(key(sp.name))) { skip(code, 'species', 'same name as a core species', sp.name); continue; }
    if (key(sp.name) === 'drow') { skip(code, 'species', 'core elves already have this lineage', sp.name); continue; }
    let base = speciesOf(code, sp, T);
    if (key(sp.name) === 'shade') { // the newer files lost this one's traits, the older copy of the same book has them
      const r = load('v1/toh', 'Race').find(x => x.name === 'Shade'), tr = r.traits.split(/\n\n(?=\*\*\*)/).map(t => /^\*\*\*(.+?)\.?\*\*\*\s*([\s\S]*)$/.exec(t)).filter(Boolean).map(m => ({ name: m[1].replace(/\.$/, ''), desc: m[2] }));
      base = { size: ['med', 'sm'], walk: 30, dark: +(/within (\d+) feet/.exec(r.vision)?.[1] || 60), lang: 'You know Common and one other language spoken by your Living Origin.', rest: tr };
    }
    base.rest = base.rest.map(t => ({ ...t, desc: String(t.desc) })).filter(t => !(bad(t.desc) || bad(t.name)) || (skip(code, 'species traits', 'protected names', `${sp.name}: ${t.name}`), false));
    if (key(sp.name) === 'gearforged' || key(sp.name) === 'darakhul') base.size = ['med', 'sm'];
    const lin = S.filter(k => k.subspecies_of === sp.pk).map(k => [title(k.name), T.filter(t => t.parent === k.pk && !/^ability score/i.test(t.name) && !bad(t.desc)), k.desc]).filter(l => l[1].length);
    addSpecies(code, title(sp.name), DESC[slug(sp.name)] || String(sp.desc || '').replace(/^#.*$/m, '').replace(/^Your .{0,120}(?:characteristics|traits)[^.]*\.\s*$/gm, ''), base, [], lin);
  }
}
{ // the Stoor lineage on top of the core halfling
  const st = from('open5e', 'Species').find(s => /Stoor/.test(s.name)), tr = from('open5e', 'SpeciesTrait').filter(t => t.parent === st.pk && !/^ability/i.test(t.name)), h = O.species.find(s => s.slug === 'halfling');
  const e = addSpecies('open5e', 'Stoor Halfling', st.desc || '', { size: ['sm'], walk: h.speed.walk, dark: h.darkvision || 0, lang: '', rest: tr }, h.adv.filter(a => a.type === 'grant').flatMap(a => a.refs));
  e.desc = e.desc.replace(/<h3>/, '<p>A halfling with every trait of the core species plus the one below.</p><h3>');
}

// ---------- backgrounds
const toolItems = g => CI.filter(i => i.kind === 'tool' && i.sub === g).map(i => i.id);
const bgLang = O.backgrounds.flatMap(b => b.adv).find(a => a.type === 'trait' && /^languages/.test(a.pick?.[0]?.from?.[0] || ''));
const itemName = new Map(CI.filter(i => !i.rarity && !i.magic).map(i => [key(i.name), i]));
for (const [k, v] of Object.entries({ commonclothes: "Clothes, Common", travelersclothes: "Clothes, Traveler's", fineclothes: 'Clothes, Fine', beltpouch: 'Pouch', hempenrope: 'Rope', bottleofink: 'Ink', blackink: 'Ink', quill: 'Ink Pen', healerssatchel: "Healer's Kit", supply: 'Rations', diceset: 'Dice Set', playingcardset: 'Playing Card Set' })) { const i = CI.find(x => x.name === v || key(x.name) === key(v) || key(x.name) === key(v.split(', ').reverse().join(' '))); if (i) itemName.set(k, i); }
function kit(text) {
  let gp = 0; const items = [], t = now(text).replace(/\.$/, '').replace(/\([^)]*\)/g, '').replace(/,? (?:and )?a(?: belt)? (?:pouch|purse) containing (\d+) ?gp/i, (m, n) => { gp = +n; const p = itemName.get('pouch'); if (p) items.push({ ref: p.id, qty: 1, name: p.name }); return ''; });
  const one = p => { const n = p.replace(/^(?:either |and |or )?(?:an? |the )?/i, '').replace(/^(?:sets? of|suit of|(?:sheets?|pieces?|days?(?: worth)?|bottles?|people|person)(?: of)?)\s+(?=\S)/i, '').replace(/^\d+ feet of /, '').trim(), k = key(n); return itemName.get(k) || itemName.get(k.replace(/s$/, '')) || itemName.get(k.replace(/es$/, '')); };
  const joined = t.replace(/(\d),(\d)/g, '$1$2').replace(/(\b[\w' ]+), ([\w' ]+), or ([\w' ]+)/g, (m, a, b, c) => [a, b, c].every(x => one(x.trim())) ? `${a} or ${b} or ${c}` : m);
  for (let p of joined.split(/,\s*(?:and\s+)?|;\s*|\s+and (?=an? )/)) {
    p = p.trim().replace(/^and\s+/i, ''); if (!p) continue; let qty = 1, m;
    if ((m = /^(?:an? )?(?:silk )?(?:pouch|purse) (?:with|containing) (\d+) ?gp$/i.exec(p))) { gp += +m[1]; p = 'pouch'; }
    const G = [/artisan's tools/i.test(p) && 'art', /musical instrument|one instrument/i.test(p) && 'music', /gaming set/i.test(p) && 'game'].filter(Boolean).flatMap(toolItems);
    if (G.length) { items.push({ ref: G[0], qty: 1, name: cap(p.replace(/^(?:an?|one|any) /i, '')), from: G }); continue; }
    if ((m = /^(\d+)\s+(?!feet)(.+)$/.exec(p))) { qty = +m[1]; p = m[2]; } else if ((m = /^(one|two|three)\s+(.+)$/i.exec(p))) { qty = NUM[m[1].toLowerCase()]; p = m[2]; }
    const alt = p.split(/ or /).map(one); if (alt.length > 1 && alt.every(Boolean)) { items.push({ ref: alt[0].id, qty, name: cap(p.replace(/^(?:either )?(?:an?|the) /i, '')), from: alt.map(i => i.id) }); continue; }
    const i = one(p); items.push(i ? { ref: i.id, qty, name: i.name } : { qty, name: cap(p.replace(/^(?:an?|the|some) /i, '').replace(/^(.{12,60}?),? (?:from|that|which|holding|containing|emblazoned|bearing|in which|with bit)\b.*$/, '$1')) });
  }
  return { label: 'A', items, gp };
}
const seenBg = have(O.backgrounds);
for (const code of ['toh', 'open5e', 'a5e-ag', 'a5e-ddg', 'a5e-gpg', 'srd-2014']) {
  const B = from(code, 'BackgroundBenefit');
  for (const b of from(code, 'Background')) {
    const name = title(b.name), s = slug(name);
    if (seenBg.has(key(name))) { skip(code, 'backgrounds', 'same name as a core one or one already added', name); continue; }
    const all = B.filter(x => x.parent === b.pk), g = t => all.find(x => x.type === t)?.desc || '', none = t => /^no additional/i.test(t.trim());
    const sk = training(g('skill_proficiency').replace(/\bCulture, History,/i, 'History,').replace(/\s*\bbased on.*$/, '').replace(/^Two of your choice\.?$/i, 'two skills of your choice').replace(/, and any one skill of your choice.*$/i, ' ANY1').replace(/ plus one of your choice from among /i, ', and either ')); 
    if (/ANY1|any one skill/i.test(g('skill_proficiency'))) sk.pick.push({ count: 1, from: ALLSK });
    const tl0 = g('tool_proficiency'), tl = none(tl0) ? { fixed: [], pick: [] } : { fixed: [], pick: [] };
    if (!none(tl0) && tl0) { const t = tl0.replace(/’/g, "'").toLowerCase(), kinds = []; if (/artisan's tools/.test(t)) kinds.push(ART); if (/musical instrument/.test(t)) kinds.push(MUSIC); if (/gaming set/.test(t)) kinds.push(GAME); const either = / or /.test(t); if (/^two of your choice/.test(t)) tl.pick.push({ count: 2, from: ALLTOOL }); else if (kinds.length > 1 && either) tl.pick.push({ count: 1, from: kinds.flat() }); else for (const k of kinds) tl.pick.push({ count: 1, from: k }); tl.fixed.push(...list(t, TOOL).filter(x => !tl.pick.some(p => p.from.includes(x)))); }
    const n = sk.fixed.length + sk.pick.reduce((a, p) => a + p.count, 0); if (n !== 2) { skip(code, 'backgrounds', `could not read its skills (${n})`, name); continue; }
    if (bad(name)) { skip(code, 'backgrounds', 'protected names', name); continue; }
    seenBg.add(key(name));
    const feat = all.find(x => x.type === 'feature'), ft = feat && !bad(feat.desc) && !(/^a5e/.test(code) && A5E.test(feat.desc)) ? feature(code, feat.name.replace(/^Feature: /i, ''), feat.desc, { src: 'background', of: s, quiet: true }) : null; if (ft) features.push(ft); else if (feat) skip(code, 'background features', 'protected names or A5E-only rules', `${name}: ${feat.name}`);
    const ref = `<p><strong>Ability Scores:</strong> Any three</p><p><strong>Feat:</strong> An Origin feat of your choice</p><p><strong>Skill Proficiencies:</strong> ${inline(now(g('skill_proficiency')).replace(/\bCulture, /g, '').replace(/, Engineering/g, ''))}</p>${tl0 && !none(tl0) ? `<p><strong>Tool Proficiencies:</strong> ${inline(now(tl0))}</p>` : ''}${g('equipment') ? `<p><strong>Equipment:</strong> <em>Choose A or B:</em> (A) ${inline(now(g('equipment')).replace(/\.$/, ''))}; or (B) 50 GP</p>` : ''}`;
    backgrounds.push({ id: mkId(code, 'bg', s), slug: s, name, desc: md(flavour(b.desc)) + ref + (ft ? `<p><strong><em>${esc(ft.name)}.</em></strong> ${ft.desc.replace(/^<p>/, '')}` : '') + '<p><em>From an older rules set: the ability scores and the feat follow the current rule for such backgrounds.</em></p>', abilities: [...ABS], feat: null, skills: sk.fixed.filter(x => /^skills/.test(x)).map(x => x.slice(7)), tools: tl.fixed, equip: [...(g('equipment') ? [kit(g('equipment'))] : []), { label: g('equipment') ? 'B' : 'A', items: [], gp: 50 }],
      adv: [adv({ type: 'asi', title: 'Background Ability Score Improvement', points: 3, cap: 2, fixed: {}, locked: [], feat: false, max: 20 }), adv({ type: 'trait', title: 'Background Proficiencies', fixed: [...sk.fixed.filter(x => /^skills/.test(x)), ...tl.fixed], pick: [], mode: 'default' }), ...(sk.pick.length + tl.pick.length ? [adv({ type: 'trait', title: 'Background Choices', fixed: [], pick: [...sk.pick, ...tl.pick], mode: 'default' })] : []), adv({ type: 'choice', title: 'Background Feat', from: [], filter: { featCat: 'origin' }, count: 1, replace: false }), ...(bgLang ? [{ ...structuredClone(bgLang), id: 'mlang' }] : []), ...(ft ? [adv({ type: 'grant', title: 'Special Trait', refs: [ft.id] })] : [])], src: code });
  }
}

// ---------- feats
const seenFt = have(O.feats), FULL = ['bard', 'cleric', 'druid', 'paladin', 'sorcerer', 'warlock', 'wizard'];
for (const code of ['srd-2014', 'toh', 'open5e', 'a5e-ag']) {
  const B = from(code, 'FeatBenefit');
  for (const f of from(code, 'Feat')) {
    const name = title(f.name), ben = B.filter(b => b.parent === f.pk), all = [name, f.desc, f.prerequisite, ...ben.map(b => b.desc)].join('\n');
    if (seenFt.has(key(name))) { skip(code, 'feats', 'same name as a core feat', name); continue; }
    if (bad(all)) { skip(code, 'feats', 'protected names', name); continue; }
    if (/^a5e/.test(code) && A5E.test(all.replace(/if you aren't/g, ''))) { skip(code, 'feats', 'needs A5E-only rules', name); continue; }
    seenFt.add(key(name)); const s = slug(name); let pre = now(f.prerequisite).replace(/[*_]/g, '').replace(/^N\/A$/i, '').replace(/^Requires /, '').trim(), level = 4; const m8 = /(\d+)th level or higher/.exec(pre); if (m8) { level = +m8[1]; pre = pre.replace(/,? ?\d+th level or higher/, ''); }
    pre = cap(pre.replace(/(\w+) (\d+) or higher/g, '$1 $2+').replace(/^Intelligence or Wisdom 13\+/, 'Intelligence or Wisdom 13+').replace(/^The ability to cast at least one spell$/i, 'Spellcasting').replace(/^the ability to cast at least one spell.*$/i, 'Spellcasting').replace(/^Proficiency with (light|medium|heavy) armor$/i, (m, a) => `${cap(a)} armor training`));
    const A = [], F = []; let use = null, act = []; const parts = ben.map(b => b.desc).filter((d, i, l) => l.indexOf(d) === i && !(ben.length === 1 && plain(f.desc).includes(plain(d).slice(0, 80))));
    for (const d of parts.length ? parts : [f.desc]) { const t = plain(d), inc = /^(?:Increase your|Your|An) ([A-Za-z ,]+?) scores? (?:increases? )?(?:by 1|of your choice increases by 1)|^Choose one ability score\. The chosen ability score increases by 1/i.exec(t);
      if (inc) { const l = (inc[1] || '').split(/,? or |, /).map(x => AB[x.trim().toLowerCase()]).filter(Boolean); A.push(adv({ type: 'asi', title: 'Ability Score Improvement', points: 1, cap: 1, fixed: {}, locked: l.length ? ABS.filter(a => !l.includes(a)) : [], feat: false, max: 20 })); if (!/saving throws using it/.test(t)) continue; }
      const P = passive(d); A.push(...P.adv); F.push(...P.fx); const X = activity(d); if (!use && X.act.length) { use = X.uses; act = X.act; } }
    if (key(name) === 'hardyadventurer') F.push({ key: 'system.attributes.hp.bonuses.level', mode: 'add', value: '2' });
    if (key(name) === 'attentive') F.push({ key: 'system.attributes.init.bonus', mode: 'add', value: '5' });
    if (key(name) === 'skillful') { A.length = 0; A.push(adv({ type: 'trait', fixed: [], pick: [{ count: 3, from: [...ALLSK, ...ALLTOOL, ...Object.values(LANG)] }], mode: 'default' })); }
    if (key(name) === 'mysticaltalent') { A.length = 0; use = null; act = []; const sp = (u) => ({ ability: ['int', 'wis', 'cha'], uses: u ? { max: '1', per: 'lr' } : { max: '', per: '' }, prepared: 2, method: 'spell' }); A.push(adv({ type: 'choice', title: 'Two Cantrips', from: [], filter: { kind: 'spell', spellLevel: '0', list: FULL }, count: 2, replace: false, spell: sp(0) }), adv({ type: 'choice', title: 'Level 1 Spell', from: [], filter: { kind: 'spell', spellLevel: '1', list: FULL }, count: 1, replace: false, spell: sp(1) })); }
    feats.push({ id: mkId(code, 'ft', s), slug: s, name, cat: 'general', desc: (f.desc ? md(now(f.desc)) : '') + (parts.length ? parts.length > 1 || /[*-] /.test(parts[0]) === false ? `<ul>${parts.map(d => `<li>${md(now(d)).replace(/^<p>([\s\S]*?)<\/p>/, '$1')}</li>`).join('')}</ul>` : parts.map(d => md(now(d))).join('') : ''), level, prereq: pre, repeat: /selected? multiple times|more than once|multiple times, choosing/i.test(all), adv: A, uses: use, act, fx: F, src: code });
  }
}

// ---------- subclasses
const CASTER = { soulspy: ['wis', 'cleric'], underfoot: ['wis', 'druid'], 'eldritch-trickster': ['int', 'wizard'], 'arcane-warrior': ['int', 'wizard'] };
const seenSc = have(C.subclasses);
const HELL = load('v1/toh', 'Archetype').find(a => a.pk === 'path-of-hellfire');
const early = (t, was) => was < 3 ? t.replace(/\b([Aa]t) (?:1st|2nd) level(?=,)/g, '$1 3rd level').replace(/^([\s\S]{0,140}?)\b(?:1st|2nd) level\b/, (m, a) => a + '3rd level') : t;
const missing = new Set();
function spellTable(text, cls) { // [[class level, [spell]]]
  const rows = []; for (const l of text.split('\n')) { const m = /^\s*\|?\s*(\d+)(?:st|nd|rd|th)?\s*\|\s*(.+?)\s*\|?\s*$/.exec(l); if (m) rows.push([+m[1], m[2].replace(/[*_]/g, '').split(/\s*[|,]\s*/).map(x => x.trim()).filter(Boolean)]); }
  if (!rows.length) return null; const bySlot = /Spell Level/i.test(text) || cls === 'warlock' && !/Warlock Level/i.test(text); const half = cls === 'paladin' || cls === 'ranger';
  return rows.map(([l, s]) => [Math.max(3, bySlot ? half ? l * 4 - 3 : l * 2 - 1 : l), s.map(n => { const x = spellBy(n); if (!x) missing.add(n); return x; }).filter(Boolean)]).filter(r => r[1].length && r[0] <= 20);
}
for (const code of ['toh', 'open5e', 'open5e-2024', 'srd-2014']) {
  const F = from(code, 'ClassFeature'), I = from(code, 'ClassFeatureItem');
  for (const c of from(code, 'CharacterClass')) {
    if (!c.subclass_of) continue; const cls = c.subclass_of.replace(/^srd(?:-2024)?_/, ''), name = title(c.name), s = slug(name); if (!CLS[cls]) { skip(code, 'subclasses', 'not one of our classes', name); continue; }
    if (code === 'srd-2014') { skip(code, 'subclasses', 'the core rules have a newer version', name); continue; }
    if (seenSc.has(key(name))) { skip(code, 'subclasses', 'same name as another', name); continue; }
    if (key(name) === 'abjurationist') { const old = subclasses.findIndex(x => /abjuring/.test(x.slug)); if (old >= 0) { const o = subclasses.splice(old, 1)[0]; for (let i = features.length - 1; i >= 0; i--) if (features[i].of === o.slug) features.splice(i, 1); skip('open5e', 'subclasses', 'replaced by its own newer version', o.name); } }
    let list = F.filter(f => f.parent === c.pk).map(f => ({ name: f.name, desc: String(f.desc), level: Math.min(...I.filter(i => i.parent === f.pk).map(i => i.level), 99) })), intro = String(c.desc || '');
    if (!list.length && key(name) === key('Path of Hellfire') && HELL) { const [d, ...rest] = HELL.desc.split(/\n#{3,6}\s*/); intro = d; list = rest.map(r => { const i = r.indexOf('\n'); return { name: r.slice(0, i).trim(), desc: r.slice(i + 1).trim(), level: 99 }; }); }
    list = list.flatMap(f => { const p = f.desc.split(/\n#{3,6} (?=[^\n]+\n+[^\n]{0,60}\b\d+(?:st|nd|rd|th) level)/); return [{ ...f, desc: p[0] }, ...p.slice(1).map(r => { const i = r.indexOf('\n'); return { name: r.slice(0, i).trim(), desc: r.slice(i + 1).trim(), level: 99 }; })]; });
    const txt = list.map(f => f.desc).join('\n'); if (!list.length) { skip(code, 'subclasses', 'no features in the data', name); continue; }
    let extra = ''; const feat = [], shown = n => /^(tenets|restriction)/i.test(n);
    for (const f of list) {
      f.name = title(f.name.replace(/\s*\(table\)$/i, '').replace(/^Mischeif/, 'Mischief').replace(/-s\b/, "'s")); f.desc = f.desc.replace(/^(Cleric Level\s*\|)/, '| $1').trim();
      if (shown(f.name)) { extra += `<h4>${esc(f.name)}</h4>${md(flavour(f.desc))}`; continue; }
      if (bad(f.name + ' ' + f.desc)) { f.desc = flavour(f.desc); skip(code, 'subclass features', 'sentence with a protected name taken out', `${name}: ${f.name}`); if (plain(f.desc).length < 40) continue; }
      let lv = f.level; if (lv === 99) lv = +(/\b(\d+)(?:st|nd|rd|th) level/.exec(plain(f.desc).slice(0, 110))?.[1] || 3); if (/^spellcast|^spell slots|^spells known|^cantrips$/i.test(f.name) && CASTER[s] && f.name !== 'Cantrips') lv = 3; if (s === 'underfoot' && f.name === 'Cantrips') lv = 3;
      const old = lv; lv = Math.max(3, Math.min(20, lv)); feat.push([f.name, early(f.desc, old), lv]);
    }
    const done = feat.map(([n, d, lv]) => {
      const isList = /spells?( list)?$|magic$|expanded spell/i.test(n) && /\|\s*-{2,}/.test(d), T = isList && spellTable(d, cls), caster = CASTER[s] && /^(spellcasting|spell|cantrips)/i.test(n);
      if (T) lv = Math.min(lv, T[0][0]);
      const f = feature(code, n, d, { src: 'subclass', of: s, at: lv, cls, quiet: !!T || !!caster });
      if (T) { f.adv.push(...passive(now(d), { at: lv, cls }).adv.filter(a => a.type === 'grant')); for (const [l, sp] of T) f.adv.push(adv({ level: Math.max(l, lv), type: 'grant', title: n, refs: [...new Set(sp.map(x => x.id))], spell: { ability: [], uses: { max: '', per: '' }, prepared: 2, method: 'spell' } })); if (cls === 'warlock') f.desc += `<p><em>As with patrons in the current rules, these spells are always ready for you, from warlock levels ${T.map(r => r[0]).join(', ').replace(/, (\d+)$/, ' and $1')}.</em></p>`; }
      if (caster) for (const m of plain(d).matchAll(/(?:cantrip|cantrips:|known:?|learn the cantrip) (shillelagh|mage hand)\b/gi)) { const x = spellBy(m[1]); if (x && !f.adv.length) f.adv.push(adv({ level: lv, type: 'grant', title: x.name, refs: [x.id], spell: { ability: [], uses: { max: '', per: '' }, prepared: 2, method: 'spell' } })); }
      if (/^Divine Strike|^Potent Spellcasting|Transpositional Divine Strike/i.test(n) && cls === 'cleric') f.desc += '<p><em>If you also get Blessed Strikes from your class, use only one of the two.</em></p>';
      return f;
    });
    seenSc.add(key(name)); features.push(...done);
    const lv = [...new Set(done.map(f => f.level))].sort((a, b) => a - b), k = CASTER[s];
    subclasses.push({ id: mkId(code, 'sc', s), slug: s, name, cls, desc: md(flavour(intro)) + extra + (code === 'open5e-2024' ? '' : '<p><em>From an older rules set: features it gave before level 3 start at level 3.</em></p>'), adv: lv.map(l => adv({ level: l, type: 'grant', title: 'Subclass Features', refs: done.filter(f => f.level === l).map(f => f.id) })), ...(k ? { caster: 'third', ability: k[0], spellList: k[1] } : {}), src: code });
    void txt;
  }
}

// ---------- items
const items = [], seenIt = new Set(CI.map(i => keyAll(i.name))), RAR = { common: ['Common', 100], uncommon: ['Uncommon', 400], rare: ['Rare', 4000], 'very-rare': ['Very Rare', 40000], legendary: ['Legendary', 200000], artifact: ['Artifact', 0] };
const baseItem = pk => { const n = String(pk || '').replace(/^srd_/, ''); const alt = { 'crossbow-hand': 'hand-crossbow', 'crossbow-heavy': 'heavy-crossbow', 'crossbow-light': 'light-crossbow', plate: 'plate-armor', padded: 'padded-armor', hide: 'hide-armor', leather: 'leather-armor', 'half-plate': 'half-plate-armor', splint: 'splint-armor', 'studded-leather': 'studded-leather-armor' }[n]; return CI.find(i => !i.rarity && !i.magic && ['weapon', 'armor', 'shield'].includes(i.kind) && (i.slug === n || i.slug === alt || i.name.toLowerCase().replace(/[^a-z]+/g, '-') === n)) || null; };
{
  const code = 'vom', G = new Map();
  for (const x of from(code, 'MagicItem')) { const k = /^(weapon|armor)$/.test(x.category) ? plain(x.desc) + (/\(\+\d\)$/.exec(x.name) || '') : x.pk; if (!G.has(k)) G.set(k, []); G.get(k).push(x); }
  for (const l of G.values()) {
    const x = l[0], isW = !!x.weapon, many = l.length > 1, isKind = isW || x.category === 'weapon', byName = y => /^(weapon|armor)$/.test(y.category) ? baseItem(slug(y.name.replace(/ of .*$/, ''))) || baseItem(slug(y.name.replace(/^\S+ /, ''))) : null, bases = [...new Set(l.map(y => baseItem(y.weapon || y.armor) || byName(y)).filter(Boolean))]; let name = title(x.name);
    if (many) { const W = l.map(y => title(y.name).split(/\s+/)); let w = W[0].filter(t => W.every(o => o.includes(t))); while (/^(of|the)$/i.test(w[0]) && 0) w.shift(); const plus = /\(\+\d\)$/.exec(l[0].name)?.[0]; name = w.filter(t => t !== plus).join(' ').replace(/\s*\((?:\w+ ?)*\)?$/, '').replace(/[()]/g, '').trim(); if (/^of\b/i.test(name) || !name) name = `${isKind ? 'Weapon' : 'Armor'} ${name}`.trim(); else if (!/ of /.test(name) && !/(armor|mail|plate|weapon|blade|sword|axe|bow|spear|dagger|staff|shield|hammer|mace|knife|net|barding|armament)$/i.test(name)) name += isKind ? ' Weapon' : ' Armor'; if (plus) name += ' ' + plus; if (key(name).length < 5) name = title(x.name); }
    if (seenIt.has(keyAll(name)) || CI.some(i => key(i.name) === keyAll(name))) { skip(code, 'items', 'same name as a core item or one already added', name); continue; }
    if (bad(name + ' ' + x.desc)) { skip(code, 'items', 'protected names', name); continue; }
    if (!RAR[x.rarity] || !x.desc) { skip(code, 'items', 'incomplete', name); continue; }
    seenIt.add(keyAll(name));
    const t = plain(x.desc).replace(/’/g, "'"), cat = x.category, [rn, price] = RAR[x.rarity], b = !many && bases[0] || null, F = []; let m, magic = 0, act = [], use = null;
    const kind = cat === 'potion' || cat === 'scroll' ? 'consumable' : cat === 'ammunition' ? 'ammo' : cat === 'shield' ? 'shield' : (isW || cat === 'weapon') ? 'weapon' : (x.armor || cat === 'armor') ? 'armor' : 'magic', sub = kind === 'consumable' ? cat : kind === 'magic' ? { ring: 'ring', rod: 'rod', wand: 'wand' }[cat] || 'wondrous' : kind === 'ammo' ? 'ammo' : kind === 'shield' ? 'shield' : b?.sub || '';
    const B = kind === 'shield' ? CI.find(i => i.slug === 'shield') : b;
    const whole = !/\bwhile (?!(?:you (?:wear|hold|carry|are wearing|are holding|are carrying)|wearing|holding|carrying|attuned)\b)/i.test(t);
    if ((m = /(?:have|gain) a \+(\d) bonus to attack (?:rolls )?and damage rolls (?:made )?with (?:this|the|it)/i.exec(t)) && kind === 'weapon') magic = +m[1];
    if ((m = /(?:have|gain) a \+(\d) bonus to (?:AC|Armor Class)(?: and (saving throws))?/i.exec(t)) && !/^(?:as an action|for )/i.test(t) && !/until|for 1 minute|bonus to AC (?:for|against|when)/i.test(t.slice(Math.max(0, m.index - 80), m.index + 90))) { if (kind === 'armor') magic = +m[1]; else if (kind !== 'consumable') F.push({ key: 'system.attributes.ac.bonus', mode: 'add', value: m[1] }); if (m[2]) F.push({ key: 'system.bonuses.abilities.save', mode: 'add', value: m[1] }); }
    if (!magic && !/against attacks from/.test(t) && (m = /\(\+(\d)\)$/.exec(name)) && /^(weapon|armor)$/.test(kind)) magic = +m[1];
    for (const s of sentences(t)) if (['magic', 'armor', 'weapon', 'shield'].includes(kind) && (m = new RegExp(`^(?:while (?:you are )?(?:wearing|holding|attuned to|carrying)[^,]*, )?you (?:have|gain|also have) resistance to (${DMG}) damage[,.]`, 'i').exec(s)) && !/until|for \d|minute|hour/i.test(s)) F.push({ key: 'system.traits.dr.value', mode: 'add', value: m[1].toLowerCase() });
    if ((m = /has (\d+) charges/i.exec(t))) { const r = /regains? ((?:\d+d\d+(?: ?\+ ?\d+)?)|all|\d+|one) (?:of its )?(?:expended )?charges? (?:daily |each day |every day )?(?:at|each)? ?(?:dawn|dusk|midnight|sunrise|sunset|day)?/i.exec(t); use = { max: m[1], per: r ? 'day' : 'charges', ...(r && !/all/i.test(r[1]) ? { recover: /one/i.test(r[1]) ? '1' : r[1].replace(/ ?\+ ?/, ' + ') } : {}) }; }
    else if ([...t.matchAll(/(?:can't|cannot) be (?:used|activated)[^.]*? again until (?:the )?next (?:dawn|dusk|sunrise|midnight)|(?:can't|cannot) (?:use|do)[^.]*? again until (?:the )?next (?:dawn|dusk|sunrise|midnight)/gi)].length === 1) use = { max: '1', per: 'day' };
    if (kind === 'consumable') use = { max: '1', per: 'charges', destroy: true };
    if (kind !== 'ammo') { const times = TIME.filter(([re]) => re.test(t)).map(y => y[1]), dc = [...t.matchAll(/DC (\d+) (Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma) saving throw/gi)]; const a = { id: 'a1', type: 'utility', time: kind === 'consumable' && cat === 'potion' ? 'bonus' : times[0] || 'special' };
      if (new Set(dc.map(d => d[1] + d[2])).size === 1 && times.length < 2) { const near = t.slice(dc[0].index, dc[0].index + 420), d = damage(near); a.type = 'save'; a.dc = { ability: [AB[dc[0][2].toLowerCase()]], calc: 'flat', flat: +dc[0][1] }; if (d.length) { a.dmg = d; if (/half (?:as much|the)/i.test(near)) a.half = true; } }
      else if (cat === 'potion' && (m = new RegExp(`regains? ${DICE} hit points`, 'i').exec(t))) { a.type = 'heal'; a.dmg = [{ f: [m[1], m[2]].filter(Boolean).join(' + '), types: ['healing'] }]; }
      if (use && !(+use.max > 1 && !/expend (?:1|one|a) charge/i.test(t))) a.use = 1; if (times.length === 1 || use || a.type !== 'utility') act.push(a); }
    if (kind === 'weapon' && b) act.unshift(...structuredClone(b.act));
    const what = many || (kind === 'weapon' || kind === 'armor') && !b ? `${kind === 'weapon' ? 'Weapon' : 'Armor'} (${many ? bases.map(i => i.name).join(', ') || 'Any' : 'Any'})` : kind === 'weapon' || kind === 'armor' ? `${cap(kind)} (${b.name})` : { wondrous: 'Wondrous Item' }[sub] || cap(cat.replace('-', ' '));
    items.push({ id: mkId(code, 'i', slug(name)), slug: slug(name), name, kind, sub, base: B?.base || '', desc: `<p><em>${esc(what)}, ${rn}${x.requires_attunement ? ' (Requires Attunement)' : ''}</em></p>` + md(now(x.desc)), weight: B?.weight || +x.weight || 0, cost: kind === 'consumable' ? price / 2 : price, rarity: rn.toLowerCase(), attune: !!x.requires_attunement, dmg: B?.dmg || null, vers: B?.vers || null, range: B?.range || null, props: [...new Set([...(B?.props || []), 'mgc'])], mastery: B?.mastery || null, armor: B?.armor ? { ...B.armor, magic: kind === 'armor' ? magic : 0 } : null, magic, uses: use, act, fx: F, ...((kind === 'weapon' || kind === 'armor') && !b ? { needsBase: many && bases.length ? bases.map(i => i.base) : kind } : {}), src: code });
    void whole;
  }
  for (const x of from('srd-2014', 'MagicItem')) skip('srd-2014', 'items', 'the core rules have newer versions', x.name);
}

// ---------- creatures
const creatures = [], seenCr = have(CC), SAVE = { strength: 'str', dexterity: 'dex', constitution: 'con', intelligence: 'int', wisdom: 'wis', charisma: 'cha' };
const SKF = Object.fromEntries(Object.entries(SK).map(([n, k]) => ['skill_bonus_' + n.replace(/ /g, '_'), k]));
function creatureAct(text, time) {
  const t = plain(text).replace(/’/g, "'"), out = []; let m;
  const dm = s => { const re = new RegExp(`(\\d+d\\d+)(?: ?([+-]) ?(\\d+))?\\)?,? (?:points of )?(?:extra |additional |magical |ongoing )?${TYPES} damage`, 'gi'), l = [...s.matchAll(re)]; if (!l.length) return []; const o = [l[0]]; for (let i = 1; i < l.length; i++) { const p = o[o.length - 1], gap = s.slice(p.index + p[0].length, l[i].index); if (/^,? (?:and|plus)(?: an)?(?: extra)? ?(?:\d+ \()?$/i.test(gap)) o.push(l[i]); else break; } return o.map(x => ({ f: x[1] + (x[2] ? ` ${x[2]} ${x[3]}` : ''), types: x[4].toLowerCase().match(new RegExp(DMG, 'g')) })); };
  if ((m = /(Melee or Ranged|Melee|Ranged) (?:Weapon|Spell) Attack: \+?(\d+)(?: to hit)?/i.exec(t))) { const d = dm(t.slice(m.index).split(/(?<=\.) (?=The target|If|On|A creature|Each)/).slice(0, 3).join(' ')); out.push({ id: 'a1', type: 'attack', time, ability: '', kind: /^melee/i.test(m[1]) ? 'melee' : 'ranged', ...(d.length ? { dmg: d } : {}), hit: +m[2] }); }
  const sv = [...t.matchAll(/DC (\d+) (Str|Dex|Con|Int|Wis|Cha)[a-z]*/gi)]; if (sv.length && new Set(sv.map(x => x[1] + x[2].toLowerCase())).size === 1) { const near = t.slice(sv[0].index, sv[0].index + 420), d = out.length ? dm(near.slice(0, 260)) : dm(near).length ? dm(near) : dm(t); out.push({ id: 'a' + (out.length + 1), type: 'save', time, dc: { ability: [sv[0][2].toLowerCase()], calc: 'flat', flat: +sv[0][1] }, ...(d.length ? { dmg: d, ...(/half (?:as much|the|dmg|damage)|or half/i.test(near) ? { half: true } : {}) } : {}) }); }
  return out;
}
const tag = a => { const n = title(a.name), p = a.uses_param; let u = ''; if (/RECHARGE_ON/.test(a.uses_type || '') && p) u = +p >= 6 ? 'Recharge 6' : `Recharge ${p}-6`; else if (a.uses_type === 'PER_DAY' && p) u = `${p}/Day`; else if (/REST/.test(a.uses_type || '')) u = 'Recharges after a Short or Long Rest'; if (!u || /\((?:recharge|\d+\/day)/i.test(n)) u = ''; const c = +a.legendary_action_cost > 1 && !/costs/i.test(n) ? `Costs ${a.legendary_action_cost} Actions` : ''; return n + [u, c].filter(Boolean).map(x => ` (${x})`).join(''); };
for (const code of ['tob-2023', 'tob2', 'tob3', 'ccdx', 'a5e-mm', 'tob']) {
  const by = l => { const m = new Map(); for (const x of l) { if (!m.has(x.parent)) m.set(x.parent, []); m.get(x.parent).push(x); } return m; }, AC = by(from(code, 'CreatureAction')), TR = by(from(code, 'CreatureTrait'));
  for (const x of from(code, 'Creature').sort((a, b) => a.name.localeCompare(b.name))) {
    let name = title(x.name); const acts = (AC.get(x.pk) || []).sort((a, b) => (a.order_in_statblock ?? 99) - (b.order_in_statblock ?? 99)), tr = TR.get(x.pk) || [], flip = name.split(', '), k = [name, flip.length === 2 ? `${flip[1]} ${flip[0]}` : name].map(key);
    if (k.some(n => seenCr.has(n))) { skip(code, 'creatures', 'same name as a core creature or one already added', name); continue; }
    if (bad(name)) { skip(code, 'creatures', 'protected names', name); continue; }
    if (!acts.length && !tr.length || !x.hit_points) { skip(code, 'creatures', 'incomplete', name); continue; }
    k.forEach(n => seenCr.add(n));
    const row = (l, time) => l.map(a => { const d = bad(a.desc) ? flavour(a.desc) : now(a.desc), act = time ? creatureAct(d, time) : []; if (bad(a.name)) return null; return { name: tag(a), desc: md(d), ...(act.length ? { act } : {}) }; }).filter(r => r && r.desc), of = t => acts.filter(a => (a.action_type || 'ACTION') === t);
    const lo = v => Array.isArray(v) ? v.map(String) : [], sv = {}, sk = {}; for (const [n, s] of Object.entries(SAVE)) if (x['saving_throw_' + n] != null) sv[s] = x['saving_throw_' + n]; for (const [f, s] of Object.entries(SKF)) if (x[f] != null) sk[s] = x[f];
    const sp = [x.walk != null ? `${x.walk} ft.` : '', ...['burrow', 'climb', 'fly', 'swim'].map(s => x[s] ? `${cap(s)} ${x[s]} ft.${s === 'fly' && x.hover ? ' (hover)' : ''}` : '')].filter(Boolean).join(', '), se = [['darkvision_range', 'Darkvision'], ['blindsight_range', 'Blindsight'], ['tremorsense_range', 'Tremorsense'], ['truesight_range', 'Truesight']].map(([f, n]) => x[f] ? `${n} ${x[f]} ft.` : '').concat(`Passive Perception ${x.passive_perception ?? 10 + Math.floor((x.ability_score_wisdom - 10) / 2)}`).filter(Boolean).join(', ');
    creatures.push({ id: mkId(code, 'c', slug(name)), name, cr: +x.challenge_rating, type: String(x.type || '').toLowerCase(), size: cap(x.size), align: String(x.alignment || '').replace(/\b[a-z]/g, c => c.toUpperCase()), ac: x.armor_class, hp: x.hit_points, hpf: String(x.hit_dice || '').replace(/ ?([+-]) ?/, ' $1 '), speed: sp, abilities: Object.fromEntries(Object.entries(SAVE).map(([n, s]) => [s, x['ability_score_' + n]])), saves: sv, skills: sk, senses: se, languages: bad(x.languages_desc || '') ? '' : cap(plain(x.languages_desc)),
      traits: row(tr), actions: row(of('ACTION'), 'action'), bonus: row(of('BONUS_ACTION'), 'bonus'), reactions: row(of('REACTION'), 'reaction'), legendary: row(of('LEGENDARY_ACTION'), 'legendary'), ...Object.fromEntries([['dr', 'damage_resistances'], ['di', 'damage_immunities'], ['dv', 'damage_vulnerabilities'], ['ci', 'condition_immunities']].map(([a, f]) => [a, lo(x[f])]).filter(r => r[1].length)), src: code });
  }
}

// Advancement ids count up inside each entry, so they do not move when another entry changes.
for (const e of [...species, ...backgrounds, ...feats, ...subclasses, ...features]) { e.adv = e.adv.filter(a => a.type !== 'trait' || a.fixed.length || a.pick.length); e.adv.forEach((a, i) => a.id = 'a' + (i + 1)); }

// ---------- sources
raceFix({ species, features });
const count = {}; const tally = (t, l) => { for (const e of l) { const c = e.src && BOOK[e.src] ? e.src : e.book; (count[c] ||= {})[t] = (count[c][t] || 0) + 1; } };
const byName = l => l.sort((a, b) => a.name.localeCompare(b.name)); byName(species); byName(backgrounds); byName(feats); byName(subclasses); byName(spells); byName(items); byName(creatures);
tally('species', species); tally('backgrounds', backgrounds); tally('feats', feats); tally('subclasses', subclasses); tally('features', features); tally('spells', spells); tally('items', items); tally('creatures', creatures);
const LIC = load('v2', 'License').length ? load('v2', 'License') : json(fs.readdirSync(DATA + 'v2', { recursive: true }).map(f => DATA + 'v2/' + f).find(f => /License\.json$/.test(f))).map(x => ({ pk: x.pk, ...x.fields }));
const ogl = LIC.find(l => l.pk === 'ogl-10a'), text = plainFix(ogl.desc).trim(); if (!/OPEN GAME LICENSE/i.test(text) || !/COPYRIGHT NOTICE/i.test(text)) throw Error('No full OGL text');
const srdLine = load('v1/wotc-srd', 'Document')[0].copyright, live = BOOKS.filter(b => count[b.code]);
const PUB = { 'kobold-press': 'Kobold Press', 'en-publishing': 'EN Publishing', open5e: 'Open5e', somanyrobots: 'somanyrobots', 'wizards-of-the-coast': 'Wizards of the Coast' };
const sources = { sources: [{ code: 'core', name: 'System Reference Document 5.2', publisher: 'Wizards of the Coast', licence: 'CC-BY-4.0', url: 'https://www.dndbeyond.com/srd', attribution: M.credits, counts: { classes: C.classes.length, species: O.species.length, backgrounds: O.backgrounds.length, feats: O.feats.length, subclasses: C.subclasses.length, spells: CS.length, items: CI.length, creatures: CC.length } },
  ...live.map(b => ({ code: b.code, name: b.name || b.doc.name, publisher: PUB[b.doc.publisher] || b.doc.publisher, licence: b.licence, url: b.doc.permalink || '', attribution: b.licence === 'CC-BY-4.0' ? b.cc : b.line, counts: count[b.code] }))],
  changes: 'Entries from these books were converted to this site\'s format, shortened in places and adjusted to the current rules: ability score increases on species were left out, backgrounds use any three abilities and an origin feat, and subclasses start at level 3.',
  ogl: { open: 'Every entry whose source is marked OGL-1.0a (its rules text, name and numbers) is Open Game Content, used under the Open Game License 1.0a. No Product Identity is claimed or used.', text, section15: [...new Set(['Open Game License v 1.0a Copyright 2000, Wizards of the Coast, Inc.', srdLine, ...live.filter(b => b.licence === 'OGL-1.0a').map(b => b.line)])] } };
const save = (f, d) => { const s = JSON.stringify(d); fs.writeFileSync(OUT + f, s); console.log(`${f}: ${(s.length / 1024).toFixed(0)} KB`); };
save('more-options.json', { species, backgrounds, feats, subclasses, features }); save('more-spells.json', { spells }); save('more-items.json', { items }); save('more-creatures.json', { creatures }); save('sources.json', sources);
for (const b of BOOKS) console.log(b.code.padEnd(12), b.tags.join('+').padEnd(18), '->', b.licence, JSON.stringify(count[b.code] || {}));
console.log('Left out:'); for (const k of Object.keys(left).sort()) console.log(` ${String(left[k]).padStart(4)}  ${k}${process.env.DEBUG ? ': ' + names[k].join('; ') : ''}`);
console.log('Listed spells with no open version:', [...missing].sort().join(', ') || 'none');
