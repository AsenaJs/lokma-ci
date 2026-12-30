/** Random object and array literals: `script.js <first> <count>` prints one line for each program: names, values, flags and the order in which everything ran, at the first call and at the sixtieth. Fields of every kind, names that come twice,
 *  numbers, `__proto__`, spreads, methods, getters, computed names, conditions, errors, `yield`, `await`, `eval` and `import()` inside of values, setters on `Object.prototype`. `SHOW=1` prints the source and all answers. */
const first = +process.argv[2] || 1, count = +process.argv[3] || 300;
let seed; const random = n => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 8) % n; }, pick = (...l) => l[random(l.length)];
const names = ["a", "b", "c", "d", "e1", "long_name", "get", "set", "async", "static", "constructor", "toString", "length", "name", "prototype", "then"];
let depth, kind;
const see = v => `see(${v})`;
function value() {
  if (++depth > 4) { depth--; return `${random(99)}`; }
  const v = pick(
    () => `${random(9)}`, () => see(random(9)), () => see(random(9)), () => `"t${random(9)}"`, () => "n", () => "n + 1", () => "x", () => `[${list(random(5))}]`, () => literal(), () => literal(),
    () => `(${value()}, ${value()})`, () => `n % 2 ? ${value()} : ${value()}`, () => `n > 3 && ${value()}`, () => `x ?? ${value()}`, () => "() => n", () => "function () { return n }", () => "class { static z = 1 }", () => `(t => t)(${value()})`,
    () => `f(${value()}, ${value()})`, () => `(() => ${literal(true)})()`, () => kind === "generator" ? `yield ${value()}` : kind === "async" ? `await ${value()}` : see("n"), () => random(4) ? "undefined" : `bad(${random(4)})`,
    () => `eval("${random(9)} + n")`, () => "n > 1e9 ? import('_nowhere') : null", () => "new.target === undefined", () => "arguments.length", () => `\`<\${${value()}}>\``, () => `typeof ${value()}`, () => "/r/g.source", () => "-0", () => "1n", () => "null",
  )();
  depth--;
  return v.startsWith("yield") || v.startsWith("await") ? `(${v})` : v;
}
const list = n => Array.from({ length: n }, () => random(9) ? value() : random(2) ? `...[${value()}]` : "").join(", ");
const field = () => pick(
  () => `${pick(...names)}: ${value()}`, () => `${pick(...names)}: ${value()}`, () => `${pick(...names)}: ${value()}`, () => `${pick(...names)}: ${value()}`, () => pick("n", "x", "see", "f"), () => pick("n", "x"), () => `"${pick("q-1", "a", "", "\\u0061b")}": ${value()}`, () => `${random(12)}: ${value()}`,
  () => `[${pick(() => see("'k'"), () => `"k" + ${random(4)}`, () => "sym", () => `${random(5)}`)()}]: ${value()}`, () => `...${pick(() => literal(), () => "x", () => "null", () => `(n % 2 ? ${literal()} : undefined)`, () => "spy")()}`, () => `${pick(...names)}() { return super.toString === undefined }`,
  () => `get ${pick(...names)}() { return ${random(9)} }`, () => `set ${pick(...names)}(v) { see(v) }`, () => `async ${pick(...names)}() {}`, () => `*${pick(...names)}() {}`, () => `get [${see("'g'")}]() { return 1 }`,
)();
function literal(noParen) {
  if (++depth > 4) { depth--; return noParen ? "({ z: n })" : "{ z: n }"; }
  let n = pick(0, 1, 2, 3, 3, 4, 5, 7, 9, 12, random(8) ? 3 : 34), fields = Array.from({ length: n }, (_, i) => n > 30 ? `w${i}: ${i % 7 ? i : value()}` : field());
  if (!random(9)) fields.splice(random(n + 1), 0, pick("__proto__: null", "__proto__: { up: 1 }", "'__proto__': x", "__proto__: n"));
  depth--;
  return noParen ? `({ ${fields.join(", ")} })` : `{ ${fields.join(", ")} }`;
}
const show = (v, d = 0) => { try {
  if (typeof v === "function") return `fn<${String(v.name)}>`; if (typeof v === "symbol") return "sym"; if (Object.is(v, -0)) return "-0"; if (typeof v === "bigint") return v + "n"; if (typeof v !== "object" || v === null) return typeof v === "string" ? JSON.stringify(v) : String(v);
  if (d > 7) return "deep"; const p = Object.getPrototypeOf(v), ds = Reflect.ownKeys(v).map(k => { const q = Object.getOwnPropertyDescriptor(v, k); return `${String(k)}${q.get ? "G" : ""}${q.set ? "S" : ""}${+!!q.writable}${+q.enumerable}${+q.configurable}=${q.get || q.set ? "" : show(q.value, d + 1)}`; });
  return `${Array.isArray(v) ? "A" : p === null ? "N" : p === Object.prototype ? "" : "P" + show(p, d + 6)}{${ds.join()}}`; } catch (e) { return "?" + e.name; } };
process.on("unhandledRejection", () => {});
const sym = Symbol("s");
for (let at = first; at < first + count; at++) {
  seed = at * 2654435761 >>> 0; depth = 0; kind = pick("plain", "plain", "plain", "generator", "async"); let order = [];
  const see = v => { if (order.length < 200) order.push(typeof v === "object" || typeof v === "function" ? "o" : String(v)); return v; }, spy = { get s1() { return see("s1"); }, s2: 2, get a() { return see("sa"); } };
  const source = random(12) ? literal() : `[${list(random(40))}]`, setter = random(7) === 0;
  let make; try { make = new Function("see", "f", "bad", "sym", "spy", `return ${kind === "async" ? "async " : ""}function${kind === "generator" ? "*" : ""} (n, x) { return ${source} }`)(see, (a, b) => [a, b], v => { see("bad"); throw v; }, sym, spy); } catch (e) { console.log(at, kind, e.name); continue; }
  const run = async n => { order = []; const x = n % 3 ? undefined : { inner: n }; let r; try { r = make(n, x); if (kind === "generator") { const it = r; let step = it.next(); for (let i = 0; !step.done && i < 50; i++) step = i === 17 ? it.throw("T") : i === 23 && n % 2 ? it.return("R") : it.next(i); r = step.value; } else if (kind === "async") r = await Promise.race([r, new Promise(go => setTimeout(go, 0, "waits"))]); r = show(r); } catch (e) { r = "threw " + (e?.name ?? e); } return r + "|" + order.join(); };
  if (setter) { Object.defineProperty(Object.prototype, "b", { configurable: true, get() { return "up"; }, set(v) { see("SET"); } }); Object.defineProperty(Object.prototype, "c", { configurable: true, value: 5, writable: false }); }
  const answers = []; for (let n = 0; n < 60; n++) { const a = await run(n % 6); if (n < 6 || n > 53) answers.push(a); }
  if (setter) { delete Object.prototype.b; delete Object.prototype.c; }
  if (process.env.SHOW) console.log(source + "\n" + answers.join("\n")); console.log(at, kind, Bun.hash(answers.join("\n")).toString(36));
}
