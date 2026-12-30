/** The first full collection of a program in its first second (number 15). `attack-first-full.mjs <kind> <seed>` is one program: it prints one line of JSON with what it noticed. `attack-first-full.mjs all <program>` starts every kind twice with and without it (WITHOUT_FIRST=1) and prints both beside each other. Kinds: server (requests in the first second, then quiet, then again), ticks (a loop of small work from the start: the slowest tick around the first second, work done in seconds 3 to 5), grows, rings (when somebody hears of rings forgotten at 0.2 s), alive (what is held only by timers, promises and WeakMaps lives), workers. */
import { Worker, isMainThread, parentPort } from "node:worker_threads";
const [kind = "all", argument] = process.argv.slice(2), sleep = ms => new Promise(done => setTimeout(done, ms)), now = () => performance.now();
const round = n => Math.round(n * 100) / 100;
const work = n => { const list = []; for (let i = 0; i < n; i++) list.push({ i, f: () => i, t: `x${i}` }); let s = 0; for (const o of list) s += o.f() + o.t.length; return s; };
const kinds = {
  async server() {
    const server = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: async q => Response.json({ ...await q.json(), s: work(50) }) });
    const ask = async n => { const t = now(), r = await fetch(server.url, { method: "POST", body: JSON.stringify({ n, list: Array.from({ length: 20 }, (_, i) => i) }) }); if ((await r.json()).n !== n) throw new Error("wrong"); return now() - t; };
    const early = [], quiet = [], late = [];
    while (now() < 1400) early.push(await ask(early.length));
    await sleep(3000); for (let i = 0; i < 5; i++) { quiet.push(await ask(i)); await sleep(50); }
    for (const end = now() + 1000; now() < end;) late.push(await ask(late.length));
    server.stop(true); late.sort((a, b) => a - b);
    return { slowestEarly: round(Math.max(...early.slice(20))), firstAfterQuiet: round(quiet[0]), askedLate: late.length, middleLate: round(late[late.length >> 1]), MB: round(process.memoryUsage().rss / 1048576) };
  },
  async ticks() {
    const kept = Array.from({ length: 20000 }, (_, i) => ({ i, next: { i } })); let slowest = 0, at = 0, done = 0;
    while (now() < 5000) { const t = now(); work(200); const took = now() - t; if (t > 300 && t < 2000 && took > slowest) { slowest = took; at = t; } if (t > 3000) done++; if (done % 16 === 0) await sleep(0); }
    return { slowest: round(slowest), at: Math.round(at), done, kept: kept.length };
  },
  async grows() { const kept = []; let slowest = 0; for (let t0 = now(); t0 < 4000; t0 = now()) { for (let i = 0; i < 300; i++) kept.push({ i, a: [i], f: () => i }); const t = now() - t0; if (t > slowest) slowest = t; await sleep(4); } return { kept: kept.length, slowest: round(slowest), sum: kept.reduce((s, o) => s + o.f() + o.a[0] - o.i * 2, 0), MB: round(process.memoryUsage().rss / 1048576) }; },
  async rings() {
    await sleep(200); const heard = [], registry = new FinalizationRegistry(n => heard.push([n, Math.round(now())])), weak = [];
    (() => { for (let n = 0; n < 50; n++) { const o = { n }; o.self = o; registry.register(o, n); weak.push(new WeakRef(o)); } })();
    const living = Array.from({ length: 50 }, (_, n) => { const o = { n }; o.self = o; registry.register(o, `living ${n}`); return o; });
    while (now() < 13000 && heard.length < 50) await sleep(20);
    return { heard: heard.length, first: heard[0]?.[1], last: heard.at(-1)?.[1], wrong: heard.filter(([n]) => typeof n === "string").length, living: living.filter(o => o.self === o).length, gone: weak.filter(w => !w.deref()).length };
  },
  async alive() {
    const out = [], keys = [], map = new WeakMap(); let answers = 0, wanted = 0;
    for (let n = 0; n < 200; n++) {
      const o = { n, deep: { n, f: () => o.deep.n } }; o.deep.up = o;
      wanted++; const how = n % 6;
      if (how === 0) setTimeout(() => { answers += o.deep.f() === n; }, 700 + n * 5);
      else if (how === 1) (async () => { await sleep(700 + n * 5); answers += o.deep.up.n === n; })();
      else if (how === 2) { const key = {}; map.set(key, o); keys.push([key, n]); }
      else if (how === 3) { const { promise, resolve } = Promise.withResolvers(); promise.then(v => { answers += v.deep.n === n; }); setTimeout(resolve, 800 + n * 4, o); }
      else if (how === 4) { const it = (function* () { yield 0; yield o.deep.f(); })(); it.next(); setTimeout(() => { answers += it.next().value === n; }, 900 + n * 3); }
      else { const bound = o.deep.f.bind(null); queueMicrotask(async () => { await sleep(1000 + n); answers += bound() === n; }); }
    }
    await sleep(3000); for (const [key, n] of keys) answers += map.get(key)?.deep.n === n; out.push(answers);
    return { answers, wanted };
  },
  async workers() {
    const said = await Promise.all(Array.from({ length: 6 }, (_, n) => new Promise((done, fail) => { const w = new Worker(new URL(import.meta.url), { argv: ["alive", String(n)] }); w.on("message", done); w.on("error", fail); })));
    return { workers: said.length, right: said.filter(s => s.answers === s.wanted).length };
  },
};
if (kind !== "all") {
  const said = await kinds[kind](Number(argument));
  if (isMainThread) { console.log(JSON.stringify(said)); process.exit(0); } else parentPort.postMessage(said);
} else {
  const one = async (name, env, flags) => { const child = Bun.spawn([argument, ...flags, new URL(import.meta.url).pathname, name, "1"], { env: { ...process.env, ...env }, stdout: "pipe", stderr: "pipe" }); const [out, err, code] = await Promise.all([child.stdout.text(), child.stderr.text(), child.exited]); return code ? `ended with ${code}: ${err.slice(-200)}` : out.trim(); };
  const rows = [["with it", {}], ["without", { WITHOUT_FIRST: "1" }]], jobs = [];
  for (const name of Object.keys(kinds)) for (const flags of name === "alive" || name === "rings" ? [[], ["--smol"]] : [[]]) for (const [how, env] of rows) for (let turn = 0; turn < 2; turn++) jobs.push(async () => `${name}${flags.join("")}, ${how}: ${await one(name, env, flags)}`);
  jobs.push(async () => `rings, no timer: ${await one("alive", { BUN_GC_TIMER_DISABLE: "1" }, [])}`);
  const lines = []; let next = 0; await Promise.all(Array.from({ length: 4 }, async () => { while (next < jobs.length) { const at = next++; lines[at] = await jobs[at](); } }));
  console.log(lines.join("\n"));
}
