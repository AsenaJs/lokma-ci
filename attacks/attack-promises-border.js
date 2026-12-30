import util from "node:util";
import { tmpdir } from "node:os";
import v8 from "node:v8";
import { heapStats, estimateShallowMemoryUsageOf } from "bun:jsc";
import { AsyncLocalStorage } from "node:async_hooks";
import { EventEmitter, once, on } from "node:events";
import { pipeline } from "node:stream/promises";
import { Readable, Transform } from "node:stream";
const folder = tmpdir(); const log = []; const say = (...x) => log.push(x.join(" "));
const wait = ms => new Promise(done => setTimeout(done, ms));
const show = name => { console.log(name + ": " + log.join(" | ")); log.length = 0; };
process.on("unhandledRejection", e => say("unhandled", e?.message ?? e));
const quiet = async (name, run) => { try { await run(); } catch (e) { say("threw", e?.name, e?.message); } show(name); };
await quiet("looked at", async () => {
  const states = [new Promise(() => {}), Promise.resolve(1), Promise.reject("r"), (async () => { await 0; })(), Promise.withResolvers().promise];
  const waited = new Promise(() => {}); waited.then(() => {}); states.push(waited); states[2].catch(() => {});
  for (const p of states) say(util.inspect(p), Bun.inspect(p).replace(/\s+/g, " "), util.types.isPromise(p), Bun.peek(p) === p, String(Bun.peek.status(p)), Object.prototype.toString.call(p), JSON.stringify(p), Bun.deepEquals(p, p), Bun.deepEquals(p, states[0]));
  for (const p of states) { try { structuredClone(p); say("cloned"); } catch (e) { say(e.name); } try { v8.serialize(p); say("serialized"); } catch (e) { say(e.name); } }
  for (const p of states) if (!(estimateShallowMemoryUsageOf(p) > 0)) say("no size");
  const many = Array.from({ length: 200 }, () => { const p = new Promise(() => {}); p.then(() => many); return p; });
  if (!(heapStats().objectTypeCounts.Promise >= 200)) say("not counted"); JSON.stringify(process.memoryUsage()); const followers = many.map(p => (async () => p)()); await 0; await 0; await 0; const shot = Bun.generateHeapSnapshot("v8"); if (followers.some(p => Bun.peek.status(p) !== "pending")) say("settled early"); Bun.generateHeapSnapshot("jsc"); say(typeof shot, many.length);
});
class Mine extends Promise {}
const kept = [];
const ways = {
  "/now": () => new Response("now"), "/async": async () => new Response("async"), "/await": async () => { await wait(1); return new Response("await"); },
  "/return": async () => Promise.resolve(new Response("return")), "/deep": () => (async () => (async () => Promise.resolve(new Response("deep")))())(), "/mine": () => new Mine(r => setTimeout(r, 1, new Response("mine"))),
  "/then": () => Promise.resolve(1).then(() => new Response("then")), "/follow": () => new Promise(r => r(wait(1).then(() => new Response("follow")))), "/throw": () => { throw new Error("t"); },
  "/reject": () => Promise.reject(new Error("r")), "/rejectderived": () => Promise.reject(new Error("rd")).then(() => 1), "/rejectreturn": async () => Promise.reject(new Error("rr")), "/rejectlate": async () => { await wait(1); throw new Error("rl"); },
  "/never": req => { kept.push(new WeakRef(req)); return new Promise(r => req.signal.addEventListener("abort", () => r(new Response("late")))); },
  "/hang": req => { kept.push(new WeakRef(req.signal)); return new Promise(() => {}); }, "/body": async req => new Response(await req.text()), "/json": async req => Response.json(await req.json()),
  "/stream": () => new Response(new ReadableStream({ async pull(c) { await 0; this.n = (this.n ?? 0) + 1; if (this.n > 3) return c.close(); c.enqueue("s" + this.n); await wait(0); }, cancel() { say("cancelled"); } })),
  "/endless": () => new Response(new ReadableStream({ async pull(c) { c.enqueue(new Uint8Array(1024)); await wait(1); }, async cancel() { await 0; say("cancel"); } })), "/gen": () => new Response((async function* () { yield "g1"; await 0; yield Promise.resolve("g2"); })()),
  "/undefined": async () => undefined, "/clone": async () => { const r = new Response("clone"); const c = r.clone(); return (await c.text()) && r; },
};
const server = Bun.serve({ port: 0, development: false, fetch(req) { return ways[new URL(req.url).pathname](req); }, error: async e => { await 0; return Promise.resolve(new Response("error " + e?.message, { status: 500 })); } });
const url = path => "http://127.0.0.1:" + server.port + path;
await quiet("serve", async () => {
  for (const path of Object.keys(ways)) if (!["/never", "/hang", "/endless", "/json", "/body"].includes(path)) for (let i = 0; i < 2; i++) { const r = await fetch(url(path)); say(path, r.status, path === "/undefined" ? "" : await r.text()); }
  say(await (await fetch(url("/body"), { method: "POST", body: "x".repeat(9) })).text(), await (await fetch(url("/json"), { method: "POST", body: "{\"a\":1}" })).text(), await fetch(url("/json"), { method: "POST", body: "{" }).then(r => r.status));
});
await quiet("aborted", async () => {
  let aborted = 0;
  for (let round = 0; round < 25; round++) {
    const list = ["/never", "/hang", "/await", "/endless", "/never"].map(async path => { const c = new AbortController(); setTimeout(() => { c.abort(); if (round % 3 === 0) Bun.gc(true); }, round % 4); try { const r = await fetch(url(path), { signal: c.signal }); await r.text(); } catch (e) { if (e.name === "AbortError") aborted++; } });
    await Promise.all(list); if (round % 5 === 0) Bun.gc(true);
  }
  await wait(20); Bun.gc(true); await wait(5); Bun.gc(true); log.length = 0; say(aborted >= 75, kept.length >= 60, server.pendingRequests);
  let alive = 0; for (const w of kept) if (w.deref()) alive++; say("alive", alive < 5 ? "few" : alive);
});
await quiet("responses that nobody keeps", async () => {
  for (let i = 0; i < 60; i++) { let r = await fetch(url("/stream")); if (i % 3 === 0) r.body; if (i % 3 === 1) r.body.getReader().read(); r = null; if (i % 6 === 0) Bun.gc(true); fetch(url("/endless")).then(r => { new WeakRef(r); }); if (i % 10 === 0) Bun.gc(true); }
  await wait(5); Bun.gc(true); log.length = 0; const texts = await Promise.all(Array.from({ length: 30 }, async (_, i) => { const r = await fetch(url("/body"), { method: "POST", body: "n" + i }); if (i % 4 === 0) Bun.gc(true); const c = r.clone(); return (await c.text()) + (await r.text()); })); say(texts.join(""));
});
await quiet("signals", async () => {
  let fired = 0; const c = new AbortController(); for (let i = 0; i < 300; i++) { AbortSignal.any([c.signal]).addEventListener("abort", () => fired++); if (i % 60 === 0) Bun.gc(true); } Bun.gc(true); c.abort(); say(fired);
  const t = AbortSignal.timeout(2); Bun.gc(true); await once(t, "abort"); say(t.reason.name); const w = []; (() => { for (let i = 0; i < 50; i++) { const a = new AbortController(); w.push(new WeakRef(a.signal)); a.signal.onabort = () => a; } })(); await wait(1); Bun.gc(true); await wait(1); Bun.gc(true); say(w.filter(x => x.deref()).length < 3);
  const target = {}; const refs = []; for (let i = 0; i < 500; i++) refs.push(new WeakRef(target)); const m = new WeakMap([[target, 1]]); say(refs.every(r => r.deref() === target), m.get(target)); const sym = Symbol("s"); new WeakRef(sym); new WeakMap([[sym, sym]]);
});
await quiet("other makers of promises", async () => {
  const e = new EventEmitter(); setTimeout(() => e.emit("x", 1), 1); say(await once(e, "x")); const it = on(e, "y"); e.emit("y", 1); e.emit("y", 2); say(JSON.stringify([await it.next(), await it.next(), await it.return()]));
  let out = ""; await pipeline(Readable.from([1, 2, 3].map(String)), new Transform({ transform(c, _, done) { Promise.resolve(c).then(c => done(null, c + ";")); } }), async function* (s) { for await (const c of s) yield c; }, async s => { for await (const c of s) out += c; }); say(out);
  say(await new HTMLRewriter().on("p", { async element(el) { await wait(1); el.setInnerContent("in"); } }).transform(new Response("<p>x</p>")).text()); say(await new HTMLRewriter().on("p", { async element() { await 0; throw new Error("rewriter"); } }).transform(new Response("<p>x</p>")).text().catch(e => e.message));
  await Bun.write(folder + "/attack.txt", "file"); say(await Bun.file(folder + "/attack.txt").text(), await Bun.file(folder + "/none.txt").text().catch(e => e.code)); await Bun.file(folder + "/attack.txt").delete(); const { readFile } = await import("node:fs/promises"); say(await readFile("/none").catch(e => e.code)); say(await import("data:text/javascript,await 0; export default 5").then(m => m.default, e => e.name)); say(await import("data:text/javascript,await Promise.reject(new Error('module'))").catch(e => e.message));
  const p = Bun.spawn(["true"]); say(await p.exited); const als = new AsyncLocalStorage(); await als.run(5, async () => { await fetch(url("/await")); say(als.getStore()); const r = await fetch(url("/body"), { method: "POST", body: new ReadableStream({ async pull(c) { c.enqueue("up" + als.getStore()); c.close(); } }) }); say(await r.text(), als.getStore()); }); say(als.getStore());
  const { port1, port2 } = new MessageChannel(); const got = once(port1, "message").catch(e => [e.message]); port2.postMessage({ p: 1 }); say(JSON.stringify((await got)[0]?.data ?? (await got)[0])); port1.close();
  const wss = Bun.serve({ port: 0, fetch: (r, s) => (s.upgrade(r) ? undefined : new Response("no")), websocket: { async message(ws, m) { await 0; ws.send("re " + m); return Promise.resolve(1); }, async open(ws) { await 0; ws.send("open"); } } }); const ws = new WebSocket("ws://127.0.0.1:" + wss.port); const seen = []; await new Promise(done => { ws.onmessage = e => { seen.push(e.data); if (seen.length === 1) ws.send("a"); else done(); }; }); say(seen.join()); ws.close(); await wss.stop(true);
});
server.stop(true); await wait(3); show("end"); process.exit(0);
