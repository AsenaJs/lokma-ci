/// Random programs whose constructors go into their callers (LOKMA_INLINE). FIRST and COUNT as arguments. Every line has to be the same with LOKMA_INLINE=0 and 3, with the interpreter and in the stock bun.
/// Classes with fields, private names and initializers that change things, constructor functions, strict and sloppy. They throw in the middle, make each other, freeze the object, look at `new.target`. The
/// callers replace the class or its `prototype` while the loop runs, also from the arguments of the `new` itself, and use proxies, derived classes and `Reflect.construct` at the same places.
const say = globalThis.console?.log ?? globalThis.print, args = globalThis.process?.argv?.slice(2) ?? globalThis.scriptArgs?.slice(1) ?? [], first = +(args[0] ?? 1), count = +(args[1] ?? 100);
let seed; const rnd = n => { seed = (Math.imul(seed, 1664525) + 1013904223) | 0; return (seed >>> 8) % n; }, pick = l => l[rnd(l.length)], some = p => rnd(100) < p, times = (n, f) => Array.from({ length: n }, (_, i) => f(i));
function made(id) {
  const params = times(rnd(4), i => `p${i}`), can = [...params, "o.n"], isClass = some(65), isStrict = isClass || some(50), keys = ["x", "y", "z", "w"];
  const value = d => d <= 0 || some(45) ? pick([() => String(rnd(20) - 5), () => pick(can), () => pick(can), () => `"t${rnd(9)}"`, () => "undefined", () => `this.${pick(keys)}`, () => "null", () => `${rnd(9)}.5`])() :
    pick([() => `(${value(d - 1)} ${pick(["+", "-", "*", "|", "<", "===", "&&", "||", "??"])} ${value(d - 1)})`, () => `(${value(d - 1)} ? ${value(d - 1)} : ${value(d - 1)})`, () => `L.f(${value(d - 1)})`, () => `[${value(d - 1)}].length`, () => `typeof ${value(d - 1)}`, () => `(this.${pick(keys)} = ${value(d - 1)})`])();
  const step = d => pick([() => `this.${pick(keys)} = ${value(2)};`, () => `this.${pick(keys)} = ${value(1)};`, () => `this["k" + ${rnd(3)}] = ${value(1)};`, () => `if (${value(1)}) this.${pick(keys)} = ${value(1)};`, () => `o.n = (o.n + ${rnd(5)}) | 0;`,
    () => `if (o.n % ${rnd(6) + 3} == 0) throw new ${pick(["TypeError", "RangeError"])}("C${id} " + ${value(1)});`, () => `if (${value(1)}) return;`, () => `this.t = new.target === ${pick(["L.C0", "L.C1", "undefined", "this.constructor"])};`, () => `this.t = typeof new.target;`,
    () => `for (let i = 0; i < ${rnd(3) + 1}; i++) this.${pick(keys)} = ${value(1)} + i;`, () => `if (o.d < 2) { o.d++; this.in = new L.C${rnd(3)}(o, L, ${value(1)}); o.d--; }`, () => `if (o.d < 2) { o.d++; new L.C${rnd(3)}(o, L); o.d--; }`,
    () => some(30) ? `Object.freeze(this);` : `delete this.${pick(keys)};`, () => some(20) ? `return ${pick(["o", "7", "null", "{ own: 1 }"])};` : `o.last = this;`, () => some(30) ? `L.C${rnd(3)} = L.C${rnd(3)};` : `L.f(this);`])();
  const body = times(rnd(4) + 1, () => step(1)).join(" "), head = ["o", "L", ...params].join(", ");
  if (!isClass) return `(function C${id}(${head}) { ${isStrict ? '"use strict";' : ""} ${some(30) ? "if (!new.target) return \"called\";" : ""} ${body} })`;
  const outer = v => v.replaceAll("o.n", "G.o.n").replace(/\bp\d\b/g, "3").replaceAll("L.f", "G.L.f"), fields = times(rnd(4), i => pick([() => `${pick(keys)} = ${outer(value(1))};`, () => `#p${i} = ${outer(value(1))}; get g${i}() { return this.#p${i}; }`, () => `f${i} = G.L.f(this);`, () => some(40) ? `f${i} = (G.L.C${rnd(3)} = G.L.C${rnd(3)}, 1);` : `[${`"k" + ${rnd(3)}`}] = ${rnd(9)};`, () => `static s${i} = 1;`])());
  return `(class C${id} { ${fields.join(" ")} ${some(85) ? `constructor(${head}) { ${body} }` : ""} ${some(30) ? `set ${pick(keys)}(v) { G.o.n++; }` : ""} ${some(30) ? `m() { return ${rnd(9)}; }` : ""} })`;
}
function caller() {
  const arg = () => pick([() => String(rnd(9)), () => "i", () => `"s" + i`, () => `(i == ${rnd(5)} ? (L.C${rnd(3)} = L.C${rnd(3)}, i) : i)`, () => `(i == ${rnd(6)} && swap(L.C${rnd(3)}, i), 2)`, () => `new L.C${rnd(3)}(o, L, i)`, () => "...[i, 1]", () => "undefined"])();
  const make = () => { const c = pick([`L.C${rnd(3)}`, `L.C${rnd(3)}`, `L.C${rnd(3)}`, "h0", "h1", `L.odd[i % L.odd.length]`]), a = ["o", "L", ...times(rnd(5), arg)].join(", "); return some(85) ? `new ${c}(${a})` : some(50) ? `Reflect.construct(${c}, [${a}], L.C${rnd(3)})` : some(50) ? `${c}(${a})` : `${c}.call(o, ${a})`; };
  const step = d => pick([() => `r = ${make()};`, () => `r = ${make()};`, () => `${make()};`, () => `r = [${make()}, ${make()}];`, () => `r = { a: ${make()}, b: ${make()} };`, () => `if (${make()}) o.n++;`, () => `r = ${make()}.x;`, () => `try { ${d ? step(d - 1) : `r = ${make()};`} } catch (e) { r = say(e); }`,
    () => `try { ${d ? step(d - 1) : `r = ${make()};`} } finally { o.n++; }`, () => `for (const v of [1, 2]) { r = ${make()}; if (o.n % 3 == 0) break; }`, () => `r = say(${make()}) + say(${make()});`, () => `if (i == ${rnd(6)}) return ${make()};`])();
  return `(function (o, L, h0, h1, n, say, swap) { ${some(60) ? '"use strict";' : ""} let r = 0; const out = []; for (let i = 0; i < n; i++) { o.d = 0; try { ${times(rnd(3) + 1, () => step(1)).join(" ")} } catch (e) { ${some(50) ? "out.push(say(e));" : "throw e;"} } out.push(say(r)); } return out.join(); })`;
}
let sum = 0; const mix = t => { for (let i = 0; i < t.length; i++) sum = (Math.imul(sum, 31) + t.charCodeAt(i)) | 0; };
for (let program = first; program < first + count; program++) {
  seed = program * 7919; sum = 0; const sources = times(3, made), callers = times(2, caller); let seen = "";
  globalThis.G = { o: { n: 0 }, L: {} }; const protos = [];
  const describe = (v, d = 0) => v instanceof Error ? `${v.name}: ${v.message}` : typeof v === "function" ? "f" : typeof v !== "object" || !v ? String(v) : d > 2 ? "..." : `${Array.isArray(v) ? "l" : "o"}${protos.indexOf(Object.getPrototypeOf(v))}${Object.isFrozen(v) ? "!" : ""}{${Object.keys(v).map(k => `${k}:${describe(v[k], d + 1)}`)}${["g0", "g1", "g2"].filter(g => g in v).map(g => { try { return `|${describe(v[g], 3)}`; } catch (e) { return "|" + e.name; } }).join("")}}`;
  const swap = (C, i) => { const p = i % 3 ? { z: 1, set y(v) { G.o.n += 2; } } : i % 2 ? 5 : { constructor: C }; if (typeof p === "object") protos.push(p); try { C.prototype = p; } catch {} if (typeof C.prototype === "object") Object.defineProperty(C.prototype, "x", i % 2 ? { value: 9, writable: true, configurable: true } : { set(v) { G.o.n++; }, configurable: true }); };
  try {
    const C = sources.map(t => (0, eval)(t)), g = callers.map(t => (0, eval)(t)); for (const c of C) protos.push(c.prototype);
    class D extends C[1] { constructor(...a) { super(...a); this.dd = 1; } } class E extends C[0] {} protos.push(D.prototype, E.prototype);
    const odd = [C[0], C[1], new Proxy(C[2], {}), D, E, C[0].bind(null, G.o), Object, () => 1];
    for (let run = 0; run < 14; run++) for (const c of g) {
      const o = { n: run % 7, d: 0, k: 0, last: null }, L = { C0: C[0], C1: C[1], C2: C[2], f: v => v === undefined ? 1 : v, odd: run % 3 ? [C[run % 3]] : odd }; G.o = o; G.L = L;
      let t; try { t = describe(c.call(run % 2 ? { n: 500 } : undefined, o, L, C[0], C[(run >> 2) % 3], run % 6 + 2, describe, swap)); } catch (e) { t = "! " + describe(e); }
      seen = `${t.slice(0, 70)} n${o.n} ${describe(o.last).slice(0, 30)}`; mix(seen + t);
    }
  } catch (e) { seen = `not made: ${e.name} ${e.message}`; }
  say(`${program}: ${sum >>> 0} ${seen.replace(/\n/g, " ").slice(0, 110)}`);
}
