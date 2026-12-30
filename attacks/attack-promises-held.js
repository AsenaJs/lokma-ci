import vm from "node:vm";
const log = []; const say = (...x) => log.push(x.join(" "));
const wait = ms => new Promise(done => setTimeout(done, ms));
const show = name => { console.log(name + ": " + log.join(" | ")); log.length = 0; };
process.on("unhandledRejection", e => say("unhandled", e?.message ?? e));
const early = Promise.withResolvers(), late = vm.createContext({ say });
vm.runInContext("var shared = Promise.withResolvers(); shared.promise.then(v => say('late then', v)); (async () => { say('late await', await shared.promise) })()", late);
early.promise.then(v => say("early", v));
const own = (extra = {}) => vm.createContext({ say, ...extra }, { microtaskMode: "afterEvaluate" });
{
  const c = own({ early });
  vm.runInContext("early.promise.then(v => say('theirs', v)); (async () => { say('their await', await early.promise) })(); (async () => early.promise)().then(v => say('their return', v)); Promise.resolve(1).then(v => say('own', v)); (async () => Promise.resolve(2))().then(v => say('own return', v))", c);
  say("ran"); late.shared.resolve("L"); early.resolve("E"); await wait(2); say("waited"); vm.runInContext("say('again')", c); await wait(2); show("host settles");
}
{
  const c = own(); vm.runInContext("var w = Promise.withResolvers(), x = Promise.withResolvers(); var out = (async () => w.promise)(); out.then(v => say('in out', v)); w.promise.then(v => say('in w', v), e => say('in w rejected', e))", c);
  c.out.then(v => say("out out", v)); (async () => c.w.promise)().then(v => say("host return", v)); new Promise(r => r(c.out)).then(v => say("host resolves out", v)); (async () => { say("host await", await c.w.promise); })();
  c.w.resolve(7); await wait(2); say("then run"); vm.runInContext("0", c); await wait(2); vm.runInContext("0", c); await wait(2); show("host settles theirs");
}
{
  const c = own(); vm.runInContext("var w = Promise.withResolvers(); (async () => { try { await w.promise } catch (e) { say('caught', e); return Promise.reject('again') } })().catch(e => say('c', e)); var lost = (async () => Promise.reject('lost'))()", c);
  c.w.reject("no"); await wait(2); vm.runInContext("1", c); await wait(2); vm.runInContext("1", c); await wait(2); show("rejections");
}
{
  const c = own({ P: Promise, then: Promise.prototype.then }); vm.runInContext("var p = P.resolve(1); p.then(() => say('host promise')); var q = Promise.resolve(2); q.then = then; new Promise(r => r(q)).then(v => say('borrowed', v)); then.call(P.resolve(3), v => say('host then', v)); new P(r => r(Promise.resolve(4))).then(v => say('host P', v)); P.prototype.then.call(new P(r => r(P.resolve(5))), v => say('host follow', v))", c);
  say("ran"); await wait(2); vm.runInContext("1", c); await wait(2); show("mixed realms");
}
{
  const c = own({ setTimeout, queueMicrotask, nextTick: process.nextTick.bind(process) }); vm.runInContext("queueMicrotask(() => { say('micro'); Promise.resolve().then(() => say('p in micro')) }); nextTick(() => { say('tick'); Promise.resolve().then(() => say('p in tick')) }); setTimeout(() => { say('timer'); Promise.resolve().then(() => say('p in timer')) }, 1); Promise.resolve().then(() => { say('p'); nextTick(() => say('tick in p')) })", c);
  say("ran"); await wait(4); vm.runInContext("1", c); await wait(2); show("queues of the host");
}
{
  const c = own({ gc: () => Bun.gc(true) }); vm.runInContext("var r = new FinalizationRegistry(n => say('gone', n)); (() => { let o = {}; r.register(o, 'o'); let h = () => {}; r.register(h, 'h'); const w = Promise.withResolvers(); w.promise.then(() => say('a'), h); w.promise.then(() => say('b')); h = null; w.resolve() })(); gc()", c);
  await wait(3); vm.runInContext("gc()", c); await wait(3); show("registry in a context that holds");
}
{
  const c = own(); vm.runInContext("var bound = say.bind(null, 'bound'), px = new Proxy(say, {}); var w = Promise.withResolvers(); w.promise.then(bound); w.promise.then(px); w.promise.then((() => say('their bound')).bind(1)); async function* g() { yield w.promise; yield 2 } (async () => { for await (const x of g()) say('fa', x) })()", c);
  c.w.resolve(1); await wait(2); say("run"); vm.runInContext("1", c); vm.runInContext("1", c); await wait(1); show("bound and proxies");
}
for (let i = 0; i < 30; i++) { let c = own(); vm.runInContext("var w = Promise.withResolvers(); w.promise.then(() => {}); (async () => { await w.promise; return w.promise })()", c); c.w.resolve(1); c = null; if (i % 5 === 0) Bun.gc(true); }
await wait(2); Bun.gc(true); say("alive"); show("contexts die with held jobs");
{
  const c = own({ nested: () => vm.runInContext("Promise.reject('nested').then(() => {}); Promise.resolve().then(() => say('inner'))", own()) });
  await Promise.resolve().then(() => { c.nested(); throw new Error("job"); }).then(() => {}).catch(e => say(e.message)); Promise.reject("host").then(() => { }, undefined); (async () => { await null; c.nested(); throw new Error("async"); })();
  await wait(3); show("a job in a job");
}
