/** Attacks patch 0102 (properties inside of the block of the object): objects that grow, shrink and grow again in every way, each value compared with a `Map` that is kept beside it. */
const say = (n, v) => console.log(n, v);
let seed = +(process.argv[2] || 9), bad = 0; const next = n => (seed = seed * 48271 % 2147483647) % n;
const S = Array.from({ length: 6 }, (_, i) => Symbol("s" + i)), key = () => { const r = next(20); return r < 14 ? "k" + next(24) : r < 16 ? String(next(12)) : r < 18 ? S[next(6)] : "x" + next(400); };
class None {} class One { a = 1; } class Three { constructor(v) { this.k0 = v; this.k1 = v + 1; this.k2 = v + 2; } } class Nine { k0 = 0; k1 = 1; k2 = 2; k3 = 3; k4 = 4; k5 = 5; k6 = 6; k7 = 7; k8 = 8; } class Hidden { #p = 7; #q = { v: 8 }; k1 = 5; look() { return this.#p === 7 && this.#q.v === 8; } bump() { this.#p = 7; return this; } } class Sub extends Three { k3 = 3; k4 = 4; k5 = 5; k6 = 6; k7 = 7; k8 = 8; } class List extends Array { k5 = "f"; } class Lots extends Hidden { #r = 1; #s = 2; #t = 3; #u = 4; #v = 5; #w = 6; #x = 7; z() { return this.#r + this.#s + this.#t + this.#u + this.#v + this.#w + this.#x === 28; } }
const born = [() => ({}), () => ({ k0: 1 }), () => ({ k0: 1, k1: 2, k2: 3 }), () => ({ k0: 0, k1: 1, k2: 2, k3: 3, k4: 4, k5: 5, k6: 6, k7: 7 }), () => ({ k0: 0, k1: 1, k2: 2, k3: 3, k4: 4, k5: 5, k6: 6, k7: 7, k8: 8 }), () => new None, () => new One, () => new Three(next(9)), () => new Nine, () => new Hidden, () => new Lots, () => new Sub(1), () => new List, () => [], () => [1, 2, 3], () => function f(a, b) {}, () => () => 1, () => class { static k3 = 3; }, () => { const e = new Error("e"); for (const k of Reflect.ownKeys(e)) delete e[k]; return e; }, () => new Date(0), () => new Map, () => /a/g, () => Object("text"), () => new Uint8Array(4), () => Promise.resolve(), () => JSON.parse('{"k0":1,"k1":{"k0":2},"k2":3}'), () => JSON.parse('{"k0":1,"k1":2,"k2":3,"k3":4,"k4":5,"k5":6,"k6":7,"k7":8,"k8":9,"k9":10}'), () => Object.create({ k0: "up" }), () => Object.create(null), () => (function () { return arguments; })(1, 2), () => ({ get k3() { return "g"; }, k4: 4 }), () => ({ ["k" + next(5)]: 1, ...{ k6: 6, k7: 7, k9: 9 } }), () => structuredClone({ k0: 1, k5: [2] }), () => new Proxy({}, {}), () => (function () {}).bind(), () => (function* () {})(), () => Object.fromEntries([["k1", 1], ["k2", 2], ["k3", 3]]), () => ({ __proto__: { k9: 1 }, k1: 1 }), () => Object.assign({}, { k0: 1, k1: 1, k2: 1, k3: 1, k4: 1 }), () => /(?<k1>a)/d.exec("a").groups];
const same = (o, m, what) => { const keys = Reflect.ownKeys(o); if (keys.length !== m.size) { if (bad++ < 5) say("WRONG count", [what, keys.map(String), [...m.keys()].map(String)].join(" | ")); return; } for (const [k, v] of m) { const d = Object.getOwnPropertyDescriptor(o, k); if (!d || (d.get ? d.get !== v : !Object.is(d.value, v)) || (!d.get && !Object.is(o[k], v))) { if (bad++ < 5) say("WRONG value", what + " " + String(k)); return; } } };
const model = o => new Map(Reflect.ownKeys(o).map(k => { const d = Object.getOwnPropertyDescriptor(o, k); return [k, d.get ?? d.value]; }));
const kept = []; let hash = "";
for (let i = 0; i < 4000; i++) {
  const b = next(born.length); let o = born[b](), m = model(o), what = b + ":";
  const list = Array.isArray(o) || ArrayBuffer.isView(o) || typeof o === "function" || b === 22 || b === 29;
  for (let n = next(30); n > 0; n--) {
    let k = key(); if (list && typeof k === "string" && !/^[kx]/.test(k)) k = "k1";
    const v = next(3) ? next(1000) : { v: next(9) }, w = next(22); what += w + ","; const set = () => { if (m.get(k) && typeof m.get(k) === "function" && Object.getOwnPropertyDescriptor(o, k)?.get) return; o[k] = v; m.set(k, v); };
    if (w < 8) set(); else if (w < 12) { if (delete o[k]) m.delete(k); }
    else if (w === 12) { for (let z = 0; z < 10; z++) { const q = "k" + z; if (Object.getOwnPropertyDescriptor(o, q)?.configurable !== false) { delete o[q]; m.delete(q); } } }
    else if (w === 13) { const more = Object.fromEntries(Array.from({ length: next(12) }, (_, z) => ["m" + z, z])); Object.assign(o, more); for (const q in more) m.set(q, more[q]); }
    else if (w === 14) { const g = () => 5; if (Object.getOwnPropertyDescriptor(o, k)?.configurable !== false) { Object.defineProperty(o, k, { get: g, configurable: true, enumerable: true }); m.set(k, g); } }
    else if (w === 15) { if (Object.getOwnPropertyDescriptor(o, k)?.configurable !== false) { Object.defineProperty(o, k, { value: v, writable: true, configurable: true, enumerable: next(2) === 0 }); m.set(k, v); } }
    else if (w === 16 && !list) { const p = Object.getPrototypeOf(o); Object.setPrototypeOf(o, next(2) ? { up: 1 } : null); o["y" + next(5)] = 1; m = model(o); Object.setPrototypeOf(o, p); }
    else if (w === 17 && !list) { const c = { ...o }; same(c, model(c), "copy"); c.k0 = 1; c.zz = 2; const e = { a0: 1, ...o, a1: 2 }; if (e.a0 !== 1 || e.a1 !== 2) bad++; const { k1, ...rest } = o; rest.n1 = 1; rest.n2 = 2; if (rest.n2 !== 2) bad++; }
    else if (w === 18 && next(4) === 0 && !ArrayBuffer.isView(o)) { [Object.freeze, Object.seal, Object.preventExtensions][next(3)](o); same(o, m, "frozen"); break; }
    else if (w === 19 && o.look && !o.look()) { bad++; say("WRONG private", b); }
    else if (w === 20 && next(200) === 0) Bun.gc(true);
    else if (w === 21 && o instanceof Hidden) { o.bump(); if (o.z && !o.z()) bad++; }
  }
  same(o, m, what); kept.push([o, m, what]); if (kept.length > 200) kept.splice(next(150), 40); if (i % 1500 === 0) { for (const [o, m, what] of kept) same(o, m, "kept " + what); Bun.gc(true); }
  hash = Bun.hash(hash + Reflect.ownKeys(o).map(String).join() + m.size).toString();
}
for (const [o, m, what] of kept) same(o, m, "at the end " + what);
console.error("seed", seed, "peak MB", (process.resourceUsage().maxRSS / 1024).toFixed(0)); say("wrong", bad); if (bad === 0) say("hash", hash);
if (process.argv[3] === "look") { const h = require("bun:jsc"); say("statistics", typeof h.heapStats().objectCount + typeof process.memoryUsage().heapUsed); let snap; try { snap = Bun.generateHeapSnapshot("v8").length > 1000; } catch (e) { snap = e.name; } say("snapshot", snap); try { snap = typeof Bun.generateHeapSnapshot(); } catch (e) { snap = e.name; } say("snapshot of JSC", snap); }
const last = "";
class Many { constructor() { this.a = 1; this.b = 2; this.c = 3; this.d = 4; this.e = 5; this.f = 6; this.g = 7; this.h = 8; this.i = 9; this.j = 10; } } let sum = 0; for (let i = 0; i < 100000; i++) { const o = new Many; sum += o.a + o.j; if (i % 3 === 0) { delete o.a; o.a = 5; sum += o.a + o.i; } } say("constructor", sum);
