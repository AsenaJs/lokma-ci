/// Programs that are stopped while small functions go into their callers (LOKMA_INLINE=3): a worker that is ended from outside or ends itself inside the small function, a time limit of `node:vm`, a realm
/// that goes while its functions run, an endless recursion. Every line has to be that of the stock bun and of LOKMA_INLINE=0.
import { Worker } from "node:worker_threads";
import vm from "node:vm";
const say = (name, ...values) => console.log(`${name}: ${values.join(" | ")}`);
const makers = `
  const small = k => new Function("a", "b", "end", "if (end !== undefined) return end(a); let t = a + b * " + k + "; return t;");
  const caller = k => new Function("g", "x", "end", "let r = " + k + "; for (let i = 0; i < 9; i++) r = (g(x, i, i === 8 ? end : undefined) + r) | 0; return r;");
  const right = k => { const g = small(k), f = caller(k); for (let i = 0; i < 12; i++) if (f(g, i) !== k + 9 * i + 36 * k) return false; return true; };`;
const worker = (code, after) => new Promise(done => {
  const heard = [], w = new Worker(`const { parentPort, workerData } = require("node:worker_threads"); ${makers} ${code}`, { eval: true });
  w.on("message", m => { heard.push(m); if (after !== undefined) setTimeout(() => w.terminate(), after); });
  w.on("error", e => heard.push(`${e.name}: ${e.message}`));
  w.on("exit", code => done(`${heard.join(",")} ends with ${code}`));
});
const all = async (count, make) => { const seen = new Map(); for (let from = 0; from < count; from += 6) for (const s of await Promise.all(Array.from({ length: Math.min(6, count - from) }, (_, i) => make(from + i)))) seen.set(s, (seen.get(s) ?? 0) + 1); return [...seen].map(([s, n]) => `${n} times ${s}`).sort().join(" | "); };
say("ended from outside", await all(30, i => worker(`parentPort.postMessage("on"); for (let n = 0; ; n++) if (!right(n % 60)) parentPort.postMessage("WRONG");`, 3 + i * 5)));
say("ended from outside in one endless call", await all(12, i => worker(`parentPort.postMessage("on"); const g = small(3), f = new Function("g", "let r = 0; for (let i = 0; ; i++) r = (g(r, i) + 1) | 0;"); f(g);`, 2 + i * 4)));
say("ends itself inside", await all(24, i => worker(`for (let n = 0; n < ${i * 3}; n++) right(n); const g = small(2), f = caller(2); for (let n = 0; n < ${i}; n++) f(g, n); f(g, 1, () => process.exit(7)); parentPort.postMessage("WRONG");`)));
say("throws inside", await all(24, i => worker(`const g = small(2), f = caller(2); for (let n = 0; n < ${i}; n++) f(g, n); f(g, 1, a => { throw new RangeError("inside " + a); }); parentPort.postMessage("WRONG");`)));
{
  const seen = new Map(), note = s => seen.set(s, (seen.get(s) ?? 0) + 1);
  for (let round = 0; round < 40; round++) {
    const realm = vm.createContext({});
    vm.runInContext(makers + `globalThis.right = right; globalThis.count = 0; globalThis.go = new Function("g", "for (;;) { count = g(count, 1) | 0; }"); globalThis.g = small(1);`, realm);
    for (let i = 0; i < round % 8; i++) vm.runInContext("right(5)", realm);
    try { vm.runInContext("go(g)", realm, { timeout: 2 + (round % 9) * 3 }); note("WRONG: it ended"); } catch (e) { note(`${e.code} ${e instanceof Error}`); }
    note(`afterwards ${vm.runInContext("count > 0 && right(4) && right(9)", realm)}`);
  }
  say("a time limit", [...seen].map(([s, n]) => `${n} times ${s}`).sort().join(" | "));
}
{
  let wrong = 0, own = 0, foreign = 0;
  const here = new Function("a", "b", "end", "if (b === 7) null.x; return a + b;"), apply = new Function("g", "x", "let r = 0; for (let i = 0; i < 6; i++) r += g(x, i); return r;");
  for (let round = 0; round < 150; round++) {
    let realm = vm.createContext({});
    const there = vm.runInContext(`(new Function("a", "b", "end", "if (b === 7) null.x; return a + b;"))`, realm), use = vm.runInContext(`(new Function("g", "x", "let r = 0; for (let i = 0; i < 6; i++) r += g(x, i); return r;"))`, realm), at7 = vm.runInContext(`(new Function("g", "return g(1, 7);"))`, realm), type = vm.runInContext("TypeError", realm), self = vm.runInContext(`(new Function("g", "return g();"))`, realm), whose = vm.runInContext(`(function () { return this; })`, realm), global = vm.runInContext("this", realm);
    const mine = function () { return this; };
    for (let i = 0; i < 8; i++) { if (use(here, i) !== 6 * i + 15 || apply(there, i) !== 6 * i + 15 || use(there, i) !== 6 * i + 15) wrong++; if (self(mine) !== undefined || self(whose) !== global) wrong++; }
    realm = null;
    if (round % 30 === 0) globalThis.gc?.() ?? globalThis.Bun?.gc(true);
    for (const [g, T] of [[here, TypeError], [there, type]]) for (let i = 0; i < 6; i++) try { at7(g); wrong++; } catch (e) { if (e instanceof T) g === here ? own++ : foreign++; else wrong++; }
    if (apply(there, 2) !== 27) wrong++;
  }
  say("functions of a realm that goes", `${wrong} wrong, ${own} own, ${foreign} foreign`);
}
{
  const a = new Function("b", "n", "return b(a2, n + 1) + 1;"), b = new Function("a", "n", "return n < 0 ? 0 : a(b2, n + 1) + 1;");
  globalThis.a2 = a; globalThis.b2 = b; const seen = new Set();
  for (let i = 0; i < 20; i++) try { a(b, 0); seen.add("WRONG"); } catch (e) { seen.add(e.name); }
  const down = new Function("g", "n", "return n === 0 ? 0 : g(n) + down2(g, n - 1);"), one = new Function("n", "let t = n; return t & 1;"); globalThis.down2 = down;
  let sum = 0; for (let i = 0; i < 40; i++) sum += down(one, 200 + i);
  say("an endless recursion", [...seen].join(), sum);
}
