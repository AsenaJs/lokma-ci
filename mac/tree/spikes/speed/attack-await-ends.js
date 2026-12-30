/** Ends with thousands of functions that wait: `script.js <kind>`: worker, exit, realms, vm, snapshot, thrown. Each prints what it saw and how much memory stays. */
import vm from "node:vm";
import v8 from "node:v8";
const say = (...x) => console.log(x.join(" ")); process.on("unhandledRejection", e => (rejected += 1)); let rejected = 0;
const wait = ms => new Promise(go => setTimeout(go, ms)), kind = process.argv[2];
const many = `const gate = Promise.withResolvers(), kept = []; let on = 0;
const f = async (i, p) => { const own = { i }; own.self = own; try { await p; on++; await i; await gate.promise; } finally { on++; if (i % 5 === 0) await 1; } };
const g = async function* (i) { try { yield i; await gate.promise; yield* g(i - 1); } finally { on++; } };
for (let i = 0; i < 3000; i++) { f(i, gate.promise); f(i, i); f(i, Promise.reject(i)).catch(() => {}); f(i, new Promise(() => {})); kept.push(f(i, Promise.resolve(gate.promise))); const it = g(3); it.next(); it.next(); if (i % 2) kept.push(it); }`;
const kinds = {
  async worker() {
    for (let round = 0; round < 6; round++) {
      const w = new Worker(URL.createObjectURL(new Blob([`${many}; postMessage("on"); setTimeout(() => { gate.resolve(); if (${round % 2}) { const loop = async () => { for (;;) await 0 }; loop(); } }, ${round});`])));
      const closed = new Promise(go => w.addEventListener("close", go)); await new Promise(go => { w.onmessage = go; }); if (round > 2) await wait(round); w.terminate(); await closed;
    }
    console.log("six workers ended");
  },
  async exit() { new Function(many)(); process.on("exit", () => console.log("exit")); await wait(5); process.exit(0); },
  async realms() {
    for (let round = 0; round < 12; round++) {
      let c = vm.createContext({}, round % 2 ? { microtaskMode: "afterEvaluate" } : {}); vm.runInContext(many + "; if (" + round % 3 + ") gate.resolve(1); globalThis.count = () => on;", c); await wait(1);
      say(round, vm.runInContext("count() > 0", c)); c = null; if (round % 4 === 3) Bun.gc(true);
    }
  },
  async vm() {
    for (let round = 0; round < 6; round++) {
      try { vm.runInNewContext(many + "; gate.resolve(); (async () => { for (let i = 0; ; i++) await (i % 3 ? i : gate.promise); })();", {}, { timeout: 15, microtaskMode: "afterEvaluate" }); console.log("ran"); } catch (e) { console.log(e.code); }
      await wait(1);
    }
  },
  async snapshot() { new Function(many + "; globalThis.gate = gate;")(); const text = JSON.stringify(Bun.generateHeapSnapshot()).length; console.log(text > 1e5, v8.getHeapStatistics().used_heap_size > 1e6); gate.resolve(); await wait(5); Bun.gc(true); console.log("after"); },
  async thrown() {
    let n = 0; process.on("uncaughtException", () => n++); process.on("unhandledRejection", () => n++);
    const late = Promise.withResolvers(); const f = async i => { await late.promise; if (i % 3 === 0) throw i; if (i % 3 === 1) queueMicrotask(() => { throw i; }); await late.promise; throw i; };
    for (let i = 0; i < 90; i++) f(i); late.resolve(); await wait(20); console.log(n);
  },
};
await kinds[kind](); await wait(5); Bun.gc(true); const mb = process.memoryUsage.rss() >> 20; console.log(mb < 190 ? "memory is fine" : "memory " + mb);
