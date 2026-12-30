import { drainMicrotasks } from "bun:jsc";
import { AsyncLocalStorage } from "node:async_hooks";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
const log = []; const say = (...x) => log.push(x.join(" ")); globalThis.say = say;
const wait = ms => new Promise(done => setTimeout(done, ms)); const show = name => { console.log(name + ": " + log.join(" | ")); log.length = 0; };
const quiet = async (name, run) => { try { await run(); } catch (e) { say("threw", e?.name, e?.message); } show(name); };
process.on("unhandledRejection", e => say("host unhandled", e?.message ?? e)); process.on("uncaughtException", e => say("host uncaught", e?.message ?? e));
const folder = mkdtempSync(tmpdir() + "/attack-"); process.on("exit", () => rmSync(folder, { recursive: true }));
writeFileSync(folder + "/app.js", `
const here = () => Bun.ModuleGraph.current ? "graph" : "host";
export const gate = Promise.withResolvers();
export const start = async name => { say(name, here()); await gate.promise; say(name, "after", here()); return gate.promise; };
export const follow = async p => p; export const lose = () => { Promise.reject(new Error("lost")); (async () => Promise.reject(new Error("lost return")))(); Promise.reject(new Error("lost derived")).then(() => 1); queueMicrotask(() => { throw new Error("micro"); }); process.nextTick(() => { throw new Error("tick"); }); };
export const later = () => { setTimeout(async () => { say("timer", here()); await 0; say("timer 2", here()); throw new Error("late"); }, 1); };
export const chain = p => p.then(v => { say("chain", v, here()); return Promise.resolve(v); }).then(v => { say("chain 2", here()); throw new Error("chain"); });
export const pending = () => { const held = {}; const p = new Promise(() => {}); p.then(() => held); return p; };
export const values = async function* () { yield here(); yield Promise.resolve(here()); };`);
const Graph = Bun.ModuleGraph;
await quiet("graphs", async () => {
  const als = new AsyncLocalStorage(); const graph = new Graph({ onError(e, kind) { say("onError", kind, e?.message ?? e, Graph.current ? "in graph" : "in host"); } }); const app = await graph.import(folder + "/app.js");
  const other = new Graph({}); const app2 = await other.import(folder + "/app.js"); say(app.gate === app2.gate);
  const a = graph.run(() => app.start("a")), b = app.start("b"), c = als.run(1, () => other.run(() => app.start("c"))); app.gate.resolve("open"); say(await a, await b, await c);
  graph.run(() => app.lose()); await wait(3); app.lose(); await wait(3); other.run(() => app2.lose()); await wait(3); graph.run(() => app.later()); await wait(5);
  const w = Promise.withResolvers(); graph.run(() => { app.chain(w.promise); }); app.chain(w.promise).catch(e => say("host caught", e.message)); w.resolve(5); await wait(2);
  const f = graph.run(() => app.follow(w.promise)); say(await f); for await (const v of graph.run(() => app.values())) say(v);
  const cut = Promise.withResolvers(); const lost = graph.run(() => app.follow(cut.promise)); lost.then(v => say("after dispose", v)); graph.run(() => { queueMicrotask(() => say("left micro")); process.nextTick(() => say("left tick")); Promise.reject(new Error("left rejection")); }); graph.dispose(); cut.resolve(9); await wait(3); other.dispose();
});
await quiet("graphs die", async () => {
  let gone = 0; const r = new FinalizationRegistry(() => gone++);
  for (let i = 0; i < 12; i++) { await (async () => { const g = new Graph({ onError() {} }); r.register(g, 1); const app = await g.import(folder + "/app.js"); g.run(() => { app.pending(); app.start("x" + (i % 1)); }); app.gate.resolve(1); await 0; g.dispose(); })(); if (i % 3 === 0) Bun.gc(true); }
  for (let i = 0; i < 6; i++) { await wait(1); Bun.gc(true); } log.length = 0; say(gone >= 9 ? "most died" : "alive " + (12 - gone));
});
await quiet("drains in drains", async () => {
  Promise.resolve().then(() => { say("1"); Promise.resolve().then(() => say("2")); process.nextTick(() => say("tick")); Promise.reject(new Error("inner")); drainMicrotasks(); say("3"); throw new Error("outer"); }); Promise.resolve().then(() => say("4")); await wait(2);
  const als = new AsyncLocalStorage(); als.run("s", () => queueMicrotask(() => { say(als.getStore()); queueMicrotask(() => { say("in", als.getStore()); als.enterWith("other"); }); drainMicrotasks(); say("out", als.getStore()); })); await wait(2); say(String(als.getStore()));
  const derived = Promise.reject(new Error("d")).then(() => { }); const deeper = Promise.resolve().then(() => { drainMicrotasks(); throw new Error("dd"); }); await wait(2); await derived.catch(() => say("c")); await deeper.catch(() => say("cc")); (async () => { await 0; drainMicrotasks(); await 0; for (let i = 0; i < 5; i++) { queueMicrotask(() => { say("q" + i); drainMicrotasks(); }); } drainMicrotasks(); say("end"); })(); await wait(2);
});
await quiet("frames", async () => {
  const at = e => e.stack.split("\n").slice(1).map(l => l.trim().replace(/\(.*\/|file:.*\//, "(").replace(/:\d+:\d+/, "")).join(";");
  async function bottom() { await 0; throw new Error("b"); } async function returns() { return bottom(); } async function awaits() { return await returns(); } async function viaThen() { return returns().then(x => x); } async function viaAll() { await Promise.all([returns()]); } async function viaNew() { await new Promise((a, b) => returns().then(a, b)); } async function viaResolve() { await new Promise(r => r(returns())); } async function* gen() { yield awaits(); } async function viaGen() { for await (const x of gen()) x; } async function viaFinally() { try { await returns(); } finally { await 0; } } async function twice() { const p = returns(); p.catch(() => {}); await p; }
  for (const f of [returns, awaits, viaThen, viaAll, viaNew, viaResolve, viaGen, viaFinally, twice]) await f().catch(e => say(f.name, at(e)));
});
process.exit(0);
