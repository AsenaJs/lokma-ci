/**
 * Random programs in which declared functions leave a call in every way while others of the same call still wait to be made.
 * `attack-late-memory.js <first> <count>`, only in attack-unit: attack-late-ways.js with memory that runs out in every call. One line for each program: how many calls were refused, and after how many a function had no value.
 * With a collector that a script can call (`Bun.gc` or `gc`), it runs between leaving and using in every third program.
 */
const words = (typeof scriptArgs === "undefined" ? process.argv.slice(2) : scriptArgs.slice(1)).map(Number);
const [first = 0, count = 100, show = 0] = words, say = typeof print === "function" ? print : console.log;
const collect = typeof Bun !== "undefined" ? () => Bun.gc(true) : typeof gc === "function" ? gc : () => {};
let state = 0;
const next = n => { state = (Math.imul(state, 1103515245) + 12345) >>> 0; return (state >>> 8) % n; }, pick = list => list[next(list.length)];
const ways = {
  value: f => `return ${f};`,
  list: (f, g) => `return [${f}, ${g}];`,
  arrow: f => `return () => ${f};`,
  deep: (f, g) => `return () => () => () => [${f}, ${g}];`,
  thrown: f => `throw ${f};`,
  thrownError: (f, g) => `const e = new Error("x"); e.f = ${f}; e.more = () => ${g}; throw e;`,
  finallyValue: (f, g) => `try { return ${f}; } finally { t = ${g}; }`,
  finallyInstead: (f, g) => `try { throw ${f}; } finally { return ${g}; }`,
  caught: (f, g) => `try { null.x; } catch { return () => ${f}; } finally { hold.push(() => ${g}); }`,
  brokenOff: (f, g) => `hold.push(${f}); hold.push(() => ${g}); return null.x;`,
  notDeclaredYet: (f, g) => `hold.push(${f}); const y = () => late; hold.push(${g}); y(); let late = 1;`,
  iterator: (f, g) => `return { *[Symbol.iterator]() { yield ${f}; yield ${g}; } };`,
  started: (f, g) => `const it = (function* () { yield 1; yield ${f}; yield ${g}; })(); it.next(); return it;`,
  getter: f => `return { get got() { return ${f}; } };`,
  prototype: (f, g) => `function Made() {} Made.prototype.m = ${f}; Made.prototype.other = () => ${g}; return new Made();`,
  own: (f, g) => `${f}.next = ${g}; return ${f};`,
  constructor: f => `const o = Object.create(${f}.prototype); return o;`,
  bound: (f, g) => `return [${f}.bind(null, 1), (() => ${g}).bind(null)];`,
  map: (f, g) => `return new Map([[${f}, 1], ["k", ${g}]]);`,
  weak: (f, g) => `return [new WeakRef(${f}), new WeakRef(${g})];`,
  weakMap: (f, g) => `const w = new WeakMap(); w.set(${f}, () => ${g}); return { key: ${f}, w };`,
  proxy: f => `return new Proxy(${f}, {});`,
  klass: (f, g) => `return new (class { a = ${f}; b = () => ${g}; #c = ${g}; get c() { return this.#c; } })();`,
  parameter: (f, g) => `n = ${f}; return () => [n, ${g}];`,
  args: f => `return (() => { arguments[1] = ${f}; return arguments; })();`,
  given: (f, g) => `hold.push(${f}); return ${g}.length;`,
  called: f => `return ${f}(3);`,
  calledTail: (f, g) => `return ${f}(${g});`,
  deeper: (f, g) => `if (n > 0) return outer(n - 1, ${f}, hold); return [${f}, ${g}, other];`,
  callback: (f, g) => `return [3, 1, 2].map(x => x > 1 ? ${f} : ${g});`,
  sorted: (f, g) => `return [${f}, ${g}].sort((a, b) => a === ${g} ? 1 : 0);`,
  job: (f, g) => `const p = Promise.resolve(1).then(() => ${g}); p.f = ${f}; return p;`,
  asyncInside: (f, g) => `const run = async () => { await 1; return [${f}, ${g}]; }; return { p: run(), q: ${f} };`,
  text: (f, g) => `return String(${f}).length + ${g}.name;`,
  nothing: () => ``,
  replaced: (f, g) => `const old = ${f}; ${g} = old; return [old, () => ${g}];`,
  swapped: (f, g) => `[${f}, ${g}] = [${g}, ${f}]; return [() => ${f}, () => ${g}];`,
  loop: (f, g) => `const all = []; for (let i = 0; i < 3; i++) { function inside() { return [i, ${f}]; } all.push(inside, ${g}); } return all;`,
  spread: (f, g) => `return { ...{ a: ${f} }, b: { c: [() => ${g}] } };`,
};
function make(seed) {
  state = (seed * 2654435761) >>> 0;
  const size = 2 + next(6), names = Array.from({ length: size }, (_, i) => `f${i}`), any = () => pick(names);
  const part = () => pick([() => `call(${any()}, d)`, () => `typeof ${any()}`, () => `${any()}.name`, () => "n0", () => "n0++", () => "t && 1", () => `(${any()} === ${any()})`, () => `call(() => ${any()}, 0)`, () => `(() => call(${any()}, d))()`, () => `${any()}.length`, () => `[${any()}].indexOf(${any()})`, () => "7", () => `call(${any()}, d - 1)`])();
  const body = i => pick([() => `return ${part()};`, () => `return ${part()} + "," + ${part()};`, () => `return "${i}";`, () => `const x = ${part()}; return () => x;`, () => `if (d < 1) return n0; return ${part()};`, () => `return this === undefined ? ${part()} : ${any()};`, () => `n0 += ${i}; return ${any()};`, () => `{ function deep() { return ${any()}; } return deep; }`])();
  const functions = names.map((f, i) => `function ${f}(d${next(3) ? "" : ", more"}) { ${body(i)} }`), way = Object.keys(ways)[seed % Object.keys(ways).length], f = any(), g = any();
  const before = Array.from({ length: next(3) }, () => pick([() => `call(${any()}, 1);`, () => `t = ${any()};`, () => `if (n > 5) ${any()} = null;`, () => `hold.push(typeof ${any()});`, () => `for (let i = 0; i < 2; i++) call(${any()}, i);`, () => `var ${any()};`])());
  const text = [...before, ways[way](f, g)], places = functions.map(() => next(text.length));
  let whole = "let n0 = n, t;\n";
  for (let i = 0; i < text.length; i++) whole += functions.filter((_, j) => places[j] === i && i < text.length - 1).concat(text[i]).join("\n") + "\n";
  whole += functions.filter((_, j) => places[j] === text.length - 1).join("\n");
  return [way, `${next(2) ? '"use strict"; ' : ""}const call = (f, d) => { if (--budget.left < 0 || typeof f !== "function") return "-"; const r = f(d); return typeof r === "function" ? r.name : r; };\nreturn function outer(n, other, hold) { ${whole} };`];
}
function look(value, budget, depth = 0) {
  if (--budget.left < 0) return "…";
  if (value === null || (typeof value !== "object" && typeof value !== "function")) return String(value);
  if (depth > 4) return typeof value;
  const inside = x => look(x, budget, depth + 1), safe = f => { try { return inside(f()); } catch (e) { return typeof e === "function" ? "threw " + inside(e) : `threw ${e?.name}`; } };
  if (typeof value === "function") return `${value.name}/${value.length}(${safe(() => value(1))};${safe(() => value.call(undefined, 0))}${value.next ? ";" + inside(value.next) : ""})`;
  if (value instanceof WeakRef) return `weak ${safe(() => value.deref())}`;
  if (value instanceof Map) return `map ${[...value].map(([a, b]) => inside(a) + "=" + inside(b))}`;
  if (value instanceof Error) return `${value.name} ${safe(() => value.f)} ${safe(() => value.more)}`;
  if (value.w instanceof WeakMap) return `weak map ${inside(value.w.get(value.key))}`;
  if (value instanceof Promise) return `promise ${safe(() => value.f)}`;
  if (typeof value[Symbol.iterator] === "function") return `[${[...value].map(inside)}]`;
  const all = []; for (const k in value) all.push(`${k}:${safe(() => value[k])}`);
  return `{${all}} ${"got" in value ? "" : value.constructor ? value.constructor.name : ""}`;
}
(async () => {
  for (let seed = first; seed < first + count; seed++) {
    const [way, text] = make(seed), budget = { left: 0 };
    if (show) say(text);
    let outer;
    try { outer = new Function("budget", text)(budget); } catch (e) { say(`${seed} ${way} does not compile: ${e.name}`); continue; }
    let sum = 0, line = "", refused = 0, unborn = 0;
    for (let i = 0; i < 24; i++) {
      budget.left = 60;
      const hold = []; let out;
      try { out = withMemory((i * 397 + seed * 61) % 2600, () => outer(i % 3, i, hold)); if (out === "refused") refused++; } catch (e) { out = [e]; }
      if (seed % 3 === 0 && i % 8 === 7) collect();
      budget.left = 60;
      const p = out instanceof Promise ? out : out?.p instanceof Promise ? out.p : null;
      const seen = { left: 80 };
      try { line = look(out, seen) + " | " + look(hold, seen); } catch (e) { line = `look: ${e?.name}`; }
      if (line.includes("ReferenceError")) unborn++;
      if (p) { let v; try { v = await p; } catch (e) { v = e; } if (seed % 3 === 0 && i % 8 === 7) collect(); budget.left = 60; seen.left = 40; line += " later " + look(v, seen); }
      for (let c = 0; c < line.length; c++) sum = (Math.imul(sum, 31) + line.charCodeAt(c)) | 0;
    }
    say(`${seed} ${way} refused ${refused} of 24, without a value ${unborn}`);
  }
  say("end");
})();
