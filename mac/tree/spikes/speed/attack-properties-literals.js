const print = globalThis.console ? console.log : globalThis.print;
const collect = () => globalThis.Bun?.gc(true);
const vm = globalThis.process?.getBuiltinModule?.("node:vm");
const out = new Map();
const text = v => { try { return typeof v === "object" && v !== null ? `${Reflect.ownKeys(v).map(String)}|${JSON.stringify(v)}|${Object.values(Object.getOwnPropertyDescriptors(v)).map(d => +!!d.writable + "" + +!!d.enumerable + +!!d.configurable).join()}` : String(v); } catch (e) { return e.name; } };
const often = (name, f, n = 600) => { const all = new Map(); for (let i = 0; i < n; i++) { let r; try { r = text(f(i)); } catch (e) { r = `${e.name} ${e.message}`; } all.set(r, (all.get(r) || 0) + 1); } out.set(name, [...all].slice(0, 6).map(([k, c]) => `${c}x ${k.slice(0, 300)}`).join(" ; ")); };
const m = (a, b) => new Function(...a.split(","), b);
often("twice, apart", m("v", "return { a: v % 3, b: 1, a: 7, c: 2, b: 8 }"));
often("twice, a whole", m("v", "return { a: 1, b: 2, c: 3, a: { x: v % 2, y: 1, x: 5 } }"));
often("numbers", m("v", "return { z: 1, 3: 1, 1: 2, y: 3, 4294967295: 4, 4294967294: 5, '-0': 6, '01': 7, 1.5: 8, 0: v % 2 }"));
often("computed doubles", m("v", "const k = v % 2 ? 'a' : 'c'; return { a: 1, b: 2, [k]: 3, c: 4, d: 5 }"));
often("spread doubles", m("v", "const q = v % 2 ? { b: 9, x: 1 } : { d: 1 }; return { a: 1, b: 2, ...q, c: 4, d: 5, b: 6 }"));
often("proto in the middle", m("v", "const p = { up: 1 }; const o = { a: 1, b: 2, __proto__: v % 2 ? p : null, c: 3 }; return [o.up, Object.keys(o), Object.getPrototypeOf(o) === p]"));
often("proto as a name", m("v", "const __proto__ = 5; return { a: 1, __proto__, b: 2 }"));
often("proto first", m("v", "return { __proto__: null, a: 1, b: 2, c: v % 2 }"));
often("accessors", m("v", "return { a: 1, get b() { return 5; }, set b(x) {}, c: 2, get c() { return 7; }, d: 1, m() {}, e: 3, *g() {}, f: 2 }"));
often("accessor then value", m("v", "return { a: 1, get b() { return 5; }, b: v % 2, c: 1 }"));
often("functions", m("v", "const o = { a: () => 1, b: class {}, c: function () {}, d: class { static name = 'own' } }; return [o.a.name, o.b.name, o.c.name, o.d.name]"));
const thrower = m("f", "return { a: 1, b: f('b'), c: f('c'), d: { x: f('x'), y: 2 }, e: f('e') }");
often("throws anywhere", i => { const at = "bcxe-"[i % 5]; return thrower(k => { if (k === at) throw new Error(k); return k; }); });
const caught = m("f", "let o; try { o = { a: [1], b: f('b'), c: [2], d: f('d') } } catch (e) { o = { a: e.message, z: 1, b: 2 } } finally { o = { ...o, last: { a: 1, b: f('-') } } } return o");
often("caught inside", i => caught(k => { if (k === "bd-"[i % 7]) throw new Error(k); return k; }));
const rec = m("n,f", "return n > 0 ? { n, a: f(n - 1, f), b: n % 2 ? f(n - 2, f) : [n], c: { n, d: f(n - 3, f) } } : { n, c: 0, a: 0, b: 0 }");
often("recursion", i => rec(i % 7, rec), 300);
let kept = []; const holds = m("f", "return { a: [1, 2], b: f(), c: { d: [f()], e: 'e' + 1 }, g: f(), h: 'last' }");
often("collection in the middle", i => { const o = holds(() => { const r = {}; r.r = r; if (i % 7 === 0) collect(); return i % 3; }); kept.push(o); return o; }, 80);
often("collection, later", i => kept[i], 80);
const churn = m("f", "return { a: 1, b: f(), c: 2 }");
often("garbage in the middle", i => churn(() => { let x; for (let j = 0; j < 200; j++) { x = {}; x["g" + i + "_" + j] = x; } return i % 2; }), 300);
const many = n => m("v", `return { ${Array.from({ length: n }, (_, i) => `k${i}: ${i % 5 ? i : "[v % 2]"}`).join(", ")} }`);
for (const n of [16, 17, 63, 64, 65, 66, 127, 128, 129, 200]) often(`${n} names`, i => { const o = many.cache?.[n]?.(i) ?? ((many.cache ??= {})[n] = many(n))(i); let s = 0; for (const k in o) s = (s * 7 + +o[k]) % 1000003; return `${Object.keys(o).length} ${s} ${o["k" + (n - 1)]}`; });
const dup = m("v", `return { ${Array.from({ length: 70 }, (_, i) => `k${i % 66}: ${i}`).join(", ")} }`); often("more than 64 and doubles", dup, 300);
often("cond", m("v", "return { a: v % 2 ? { x: 1, y: 2 } : { y: 1, x: 2 }, b: v % 3 && { x: 1 }, c: (v % 2, { p: v % 2 ?? 1, q: null ?? { z: 1, w: 2 } }), d: 1 }"));
often("optional in the middle", m("v", "const n = v % 2 ? null : { x: { y: 1 } }; return { a: n?.x.y, b: { c: n?.x, d: 2 }, e: `${v % 2}${{ a: 1, b: 2 }.b}` }"));
often("assignment in the middle", m("v", "let p, q, r; const o = { a: [p, q = 3] = [v % 2], b: { r } = { r: 5, s: 6 }, c: p, d: q, e: r }; return o"));
often("the object by the way", m("v", "let last; const o = { a: 1, b: last = { a: 2, b: 3, c: 4 }, c: last.a++, d: last }; return o"));
function* gen() { let i = 0; for (;;) { i++; const o = { a: 1, b: yield { p: 1, q: i % 2, r: 2 }, c: 2, d: { x: yield 5, y: 1 }, e: 3 }; yield o; } }
const g = gen(); often("yield", i => g.next(i % 4).value);
function* gen2() { try { yield { a: 1, b: yield 1, c: 2 }; } catch (e) { yield { a: e, b: 2, c: 3 }; } }
often("throw at yield", i => { const q = gen2(); q.next(); return i % 2 ? q.throw("t").value : q.next("n").value; });
for (const name of ["b", "a", "d"]) for (const d of [{ set() { throw new Error("called"); } }, { value: 1, writable: false }, { get() { return 1; } }]) {
  const f = m("v", "return { a: v % 2, b: 2, c: 3, d: 4 }"); often("before", f);
  Object.defineProperty(Object.prototype, name, { ...d, configurable: true });
  try { let o = f(1); const lines = []; for (let i = 0; i < 300; i++) { o = f(i); if (!Object.hasOwn(o, name) || o.b !== 2) lines.push(i); } const fresh = m("v", "return { a: 1, b: 2, c: 3, d: v }"); for (let i = 0; i < 50; i++) if (fresh(i).d !== i) lines.push("d" + i); globalThis.res = lines.length + " " + Object.keys(o); } finally { delete Object.prototype[name]; }
  out.set(`Object.prototype.${name} ${Object.keys(d)}`, globalThis.res);
}
if (vm) {
  const c = vm.createContext({ collect });
  const lit = vm.runInContext("(function (v) { return { a: v % 2, b: { c: 1, d: 2 }, e: [1] } })", c), P = vm.runInContext("Object.prototype", c), cls = vm.runInContext("(class K { x = 1; y = { a: 1, b: 2 }; constructor() { this.z = 1; this.w = 2; this.v = 3; } })", c);
  often("vm literal", i => { const o = lit(i); return [text(o), Object.getPrototypeOf(o) === P, Object.getPrototypeOf(o.b) === P, o instanceof Object, Array.isArray(o.e)].join(); });
  often("vm class", i => { const o = new cls(); return [text(o), o instanceof cls, Object.getPrototypeOf(o.y) === P].join(); });
  for (let r = 0; r < 4; r++) { const c2 = vm.createContext({}); const src = new vm.Script("(function (v) { return { a: v, b: 2, c: 3 } })"); const f1 = src.runInContext(c2), f2 = src.runInThisContext(), p2 = vm.runInContext("Object.prototype", c2); often("same script, two realms " + r, i => { const x = f1(1), y = f2(1); return [Object.getPrototypeOf(x) === p2, Object.getPrototypeOf(y) === Object.prototype, text(x), text(y)].join(); }); }
}
(async () => {
  const res = new Map();
  for (let i = 0; i < 300; i++) { const o = { a: 1, b: await (i % 2), c: { x: await null, y: i % 2 ? await Promise.reject(new Error("no")).catch(e => ({ m: e.message, n: 1 })) : 0, z: 2 }, d: 4 }; const t = text(o); res.set(t, (res.get(t) || 0) + 1); if (i % 60 === 0) collect(); }
  out.set("await", [...res].join(";"));
  print([...out].map(([k, v]) => `${k}: ${v}`).join("\n"));
})();
