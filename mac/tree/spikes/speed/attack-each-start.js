/** Reads of properties when the shared table is too small for all shapes (`port-speed-same-each-start`), from outside: `script.js <first> <count>`. One line for each program: a number computed from all that it read, and how often it read.
 *  A few places that read see objects of 2 to 900 shapes, by a name, a symbol and a text that was just put together, of objects that others hold and of those that die with the read. Between the reads, and inside of getters that a read calls, properties
 *  come, go and turn into getters, prototypes change, shapes and names die in heaps so that their addresses come back, and collections empty the table. Each value names its object and its property, so a read of a wrong place is seen.
 *  Beside the comparison with another engine, `truth` looks each value up by descriptors, which no table answers: `wrong` in the last line has to be 0. `SHOW=1` prints what was read. Every loop has an end of its own. */
const [first = 0, count = 100] = process.argv.slice(2).map(Number), SHOW = globalThis.process?.env?.SHOW;
let state = 0; const next = () => { state = (state + 0x6d2b79f5) | 0; let t = Math.imul(state ^ (state >>> 15), 1 | state); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const below = n => Math.floor(next() * n), one = l => l[below(l.length)], maybe = p => next() < p;
const { defineProperty, getOwnPropertyDescriptor, getPrototypeOf, setPrototypeOf, create, freeze } = Object, collect = () => { note("collections"); globalThis.Bun?.gc(true); };
const tally = create(null), note = (k, n = 1) => { tally[k] = (tally[k] ?? 0) + n; }; note("wrong", 0);
const otherRealm = globalThis.evalInRealm ?? (() => { const vm = process.getBuiltinModule("node:vm"), realm = vm.createContext({}); return text => vm.runInContext(text, realm); })();
const NAMES = ["x", "y", "z", "w"], SIGNS = [Symbol("x"), Symbol("y")], ALL = [...NAMES, "m", "length", "toString", ...SIGNS], numberOf = new Map(ALL.map((n, i) => [n, i]));
let hash = 0, reads = 0, ids = 0, depth = 0, pool = [], roots = [], makers = [], sites = [];
const text = v => typeof v === "string" ? "'" + v : typeof v === "function" ? "f" + (v.v ?? "") : typeof v === "symbol" ? "s" : Array.isArray(v) ? "[" + v.map(text) + "]" : typeof v === "object" && v !== null ? "o" + (getOwnPropertyDescriptor(v, "v")?.value ?? "") : String(v);
const say = v => { const s = text(v); reads++; if (SHOW) console.log("  " + s); for (let i = 0; i < s.length; i++) hash = (Math.imul(hash, 31) + s.charCodeAt(i)) | 0; };
const value = (id, name) => { const v = id * 16 + (numberOf.get(name) ?? 15); if (name === "m") return defineProperty(() => v, "v", { value: v }); return v % 5 ? v : { v }; };
const NOTHING = {}, truth = (o, name) => { for (let i = 0; i < 12 && o !== null; i++) { const d = getOwnPropertyDescriptor(o, name); if (d) return "value" in d ? d.value : NOTHING; o = getPrototypeOf(o); } return undefined; };
const pass = o => o, fresh = i => makers[i % makers.length](++ids), dynamic = name => typeof name === "string" ? ("?" + name).slice(1) : name;
const filler = () => "f" + below(40), literal = () => { const names = new Set; for (let i = below(4); i > 0; i--) names.add(filler()); for (let i = 1 + below(4); i > 0; i--) names.add(one([...NAMES, "m"])); const list = [...names]; if (maybe(0.5)) list.reverse();
  return new Function("value", "return id => ({ " + list.map(n => n + ": value(id, '" + n + "')").join(", ") + " })")(value); };
const put = (o, name) => { const id = ++ids; if (maybe(0.2)) defineProperty(o, name, { get() { note("getters"); if (depth < 2 && maybe(0.25)) { depth++; try { change(); } finally { depth--; } } return id; }, set() { note("setters"); }, configurable: true, enumerable: true }); else if (maybe(0.2)) defineProperty(o, name, { value: value(id, name), writable: maybe(0.7), configurable: true, enumerable: maybe(0.5) }); else try { o[name] = value(id, name); } catch { note("refused writes"); } };
class Base { constructor() { this.x = value(++ids, "x"); } get z() { return ids - ids + 7; } } class Derived extends Base { constructor() { super(); this["f" + below(9)] = 0; this.y = value(ids, "y"); } }
const birth = () => { const o = one([() => fresh(below(99)), () => fresh(below(99)), () => create(one(roots)), () => create(one(roots)), () => create(one(roots)), () => ({}), () => new Base, () => new Derived, () => [1, 2], () => function () {}, () => create(null), () => otherRealm("({ x: 1, y: 2 })")])();
  for (let i = below(4); i > 0; i--) o[filler()] = i; for (let i = below(3); i > 0; i--) put(o, one([...NAMES, "m", ...SIGNS])); if (maybe(0.1)) delete o[one(NAMES)]; if (maybe(0.03)) freeze(o);
  return maybe(0.02) ? new Proxy(o, {}) : maybe(0.02) ? "text" + ids : o; };
const isObject = o => typeof o === "object" && o !== null || typeof o === "function", someObject = () => { for (let i = 0; i < 5; i++) { const o = one(pool); if (isObject(o)) return o; } return {}; };
const CHANGES = [() => { put(one(roots), one([...NAMES, ...SIGNS])); }, () => { delete one(roots)[one([...NAMES, ...SIGNS])]; }, () => { put(one(roots), one(NAMES)); }, () => { put(someObject(), one([...NAMES, ...SIGNS])); }, () => { delete someObject()[one([...NAMES, ...SIGNS])]; },
  () => { setPrototypeOf(one(roots), one(roots)); }, () => { setPrototypeOf(someObject(), one(roots)); }, () => { Object.prototype.w = value(++ids, "w"); }, () => { delete Object.prototype.w; }, () => { pool[below(pool.length)] = birth(); }, () => { for (let i = 0; i < 6; i++) pool[below(pool.length)] = birth(); },
  () => { note("dead shapes", 40); const n = one(NAMES), read = one(sites).f; for (let i = 0; i < 40; i++) { const o = { ["dead" + below(1e6)]: 1, [n]: i }; try { say(read(o, n, pool)); } catch (e) { say(e.name); } } },
  () => { note("dead names", 40); const o = someObject(), read = one(byKey).f; for (let i = 0; i < 40; i++) { const n = maybe(0.3) ? Symbol("x") : "name" + below(1e6); if (maybe(0.5)) try { o[n] = i; } catch {} try { say(read(o, n, pool)); } catch (e) { say(e.name); } if (i % 3) delete o[n]; } },
  () => { if (maybe(0.3)) collect(); }, () => { roots[below(roots.length)] = create(one(roots)); }, () => { String.prototype.x = value(++ids, "x"); }, () => { delete String.prototype.x; }, () => { const o = someObject(); defineProperty(o, "y", getOwnPropertyDescriptor(o, "y")?.get ? { value: ++ids, writable: true, configurable: true } : { get: () => 5, configurable: true }); }];
const change = () => { note("changes"); try { one(CHANGES)(); } catch (e) { say(e.name); } };
const BY_NAME = [n => `return o.${n}`, n => `return o.${n}`, n => `return o?.${n}`, n => `const { ${n}: q = "none" } = o; return q`, n => `return typeof o.${n}`, n => `return pass(o).${n}`, n => `return pass(o).${n}`, n => `return o.${n}.v`, (n, m) => `return [o.${n}, o.${m}, o.${n}]`,
  (n, m) => `const r = []; for (let i = 0; i < 4; i++) r[i] = l[(i * 7 + reads()) % l.length].${n}; return r`, n => `return fresh(reads()).${n}`, (n, m) => `return fresh(reads()).${n} ?? o.${m}`, n => `o.${n} = o.${n}; return o.${n}`, (n, m) => `o.${n} = o.${m}; return [o.${m}, o.${n}]`, () => `return o.m(1)`, () => `return pass(o).m()`, n => `return "${n}" in o ? o.${n} : 0`];
const BY_KEY = [() => `return o[k]`, () => `return o[k]`, () => `return pass(o)[k]`, () => `return o[dynamic(k)]`, () => `return pass(o)[dynamic(k)]`, () => `return fresh(reads())[k]`, () => `return [o[k], o[pass(k)], pass(o)[pass(k)]]`, n => `return [o.${n}, o[k]]`, () => `const { [k]: q = "none" } = o; return q`, () => `const v = o[k]; o[k] = v; return o[k]`, () => `return k in o ? o[k] : 0`];
const site = (body, plain) => { const args = ["pass", "fresh", "dynamic", "reads", "return (o, k, l) => { " + body + " }"], inside = [pass, fresh, dynamic, () => reads]; return { f: (maybe(0.15) ? otherRealm("(function (...a) { return new Function(...a); })")(...args) : new Function(...args))(...inside), plain, body }; };
let byKey = [];
const checked = (s, o, k) => { const name = s.plain === "key" ? k : s.plain, expected = name === undefined || !isObject(o) ? NOTHING : truth(o, name); let got; try { got = s.f(o, k, pool); } catch (e) { got = e.name; } if (expected !== NOTHING && !Object.is(expected, got)) { note("wrong"); console.log("WRONG " + s.body + " " + String(name) + " gave " + text(got) + " for " + text(expected)); } say(got); };
const program = number => {
  state = number * 7919 + 1; hash = reads = ids = depth = 0; const size = one([2, 3, 4, 5, 6, 9, 17, 40, 130, 400, 900]);
  roots = [create(null), create(Object.prototype)]; for (let i = 0; i < 4; i++) roots.push(create(one(roots))); makers = Array.from({ length: 2 + below(12) }, literal); sites = []; byKey = [];
  for (let i = 3 + below(8); i > 0; i--) { const n = one(NAMES), k = below(BY_NAME.length); sites.push(site(BY_NAME[k](n, one(NAMES)), [0, 1, 2, 5, 6].includes(k) ? n : undefined)); }
  for (let i = 2 + below(4); i > 0; i--) { const k = below(BY_KEY.length); byKey.push(site(BY_KEY[k](one(NAMES)), k < 5 ? "key" : undefined)); }
  pool = []; for (let i = 0; i < size; i++) pool.push(birth()); note(size > 100 ? "programs with many shapes" : "programs with few shapes");
  for (let step = 0; step < 50; step++) {
    const s = maybe(0.65) ? one(sites) : one(byKey), k = one(ALL), some = Array.from({ length: 1 + below(6) }, () => one(pool)), turns = one([3, 9, 20, 40]);
    for (let i = 0; i < turns; i++) for (const o of some) checked(s, o, k);
    if (maybe(0.2)) for (let i = 0; i < pool.length && i < 120; i++) checked(s, pool[i], k);
    for (let i = below(3); i > 0; i--) change();
  }
  delete Object.prototype.w; delete String.prototype.x; pool = []; note("reads", reads);
  return `${number} ${hash >>> 0} ${reads}`;
};
for (let number = first; number < first + count; number++) { let line; try { line = program(number); } catch (e) { line = number + " escaped " + e; delete Object.prototype.w; delete String.prototype.x; } console.log(line); }
console.log("the last line " + JSON.stringify(tally));
