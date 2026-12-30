const wait = ms => new Promise(done => setTimeout(done, ms));
const bodies = {
  serving: `const s = Bun.serve({ port: 0, fetch: r => new URL(r.url).pathname === "/x" ? new Promise(() => {}) : (async () => Promise.resolve(new Response("ok")))() }); const u = "http://127.0.0.1:" + s.port; globalThis.kept = []; (async () => { for (let i = 0; ; i++) { const c = new AbortController(); kept.push(fetch(u + "/x", { signal: c.signal }).catch(() => {})); if (i % 2) c.abort(); await (await fetch(u)).text(); if (i === 3) postMessage("ready"); if (i > 30) await new Promise(() => {}); } })();`,
  waiting: `globalThis.all = []; for (let i = 0; i < 2000; i++) { const p = new Promise(() => {}); p.then(() => all, () => p); (async () => { await p; return p })(); all.push(p, new Promise(r => r(p)), Promise.withResolvers()); } const loop = async () => { for (;;) { await Promise.resolve({}); await (async () => Promise.resolve(1))(); } }; postMessage("ready"); setTimeout(loop, 1);`,
  held: `const vm = require("node:vm"); globalThis.c = []; for (let i = 0; i < 4; i++) { const x = vm.createContext({}, { microtaskMode: "afterEvaluate" }); vm.runInContext("var w = Promise.withResolvers(); w.promise.then(() => {}); (async () => { await w.promise })()", x); x.w.resolve(1); c.push(x); } postMessage("ready"); Promise.reject(new Error("left")).catch(() => { for (;;) Promise.resolve().then(() => {}).catch(() => {}); });`.replace("for (;;) Promise", "for (let i = 0; i < 3000; i++) Promise"),
  weak: `globalThis.refs = []; const r = globalThis.r = new FinalizationRegistry(() => {}); for (let i = 0; i < 500; i++) { const c = new AbortController(); const s = AbortSignal.any([c.signal, AbortSignal.timeout(1000 + i)]); s.addEventListener("abort", () => s); refs.push(new WeakRef(s), i % 2 ? c : 0); r.register(s, s.reason); new Response("x").body; new Request("http://a/", { signal: s }); } postMessage("ready"); setInterval(() => Bun.gc(true), 1);`,
  rejecting: `process.on("unhandledRejection", () => {}); postMessage("ready"); (async () => { for (;;) { Promise.reject(1); (async () => Promise.reject(2))(); Promise.reject(3).then(() => {}); await new Promise(r => setImmediate(r)); } })();`,
};
let before = 0;
for (let round = 0; round < 5; round++) for (const [name, text] of Object.entries(bodies)) {
  const worker = new Worker(URL.createObjectURL(new Blob([text]))); let failed = "";
  const closed = new Promise(done => worker.addEventListener("close", () => done("closed")));
  worker.onerror = e => { failed = e.message; }; await Promise.race([new Promise(done => (worker.onmessage = done)), wait(3000).then(() => (failed ||= "no message"))]); await wait(round * 3);
  worker.terminate();
  const end = await Promise.race([closed, wait(1500).then(() => "NOT CLOSED")]); if (round === 4 || end !== "closed" || failed) console.log(name, end, failed);
  if (process.memoryUsage.rss() > 230e6) { console.log("TOO MUCH MEMORY", name); process.exit(1); }
}
process.exit(0);
