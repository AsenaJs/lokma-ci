const print = globalThis.console ? console.log : globalThis.print;
const out = []; const collect = () => globalThis.Bun?.gc(true);
let seed = 7; const rnd = n => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) % n;
for (let round = 0; round < 60; round++) {
  const bases = [Object, Array, Map, Error, class { p = 1; }, Function, Uint8Array, Promise, RegExp, Date];
  const Base = bases[round % bases.length];
  class Row extends Base { constructor(n) { Base === Promise ? super(() => 1) : Base === RegExp ? super("a") : Base === Uint8Array ? super(2) : super(); for (let i = 0; i < n; i++) this["c" + i] = n * 100 + i; } }
  class Sub extends Row { s0 = "s"; s1; constructor(n) { super(n); this.t = n; } }
  const all = [];
  for (let i = 0; i < 260; i++) {
    const n = [0, 1, 2, 3, 5, 8, 9, 13, 16, 17, 24, 40][rnd(12)], o = new (i % 3 ? Row : Sub)(n), want = new Map(Reflect.ownKeys(o).map(k => [k, o[k]]));
    for (let j = rnd(12); j > 0; j--) { const k = "c" + rnd(20); if (rnd(2)) { delete o[k]; want.delete(k); } else { o[k] = want.set(k, [i, j]).get(k); } }
    if (i % 5 === 0) Object.assign(o, { c1: 1, extra: 2, more: 3 }), want.set("c1", 1).set("extra", 2).set("more", 3);
    all.push([o, want]); if (i % 90 === 89) { collect(); all.splice(rnd(50), 60); }
  }
  let wrong = 0; for (const [o, want] of all) { const keys = Reflect.ownKeys(o).filter(k => want.has(k) || typeof k !== "symbol"); if (keys.length !== want.size || String(keys.map(String)) !== String([...want.keys()].map(String)) || keys.some(k => o[k] !== want.get(k))) wrong++; }
  const plain = all.slice(0, 40).map(([o]) => JSON.stringify(o)).join().length; let cloned = ""; if (globalThis.structuredClone && round % 10 < 5) for (const [o] of all.slice(0, 40)) { const c = structuredClone(o); if (Base !== Error && Base !== Map && JSON.stringify(c) !== JSON.stringify(o)) cloned += "x"; }
  out.push(`${round} ${Base.name} ${wrong} ${plain} ${cloned}`);
}
const gone = [];
(async () => {
  const refs = [], names = []; const registry = new FinalizationRegistry(n => names.push(n));
  const read = new Function("o,k", "return o[k]"), has = new Function("o,k", "return k in o"), is = new Function("a,b", "return a instanceof b"), put = new Function("o,k,v", "o[k] = v"), add = new Function("o", "o.n1 = 1; o.n2 = 2; o.n3 = 3; return { a: o.n1, b: 2 }"), sym = [];
  (function () { for (let i = 0; i < 200; i++) { const T = class { constructor() { this.a = 1; this.b = 2; this.c = 3; } get g() { return 1; } }; const P = { up: i }, o = Object.create(P), inst = new T(), k = Symbol("k" + i); for (let j = 0; j < 30; j++) { read(o, "up"); read(o, "nothing"); has(o, "up"); is(inst, T); is(o, T); put(Object.create(P), k, 1); put(new T(), "z", 1); read(inst, "g"); inst.g; add(Object.create(T.prototype)); } refs.push(new WeakRef(T), new WeakRef(P), new WeakRef(T.prototype), new WeakRef(inst)); registry.register(T, i); } })();
  await new Promise(r => setTimeout(r, 5)); collect(); await new Promise(r => setTimeout(r, 5)); collect(); await new Promise(r => setTimeout(r, 5));
  const live = refs.filter(r => r.deref()).length; out.push(`still there: ${live > 8 ? live : "few"}, told ${names.length >= 198 ? "all" : names.length}`);
  print(out.join("\n"));
})();
