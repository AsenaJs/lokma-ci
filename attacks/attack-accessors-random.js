/** Random work on getters and setters: `script.js <first> <count>`, in `attack-unit` FIRST and COUNT. A few objects in chains of prototypes get values, getters, setters or both behind the same names, texts that are made anew, symbols and `length`,
 *  and lose them again, are frozen or get another prototype, while small functions that are warm read, write and ask `in` at places of their own. The accessors return, throw, delete or replace themselves, change the object or the variable that led to them, ask themselves a few times, are bound,
 *  large, a class, a generator or the engine's own; some objects are held by nobody but the call. In between the places see texts, numbers, lists, typed arrays, functions and proxies. A line for each program: a number computed from every answer and the order of all calls. `SHOW=1` prints them. The same in the interpreter, in machine code and in the stock `bun`. */
const first = +(globalThis.process?.argv?.[2] ?? 1) || 1, count = +(globalThis.process?.argv?.[3] ?? 200) || 200, env = globalThis.process?.env, ALL = env?.ALL ?? typeof globalThis.evalInRealm === "function", SHOW = env?.SHOW;
let state = 1; const below = n => { state ^= state << 13; state >>>= 0; state ^= state >>> 17; state ^= state << 5; state >>>= 0; return state % n; }, pick = l => l[below(l.length)];
const tag = Symbol("tag"), other = Symbol("other"), NAMES = ["a", "b", "length", tag, other, "long name"], say = v => { switch (typeof v) { case "string": return v.slice(0, 20); case "function": return "f"; case "symbol": return "s"; case "bigint": return v + "n"; case "object": return v === null ? "null" : "o" + (v.id ?? (Array.isArray(v) ? "l" + v.length : "")); default: return Object.is(v, -0) ? "-0" : String(v); } };
let log = "", depth = 0, sum = 0; const note = s => { if (log.length < 3000) log += s + ";"; };
const text = n => typeof n === "string" ? [...n].join("") : n;
const places = () => {
  const read = Function("o", "return o.a"), readB = Function("o", "return o.b + '|'"), readLength = Function("o", "return o.length"), write = Function("o", "v", "o.a = v"), writeB = Function("o", "v", "'use strict'; o.b = v; return o"), twice = Function("o", "return [o.a, o.a, o.b].length + o.a"),
    get = Function("o", "k", "return o[k]"), set = Function("o", "k", "v", "o[k] = v"), has = Function("o", "k", "return k in o"), both = Function("o", "k", "return k in o ? o[k] : 'none'"), gone = Function("make", "return make().a"), goneSet = Function("make", "v", "make().a = v"), swap = Function("o", "p", "{ const q = o; o = p; return q.a + '' + o.a }"), add = Function("o", "o.a += 1; return o.a"), loop = Function("o", "let s = 0; for (let i = 0; i < 3; i++) s += +o.a || 1; return s");
  return [o => read(o), o => readB(o), o => readLength(o), o => write(o, below(9)), o => { writeB(o, "w" + below(9)); }, o => twice(o), (o, k) => get(o, k), (o, k) => set(o, k, below(9)), (o, k) => has(o, k), (o, k) => both(o, k), o => gone(() => Object.create(o)), o => goneSet(() => Object.create(o), below(9)), (o, k, p) => swap(o, p), o => add(o), o => loop(o)];
};
const own = (o, k) => Object.getOwnPropertyDescriptor(o, k), engine = [own(Map.prototype, "size"), own(Set.prototype, "size"), own(Object.prototype, "__proto__"), own(Object.getPrototypeOf(Uint8Array.prototype), "length"), own(Object.getPrototypeOf(Uint8Array.prototype), Symbol.toStringTag),
  own(RegExp.prototype, "flags"), own(RegExp.prototype, "source"), own(RegExp.prototype, "global"), own(Symbol.prototype, "description"), own(Array, Symbol.species), own(ArrayBuffer.prototype, "byteLength"), own(DataView.prototype, "byteOffset")];
