/** Does a living symbol stay alive for those who hold it weakly? Each line: who holds the symbol, then for `WeakRef` whether it is still there, whether a registry has reported it, whether `unregister()` finds it by the symbol as token. `there, not reported, found` is right everywhere. */
const tick = () => new Promise(done => setTimeout(done, 0)), clean = async () => { for (let i = 0; i < 4; i++) { globalThis.Bun?.gc(true); await tick(); } };
const holders = {
  variable: s => () => s, "property value": s => { const o = { s }; return () => o.s; }, "property name": s => { const o = { [s]: 1 }; return () => Object.getOwnPropertySymbols(o)[0]; }, map: s => { const m = new Map([[1, s]]); return () => m.get(1); }, "key of a map": s => { const m = new Map([[s, 1]]); return () => [...m.keys()][0]; },
  "in a ring": s => { const a = { s }, b = { a }; a.b = b; return () => b.a.s; }, list: s => { const l = [s]; return () => l[0]; }, "private to a closure in a ring": s => { const f = () => s; f.self = f; return f; }, promise: s => { const p = Promise.resolve(s), o = { p }; return () => o.p; }, "held value": s => { const r = new FinalizationRegistry(() => {}), t = {}; r.register(t, s); return () => [r, t]; },
};
const uses = { "target only": (r, s) => { r.register(s, "dead"); }, "own token": (r, s) => { r.register(s, "dead", s); }, "token of another": (r, s, keep) => { const t = {}; keep.push(t); r.register(t, "other", s); r.register(s, "dead"); }, "WeakMap and WeakSet": (r, s, keep) => { const m = new WeakMap([[s, 1]]), w = new WeakSet([s]); keep.push(m, w); r.register(s, "dead"); }, "WeakRef only": () => {} };
for (const [how, use] of Object.entries(uses)) for (const [name, hold] of Object.entries(holders)) {
  const told = [], keep = [], registry = new FinalizationRegistry(n => told.push(n)); let ref, get; (() => { const s = Symbol("s " + name); get = hold(s); ref = new WeakRef(s); use(registry, s, keep); })();
  await clean(); const there = ref.deref() !== undefined; await tick(); await clean(); const again = ref.deref() !== undefined, held = await get(), found = typeof held === "symbol" && (how === "own token" || how === "token of another") ? registry.unregister(held) : true;
  const right = there && again && !told.length && found; console.log(`${right ? "right" : "WRONG"} | ${how} | ${name}: ${there ? "there" : "gone"}, ${again ? "there" : "gone"}, ${told.length ? "reported " + told : "not reported"}, ${found ? "found" : "not found"}`); globalThis.keepIt = [keep, get];
}
console.log("the last line");
