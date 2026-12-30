import vm from "node:vm";
import { AsyncLocalStorage } from "node:async_hooks";
const log = [];
const say = (...x) => log.push(x.join(" "));
const wait = ms => new Promise(done => setTimeout(done, ms));
const names = new WeakMap();
process.on("unhandledRejection", (e, p) => say("unhandled", e?.message ?? String(e), names.get(p) ?? "?"));
process.on("rejectionHandled", p => say("handled", names.get(p) ?? "?"));
const step = async (name, run) => {
  log.length = 0;
  try { await run(); } catch (e) { say("threw", e?.name, e?.message); }
  await wait(3);
  console.log(name + ": " + log.join(" | "));
};
const ticks = (name, n) => { let p = Promise.resolve(); for (let i = 0; i < n; i++) p = p.then(() => say(name + i)); return p; };

await step("return promise beside ticks", async () => {
  const t = ticks("t", 8);
  (async () => Promise.resolve(1))().then(v => say("ret", v));
  (async () => (async () => Promise.resolve(2))())().then(v => say("ret2", v));
  new Promise(r => r(Promise.resolve(3))).then(v => say("res", v));
  Promise.resolve().then(() => Promise.resolve(4)).then(v => say("then", v));
  await t;
});
await step("follow of rejected", async () => {
  const t = ticks("t", 8);
  (async () => Promise.reject(new Error("a")))().catch(e => say("caught", e.message));
  const lost = (async () => Promise.reject(new Error("b")))(); names.set(lost, "outer b");
  const inner = Promise.reject(new Error("c")); names.set(inner, "inner c");
  const outer = new Promise(r => setTimeout(() => r(inner), 2)); names.set(outer, "outer c");
  await t; await wait(6);
  outer.catch(() => say("late")); lost.catch(() => say("late b"));
});
await step("resolved with itself behind a follower", async () => {
  let r; const outer = new Promise(x => (r = x));
  const inner = Promise.resolve();
  const chained = inner.then(() => outer);
  names.set(chained, "chained");
  r(chained);
  await Promise.race([outer.catch(e => say("outer", e.name)), wait(5).then(() => say("never settles"))]);
  let r2; const self = new Promise(x => (r2 = x)); r2(self);
  await self.catch(e => say(e.name, e.message));
  let r3; const p3 = new Promise(x => (r3 = x)); const holder = Promise.withResolvers();
  r3(holder.promise); holder.resolve({ get then() { say("getter"); return undefined; } });
  await p3; say("p3 done");
});
await step("value gets a then between fulfil and follow", async () => {
  const value = {}; const inner = Promise.resolve(value);
  const outer = (async () => inner)();
  value.then = r => { say("late then"); r("from then"); };
  say(await outer);
  const v2 = {}; const inner2 = Promise.resolve(v2); const o2 = (async () => inner2)();
  Object.defineProperty(v2, "then", { get() { throw new Error("getter throws"); } });
  await o2.catch(e => say(e.message));
});
await step("changed between queue and job", async () => {
  const own = Object.getOwnPropertyDescriptor(Promise.prototype, "constructor");
  const species = Object.getOwnPropertyDescriptor(Promise, Symbol.species);
  const then = Promise.prototype.then;
  const a = (async () => Promise.resolve(1))();
  Object.defineProperty(Promise.prototype, "constructor", { configurable: true, get() { say("ctor"); return Promise; } });
  await a; await null;
  Object.defineProperty(Promise.prototype, "constructor", own);
  const b = new Promise(r => r(Promise.resolve(2)));
  Object.defineProperty(Promise, Symbol.species, { configurable: true, get() { say("species"); return class S extends Promise { constructor(f) { super(f); say("made S"); } }; } });
  say(await b);
  Object.defineProperty(Promise, Symbol.species, species);
  const c = new Promise(r => r(Promise.resolve(3)));
  Promise.prototype.then = function (...x) { say("patched"); return then.apply(this, x); };
  say(await c);
  const d = new Promise(r => r(Promise.resolve(4)));
  Promise.prototype.then = then;
  say(await d);
  const e = Promise.resolve(5); const f = new Promise(r => r(e)); e.constructor = { [Symbol.species]: function (run) { say("odd species"); run(() => {}, () => {}); } };
  say(await f);
  const g = Promise.resolve(6); const h = new Promise(r => r(g)); Object.setPrototypeOf(g, null); say(await h);
  const i = Promise.resolve(7); const j = new Promise(r => r(i)); Object.defineProperty(i, "constructor", { get() { throw new Error("ctor throws"); } });
  await j.then(v => say("j", v), e => say("j rejected", e.message));
  Object.defineProperty(Promise, Symbol.species, { configurable: true, value: undefined }); say(await new Promise(r => r(Promise.resolve(8)))); Promise.resolve(1).then(() => say("data species"));
  Object.defineProperty(Promise, Symbol.species, { configurable: true, get: Object.getOwnPropertyDescriptor(Array, Symbol.species).get }); say(await new Promise(r => r(Promise.resolve(9))));
  Object.defineProperty(Promise, Symbol.species, species);
});
await step("another realm", async () => {
  const c = vm.createContext({ say, Outer: Promise });
  const run = text => vm.runInContext(text, c);
  const theirs = run("Promise"), foreign = run("Promise.resolve(1)");
  say(await foreign, foreign.then(() => {}) instanceof theirs, Promise.resolve(foreign) === foreign);
  say(theirs.resolve(foreign) === foreign, theirs.resolve(Promise.resolve(1)) instanceof theirs);
  const moved = Promise.resolve(2); Object.setPrototypeOf(moved, theirs.prototype);
  say(Promise.resolve(moved) === moved, Promise.prototype.then.call(moved, () => {}) instanceof theirs, theirs.prototype.then.call(Promise.resolve(1), () => {}) instanceof theirs);
  const t = ticks("t", 8);
  (async () => foreign)().then(v => say("foreign", v)); run("(async p => p)")(Promise.resolve(3)).then(v => say("into", v)); run("(async () => Promise.resolve(4))()").then(v => say("theirs", v));
  const borrowed = Promise.resolve(5); borrowed.then = theirs.prototype.then; new Promise(r => r(borrowed)).then(v => say("borrowed", v));
  const saved = Object.getOwnPropertyDescriptor(Promise.prototype, "constructor"); Promise.prototype.constructor = theirs;
  say(Promise.resolve(1).then(() => {}) instanceof theirs, theirs.resolve(moved) === moved); Object.defineProperty(Promise.prototype, "constructor", saved);
  const theirSpecies = Object.getOwnPropertyDescriptor(theirs, Symbol.species), ourSpecies = Object.getOwnPropertyDescriptor(Promise, Symbol.species);
  Object.defineProperty(Promise, Symbol.species, theirSpecies); say(Promise.resolve(1).then(() => {}) instanceof Promise); Object.defineProperty(Promise, Symbol.species, ourSpecies);
  await t;
});
await step("async context", async () => {
  const als = new AsyncLocalStorage(); let settle; const pending = new Promise(r => (settle = r)); const inside = [];
  als.run("one", () => { pending.then(() => inside.push("then " + als.getStore())); (async () => { await pending; inside.push("await " + als.getStore()); return pending; })().then(() => inside.push("ret " + als.getStore())); });
  als.run("two", () => { pending.then(() => { inside.push("two " + als.getStore()); throw new Error("x"); }).catch(() => inside.push("catch " + als.getStore())); new Promise(r => r(pending)).then(() => inside.push("follow " + als.getStore())); process.nextTick(() => inside.push("tick " + als.getStore())); queueMicrotask(() => inside.push("micro " + als.getStore())); });
  als.run("three", () => settle({ then(r) { inside.push("thenable " + als.getStore()); r(1); } }));
  await pending; await wait(2); say(inside.join(","), String(als.getStore()));
  als.run("four", () => { const t = { then(r) { say("t " + als.getStore()); setTimeout(() => als.run("five", () => r(1)), 1); } }; (async () => { await t; say("after " + als.getStore()); })(); });
  await wait(4);
});
await step("rejected, handled later", async () => {
  const p = Promise.reject(new Error("one")); names.set(p, "p"); await wait(3); p.catch(() => say("caught")); await wait(2);
  const q = Promise.reject(new Error("two")).then(() => {}, null); names.set(q, "q"); const s = q.finally(() => say("fin")); names.set(s, "s"); await wait(3); s.catch(() => say("caught s")); await wait(2);
  const u = Promise.all([Promise.reject(new Error("all")), Promise.reject(new Error("all2"))]); names.set(u, "u"); await wait(3); await u.catch(e => say(e.message));
  const inTick = Promise.withResolvers(); names.set(inTick.promise, "tick"); inTick.reject(new Error("tick")); process.nextTick(() => inTick.promise.catch(() => say("in time")));
  const inMicro = Promise.reject(new Error("micro")); queueMicrotask(() => queueMicrotask(() => inMicro.catch(() => say("in time too"))));
});
await step("combinators and generators", async () => {
  const t = ticks("t", 12);
  class Sub extends Promise {} ;
  Promise.all([1, Promise.resolve(2), Sub.resolve(3), { then(r) { r(4); } }]).then(v => say("all", v)); Sub.all([Sub.resolve(1), Promise.resolve(2)]).then(v => say("suball", v));
  Promise.allSettled([(async () => { throw 1; })(), Promise.resolve(2)]).then(v => say("settled", JSON.stringify(v))); Promise.any([Promise.reject(1), Promise.reject(2)]).catch(e => say("any", e.errors)); Promise.race([]).then(() => say("never"));
  async function* g() { try { const got = yield Promise.resolve("a"); say("got", got); yield* [Promise.resolve("b"), "c"]; await null; return Promise.resolve("d"); } finally { say("closed"); await null; } }
  (async () => { const it = g(); for (const x of [1, 2, 3, 4, 5]) it.next(x).then(r => say(JSON.stringify(r))); it.return(Promise.resolve("z")).then(r => say("return", JSON.stringify(r))); })();
  (async () => { for await (const x of g()) { say("fa", x); if (x === "b") break; } say("after"); })();
  (async () => { try { for await (const x of [Promise.resolve(1), Promise.reject(new Error("in list"))]) say("list", x); } catch (e) { say(e.message); } })();
  g().throw(new Error("thrown")).catch(e => say(e.message)); const r = g(); r.return(Promise.reject(new Error("return rejected"))).catch(e => say(e.message));
  await t; await wait(1);
});
await step("mixed queues", async () => {
  process.nextTick(() => { say("tick1"); Promise.resolve().then(() => say("p in tick")); process.nextTick(() => say("tick in tick")); queueMicrotask(() => say("m in tick")); });
  queueMicrotask(() => { say("m1"); process.nextTick(() => say("tick in m")); setImmediate(() => { say("imm"); Promise.resolve().then(() => say("p in imm")); process.nextTick(() => say("tick in imm")); }); });
  Promise.resolve().then(() => { say("p1"); queueMicrotask(() => say("m in p")); }); setTimeout(() => { say("timer"); queueMicrotask(() => say("m in timer")); process.nextTick(() => say("tick in timer")); });
  const port = new MessageChannel(); port.port1.onmessage = () => { say("message"); port.port1.close(); }; port.port2.postMessage(1); await wait(8);
});
await step("errors carry their frames", async () => {
  async function inner() { await null; throw new Error("deep"); } async function middle() { return inner(); } async function outer() { await middle(); }
  try { await outer(); } catch (e) { say(e.stack.split("\n").slice(1).map(l => l.trim().replace(/\(.*[\\/]/, "(")).join(";")); }
});
