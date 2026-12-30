import { readFileSync } from "node:fs";
const kb = () => { Bun.gc(true); Bun.gc(true); return +/Private_Dirty:\s+(\d+)/.exec(readFileSync("/proc/self/smaps_rollup", "utf8"))[1]; };
const which = process.argv[2], N = 200000;
class Row { constructor(n) { for (let i = 0; i < n; i++) this["c" + i] = i; } }
const show = (what, before, n) => console.log(`${what}: ${Math.round((kb() - before) * 1024 / n)} bytes each`);
if (which === "mixed") { const l = new Array(N); const b = kb(); for (let i = 0; i < N; i++) l[i] = new Row(i % 10 ? 2 : 16); show("2 fields, each tenth 16", b, N); if (l[5].c1 !== 1) throw 1; }
if (which === "one") { for (let i = 0; i < 5; i++) new Row(16); const l = new Array(N); const b = kb(); for (let i = 0; i < N; i++) l[i] = new Row(2); show("2 fields, after five with 16", b, N); if (l[5].c1 !== 1) throw 1; }
if (which === "small") { const l = new Array(N); const b = kb(); for (let i = 0; i < N; i++) l[i] = new Row(2); show("2 fields", b, N); if (l[5].c1 !== 1) throw 1; }
if (which === "literals") { const l = new Array(N); const b = kb(); for (let i = 0; i < N; i++) l[i] = { a: i, b: 1, c: 2, d: 3, e: 4 }; show("literals of five", b, N); if (l[5].c !== 2) throw 1; }
if (which === "leaks") {
  const put = new Function("o,k,v", "o[k] = v"), named = new Function("o,v", "o.x = v"), get = new Function("o,k", "return o[k]"), lit = new Function("f", "return { a: [1], b: f(), c: { d: [2], e: 'e' + f() }, g: [3] }"), k = Symbol();
  const makers = [0, 1, 2, 3, 4, 5].map(n => () => { const o = {}; for (let i = 0; i < n; i++) o["s" + i] = [i]; return o; }), S = Function("R", "return class extends R { a = [1]; b = { c: 2 } }")(class { constructor(o) { return o; } });
  const work = n => { for (let i = 0; i < n; i++) { const o = makers[i % 6](); put(o, k, [i]); put(o, k, { i }); put(o, "x", [1]); named(o, [2]); get(o, Symbol("t" + i)); get(o, k); try { lit(() => { if (i % 3 === 0) throw o; return [i]; }); } catch {} const t = Object.assign({ a: [1] }, o, { a: [2], n: [3] }); new S(t); new S(t); const g = (function* () { return { a: [1], b: yield [2], c: [3] }; })(); g.next(); if (i % 2) g.return(); class T { z = 1; } t instanceof T; } };
  work(20000); const b = kb(); work(60000); const grown = kb() - b; console.log(grown < 1500 ? "nothing grows" : `grown by ${grown} KB`);
}
if (which === "symbols") {
  const read = new Function("o,k", "return o[k]"), has = new Function("o,k", "return k in o"), put = new Function("o,k,v", "o[k] = v"); let wrong = 0;
  const shapes = Array.from({ length: 8 }, (_, n) => { const o = {}; for (let i = 0; i < n; i++) o["n" + i] = i; return o; });
  for (let round = 0; round < 60; round++) { const own = Symbol("own"), o = { [own]: round, a: 1 }; for (let i = 0; i < 400; i++) { const s = Symbol("s"), t = ("n" + i + "x").slice(0, -1); for (const p of shapes) { if (read(p, s) !== undefined || has(p, s)) wrong++; if ((read(p, t) !== undefined) !== Object.hasOwn(p, t)) wrong++; } if (read(o, own) !== round || read(o, s) !== undefined) wrong++; const q = {}; put(q, s, i); put(q, t, i); if (q[s] !== i || q[t] !== i || Reflect.ownKeys(q).length !== 2) wrong++; } if (round % 10 === 0) Bun.gc(true); }
  console.log(wrong ? wrong + " wrong" : "right");
}
if (which === "deep") { let p = {}; for (let i = 0; i < 200; i++) p = Object.create(p); const s = Object.fromEntries(Array.from({ length: 1000 }, (_, i) => ["a" + i, i])); let best = 1e9; for (let r = 0; r < 5; r++) { const t = performance.now(); for (let i = 0; i < 40; i++) Object.assign(Object.create(p), s); best = Math.min(best, performance.now() - t); } console.log(`assign, 1000 names, 200 prototypes: ${(best / 40).toFixed(2)} ms each`); }
if (which === "rare") { const l = new Array(N); const b = kb(); for (let i = 0; i < N; i++) l[i] = new Row(i % 1000 ? 2 : 16); show("2 fields, each thousandth 16", b, N); if (l[5].c1 !== 1) throw 1; }
if (which === "fields") { class T { constructor(more) { this.a = 1; this.b = 2; if (more) { this.c = 3; this.d = 4; this.e = 5; } } } const l = new Array(N); const b = kb(); for (let i = 0; i < N; i++) l[i] = new T(i % 100 === 0); show("2 fields, each hundredth 5", b, N); }
if (which === "nodes") { class Node { constructor(v) { this.v = v; this.next = null; } } const l = new Array(N); const b = kb(); for (let i = 0; i < N; i++) { l[i] = new Node(i); if (i % 5000 === 7) for (let j = 0; j < 9; j++) l[i]["note" + j] = j; } show("nodes with two fields, 40 of them with notes", b, N); }
if (which === "forget") {
  const readers = Array.from({ length: 1500 }, (_, i) => new Function("o", `return o.a${i % 40} + (o.up${i % 7} ?? 0) + (o.none === undefined)`)), up = { up1: 1, up2: 2 }, objects = Array.from({ length: 6 }, (_, n) => { const o = Object.create(up); for (let i = 0; i < n; i++) o["a" + i] = i; return o; });
  const add = new Function("o,k", "o[k] = 1; o.z = 2; return o"); for (let r = 0; r < 60; r++) for (const f of readers) for (const o of objects) f(o);
  let best = 1e9; for (let r = 0; r < 4; r++) { const t = performance.now(); for (let i = 0; i < 1500; i++) { class A { } A.prototype["m" + i % 9] = 1; A.prototype.x = 2; const a = new A(); add(a, "n" + i % 5); readers[i](a); readers[(i * 7) % 1500](objects[i % 6]); } best = Math.min(best, performance.now() - t); } console.log(`a changed prototype beside 1500 warm functions: ${(best / 1500 * 1000).toFixed(1)} us each`);
}
if (which === "again") { const l = new Array(N); for (let i = 0; i < 40; i++) new Row(16); const b0 = process.memoryUsage().rss; for (let i = 0; i < N; i++) l[i] = new Row(2); console.log(`2 fields after 40 with 16, no collection asked for: ${Math.round((process.memoryUsage().rss - b0) / N)} bytes each`); }
if (which === "single") { class Node { constructor(v) { this.v = v; this.next = null; } } const l = new Array(N); const b = kb(); for (let i = 0; i < 3; i++) { l[i] = new Node(i); for (let j = 0; j < 9; j++) l[i]["note" + j] = j; } for (let i = 3; i < N; i++) l[i] = new Node(i); show("nodes with two fields, the first three with nine notes", b, N); }
if (which === "back") { const l = new Array(N); for (let i = 0; i < 40; i++) new Row(16); Bun.gc(true); const b = kb(); for (let i = 0; i < N; i++) l[i] = new Row(2); show("2 fields, after a full collection", b, N); }
if (which === "random") { let seed = 12345; const l = new Array(N); const b = kb(); for (let i = 0; i < N; i++) { seed = (seed * 1103515245 + 12345) & 0x7fffffff; l[i] = new Row((seed >> 8) % 10 ? 2 : 16); } show("2 fields, one of ten at random 16", b, N); }
if (which === "turn") { const l = new Array(N); for (let i = 0; i < 5000; i++) new Row(16); const b = kb(); for (let i = 0; i < N; i++) l[i] = new Row(2); show("2 fields after 5000 with 16 and a collection", b, N); }
if (which === "turns") { const l = new Array(N); const b = kb(); for (let i = 0; i < 5000; i++) new Row(16); for (let i = 0; i < N; i++) l[i] = new Row(2); show("2 fields after 5000 with 16", b, N); }
if (which === "five") { class T { constructor() { this.a = 1; this.b = 2; this.c = 3; this.d = 4; this.e = 5; } } const l = new Array(N); const b = kb(); for (let i = 0; i < N; i++) l[i] = new T(); show("a class with five fields", b, N); }
if (which === "twelve") { const l = new Array(N); const b = kb(); for (let i = 0; i < N; i++) l[i] = new Row(12); show("12 fields", b, N); }
