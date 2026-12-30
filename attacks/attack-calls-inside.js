/// Random programs whose small functions go into their callers (LOKMA_INLINE). FIRST and COUNT as arguments. Every line has to be the same with LOKMA_INLINE=0 and 3, with the interpreter and in the stock bun.
/// The small functions capture nothing: whatever they need comes as an argument or as `this`. Callers call them in every position, with too few and too many arguments, in try, catch and finally, and swap them
/// while the loop runs, also from the arguments of the call itself. The callers have a `this` of their own that no small function may see.
const say = globalThis.console?.log ?? globalThis.print, args = globalThis.process?.argv?.slice(2) ?? globalThis.scriptArgs?.slice(1) ?? [], first = +(args[0] ?? 1), count = +(args[1] ?? 100), STACKS = !!(globalThis.process?.env?.STACKS);
let seed; const rnd = n => { seed = (Math.imul(seed, 1664525) + 1013904223) | 0; return (seed >>> 8) % n; }, pick = l => l[rnd(l.length)], some = p => rnd(100) < p, times = (n, f) => Array.from({ length: n }, (_, i) => f(i));
function small(id, strict) {
  const params = times(rnd(5), i => `p${i}`), locals = times(rnd(4), i => `v${i}`), names = [...params, ...locals, "o"], can = [...params, ...locals];
  let loops = 0;
  const value = d => d <= 0 || some(30) ? pick([() => String(rnd(20) - 5), () => pick(names), () => pick(names), () => `"t${rnd(9)}"`, () => "o.n", () => "undefined", () => "null", () => `${rnd(9)}.5`, () => strict ? pick(["this?.n", "typeof this"]) : pick(["o.k", "typeof this", "(this === globalThis)"])])() :
    pick([() => `(${value(d - 1)} ${pick(["+", "-", "*", "%", "|", "&", "^", "<<", ">>>", "<", ">=", "==", "===", "!==", "&&", "||", "??", ","])} ${value(d - 1)})`, () => `(${value(d - 1)} ? ${value(d - 1)} : ${value(d - 1)})`, () => `[${times(rnd(3) + 1, () => value(d - 1))}].length`,
      () => `\`${"${"}${value(d - 1)}}|${"${"}${value(d - 1)}}\``, () => `L.f${rnd(4)}?.(${times(rnd(4), () => value(d - 1))})`, () => `typeof ${value(d - 1)}`, () => `-(${value(d - 1)})`, () => `(o.k = ${value(d - 1)})`, () => can.length ? `(${pick(can)} = ${value(d - 1)})` : "o.n++",
      () => `String(${value(d - 1)}).replace(/t(\\d)/g, "<$1>")`, () => `({ a: ${value(d - 1)}, b: L.f${rnd(4)}?.(${value(d - 1)}), n: o.n }).b`, () => `Math.max(...[${value(d - 1)}, ${value(d - 1)}])`, () => can.length ? `${pick(can)}++` : "o.n--", () => `[${value(d - 1)}, ...o.l].at(-1)`])();
  const body = d => times(rnd(3) + 1, () => pick([() => `o.n = (${value(2)}) | 0;`, () => can.length ? `${pick(can)} = ${value(2)};` : "o.n += 1;", () => `if (${value(2)}) { ${d ? body(d - 1) : "o.n ^= 3;"} } ${some(40) ? `else { ${d ? body(d - 1) : "o.k = 1;"} }` : ""}`, () => `if (${value(1)}) return ${value(2)};`,
    () => { const i = `i${loops++}`; return d ? `for (let ${i} = 0; ${i} < ${rnd(4) + 1}; ${i}++) { ${body(d - 1)} ${some(40) ? `if (${value(1)}) ${pick(["break", "continue", `return ${value(1)}`])};` : ""} }` : "o.n += 2;"; },
    () => { const i = `x${loops++}`; return d ? `for (const ${i} of ${pick(["o.l", "[1, 2, 3]", "o.it()", "o.s"])}) { o.n = (o.n + ${i}) | 0; ${body(d - 1)} ${some(60) ? `if (${value(1)}) ${pick(["break", "continue", `return ${i} + ${value(1)}`, `throw new RangeError("in " + ${i})`])};` : ""} }` : "o.k = 2;"; },
    () => { const i = `k${loops++}`; return d ? `for (const ${i} in o.m) { if (${i} == "b") ${pick(["break", "continue", `return ${i}`])}; o.k = ${i}; }` : "o.k = 3;"; },
    () => d ? `a${loops}: while (true) { ${some(50) ? `do { if (o.n & 1) break a${loops++}; } while (false);` : ""} o.n++; if (o.n % ${rnd(5) + 2} == 0) break; if (!(o.n < 1e4)) return "far"; }` : "", () => some(25) ? `throw new TypeError("small ${id} " + ${value(1)});` : "", () => some(20) ? `{ const early = () => 0; }`.slice(0, 0) + (some(30) ? "o.n += late; let late = 1;".replace(/late/g, `w${loops++}`) : "") : "",
    () => `switch (${value(1)}) { case 1: o.n++; case "t1": o.k = 4; break; case undefined: return 5; default: o.n--; }`, () => `var u${loops} = o.l[${rnd(4)}]; o.n += u${loops++} | 0;`])()).join(" ");
  return `function (${["o", "L", ...params].join(", ")}) { ${strict ? '"use strict";' : ""} ${locals.length ? `let ${locals.map((l, i) => i ? `${l} = ${pick(params.concat("1"))}` : l).join(", ")};` : ""} ${body(2)} ${some(70) ? `return ${value(2)};` : ""} }`;
}
function caller(id) {
  const call = d => { const f = pick([`L.f${rnd(4)}`, `L.f${rnd(4)}`, `h${rnd(3)}`, `L.x`]), a = times(rnd(6), () => d > 0 && some(35) ? call(d - 1) : pick([() => String(rnd(9)), () => "i", () => "r", () => `(${pick(["h0", "h1", "L.f1", "L.x"])} = ${pick(["L.f0", "L.f2", "h2", "odd[i % 5]"])}, i)`, () => "'s' + i", () => "o.n", () => "..." + pick(["o.l", "[i, 1]", "[]"])])()); return `${f}(${["o", "L", ...a].slice(0, some(8) ? 1 : 9).join(", ")})`; };
  const step = d => pick([() => `r = ${call(1)};`, () => `${call(1)};`, () => `if (${call(1)}) o.n++; else o.k = i;`, () => `r = [${call(1)}, ${call(0)}, ...[${call(0)}]].join();`, () => `r = { a: ${call(1)}, [\`k${"${"}i}\`]: ${call(0)}, b: ${call(0)} }.b;`, () => `r = \`${"${"}${call(1)}}-${"${"}${call(0)}}\`;`, () => `r = ${call(0)} ${pick(["&&", "||", "??", "+", ","])} ${call(0)};`,
    () => `try { ${d ? step(d - 1) : `r = ${call(1)};`} } catch (e) { r = say(e); ${some(30) ? `r += ${call(0)};` : ""} }`, () => `try { ${d ? step(d - 1) : `r = ${call(0)};`} } finally { o.n++; ${some(40) ? `o.k = ${call(0)};` : ""} ${some(10) ? "continue;" : ""} }`, () => `for (const y of [${call(0)}, 2]) { r = ${call(0)}; if (${call(0)}) break; o.n += y | 0; }`,
    () => `switch (${call(1)}) { case 1: r = 1; break; case ${call(0)}: r = 2; default: o.n += 3; }`, () => `if (i == ${rnd(7)} && ${call(0)}) return ${call(1)};`, () => `if (i % 5 == ${rnd(5)}) { ${pick(["h0", "h1", "h2", "L.f0", "L.x"])} = ${pick(["L.f3", "h1", "odd[i % 5]", "L.f1"])}; }`, () => `var [q, w = ${call(0)}] = [${call(0)}]; r = q + "" + w;`, () => `r = ((a, b = ${call(0)}) => a + "/" + b)(${call(0)});`])();
  return `function (o, L, h0, h1, h2, odd, n, say) { ${some(50) ? '"use strict";' : ""} let r = 0; const out = []; for (let i = 0; i < n; i++) { ${times(rnd(3) + 1, () => step(1)).join(" ")} out.push(typeof r == "function" ? "f" : typeof r == "symbol" ? "sy" : Array.isArray(r) ? "l" + r.length : Object(r) === r ? "o" : r); } ${some(40) ? `return ${call(1)};` : "return out.length + ':' + out.join();"} }`;
}
let sum = 0; const mix = t => { for (let i = 0; i < t.length; i++) sum = (Math.imul(sum, 31) + t.charCodeAt(i)) | 0; };
for (let program = first; program < first + count; program++) {
  seed = program * 7919; sum = 0; const sources = times(4, i => small(i, some(55))), callers = times(2, caller), make = t => (0, eval)(`(${t})`); let seen = "";
  const describe = e => { const t = e instanceof Error ? `${e.name}: ${e.message}` : String(e); if (!STACKS || !(e instanceof Error)) return t; return t + " @ " + String(e.stack).split("\n").slice(1).map(l => (/at (?:async )?([^ (]+)/.exec(l)?.[1] ?? "?") + (/:(\d+):(\d+)\)?$/.exec(l)?.slice(1).join(":") ?? "")).slice(0, 6).join(" "); };
  try {
    const f = sources.map(make), g = callers.map(make), odd = [f[1], function () { return arguments.length; }, Math.max, null, new Proxy(f[2], {}), f[3].bind({ n: 4 }, { n: 1, k: 0, l: [1], m: {}, s: "12", it: () => [1] })];
    for (let run = 0; run < 14; run++) for (const c of g) {
      const o = { n: run % 7, k: 0, l: [run, 2, 3], m: { a: 1, b: 2, c: 3 }, s: "12", it: function* () { try { yield 1; yield 2; } finally { this.n += 10; } } }, L = { n: 3, f0: f[0], f1: f[1], f2: f[2], f3: f[3], x: f[run % 4] };
      let t; try { t = String(c.call(run % 3 ? { n: 100 + run } : undefined, o, L, f[0], f[1], f[2], odd, run % 6 + 2, describe)); } catch (e) { t = "! " + describe(e); }
      seen = `${t.slice(0, 60)} n${o.n} k${typeof o.k == "object" ? "o" : typeof o.k == "function" ? "f" : String(o.k)}`; mix(seen + t);
    }
  } catch (e) { seen = "not made: " + e.name; }
  say(`${program}: ${sum >>> 0} ${seen.replace(/\n/g, " ").slice(0, 90)}`);
}
