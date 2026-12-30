/** What the engine alone does not show of 0108 and 0109: where an error stands, how deep functions and literals go, realms, objects of the host, layouts that were changed and are shared again, generators that are left in the middle of a literal.
 *  What may differ from program to program (depths, memory) goes to stderr. The last line is "the last line". */
const vm = require("node:vm"), util = require("node:util"), { MessageChannel } = require("node:worker_threads");
const say = (n, v) => console.log(n, typeof v === "string" ? v : JSON.stringify(v)), run = f => { try { return f(); } catch (e) { return e.name + ": " + e.message; } };
const at = f => { let r; for (let i = 0; i < 300; i++) { try { f(i); r = "nothing"; } catch (e) { r = e.name + " " + (/attack-born-host\.js:(\d+:\d+)/.exec(e.stack)?.[1] ?? "nowhere"); } } return r; };
const nothing = undefined, thrower = () => { throw new Error("x"); };
const places = [at(() => ({ a: 1, b: nothing.x, c: 2 })), at(() => ({ a: 1, b: { c: 1, d: nothing() } })), at(i => ({ a: i, b: [1, { c: thrower() }] })), at(() => ({
  a: 1,
  b: nothing.y,
  c: 3,
})), at(() => ({ a: 1, ["x"]: nothing.z })), at(() => ({ a: _nowhere, b: 1 }))];
say("places", places);
const stack = () => new Error("s").stack.split("\n").slice(1, 4).map(l => /:(\d+):\d+/.exec(l)?.[1]).join();
let kept = "";
for (let i = 0; i < 200; i++) kept = { a: 1, s: stack(), t: { u: stack() } };
say("stacks", kept);

let level = 0;
const few = () => { level++; return { a: few() }; };
const wide = () => { level++; return { a: 1, b: 2, c: 3, d: 4, e: 5, f: 6, g: 7, h: 8, i: 9, j: 10, k: 11, l: 12, m: 13, n: 14, o: 15, p: 16, q: 17, r: 18, s: 19, t: 20, u: 21, v: 22, w: 23, x: 24, y: 25, z: 26, A: 27, B: 28, C: 29, D: wide() }; };
const late = () => { level++; return { D: late(), a: 1, b: 2, c: 3 }; };
const depths = [];
for (const f of [few, wide, late]) { level = 0; const e = run(f); depths.push(level); say("too deep", String(e).split(":")[0]); }
console.error("depth: one field", depths[0], "thirty, the last one calls", depths[1], "the first one calls", depths[2]);
const nested = (n, k) => { let s = "1"; const front = Array.from({ length: k - 1 }, (_, j) => `f${j}:${j}`).join(); for (let i = 0; i < n; i++) s = `{${front},z:${s}}`; return run(() => new Function("return " + s)()); };
for (const [n, k] of [[50, 32], [400, 32], [700, 4]]) { const o = nested(n, k); let d = 0; for (let x = o; typeof x === "object"; x = x.z) d++; say(`literal ${n} deep, ${k} fields`, d || String(o)); }
let read = 0;
for (const n of [1000, 1500, 2100, 3000]) { const o = nested(n, 32); if (typeof o === "object") read = n; else { console.error("literal of 32 fields", n, "deep:", String(o).slice(0, 80)); break; } }
console.error("deepest literal of 32 fields that was read", read);

