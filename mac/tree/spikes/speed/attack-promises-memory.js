const gc = () => Bun.gc(true);
const wait = ms => new Promise(done => setTimeout(done, ms));
const rss = () => { if (process.memoryUsage.rss() > 240e6) { console.log("TOO MUCH MEMORY"); process.exit(1); } return process.memoryUsage.rss(); };
const log = [];
const say = (...x) => log.push(x.join(" "));
const show = name => { console.log(name + ": " + log.join(" | ")); log.length = 0; };
let gone = 0;
const registry = new FinalizationRegistry(() => gone++);
const count = async (name, n, make) => {
  gone = 0;
  for (let i = 0; i < n; i++) { make(i); if (i % 50 === 0) gc(); }
  for (let i = 0; i < 6; i++) { gc(); await wait(1); }
  console.log(name, gone >= n - 2 ? "all die" : "LEFT " + (n - gone));
};
const watch = o => (registry.register(o, 1), o);
await count("pending, in a cycle through its reactions", 200, () => { const p = watch(new Promise(() => {})); p.then(() => p, () => p); p.then(function () { return p; }).finally(() => p); });
await count("resolving functions in a cycle", 200, () => { const w = Promise.withResolvers(); watch(w.promise); w.resolve.self = w; w.promise.then(w.resolve, w.reject); w.reject.other = w.promise; });
await count("async function waits for itself", 200, () => { const box = watch({}); box.p = (async () => { await new Promise(go => (box.go = go)); return box; })(); });
await count("two follow each other", 200, () => { let a, b; const p = watch(new Promise(r => (a = r))), q = new Promise(r => (b = r)); a(q); b(p); p.x = undefined; });
await count("follows a pending promise", 200, () => { const box = watch({}); box.inner = new Promise(r => (box.r = r)); box.outer = (async () => box.inner)(); box.outer.then(() => box); });
await count("holds its result", 200, () => { const box = watch({}); box.p = Promise.resolve(box); box.q = Promise.reject(box); box.q.catch(() => {}); box.r = box.p.then(b => b); });
await count("many reactions", 60, () => { const p = watch(new Promise(() => {})); for (let i = 0; i < 100; i++) p.then(() => p); });
await count("thenable in its job", 100, () => { const t = watch({ then(r) { this.r = r; } }); t.p = Promise.resolve(t); });
await count("async generators", 100, () => { const box = watch({}); async function* g() { try { yield box; await new Promise(() => {}); } finally { box.done = 1; } } box.it = g(); box.a = box.it.next(); box.b = box.it.next(); box.c = box.it.return(box); });

for (let round = 0; round < 30; round++) {
  const all = []; let settle = [];
  for (let i = 0; i < 40; i++) { const p = new Promise((r, j) => settle.push(i % 3 ? r : j)); const q = p.then(v => { if (i % 7 === 0) gc(); return Promise.resolve([v, i]); }, e => { if (i % 5 === 0) gc(); throw { e, i }; }); all.push(q.finally(() => { if (i % 11 === 0) gc(); })); (async () => { try { const v = await p; gc(); all.push(v); } catch (e) { gc(); } })(); }
  gc(); settle.forEach((s, i) => { s({ i, round }); if (i % 9 === 0) gc(); }); settle = null; gc();
  const r = await Promise.allSettled(all); const text = JSON.stringify(r).length; if (round % 10 === 0) say(round, text, r.length);
}
show("collections between the steps");

{ const { promise, resolve } = Promise.withResolvers(); let sum = 0, order = true, last = -1; for (let i = 0; i < 100000; i++) promise.then(v => { sum += v; order &&= i === ++last; }); resolve(2); await promise; await null; say(sum, order); }
{ const { promise, reject } = Promise.withResolvers(); let sum = 0; for (let i = 0; i < 50000; i++) promise.then(() => i, () => { sum++; }); reject(2); await promise.catch(() => {}); say(sum); gc(); }
{ let p = Promise.resolve(0); for (let i = 0; i < 100000; i++) p = p.then(x => x + 1); say(await p); }
{ let first; let p = new Promise(r => (first = r)); for (let i = 0; i < 100000; i++) p = p.then(); first("through"); say(await p); }
{ let p = Promise.resolve("deep"); for (let i = 0; i < 20000; i++) { const q = p; p = (async () => q)(); } say(await p); }
{ let end; let p = new Promise(r => (end = r)); for (let i = 0; i < 50000; i++) { const q = p; p = new Promise(r => r(q)); } p.catch(() => {}); await wait(5); p = null; end = null; gc(); say("long chain died"); }
{ let p = new Promise(() => {}); for (let i = 0; i < 100000; i++) p = p.then(() => {}); p = null; gc(); say("long tail died"); }
rss(); show("many");

const some = async i => i; const nested = async i => some(i);
const heap = async (name, run) => { for (let i = 0; i < 20000; i++) await run(i); gc(); gc(); await wait(2); gc(); const before = rss(); for (let i = 0; i < 200000; i++) await run(i); gc(); await wait(2); gc(); const grown = (rss() - before) / 1048576; console.log(name, grown < 8 ? "no growth" : "GROWS " + grown.toFixed(1) + " MB"); };
await heap("await promise", i => Promise.resolve(i)); await heap("await async", some); await heap("return promise", nested);
await heap("rejected", async i => { try { await Promise.reject(i); } catch {} }); await heap("derived", i => Promise.resolve(i).then(x => x).finally(() => {}));
await heap("species", i => new (class S extends Promise {})(r => r(i)));