const accessor = (k, all) => {
  const n = below(100), kinds = [
    () => ({ get() { note("g" + n); return n; }, set(v) { note("s" + say(v)); this.kept = v; } }), () => ({ get() { note("G" + n); return this.kept ?? "u" + n; } }), () => ({ set(v) { note("S" + n + say(v)); } }),
    () => ({ get() { note("t"); throw new RangeError("g" + n); }, set(v) { note("T"); throw new TypeError("s" + n); } }),
    () => ({ get() { note("d"); for (let p = this; p; p = Object.getPrototypeOf(p)) if (Object.hasOwn(p, k)) { delete p[k]; break; } return "gone" + n; }, set(v) { note("D"); for (let p = this; p; p = Object.getPrototypeOf(p)) if (Object.hasOwn(p, k)) { Object.defineProperty(p, k, { value: v, writable: true, configurable: true }); break; } } }),
    () => ({ get() { const p = pick(all); note("c"); change(p, k, all); return n; }, set() { note("C"); change(pick(all), pick(NAMES), all); } }),
    () => ({ get() { if (++depth > 4) { depth = 0; return 0; } return +(this[k] ?? 0) + 1; }, set(v) { if (++depth > 4) { depth = 0; return; } this[k] = v; } }),
    () => ({ get: function () { return say(this) + arguments.length; }.bind({ id: "bound" + n }), set: Array.prototype.push }), () => ({ get: Object.prototype.valueOf, set: Array.isArray }), () => ({ get: String.prototype.at, set: String.prototype.charAt }),
    () => ({ get: Function("return [" + "0,".repeat(50 + n) + "this === undefined].length"), set: Function("v", "let " + Array.from({ length: 40 }, (_, i) => "a" + i + " = v").join(", ") + "; return a39") }),
    () => ({ get: class { } }), () => ({ get: function* () { yield n; } }), () => ({ get: (a, b) => typeof a + typeof b, set: (a, b) => { note(typeof a + typeof b); } }), () => ({ get() { "use strict"; return typeof this + arguments.length + typeof new.target; }, set() { "use strict"; note(typeof this + arguments.length); } }), () => ({ get() { return new Error().stack.length > 0; } }),
    () => { const a = pick(engine), b = pick(engine); return { get: a.get, set: b.set ?? b.get }; }, () => ({ get: engine[2].set, set: engine[2].get }), () => ({ get: engine[2].get, set: engine[2].set }), () => ({ get: pick(engine).get }),
  ];
  return pick(kinds)();
};
const change = (p, k, all) => { const way = below(12); try { if (way < 6) Object.defineProperty(p, k, { configurable: below(9) > 0, enumerable: below(2) > 0, ...accessor(k, all) }); else if (way < 9) Object.defineProperty(p, k, { value: k === "length" ? below(4) : "v" + below(100), writable: below(5) > 0, configurable: true, enumerable: true }); else if (way < 11) delete p[k]; else p[k] = below(100); } catch (e) { note(e.name); } };
const asks = places();
for (let program = first; program < first + count; program++) {
  state = (program * 2654435761) >>> 0 || 1; for (let i = 0; i < 4; i++) below(2); log = ""; depth = 0; const all = [];
  for (let i = 2 + below(5); i--;) { const above = all.length && below(4) ? pick(all) : below(6) ? Object.prototype : null, o = below(6) ? Object.create(above) : Object.setPrototypeOf(pick([() => [1, 2], () => function () { }, () => new Map([[1, 2]]), () => new Uint8Array(3), () => /a/g, () => new Set([1])])(), above); Object.defineProperty(o, "id", { value: i, configurable: true }); all.push(o); }
  for (const o of all) for (let i = below(4); i--;) change(o, pick(NAMES), all);
  const odd = () => pick([() => "text", () => 7, () => ["x"], () => new Uint8Array(3), () => true, () => new Proxy(pick(all), {}), () => new Proxy({}, { get: (t, k) => typeof k, has: () => true, set: () => true }), () => null, () => Object.create(pick(all)), () => new (class extends Array { })(2)])();
  for (let step = 0; step < 40; step++) {
    const ask = pick(asks), o = pick(all), k = pick(NAMES), p = pick(all);
    for (let i = below(4) ? 6 : 70; i--;) { const at = below(9) ? o : odd(); depth = 0; let r; try { r = say(ask(at, text(k), p)); } catch (e) { r = "!" + e.name; } if (i < 6) note(r); }
    if (below(2)) change(pick(all), pick(NAMES), all); if (below(25) === 0) try { Object.setPrototypeOf(pick(all), pick(all)); } catch (e) { note(e.name); } if (below(40) === 0) try { pick([Object.freeze, Object.preventExtensions, Object.seal])(pick(all)); } catch (e) { note(e.name); } if (below(60) === 0) globalThis.Bun?.gc?.(true);
  }
  let one = 0; for (let i = 0; i < log.length; i++) one = (Math.imul(one, 31) + log.charCodeAt(i)) | 0; sum = (Math.imul(sum, 31) + one) | 0;
  if (SHOW) console.log(log); if (ALL || SHOW) console.log(program, one); else if ((program - first) % 25 === 24) console.log(`to ${program}: ${sum}`);
}
console.log(`accessors: programs ${first} to ${first + count - 1}, ${sum}`);
