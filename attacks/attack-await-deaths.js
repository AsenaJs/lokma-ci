/** When what an `await` gave dies: `script.js [weak]`. Every value is watched by a registry, with `weak` by a `WeakRef` too, which keeps it alive until the queue is empty. Something else dies in the middle of each step, so the order of the two reports says when the value died. Jobs are queued in front of it and behind it. Only two engines that count references can agree about it:
 *  compare two builds of Lokma, not Lokma with the stock Bun. The way `timer` waits for a real timer of 1 ms, which comes a tick later on a loaded computer, so it is left out; TIMER=1 takes it in, on a calm one. */
import { drainMicrotasks } from "bun:jsc";
const log = [], say = (...x) => log.push(x.join(" "));
const registry = new FinalizationRegistry(name => say("dead", name));
const born = name => { const o = { name, large: [1, 2, 3] }; registry.register(o, name); if (weak) refs[name] = new WeakRef(o); return o; };
const weak = process.argv[2] === "weak", refs = {}; let marks = 0;
const alive = name => { let o = { mark: 1 }; registry.register(o, "mark " + ++marks + " in " + name); o = null; return weak ? refs[name].deref() ? "alive" : "gone" : ""; };
const tick = () => new Promise(go => setTimeout(go, 0));
const ways = {
  value: name => born(name), settled: name => Promise.resolve(born(name)), async: async name => born(name), later: name => new Promise(go => queueMicrotask(() => go(born(name)))),
  chained: name => Promise.resolve(born(name)).then(x => x), thenable: name => ({ then(go) { go(born(name)); } }), all: name => Promise.all([born(name)]), rejected: name => Promise.reject(born(name)),
  timer: name => new Promise(go => setTimeout(() => go(born(name)), 1)), held: name => { const g = Promise.withResolvers(); held.push(g); g.resolve(born(name)); return g.promise; },
};
if (!process.env.TIMER) delete ways.timer;
const held = [];
const uses = {
  async dropped(name, make) { await make(name); say("after", name, alive(name)); queueMicrotask(() => say("job", name, alive(name))); await 0; say("next", name, alive(name)); },
  async variable(name, make) { let v = await make(name); say("has", name, alive(name)); v = null; say("nulled", name, alive(name)); await 0; say("next", name, alive(name)); },
  async argument(name, make) { say("in", name, (x => typeof x)(await make(name)), alive(name)); await undefined; say("next", name, alive(name)); },
  async loop(name, make) { for (let i = 0; i < 3; i++) { await make(name + i); say("turn", name + i, alive(name + i)); if (i) say("before", alive(name + (i - 1))); } },
  async drained(name, make) { await make(name); drainMicrotasks(); say("drained", name, alive(name)); await 0; },
  async caught(name, make) { try { await make(name); } catch (e) { say("caught", name, alive(name)); } say("after", name, alive(name)); await 0; say("next", name, alive(name)); },
  async returned(name, make) { return await make(name); },
  async ended(name, make) { await make(name); },
  async two(name, make) { const n = [await make(name + "a"), await make(name + "b")].length; say("two", n, alive(name + "a"), alive(name + "b")); },
  async forAwait(name, make) { for await (const v of [make(name)]) say("for", alive(name)); say("after", name, alive(name)); },
  async generator(name, make) { for await (const v of (async function* () { yield make(name); say("resumed", name, alive(name)); })()) say("for", alive(name)); say("after", name, alive(name)); },
  async closure(name, make) { const f = await make(name); const g = () => f; await 0; say("closure", name, alive(name), !!g()); },
};
process.on("unhandledRejection", () => say("unhandled"));
for (let round = 0; round < 70; round += 23)
  for (const [w, make] of Object.entries(ways))
    for (const [u, use] of Object.entries(uses)) {
      const name = `${w}/${u}/${round}/`;
      Promise.resolve().then(() => say("front"));
      const p = use(name, make); p.then(() => say("ended", name), () => say("failed", name));
      queueMicrotask(() => say("behind 1")); Promise.resolve().then(() => say("behind 2")).then(() => say("behind 3")).then(() => say("behind 4"));
      await tick(); say("|"); await tick(); await tick(); held.length = 0;
      if (round === 46) Bun.gc(true);
      await tick();
    }
if (process.env.SHOW) console.log(log.join("\n")); else { let at = 0; for (let i = 0; i < log.length; i += 100) console.log(at++, Bun.hash(log.slice(i, i + 100).join("\n")).toString(36)); }
console.log(log.length);
