// Dice roller. No DOM, works in node.
// roll("2d6+3 [fire]", {adv, crit, rng}) -> {total, text, dice:[{d,v,kept,sign}], nat?}
// Dice modifiers: kh kl dh dl (keep/drop), r<3 r=1 r1 (reroll once), rr<3 (keep rerolling), ! (explode), min3 max5 (each die).
// Functions: min max floor ceil round abs. Labels in [brackets] are kept in the text only.

const secure = () => {
  const c = globalThis.crypto;
  if (!c?.getRandomValues) return Math.random();
  const a = new Uint32Array(1); c.getRandomValues(a);
  return a[0] / 4294967296;
};
const MAX_DICE = 1000;
export class DiceError extends Error {}

const FN = { min: Math.min, max: Math.max, floor: Math.floor, ceil: Math.ceil, round: Math.round, abs: Math.abs };

export function roll(src, opt = {}) {
  const rng = opt.rng || secure, crit = !!opt.crit;
  let adv = Math.sign(+opt.adv || 0);
  const s = String(src ?? '').toLowerCase().replace(/[−–]/g, '-').replace(/×/g, '*');
  if (s.length > 500) throw new DiceError('That roll is too long');
  const dice = []; let i = 0, nat, count = 0, advUsed = false, depth = 0;
  const die = d => { if (++count > MAX_DICE) throw new DiceError('Too many dice'); return 1 + Math.floor(rng() * d); };
  const ws = () => { for (;;) { while (/\s/.test(s[i] || '')) i++; if (s[i] === '[') { const e = s.indexOf(']', i); if (e < 0) throw new DiceError('Missing ]'); i = e + 1; } else break; } };
  const bad = () => { throw new DiceError(i < s.length ? `Can't read "${s.slice(i, i + 12)}"` : 'The roll is not finished'); };
  const num = () => { const m = /^\d+(\.\d+)?/.exec(s.slice(i)); if (!m) return null; i += m[0].length; return +m[0]; };

  function pool(n, sign) {
    // s[i] is just after "d"
    let d = s[i] === '%' ? (i++, 100) : num();
    if (!d || d > 10000 || d % 1) bad();
    if (n % 1 || n < 0) throw new DiceError('Bad number of dice');
    let mods = [], keep = null, m;
    const rest = () => s.slice(i);
    for (;;) {
      if ((m = /^(kh|kl|dh|dl|k)(\d*)/.exec(rest()))) keep = [m[1] === 'k' ? 'kh' : m[1], m[2] === '' ? 1 : +m[2]];
      else if ((m = /^(rr|r)(<=|>=|<|>|=)?(\d+)/.exec(rest()))) mods.push([m[1], m[2] || '=', +m[3]]);
      else if ((m = /^!/.exec(rest()))) mods.push(['!']);
      else if ((m = /^min(\d+)/.exec(rest()))) mods.push(['min', +m[1]]);
      else if ((m = /^max(\d+)/.exec(rest()))) mods.push(['max', +m[1]]);
      else break;
      i += m[0].length;
    }
    let isD20 = d === 20 && !advUsed && sign > 0 && n === 1 && !keep;
    if (isD20 && adv) { n = 2; keep = [adv > 0 ? 'kh' : 'kl', 1]; }
    if (isD20) advUsed = true;
    else if (crit && d !== 20) n *= 2, keep && (keep[1] *= 2);
    if (n > MAX_DICE) throw new DiceError('Too many dice');
    const out = [];
    const hit = ([, op, x], v) => op === '=' ? v === x : op === '<' ? v < x : op === '>' ? v > x : op === '<=' ? v <= x : v >= x;
    for (let k = 0; k < n; k++) {
      let v = die(d);
      for (const q of mods) {
        if (q[0] === 'r' && hit(q, v)) { out.push({ d, v, kept: false, sign, old: true }); v = die(d); }
        if (q[0] === 'rr') { let g = 0; while (hit(q, v) && g++ < 100) { out.push({ d, v, kept: false, sign, old: true }); v = die(d); } }
      }
      const boom = mods.some(q => q[0] === '!') && v === d && d > 1;
      const raw = v;
      for (const q of mods) { if (q[0] === 'min') v = Math.max(v, q[1]); if (q[0] === 'max') v = Math.min(v, q[1]); }
      out.push({ d, v, kept: true, sign, ...(raw !== v ? { raw } : {}) });
      if (boom && out.length < MAX_DICE) n++;
    }
    if (keep) {
      const live = out.filter(x => !x.old).sort((a, b) => a.v - b.v);
      const [how, q] = keep;
      const lose = how === 'kh' ? live.slice(0, Math.max(0, live.length - q)) : how === 'kl' ? live.slice(q) : how === 'dl' ? live.slice(0, q) : live.slice(Math.max(0, live.length - q));
      for (const x of lose) x.kept = false;
    }
    dice.push(...out);
    const kept = out.filter(x => x.kept);
    if (isD20) nat = kept[0]?.raw ?? kept[0]?.v;
    const label = out.map(x => x.kept ? x.v : `~${x.v}~`).join(', ');
    return { v: kept.reduce((a, x) => a + x.v, 0), t: `${out.filter(x => !x.old).length}d${d} (${label})` };
  }
  function atom(sign) {
    ws();
    if (++depth > 60) throw new DiceError('Too many brackets');
    try {
      if (s[i] === '-') { i++; const a = atom(-sign); return { v: -a.v, t: '-' + a.t }; }
      if (s[i] === '+') { i++; return atom(sign); }
      let left;
      if (s[i] === '(') { i++; const a = sum(sign); ws(); if (s[i++] !== ')') { i--; bad(); } left = { v: a.v, t: `(${a.t})` }; }
      else if (s[i] === 'd' && /^d[\d%]/.test(s.slice(i))) { i++; return pool(1, sign); }
      else {
        const f = /^(min|max|floor|ceil|round|abs)\s*\(/.exec(s.slice(i));
        if (f) {
          i += f[0].length; const args = [sum(sign)]; ws();
          while (s[i] === ',') { i++; args.push(sum(sign)); ws(); }
          if (s[i++] !== ')') { i--; bad(); }
          left = { v: FN[f[1]](...args.map(a => a.v)), t: `${f[1]}(${args.map(a => a.t).join(', ')})` };
        } else { const n = num(); if (n == null) bad(); left = { v: n, t: String(n) }; }
      }
      if (s[i] === 'd' && /^d[\d%]/.test(s.slice(i))) { i++; return pool(left.v, sign); }
      return left;
    } finally { depth--; }
  }
  function product(sign) {
    let a = atom(sign); ws();
    while (s[i] === '*' || s[i] === '/') { const op = s[i++], b = atom(sign); a = { v: op === '*' ? a.v * b.v : (b.v ? a.v / b.v : 0), t: `${a.t} ${op} ${b.t}` }; ws(); }
    return a;
  }
  function sum(sign) {
    let a = product(sign); ws();
    while (s[i] === '+' || s[i] === '-') { const op = s[i++], b = product(op === '-' ? -sign : sign); a = { v: op === '+' ? a.v + b.v : a.v - b.v, t: `${a.t} ${op} ${b.t}` }; ws(); }
    return a;
  }
  ws(); if (i >= s.length) throw new DiceError('Nothing to roll');
  const r = sum(1); ws(); if (i < s.length) bad();
  const total = Math.floor(r.v + 1e-9);
  return { total, text: `${r.t} = ${total}`, dice, ...(nat != null ? { nat } : {}) };
}

/** Same as roll, but returns null instead of throwing on bad text. */
export function tryRoll(src, opt) { try { return roll(src, opt); } catch { return null; } }
/** Average of a formula, for previews. */
export function average(src) {
  const lo = tryRoll(src, { rng: () => 0 }), hi = tryRoll(src, { rng: () => 0.999999 });
  return lo && hi && !/!|k|r|min|max/i.test(String(src)) ? Math.floor((lo.total + hi.total) / 2) : lo ? meanBySampling(src) : 0;
}
function meanBySampling(src) { let x = 7, t = 0; const rng = () => (x = (x * 48271) % 2147483647) / 2147483647; for (let k = 0; k < 2000; k++) t += roll(src, { rng }).total; return Math.round(t / 2000); }
