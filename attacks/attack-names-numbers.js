/** Names that are numbers in `Object.keys`, `values`, `entries` (engine patch 0264, second form): `script.js <first> <count>`. One line for each program, the same in bun. Runs in the engine alone as well.
 *  Objects get names around the bounds of an element's number, in narrow and in wide text, rising, falling, mixed; they lose some, hide some, turn some into getters and back, are frozen, get symbols. Every list beside the same by hand, from `Reflect.ownKeys` and the descriptors; a value has to be the very same one. `wrong` has to be 0. */
const [first = 0, count = 100] = process.argv.slice(2).map(Number), tally = { wrong: 0, lists: 0, numbers: 0, unsorted: 0, wide: 0, getters: 0, hidden: 0, deleted: 0, only: 0 };
let state = 0; const next = () => { state = (state + 0x6d2b79f5) | 0; let t = Math.imul(state ^ (state >>> 15), 1 | state); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const below = n => Math.floor(next() * n), one = l => l[below(l.length)], { keys, values, entries, defineProperty, getOwnPropertyDescriptor, freeze, create } = Object, { ownKeys } = Reflect;
let hash = 0; const note = s => { for (let i = 0; i < s.length; i++) hash = (Math.imul(hash, 31) + s.charCodeAt(i)) | 0; }, wrong = (what, a, b) => { tally.wrong++; if (tally.wrong < 12) console.log(`WRONG ${what}: ${String(a).slice(0, 200)} for ${String(b).slice(0, 200)}`); };
const full = s => [...s].map(c => String.fromCharCode(c.charCodeAt(0) + (c > " " ? 0xfee0 : 0))).join("").normalize("NFKC"), wide = s => (below(2) ? s.toLocaleLowerCase("tr") : full(s)), edge = ["0", "1", "9", "10", "2147483646", "2147483647", "2147483648", "2147483649", "4294967293", "4294967294", "4294967295", "4294967296", "42949672950", "01", "00", "1.5", "1e3", "2xl", "-1", "-0", "+1", " 1", "1 ", "9007199254740993", "7up", "", "NaN", "0x10"];
const name = way => { const k = below(10); let s = way === 1 || k < 4 ? String(way === 3 ? below(4294967296) : below(400)) : k < 6 ? one(edge) : k < 7 ? String(4294967290 + below(8)) : "n" + below(300); if (below(6) === 0) { s = wide(s); tally.wide++; } return s; };
const isNumber = s => /^(0|[1-9]\d{0,9})$/.test(s) && +s < 4294967295, get = () => 5;
const lists = o => {
  tally.lists++; const own = ownKeys(o).filter(k => typeof k === "string" && getOwnPropertyDescriptor(o, k).enumerable), n = own.filter(isNumber), sorted = [...n].sort((a, b) => a - b), should = [...sorted, ...own.filter(k => !isNumber(k))]; tally.numbers += n.length; if (n.length && n.length === own.length) tally.only++;
  const k = keys(o), v = values(o), e = entries(o), same = (what, list, f) => { if (list.length !== should.length || !should.every((name, i) => f(list[i], name))) wrong(what, list.map(x => (typeof x === "symbol" ? "s" : String(x))), should); };
  same("keys", k, (x, name) => x === name); same("values", v, (x, name) => Object.is(x, o[name])); same("entries", e, (x, name) => x.length === 2 && x[0] === name && Object.is(x[1], o[name])); if (!Array.isArray(k) || k.push("more") !== should.length + 1 || k.at(-1) !== "more") wrong("the list grows", k.length, should.length);
  v.length = 0; e.unshift(1); if (e.length !== should.length + 1) wrong("entries grow", e.length, should.length); note(should.join("|"));
};
const program = number => {
  state = number * 7919 + 13; hash = 0; const way = below(5), o = below(5) === 0 ? create(null) : below(4) === 0 ? new (class { own = 1; })() : {}, size = one([0, 1, 2, 3, 6, 7, 8, 20, 60, 300]);
  if (way === 2) for (let i = size; i-- > 0; ) o[i * 3] = { i }; else if (way === 4) for (let i = 0; i < size; i++) o[i] = { i }; else for (let i = 0; i < size; i++) o[name(way)] = below(3) ? { i } : one([i, "t" + i, undefined, null, NaN, -0, 1.5]);
  lists(o);
  for (let step = 0; step < 24; step++) {
    const mine = ownKeys(o), k = mine.length && below(3) ? one(mine) : name(way), d = getOwnPropertyDescriptor(o, k);
    try { switch (below(12)) {
      case 0: case 1: case 2: o[k] = { step }; break; case 3: case 4: if (delete o[k]) tally.deleted++; break; case 5: defineProperty(o, k, { value: { step }, enumerable: false, configurable: true, writable: true }); tally.hidden++; break;
      case 6: defineProperty(o, k, { get, enumerable: true, configurable: true }); tally.getters++; break; case 7: if (d?.get) defineProperty(o, k, { value: [step], writable: true }); break; case 8: o[Symbol(k)] = step; break;
      case 9: for (let i = 12; i-- > 0; ) o[i * 7 + below(5)] = i; tally.unsorted++; break; case 10: for (const x of mine) if (below(2)) delete o[x]; break; default: if (below(8) === 0) freeze(o); } } catch (e) { note(e.name); }
    lists(o); if (below(3) === 0) lists({ ...o });
  }
  return `${number} ${hash >>> 0}`;
};
for (let number = first; number < first + count; number++) { let line; try { line = program(number); } catch (e) { line = `${number} escaped ${e?.stack}`; } console.log(line); }
console.log("the last line " + JSON.stringify(tally));