{ let c = null; for (let i = 0; i < 100000; i++) c = { c, i, t: "x" }; c = null; for (let i = 0; i < 100000; i++) c = [c, i]; c = null; for (let i = 0; i < 50000; i++) c = { get g() { return 1; }, c, a: [c && 1] }; c = null; say("chains", "gone"); }
const refs = [], told = [], registry = new FinalizationRegistry(k => told.push(k));
(() => { for (let i = 0; i < 200; i++) { const o = { i, a: [i], b: { i } }; registry.register(o, i); refs.push(new WeakRef(o), new WeakRef(o.a), new WeakRef(o.b)); } })();
{ const c = vm.createContext({}), make = vm.runInContext("(x => ({ a: x, b: [x], c: { a: x } }))", c), P = vm.runInContext("Object.prototype", c), A = vm.runInContext("Array.prototype", c), mine = x => ({ a: x, b: [x], c: { a: x } }); let right = true;
  for (let i = 0; i < 2000; i++) { const o = make(i), m = mine(i); right &&= Object.getPrototypeOf(o) === P && Object.getPrototypeOf(o.c) === P && Object.getPrototypeOf(o.b) === A && Object.getPrototypeOf(m) === Object.prototype && Object.getPrototypeOf(m.c) === Object.prototype && m.b instanceof Array; if (i % 500 === 0) Bun.gc(true); }
  say("two realms", right);
  let all = true; for (let i = 0; i < 40; i++) { const f = vm.runInNewContext("const f = x => ({ a: x, b: { a: x } }); for (let i = 0; i < 200; i++) f(i); f"); const o = f(i); all &&= !(o instanceof Object) && o.b.a === i; if (i % 9 === 0) Bun.gc(true); }
  say("realms that end", all); }
{ const names = ["p1", "p2", "p3"], again = () => { const o = { p1: 1, p2: 2, p3: 3 }; return [Object.keys(o), o.p1 + o.p2 + o.p3]; }, results = new Set, port = new MessageChannel;
  for (let i = 0; i < 60; i++) { const o = { p1: 1, p2: 2, p3: 3 }, n = names[i % 3]; Object.defineProperty(o, n, { get: () => i, configurable: true, enumerable: true }); Object.defineProperty(o, n, { value: i, writable: true, enumerable: true, configurable: true }); const c = structuredClone(o); port.port1.postMessage(o); const j = JSON.parse(JSON.stringify(o)); Response.json(o); util.inspect(o); Object.assign({}, o); ({ ...o }); Bun.inspect(o); Bun.deepEquals(o, c); results.add(JSON.stringify([again(), c[n] === i, j[n] === i])); if (i % 20 === 0) Bun.gc(true); }
  port.port1.close(); say("kinds that came back", [...results]); }
{ const host = i => ({ url: new URL("http://a/" + i), h: new Headers({ i }), b: Buffer.alloc(3000), r: new Response("x", { headers: { a: "b", i } }), e: new Event("x"), s: new ReadableStream({ start(c) { c.enqueue({ i }); } }), t: setTimeout(() => i, 1e6), a: new AbortController }); let n = 0;
  for (let i = 0; i < 300; i++) { const o = host(i); clearTimeout(o.t); o.a.signal.addEventListener("abort", () => o); n += o.b.length; if (i % 3) Object.defineProperty(o, "url", { get: () => o }); }
  say("host", n); }
{ function* g(big) { return { a: big, b: { c: big, d: yield 1, e: [big, yield 2, { f: yield 3 }] }, h: yield 4 }; } const heap = () => { Bun.gc(true); return process.memoryUsage().heapUsed / 1048576; }, start = heap();
  for (let r = 0; r < 4000; r++) { const it = g({ r, l: Array(50).fill(r) }), stops = r % 6; for (let i = 0; i < stops; i++) it.next(i); if (r % 4 === 0) it.return(1); else if (r % 4 === 1) { try { it.throw(new Error("t")); } catch {} } else if (r % 4 === 2) { const c = { it }; c.c = c; } }
  const grown = heap() - start; say("generators", grown < 1); console.error("generators left", grown.toFixed(2), "MB"); }
(async () => {
  let n = 0; const wait = async v => { await null; return v; };
  for (let i = 0; i < 300; i++) { const o = { a: await wait(i), b: { c: await wait([i]), d: 1 }, e: await wait({ i }) }; n += o.a + o.b.c[0] + o.e.i; try { n += { a: await wait(1), b: await Promise.reject({ i }), c: 3 }.a; } catch (e) { n += e.i; } }
  say("await", n);
  const fs = await import("node:fs"), os = await import("node:os"); say("modules", [typeof { ...fs }.readFileSync, typeof { a: os.cpus, b: fs }.b.statSync]);
  await new Promise(d => setTimeout(d, 5)); Bun.gc(true); await new Promise(d => setTimeout(d, 5)); say("weak", [refs.filter(x => x.deref()).length < 4, told.length >= 199, new Set(told).size === told.length]);
  const o = {}; for (let i = 0; i < 20000; i++) { const x = { a: i, b: "t" + i, c: [i, i], d: { e: i } }; o[i % 50] = x; if (i % 7 === 0) Object.defineProperty(x, "a", { get: () => x, configurable: true }); }
  say("held", Object.keys(o).length); console.error("peak MB", (process.resourceUsage().maxRSS / 1024).toFixed(0)); console.log("the last line");
})();
