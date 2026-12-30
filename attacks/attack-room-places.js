/** A place that calls remembers the code of the function that it called last. Here that function dies, and the next one that the place calls is translated at once,
 *  so that its code can lie at the same address: `script.js <first> <count>`. Every place is new, because one gives up after a few changes. Each function knows
 *  what it has to answer. The functions differ in all that a call reads from the code: parameters, variables, captured ones, what only looks. */
const [first = 0, count = 100] = process.argv.slice(2).map(Number);
let state = 0;
const next = () => { state = (state + 0x6d2b79f5) | 0; let t = Math.imul(state ^ (state >>> 15), 1 | state); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const below = n => Math.floor(next() * n), one = list => list[below(list.length)], many = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
const thing = { a: 1, b: { c: 2 }, l: [3, 4] };
let made = 0;
const kinds = [
  (n, size) => `return function (o) { let t = ${n}; ${many(size, () => "t += o.a; ")} return t; }`,
  (n, size) => `return function (o, p, q, r) { let t = ${n}; ${many(size, () => "t += o.b.c - 1; ")} return p === undefined || p === 7 ? t : "wrong"; }`,
  (n, size) => `return function (o) { ${many(size * 2, i => `let v${i} = o.a; `)} return ${n}${many(size, i => ` + v${i * 2}`)}; }`,
  (n, size) => `let kept = 0; return function (o) { let t = ${n}; const add = () => { t += o.a + kept; }; ${many(size, () => "add(); ")} return t; }`,
  (n, size) => `return function (o) { let t = ${n}; try { for (let i = 0; i < ${size}; i++) t += o.a; if (o.none) throw 1; } finally { t += 0; } return t; }`,
  (n, size) => `return function (o) { return ("a" in o) && !("z" in o) && o.a === 1 ? ${n + size} : ${many(size, i => `o.a === ${i + 5} ? ${i} : `)} -1; }`,
];
const make = () => { const n = ++made, size = below(5) ? 1 + below(6) : 20 + below(20); return { f: new Function(one(kinds)(n, size))(), right: n + size }; };
const places = ["return h.f(o);", "const f = h.f; return f(o);", "return (0, h.f)(o);", "const f = h.f; let r = f(o); r = f(o); return r;", "return h.f(o, 7);", "return [h.f(o)][0];", "try { return h.f(o); } finally { o.a = 1; }"];
for (let seed = first; seed < first + count; seed++) {
  state = seed * 7919 + 3; made = 0;
  let hash = 0, wrong = [];
  for (let place = 0; place < 6; place++) {
    const at = new Function("h", "o", one(places)), others = [];
    for (let change = 0; change < 12; change++) {
      let h = make();
      const right = h.right;
      for (let k = 2 + below(4); k--;) { const seen = at(h, thing); hash = (Math.imul(hash, 31) + (seen | 0)) | 0; if (seen !== right && wrong.length < 3) wrong.push(`${seen} instead of ${right}`); }
      if (!below(6)) others.push(h);
      h = null;
      if (!below(5)) Bun.gc(true);
      if (others.length && !below(3)) { const other = one(others), seen = at(other, thing); if (seen !== other.right && wrong.length < 3) wrong.push(`again ${seen} instead of ${other.right}`); }
    }
  }
  console.log(`${seed}: ${hash >>> 0}${wrong.length ? " WRONG " + wrong.join("; ") : ""}`);
}
console.log("the last line");
