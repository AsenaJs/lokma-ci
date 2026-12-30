/** The stack across `await`: who waits for whom, at which place, after how many waits. Prints every stack without folders. */
import { AsyncLocalStorage } from "node:async_hooks";
const storage = new AsyncLocalStorage(), settled = Promise.resolve(), tick = () => new Promise(go => setTimeout(go, 0));
const show = (what, e) => console.log(what + "\n" + String(e.stack).split("\n").slice(1).map(l => l.trim().replace(/\(?(file:\/\/)?\/[^ ]*\//, "(")).filter(l => !l.includes("processTicks")).join("\n"));
const gate = Promise.withResolvers(), late = Promise.withResolvers();
async function deep(n) { if (n === 0) { await settled; throw new Error("deep"); } if (n % 2) await 1; return await deep(n - 1); }
const arrow = async n => { await tick(); await deep(n); };
class K { async method(n) { for (let i = 0; i < 3; i++) await i; return await arrow(n); } static async made() { const k = new K; return await k.method(1); } }
async function* gen() { yield 1; await settled; await deep(1); }
async function loops() { for await (const x of gen()) await x; }
async function tries() { try { await deep(2); } catch (e) { await tick(); show("caught inside", new Error("again")); throw e; } finally { await 1; } }
async function shared(p) { await p; show("shared", new Error("shared")); }
async function branches() { await Promise.all([deep(1), 2]); }
async function races() { await Promise.race([tick().then(() => deep(1))]); }
async function returned() { return deep(1); }
async function store() { return await storage.run("s", async () => { await tick(); show("store " + storage.getStore(), new Error("store")); }); }
async function waitsFor(p) { return await p; }
for (const [name, f] of Object.entries({ deep: () => deep(3), arrow: () => arrow(2), method: () => K.made(), loops, tries, branches, races, returned, store }))
  for (let i = 0; i < 40; i++) { const log = i === 0 || i === 39; const old = console.log; if (!log) console.log = () => {}; try { await f(); } catch (e) { show(name + " " + i, e); } console.log = old; }
shared(gate.promise); waitsFor(shared(gate.promise)); gate.resolve(); await tick();
const outer = (async () => { await waitsFor(waitsFor((async () => { await late.promise; show("late", new Error("late")); })())); })(); await tick(); Bun.gc(true); late.resolve(); await outer;
const rejected = (async () => { await waitsFor(Promise.reject(new Error("made outside"))); })(); await rejected.catch(e => show("rejected", e));
await (async () => { await tick(); show("top level", new Error("top")); })();
show("top level itself", new Error("top"));
