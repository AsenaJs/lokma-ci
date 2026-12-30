/**
 * What the language says is held weakly, and what it says is held strongly: 100 of each kind, six forced collections, then who is alive.
 * `node` needs --expose-gc. A line: the kind, how many of the watched are alive, how often a callback was called, what is wrong inside.
 */
const N = 100, gc = () => (globalThis.Bun ? Bun.gc(true) : globalThis.gc()), pause = ms => new Promise(r => setTimeout(r, ms)), keep = [], called = {}, watched = {}, wrong = {};
const watch = (k, o) => (watched[k] ??= []).push(new WeakRef(o)), bad = k => { wrong[k] = (wrong[k] ?? 0) + 1; }, registry = k => new FinalizationRegistry(() => { called[k] = (called[k] ?? 0) + 1; });
const each = (k, f) => { for (let i = 0; i < N; i++) f(k, i); };
const cases = {
  "ref: plain": () => { const seen = []; keep.push(seen); return k => { const o = {}; watch(k, o); }; },
  "ref: the target holds its own ref": () => k => { const o = {}; o.me = new WeakRef(o); watch(k, o); },
  "ref: symbol": () => k => { watch(k, Symbol("s")); },
  "ref: a target that nobody holds, read in the same job": () => k => { const r = new WeakRef({ a: 1 }); if (r.deref()?.a !== 1) bad(k); },
  "ref: read, let go, read again in the same job": () => k => { let o = { a: 1 }; const r = new WeakRef(o); o = null; for (let i = 0; i < 3; i++) if (r.deref()?.a !== 1) return bad(k); },
  "map: value reaches its key": () => { const m = new WeakMap(); keep.push(m); return k => { const o = {}; m.set(o, { o }); watch(k, o); }; },
  "map: value dies with its key": () => { const m = new WeakMap(); keep.push(m); return k => { const o = {}, v = {}; m.set(o, v); watch(k, v); }; },
  "map: two maps, each value reaches the other key": () => { const a = new WeakMap(), b = new WeakMap(); keep.push(a, b); return k => { const x = {}, y = {}; a.set(x, { y }); b.set(y, { x }); watch(k, x); }; },
  "map: reached only from its own value, key lives": () => { const key = {}; keep.push(key); return k => { const m = new WeakMap(); m.set(key, { m }); watch(k, m); }; },
  "map: reached only by a closure in its value, key lives": () => { const key = {}; keep.push(key); return k => { const m = new WeakMap(); m.set(key, () => m); watch(k, m); }; },
  "map: reached from its own key": () => k => { const m = new WeakMap(), key = { m }; m.set(key, { key }); watch(k, m); },
  "map: dead, key lives, value": () => { const key = {}; keep.push(key); return k => { const v = {}; new WeakMap([[key, v]]); watch(k, v); }; },
  "map: symbol as key, value plain": () => { const m = new WeakMap(); keep.push(m); return k => { const v = {}; m.set(Symbol("s"), v); watch(k, v); }; },
  "map: symbol as key, value reaches it": () => { const m = new WeakMap(); keep.push(m); return k => { const s = Symbol("s"), v = { s }; m.set(s, v); watch(k, v); }; },
  "set: member in a ring": () => { const m = new WeakSet(); keep.push(m); return k => { const o = {}; o.o = o; m.add(o); watch(k, o); }; },
  "set: member reaches the set": () => { const m = new WeakSet(); keep.push(m); return k => { const o = { m }; m.add(o); watch(k, o); }; },
  "registry: no token": () => { const r = registry("registry: no token"); keep.push(r); return k => { const o = {}; r.register(o, 1); watch(k, o); }; },
  "registry: in a ring": () => { const r = registry("registry: in a ring"); keep.push(r); return k => { const o = {}; o.o = o; r.register(o, 1); watch(k, o); }; },
  "registry: itself as token": () => { const r = registry("registry: itself as token"); keep.push(r); return k => { const o = {}; r.register(o, 1, o); watch(k, o); }; },
  "registry: token reaches the target": () => { const r = registry("registry: token reaches the target"); keep.push(r); return k => { const o = {}, t = { o }; r.register(o, 1, t); watch(k, o); }; },
  "registry: target lives, token dies": () => { const r = registry("registry: target lives, token dies"); keep.push(r); return k => { const o = {}, t = {}; keep.push(o); r.register(o, 1, t); watch(k, t); }; },
  "registry: symbol as target": () => { const r = registry("registry: symbol as target"); keep.push(r); return k => { const s = Symbol("s"); r.register(s, 1); watch(k, s); }; },
  "registry: symbol as token": () => { const r = registry("registry: symbol as token"); keep.push(r); return k => { const o = {}, s = Symbol("s"); r.register(o, 1, s); watch(k, o); }; },
  "registry: held value dies with the target": () => { const r = registry("registry: held value dies with the target"); keep.push(r); return k => { const o = {}, h = {}; r.register(o, h); watch(k, h); }; },
  "registry: held value reaches the target (stays)": () => { const r = registry("registry: held value reaches the target (stays)"); keep.push(r); return k => { const o = {}; r.register(o, { o }); watch(k, o); }; },
  "registry: reached only from its target": () => k => { const o = {}; o.r = registry(k); o.r.register(o, 1); watch(k, o); },
  "registry: unregistered": () => { const r = registry("registry: unregistered"); keep.push(r); return k => { const o = {}, t = {}; r.register(o, 1, t); if (!r.unregister(t) || r.unregister(t)) bad(k); watch(k, o); }; },
};
for (const k in cases) { each(k, cases[k]()); await null; }
/** The other way round: values that only a WeakMap holds, behind keys that live and are old, while many small collections go by. */
const values = new WeakMap(), keys = Array.from({ length: 2000 }, (_, i) => ({ i })), symbols = Array.from({ length: 500 }, (_, i) => Symbol(i)); keep.push(keys, values, symbols);
for (let i = 0; i < 3; i++) gc();
for (let round = 0; round < 20; round++) {
  for (const key of keys) { const v = { key, round, list: [key.i, { round }] }; v.me = v; values.set(key, v); }
  for (const s of symbols) { const v = { s, round }; v.me = v; values.set(s, v); }
  let waste = []; for (let i = 0; i < 40000; i++) waste.push({ i, a: [i] }); waste = null; if (round % 5 === 0) gc();
  for (const key of keys) { const v = values.get(key); if (v?.key !== key || v.round !== round || v.list[0] !== key.i || v.list[1].round !== round || v.me !== v) bad("map: values that only the map holds"); }
  for (const s of symbols) { const v = values.get(s); if (v?.s !== s || v.round !== round || v.me !== v) bad("map: values that only the map holds"); }
}
for (let i = 0; i < 6; i++) { gc(); await pause(50); }
for (const k of [...Object.keys(cases), "map: values that only the map holds"]) console.log(k.padEnd(56), "alive", String(watched[k]?.filter(r => r.deref() !== undefined).length ?? "-").padStart(3), " called", String(called[k] ?? 0).padStart(3), " wrong", wrong[k] ?? 0);
console.log("the last line"); globalThis.kept = keep; process.exit(0);
