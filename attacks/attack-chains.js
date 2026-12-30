/** Random functions full of `||`, `&&`, `??`, `!`, `?:` and `&` whose value is wanted: returned, stored, handed on in the middle of an expression, asked again, in loops, `try`,
 *  `switch (true)` and generators: `script.js <first> <count>`, in `attack-unit` FIRST and COUNT. Each function runs with small numbers until it is warm, then with values that it has never seen, among them
 *  objects that count how often they are asked, change a variable, throw or die. One line for 25 programs: a number computed from every answer and from the order of all that was asked.
 *  ALL=1 prints a line for each program, SHOW=1 its source and its answers. The same in the interpreter, in machine code and in the stock `bun`. */
const first = +(globalThis.process?.argv?.[2] ?? 1) || 1, count = +(globalThis.process?.argv?.[3] ?? 200) || 200, env = globalThis.process?.env, ALL = env?.ALL ?? typeof globalThis.evalInRealm === "function", SHOW = env?.SHOW;
let state = 1; const below = n => { state ^= state << 13; state >>>= 0; state ^= state >>> 17; state ^= state << 5; state >>>= 0; return state % n; }, pick = l => l[below(l.length)], many = (n, f, s = "") => Array.from({ length: n }, f).join(s);
let log = "", turns = 0; const note = (n, v) => { if (log.length < 400) log += n; return v; };
const show = v => { switch (typeof v) { case "string": return JSON.stringify(v.slice(0, 30)); case "bigint": return v + "n"; case "symbol": return "symbol"; case "function": return "f"; case "object": return v === null ? "null" : Array.isArray(v) ? "[" + v.slice(0, 12).map(show).join() + "]" : "o" + (v.id ?? ""); default: return Object.is(v, -0) ? "-0" : String(v); } };
const fresh = k => [() => k, () => -k, () => k + 0.5, () => NaN, () => -0, () => 2147483647, () => -2147483648, () => 4294967300, () => 1e300, () => "", () => "a" + k, () => String(k), () => "0x7", () => true, () => false, () => null, () => undefined, () => 0n, () => BigInt(k), () => [], () => [k], () => ({ id: k }), () => ({ id: "v", valueOf: () => note("v", k) }), () => ({ id: "t", valueOf() { note("t"); throw new RangeError("no"); } }), () => ({ id: "s", valueOf: () => ({}), toString: () => note("s", String(k)) }), () => ({ id: "n", valueOf: () => note("n", 4n) }), () => () => k, () => Symbol.iterator, () => new Number(k), () => new Boolean(false), () => new Date(k), () => ({ id: "g", get p() { return note("g", k); } })];
const names = ["x", "y", "z", "u", "w"], numbers = [0, 1, 2, 3, 4, 5, 7, 8, 64, 255, -1, 2147483647, -2147483648];
let deep;
const variable = () => pick(names), constant = () => pick(["1", "2", "3", "4", "0", "''", "'a1'", "null", "undefined", "true", "false", "1.5", "NaN"]);
const value = d => d <= 0 || below(3) === 0 ? pick([variable, variable, variable, constant])() : pick([() => chain(d - 1), () => `call(${value(d - 1)})`, () => `(${variable()} = ${value(d - 1)})`, () => `(${value(d - 1)} & ${pick(numbers)})`, () => `(${question(d - 1)} ? ${value(d - 1)} : ${value(d - 1)})`, () => `(${value(d - 1)} ?? ${value(d - 1)})`, () => `[${many(1 + below(3), () => value(d - 1), ", ")}].length`, () => `({ a: ${value(d - 1)}, b: ${chain(d - 1)} }).b`, () => `held(${value(d - 1)}, ${chain(d - 1)}, ${variable()})`, () => `(${value(d - 1)}, ${value(d - 1)})`, () => `\`\${typeof (${chain(d - 1)})}\``, () => `(${variable()} ${pick(["||=", "&&=", "??="])} ${value(d - 1)})`])();
const question = d => d <= 0 || below(4) ? pick([() => `${side(d)} ${pick(["===", "!==", "===", "=="  , "!="])} ${pick([variable, constant, () => String(pick(numbers))])()}`, () => `${side(d)} ${pick(["<", ">", "<=", ">="])} ${pick(numbers)}`, () => `typeof ${variable()} ${pick(["===", "!=="])} ${pick(["'number'", "'object'", "'undefined'", "'string'", "'function'"])}`, () => `${variable()} instanceof ${pick(["Array", "Object", "Date"])}`, () => `"p" in Object(${variable()})`, () => `!${variable()}`, () => `!!${variable()}`, () => `!(${side(d)} & ${pick(numbers)})`, () => `${variable()} == null`])() : pick([() => `!${chain(d - 1)}`, () => `(${chain(d - 1)}) === ${pick([variable, constant])()}`])();
const side = d => d > 0 && below(5) === 0 ? `(${value(d - 1)})` : variable();
const chain = d => { const parts = [], way = below(4); for (let i = 2 + below(d > 1 ? 4 : 3); i--;) parts.push(below(5) ? question(d) : pick([() => value(d), () => `${variable()} & ${pick(numbers)}`, () => chain(d - 1)])()); let s = parts[0]; for (let i = 1; i < parts.length; i++) { const op = way === 0 ? "||" : way === 1 ? "&&" : pick(["||", "&&"]); s = below(6) ? `(${s}) ${op} (${parts[i]})` : `(${parts[i]}) ${op} (${s})`; } return `(${s})`; };
const body = (n, gen) => many(n, () => pick([
  () => `${variable()} = ${chain(deep)};`, () => `out(${chain(deep)});`, () => `out(${value(deep)}, ${chain(deep)});`, () => `if (${chain(deep)}) out(1); else { ${variable()} = ${chain(1)}; }`, () => `if (${variable()} & ${pick(numbers)}) out(2);`,
  () => `for (let i = 0; i < 3 && ${chain(1)}; i++) { if (${question(1)}) continue; out(i || ${variable()}); }`, () => `{ let n = ${1 + below(9)}, k = 0; do { n--; if (k++ > 12) break; } while (n & ${pick([1, 3, 4, 7])}); out(n, k); }`,
  () => `try { out(${chain(deep)}); if (${question(1)}) call(null.q); } catch (e) { out(e.name, ${chain(1)}); } finally { ${variable()} = ${chain(1)}; }`, () => `switch (true) { case ${chain(1)}: out(3); break; case ${chain(1)}: out(4); default: out(${chain(1)}); }`,
  () => `${variable()} = [${variable()}, ${chain(1)}, ${question(1)}, ${chain(deep)}].length;`, () => `{ const f = () => ${variable()}; out(f() || ${chain(1)}); }`, ...(gen ? [() => `out((${question(1)}) || (yield ${chain(1)}));`, () => `${variable()} = (${chain(1)}) && (yield ${variable()});`] : []),
])(), "\n");
const run = (f, gen, a) => { log = ""; const seen = [], out = (...v) => { if (seen.length < 60) seen.push(...v.map(show)); }; let r; try { r = f(out, ...a); if (gen) { let step; for (let i = 0; i < 6 && !(step = r.next(a[i % 3])).done; i++) seen.push("y" + show(step.value)); r = step?.value; } } catch (e) { r = "! " + e.name; } return `${seen.join()}|${show(r)}|${log}`; };
let sum = 0;
for (let program = first; program < first + count; program++) {
  state = (program * 2654435761) >>> 0 || 1; for (let i = 0; i < 4; i++) below(2); deep = 1 + below(3);
  const gen = below(4) === 0, source = `return function${gen ? "*" : ""} (out, x, y, z) { ${below(2) ? "'use strict'; " : ""}let u = x, w; const held = (a, b, c) => b;\n${body(1 + below(4), gen)}\nreturn ${chain(deep)}; };`;
  let f, said = []; try { f = new Function("call", source)(v => note("c", v)); } catch (e) { said = ["no program " + e.name]; }
  if (f) {
    for (let i = 0; i < 45; i++) { const r = run(f, gen, [i % 6, (i >> 1) % 5, i % 3]); if (i > 38) said.push(r); }
    for (let i = 0; i < 40; i++) said.push(run(f, gen, [pick(fresh(below(9)))(), pick(fresh(below(9)))(), pick(fresh(below(9)))()]));
    for (let i = 0; i < 4; i++) said.push(run(f, gen, [i, 4, 1]));
  }
  let one = 0; const all = said.join("\n"); for (let i = 0; i < all.length; i++) one = (Math.imul(one, 31) + all.charCodeAt(i)) | 0;
  sum = (Math.imul(sum, 31) + one) | 0; if (!f) turns++;
  if (SHOW) console.log(source + "\n" + all); if (ALL || SHOW) console.log(program, one);
  else if ((program - first) % 25 === 24) console.log(`to ${program}: ${sum}`);
}
console.log(`chains: programs ${first} to ${first + count - 1}, ${turns} are none, ${sum}`);
