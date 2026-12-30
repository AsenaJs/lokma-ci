const vm = globalThis.process?.getBuiltinModule?.("node:vm"); let seed = +(process.argv[2] ?? 1) * 6151; const rnd = n => { seed = (Math.imul(seed, 1664525) + 1013904223) | 0; return (seed >>> 8) % n; };
let wrong = 0, made = 0; const live = [], classes = [];
const newClass = () => { const id = made++; const T = new Function("id", `return class T${id} { constructor(n, call) { this.id = id; for (let i = 0; i < n; i++) this["f" + i] = n + i; this.lit = { a: n, b: call(), c: [n], d: { x: n, y: call(), z: 1 } }; } get twice() { return this.id * 2; } }`)(id); return { id, T }; };
for (let i = 0; i < 12; i++) classes.push(newClass());
const churn = n => { for (let i = 0; i < n; i++) { const o = {}; o["u" + rnd(1e6)] = 1; o["w" + rnd(1e6)] = 2; } };
const mark = Symbol("mark"), put = (o, k, v) => { o[k] = v; }, get = (o, k) => o[k];
for (let step = 0; step < 6000; step++) {
  const c = classes[rnd(12)], n = [0, 1, 2, 3, 4, 7, 8, 9, 12, 15, 20][rnd(11)], y = rnd(100);
  const o = new c.T(n, () => { if (rnd(60) === 0) churn(rnd(3) ? 300 : 1100); if (rnd(400) === 0) Bun.gc(true); return y; });
  put(o, mark, step); if (rnd(4) === 0) Object.assign(o, { g0: step, g1: y }); live.push([o, c.id, n, y, step]);
  if (live.length > 150) live.splice(rnd(100), 40); if (rnd(50) === 0) classes[rnd(12)] = newClass(); if (rnd(80) === 0) { c.T.prototype["m" + rnd(9)] = step; }
  const [p, id, pn, py, ps] = live[rnd(live.length)];
  if (p.id !== id || p.twice !== id * 2 || get(p, mark) !== ps || p.lit.b !== py || p.lit.d.y !== py || p.lit.c[0] !== pn || JSON.stringify(p.lit) !== `{"a":${pn},"b":${py},"c":[${pn}],"d":{"x":${pn},"y":${py},"z":1}}` || (pn && p["f" + (pn - 1)] !== 2 * pn - 1) || ("g0" in p && p.g0 !== ps) || Object.keys(p).length !== pn + 2 + ("g0" in p ? 2 : 0)) wrong++;
}
const c = vm.createContext({}); vm.runInContext("const k = Symbol(), objects = [{}, { a: 1 }, { b: 1 }, { c: 1, d: 2 }]; let bad = 0; const src = { a: 1, b: 2, c: 3 }; const busy = () => { let s = 0; for (let i = 0; i < 300; i++) s += i; return s; }; const lit = i => ({ a: i, b: busy(), c: { d: i, e: busy() }, f: i }); class A { constructor() { this.x = busy(); this.y = busy(); this.z = 1; } } let i = 0; const run = () => { for (;;) { i++; const o = lit(i); if (o.a !== i || o.b !== 44850 || o.c.e !== 44850 || o.f !== i) bad++; objects[i & 3][k] = i; if (objects[i & 3][k] !== i) bad++; const t = Object.assign({}, src, o); if (t.c !== o.c || t.a !== i) bad++; const q = new A(); if (q.y !== 44850 || !(q instanceof A)) bad++; } }", c);
let stops = 0; for (let i = 0; i < 40; i++) try { vm.runInContext("run()", c, { timeout: 5 }); } catch (e) { if (e.code === "ERR_SCRIPT_EXECUTION_TIMEOUT") stops++; }
console.log(`${wrong} wrong of 6000, ${stops} stops, ${vm.runInContext("bad", c)} wrong after them`);
