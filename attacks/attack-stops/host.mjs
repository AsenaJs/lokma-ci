/** Whether something that is stopped by a timeout leaves the thread in a state in which a later `await` waits for ever. Each round stops a script in another place that
 *  can hold a job, then many kinds of waiting have to end in the main script. What never ends in a job is only tried in a context with a queue of its own. Prints one line for each round that does not end. host.mjs [first] [count] */
import vm from "node:vm";
const [first = 0, count = 300] = process.argv.slice(2).map(Number); let state = 0, bad = 0, stops = 0, ran = 0;
const next = () => { state = (state + 0x6d2b79f5) | 0; let t = Math.imul(state ^ (state >>> 15), 1 | state); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const below = n => Math.floor(next() * n), one = l => l[below(l.length)];
const spin = ["for (;;);", "for (;;) (() => 1)();", "for (;;) f(1);", "while (true) [1, 2].map(x => x);", "for (;;) try { null.x; } catch {}", "for (;;) { try { for (;;); } finally { for (;;); } }"];
const wrap = {
  plain: s => s,
  "behind jobs": s => `for (let i = 0; i < 9; i++) Promise.resolve(i).then(f); ${s}`,
  "in an async function": s => `(async () => { ${s} })();`,
  "behind an await": s => `(async () => { await 0; ${s} })();`,
  "behind three awaits": s => `(async () => { await 0; await f(1); await Promise.resolve(2); ${s} })(); (async () => { for (let i = 0; i < 9; i++) await i; })();`,
  "in then": s => `Promise.resolve(1).then(() => { ${s} }).then(f);`,
  "in a getter named then": s => `Promise.resolve({ get then() { ${s} } });  (async () => { await { get then() { ${s} } }; })();`,
  "in a function named then": s => `(async () => { await { then(yes) { ${s} yes(1); } }; })();`,
  "in an executor": s => `new Promise((yes, no) => { yes(1); ${s} });`,
  "in race": s => `Promise.race({ *[Symbol.iterator]() { yield 1; ${s} } });`,
  "in a generator": s => `const g = (function* () { try { yield 1; ${s} } finally { ${s} } })(); g.next(); g.next();`,
  "in an async generator": s => `(async () => { for await (const x of (async function* () { yield 1; ${s} })()) f(x); })();`,
  "with a waiting main": s => `(async () => { await wait; f(1); })(); ${s}`,
};
const inJobs = new Set(["behind an await", "behind three awaits", "in then", "in a getter named then", "in a function named then", "in an async generator"]);
const after = [async () => { await 0; }, async () => { await Promise.race([Promise.resolve(1).then(v => v), new Promise(r => setTimeout(r, 1)).then(() => 2)]); }, async () => { for (let i = 0; i < 5; i++) await (async () => i)(); }, async () => { await { then(yes) { yes(1); } }; }, async () => { for await (const x of (async function* () { yield 1; yield 2; })()) await x; },
  async () => { try { await Promise.reject(new Error("no")); } catch {} }, async () => { const { promise, resolve } = Promise.withResolvers(); queueMicrotask(resolve); await promise; }, async () => { await Promise.all([1, Promise.resolve(2), (async () => { await 0; return 3; })()]); }];
for (let round = first; round < first + count; round++) {
  state = round * 7919 + 11; for (let i = 0; i < 4; i++) next();
  const name = process.env.ONLY || one(Object.keys(wrap)), text = wrap[name](one(spin)), own = process.env.OWN ? process.env.OWN === "1" : below(2) === 0, how = own ? { microtaskMode: "afterEvaluate" } : {}; let release; const wait = new Promise(r => { release = r; });
  const context = vm.createContext({ f: x => x, wait }, how), waiting = Array.from({ length: below(3) }, () => one(after)()); let said = "ended";
  if (!own && inJobs.has(name)) continue;
  try { vm.runInContext(text, context, { timeout: 1 + below(2) }); } catch (e) { said = e.code ?? e.name; stops += said === "ERR_SCRIPT_EXECUTION_TIMEOUT"; }
  release(); const all = Promise.all([...waiting, ...Array.from({ length: 1 + below(4) }, () => one(after)())]).then(() => "ends");
  const end = await Promise.race([all, new Promise(r => { const t = setTimeout(r, 300, "WAITS"); all.then(() => clearTimeout(t)); })]);
  if (end !== "ends") { bad++; console.log(round, "WAITS FOR EVER", name, own, said, text); } ran++;
}
console.log(`rounds ${ran}, stopped ${stops}, waited for ever ${bad}`); process.exit(bad ? 1 : 0);
