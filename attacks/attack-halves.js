/** Attacks "a value always moves in two halves": what arrives in a frame. Random functions of every kind with 0 to 9 parameters, called with 0 to 9 arguments of every
 *  kind, with every kind of `this`, while the arguments change the function, the place it comes from, or their own variables. Prints a line for each program and a sum.
 *  FIRST=<first number> COUNT=<programs> in `attack-unit`, else attack-halves.js [first number] [programs]. The same lines with and without the JIT, and in `bun`. */
const first = +(process.argv[2] ?? 1), count = +(process.argv[3] ?? 300), whole = process.env?.ALL;
let state = 1; const below = n => { state ^= state << 13; state >>>= 0; state ^= state >>> 17; state ^= state << 5; state >>>= 0; return state % n; }, pick = l => l[below(l.length)];
const show = v => { switch (typeof v) { case "string": return JSON.stringify(v.slice(0, 12)); case "bigint": return v + "n"; case "symbol": return "symbol"; case "function": return "f"; case "object": return v === null ? "null" : Array.isArray(v) ? "[" + v.map(show) + "]" : v === globalThis ? "global" : "{" + (v.n ?? "") + (v instanceof Number || v instanceof String || v instanceof Boolean ? typeof v.valueOf() + v : "") + "}"; default: return Object.is(v, -0) ? "-0" : String(v); } };
const values = ["1", "-0", "1.5", "NaN", "2147483647", "-2147483648", "4294967296", "1e300", "undefined", "null", "true", "'text'", "`t${1}`", "10n", "12345678901234567890n", "{ n: 3 }", "[1, 2]", "() => 1", "Symbol.iterator", "''", "x", "y", "z", "o", "o.n", "this", "arguments[0]", "(x = y, x)", "(y = [x], y)", "o.m(x)", "f(y, x)"];
const plain = values.slice(0, 20);
const program = seed => {
  state = seed * 2654435761 >>> 0 || 1; for (let i = 0; i < 4; i++) below(2);
  const args = (n, l) => Array.from({ length: n }, () => pick(l)).join(", "), names = ["a", "b", "c", "d", "e", "g", "h", "i", "j"], lines = [];
  const body = n => { const seen = names.slice(0, n), kinds = ["this", "arguments.length", "new.target === undefined", ...seen, ...seen]; let s = ""; for (let i = below(3); i--;) s += pick(["a = [a];", "b = a;", "arguments[0] = 7;", "var v = a; a = b; b = v;", "if (typeof a === 'object' && a) a.n = 9;", "globalThis.last = a;", "[a, b] = [b, a];"].filter(x => n > 1 || !/\bb\b/.test(x)).filter(x => n > 0 || !/\ba\b/.test(x)).concat([""])); return s + " return [" + Array.from({ length: 1 + below(4) }, () => pick(kinds)).join(", ") + (below(4) ? "" : ", ...[" + args(2, plain) + "]") + "];"; };
  const parts = [], strict = below(2) ? "'use strict'; " : "";
  for (const name of ["f", "k"]) { const n = below(10); parts.push(`let ${name} = function (${names.slice(0, n).join(", ")}) { ${strict}${body(n)} };`); }
  const n = below(6), m = below(6), r = below(5);
  parts.push(`const o = { n: 5, m(${names.slice(0, n).join(", ")}) { ${body(n)} }, k, get g() { return f; }, slice: [].slice, has: Object.prototype.hasOwnProperty };`);
  parts.push(`class A { constructor(${names.slice(0, m).join(", ")}) { this.n = ${m ? "typeof a" : "1"}; this.t = new.target === A; } static s(${names.slice(0, r).join(", ")}) { ${body(r)} } p(...a) { return [this.n, a.length, a[a.length - 1]]; } }`, `class B extends A { constructor(...q) { super(...q); this.u = q.length; } p(a, b) { return super.p(b, a, ${pick(plain)}); } }`);
  parts.push(`const t = (a, b = a, ...c) => [this, a, b, c.length], w = f.bind(${pick(plain)}, ${args(1 + below(2), plain)}), g = function* (a, b) { const s = yield [this, a]; return [s, b]; };`);
  const calls = [
    () => `f(${args(below(10), values)})`, () => `o.m(${args(below(7), values)})`, () => `o.k(${args(below(7), values)})`, () => `f(${args(below(3), values)}${below(2) ? "" : ""}${""})`, () => `f((f = k, 1), ${args(below(4), values)})`, () => `o.m((o.m = k, 2), ${args(below(3), values)})`, () => `f(...[${args(below(6), values)}])`, () => `f.call(${args(below(6), values)})`, () => `k.apply(${pick(values)}, [${args(below(6), values)}])`,
    () => `show(new A(${args(below(6), values)}))`, () => `new B(${args(below(4), values)}).p(${args(below(4), values)})`, () => `A.s(${args(below(6), values)})`, () => `t(${args(below(5), values)})`, () => `w(${args(below(5), values)})`, () => `[...g.call(${pick(values)}, ${args(below(3), values)})]`, () => `o.g(${args(below(4), values)})`, () => `o.slice.call([${args(4, values)}], ${below(3)})`, () => `o.has(${args(below(3), values)})`,
    () => `Math.max(${args(below(5), plain.slice(0, 8))})`, () => `[${args(below(4), values)}].map(${pick(["f", "k", "t", "o.m"])}, ${pick(plain)})`, () => `Reflect.apply(f, ${pick(values)}, [${args(below(5), values)}])`, () => `String.prototype.concat.call('p', ${args(below(4), plain.slice(0, 13))})`, () => `((x, y) => [y, x, this])(${args(2, values)})`, () => `(0, o.m)(${args(below(5), values)})`, () => `o?.m?.(${args(below(4), values)})`, () => `new Proxy(f, {})(${args(below(4), values)})`,
  ];
  for (let i = 3 + below(5); i--;) lines.push(`try { out.push(${pick(calls)()}); } catch (e) { out.push(e.name); }`);
  return `${parts.join("\n")}\nreturn function (x, y, z) { const out = []; ${lines.join("\n")}\nreturn out; };`;
};
let sum = 0, ran = 0;
for (let i = first; i < first + count; i++) {
  let said;
  try { const make = new Function("show", program(i)); const once = make.call({ n: 1 }, show); const all = []; for (let k = 0; k < 6; k++) all.push(show(once.call(k % 2 ? { n: 2 } : k === 4 ? 5 : undefined, k, [k], "z" + k))); said = all.join(";"); ran++; } catch (e) { said = "no program: " + e.name; }
  for (let k = 0; k < said.length; k++) sum = (Math.imul(sum, 31) + said.charCodeAt(k)) | 0;
  if (whole) console.log(i, said);
}
console.log(`halves: programs ${first} to ${first + count - 1}, ${ran} ran, ${sum}`);
