/** Functions of all kinds and sizes that are made, called, forgotten and put out of the way while they run or wait, for a JIT that uses the memory of dead
 *  functions again: `script.js <first> <count>`. Every function knows what it has to answer, so a wrong one is seen without another engine too: the line of a
 *  program says `WRONG` then. Otherwise it is a number computed from all answers. `STEPS=n` is the length of a program. It loads no module, so the engine alone
 *  can run it, with a small region (`-DT2_CODE_SIZE=... -DT2_DATA_SIZE=...`). At most twelve functions and six waiting ones live at a time. */
const [first = 0, count = 40] = process.argv.slice(2).map(Number), STEPS = +(process.env.STEPS ?? 60);
let state = 0;
const next = () => { state = (state + 0x6d2b79f5) | 0; let t = Math.imul(state ^ (state >>> 15), 1 | state); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const below = n => Math.floor(next() * n), one = list => list[below(list.length)];

const LIVING = 12, WAITING = 6;
let living = [], waiting = [], hash = 0, wrong = [], made = 0, inside = 0, letGo = 0;
const note = v => { hash = (Math.imul(hash, 31) + (typeof v === "number" ? v : String(v).length)) | 0; };
const expect = (what, seen, right) => { note(seen); if (!Object.is(seen, right) && wrong.length < 3) wrong.push(`${what}: ${String(seen).slice(0, 60)} instead of ${right}`); };

/** Lines that add a known number to `t`, each with another kind of memory beside the code: a cache, a constant, a literal with the caches of its parts, a cache of a
 *  number, a jump back. `o` is `{ a: 1, b: { c: 2 }, l: [3, 4] }`. */
const pieces = [
  () => ["t += o.a;", 1], () => ["t += o.b.c;", 2], () => ["t += o.l[1];", 4], () => ["t += o.l.length;", 2],
  () => { const n = below(9) + 0.5; return [`t += ${n};`, n]; },
  () => { const n = 1e6 + below(1e6) + 0.25; return [`t += ${n} - ${n - 1};`, 1]; },
  () => { const k = `k${below(5)}`; return [`t += { ${k}: o.a, z: 5 }.${k};`, 1]; },
  () => { const s = "x".repeat(1 + below(7)); return [`t += "${s}".length;`, s.length]; },
  () => { const n = 1 + below(4); return [`for (let i = 0; i < ${n}; i++) t += o.a;`, n]; },
  () => ["t += o instanceof Object ? 1 : 0;", 1], () => ["try { o.none.x; } catch { t += 3; }", 3], () => ["try { t += o.a; } finally { t += 1; }", 2],
  () => ["o.w = t; t = o.w + 1;", 1], () => ["t += [o.a, 2].length;", 2], () => ["t += twice(o.a);", 2], () => ["t += (() => o.b.c)();", 2],
];
const body = size => { let sum = 0, lines = ""; for (let i = 0; i < size; i++) { const [line, n] = one(pieces)(); sum += n; lines += line + "\n"; } return [lines, sum]; };
globalThis.twice = n => n * 2;
/** While `armed` is false nobody is let go of: so a function can have machine code before the call in which that happens. */
let armed = true, warm = 0;
globalThis.forget = slot => { if (!armed) return; const entry = living[slot]; if (entry) { entry.f = undefined; living[slot] = undefined; letGo++; } churn(); };
const thing = () => ({ a: 1, b: { c: 2 }, l: [3, 4] });

/** The function lies only in `f` of its entry, so `forget` lets go of the last place that names it while it runs. */
const kinds = {
  plain: (code, slot) => [`return function (o) { let t = 0; ${code} return t; }`, h => h.f(thing())],
  leaves: (code, slot) => [`return function (o) { let t = 0; forget(${slot}); ${code} return t; }`, h => h.f(thing())],
  leavesLater: (code, slot) => [`return function (o) { let t = 0; ${code} forget(${slot}); t += o.b.c + 0.5 - 2.5; return t; }`, h => h.f(thing())],
  throws: (code, slot) => [`return function (o) { let t = 0; try { forget(${slot}); ${code} throw t; } catch (e) { churn(); return e; } finally { churn(); } }`, h => h.f(thing())],
  throwsOut: (code, slot) => [`return function (o) { let t = 0; forget(${slot}); ${code} throw t; }`, h => { try { h.f(thing()); } catch (e) { return e; } }],
  constructs: (code, slot) => [`return class { constructor(o) { let t = 0; forget(${slot}); ${code} this.t = t; } }`, h => new h.f(thing()).t],
  getter: (code, slot) => [`return { get x() { const o = this.o; let t = 0; delete this.x; forget(${slot}); ${code} return t; } }`, h => { h.f.o = thing(); return h.f.x; }],
  valueOf: (code, slot) => [`return { valueOf() { const o = this.o; let t = 0; delete this.valueOf; forget(${slot}); ${code} return t; } }`, h => { h.f.o = thing(); return h.f - 0; }],
  callback: (code, slot) => [`return function (o) { let t = 0; forget(${slot}); ${code} return t; }`, h => [thing()].map(h.f)[0]],
  bound: (code, slot) => [`return function (o) { let t = 0; forget(${slot}); ${code} return t; }.bind(null)`, h => h.f(thing())],
  proxied: (code, slot) => [`return new Proxy(function (o) { let t = 0; forget(${slot}); ${code} return t; }, {})`, h => h.f(thing())],
  sorts: (code, slot) => [`return function (o) { let t = 0; forget(${slot}); ${code} seen = t; return 0; }`, h => { const o = thing(); globalThis.seen = 0; [o, o].sort(h.f); return globalThis.seen; }],
  closure: (code, slot) => [`let kept = 1; return function (o) { let t = 0; const add = () => { t += kept - 1; }; forget(${slot}); add(); ${code} add(); return t; }`, h => h.f(thing())],
  again: (code, slot) => [`return function self(o, n = 2) { let t = 0; if (n) { if (n === 1) forget(${slot}); return self(o, n - 1); } ${code} return t; }`, h => h.f(thing())],
};
/** What only the engine alone has: a caller in C that holds nothing. Elsewhere the same call from the script. */
const lend = globalThis.borrowed ?? ((h, ...given) => (0, h.f)(...given)), lendNew = globalThis.borrowedNew ?? ((h, ...given) => new h.f(...given)), lendNext = globalThis.borrowedNext ?? (h => h.f.next());
Object.assign(kinds, {
  lent: (code, slot) => [`return function (o) { let t = 0; forget(${slot}); ${code} return t; }`, h => lend(h, thing())],
  lentAtOnce: (code, slot) => [`return function (o) { forget(${slot}); let t = 0; ${code} return t; }`, h => lend(h, thing())],
  lentThrows: (code, slot) => [`return function (o) { let t = 0; ${code} forget(${slot}); throw t; }`, h => { try { lend(h, thing()); } catch (e) { return e; } }],
  lentFails: (code, slot) => [`return function (o) { let t = 0; ${code} forget(${slot}); if (t !== undefined) o.none.x; return t; }`, h => { try { lend(h, thing()); } catch (e) { return e instanceof TypeError ? h.right : e; } }],
  lentCatches: (code, slot) => [`return function (o) { let t = 0; try { forget(${slot}); o.none.x; } catch { churn(); ${code} } finally { churn(); } return t; }`, h => lend(h, thing())],
  lentMore: (code, slot) => [`return function (o) { let t = 0; forget(${slot}); ${code} return t + arguments.length - 6; }`, h => lend(h, thing(), {}, [1], "x", thing(), 5)],
  lentMoreKept: (code, slot) => [`return function (o, p) { let t = 0; forget(${slot}); p = [p, o]; ${code} return t + p.length - 2; }`, h => lend(h, thing(), {}, [1], thing())],
  lentFewer: (code, slot) => [`return function (o, p, q, r) { let t = 0; forget(${slot}); ${code} return p === undefined && r === undefined ? t : "wrong"; }`, h => lend(h, thing())],
  lentClosure: (code, slot) => [`let kept = 1; return function (o) { let t = 0; const add = () => { t += kept - 1; }; forget(${slot}); add(); ${code} add(); return t; }`, h => lend(h, thing())],
  lentClosureThrows: (code, slot) => [`let kept = 1; return function (o) { let t = 0; const add = () => { t += kept - 1; }; forget(${slot}); ${code} add(); throw t; }`, h => { try { lend(h, thing(), {}, {}); } catch (e) { return e; } }],
  lentDeep: (code, slot) => [`return function (o) { let t = 0; const down = n => { if (n) down(n - 1); else forget(${slot}); }; down(5); ${code} return t; }`, h => lend(h, thing())],
  lentNew: (code, slot) => [`const C = class { constructor(o) { let t = 0; forget(${slot}); ${code} this.t = t; } }; delete C.prototype.constructor; return C;`, h => lendNew(h, thing()).t],
  lentNewThrows: (code, slot) => [`const C = class { constructor(o) { let t = 0; forget(${slot}); ${code} throw t; } }; delete C.prototype.constructor; return C;`, h => { try { lendNew(h, thing()); } catch (e) { return e; } }],
  lentNewLoop: (code, slot) => [`const C = class { constructor(o) { let t = 0, n = 0; for (let i = 0; i < 1000; i++) { n += o.a; if (i === 5) forget(${slot}); } churn(); ${code} this.t = t + n - 1000; } }; delete C.prototype.constructor; return C;`, h => lendNew(h, thing()).t],
  lentNewLoopLate: (code, slot) => [`const C = class { constructor(o) { let t = 0, n = 0; for (let i = 0; i < 1000; i++) { n += o.a; if (i === 900) forget(${slot}); } churn(); ${code} this.t = t + n - 1000; } }; delete C.prototype.constructor; return C;`, h => lendNew(h, thing()).t],
  lentLoop: (code, slot) => [`return function (o) { let t = 0, n = 0; for (let i = 0; i < 1000; i++) { n += o.a; if (i === 5 || i === 900) forget(${slot}); } ${code} return t + n - 1000; }`, h => lend(h, thing())],
  lentDerived: (code, slot) => [`const C = class extends Object { constructor(o) { super(); let t = 0; forget(${slot}); ${code} this.t = t; } }; delete C.prototype.constructor; return C;`, h => lendNew(h, thing()).t],
  lentNext: (code, slot) => [`return (function* (o) { let t = 0; forget(${slot}); ${code} yield t; })({ a: 1, b: { c: 2 }, l: [3, 4] });`, h => lendNext(h).value],
  lentLast: (code, slot) => [`return (function* (o) { let t = 0; try { forget(${slot}); ${code} return t; } finally { churn(); } })({ a: 1, b: { c: 2 }, l: [3, 4] });`, h => lendNext(h).value],
});
const waits = {
  generator: code => [`return function* (o) { let t = 0; yield; ${code} yield; t += o.a - 1; return t; }`, f => { const it = f(thing()); return () => { const { done, value } = it.next(); return done ? { value } : undefined; }; }],
  ended: code => [`return function* (o) { let t = 0; try { yield; yield; } finally { ${code} yield t; } }`, f => { const it = f(thing()); let n = 0; return () => { const { value } = ++n < 3 ? it.next() : it.return(); return n === 3 ? { value } : undefined; }; }],
  later: code => [`return async function (o) { let t = 0; await null; ${code} await null; t += o.a - 1; return t; }`, f => { let ended; f(thing()).then(value => { ended = { value }; }); return () => ended; }],
};

const compile = (shape, size, slot) => { const [code, right] = body(size), [text, call] = shape(code, slot); made++; return { f: new Function(text)(), call, right }; };
const size = () => (below(9) ? 1 + below(12) : 40 + below(80));
/** Others are translated over whatever has become free. */
globalThis.churn = () => {
  if (inside > 2) return;
  inside++;
  for (let i = 1 + below(3); i--;) { const { f, call, right } = compile(kinds.plain, 1 + below(14), 0); for (let k = 0; k < 2; k++) expect("in between", call({ f }), right); }
  inside--;
};
/** `forget` empties `f`, so from then on only the call itself holds the function. */
const call = slot => { const entry = living[slot]; if (!entry) return; const { call: way, right, name } = entry; if (name.startsWith("lent") && !/Next|Last/.test(name) && below(4)) { armed = false; for (let k = 0; k < 2; k++) expect(name, way(entry), right); armed = true; warm++; } expect(name, way(entry), right); };
const make = slot => { const name = one(Object.keys(kinds)); living[slot] = undefined; living[slot] = Object.assign(compile(kinds[name], size(), slot), { name }); };
const wait = () => { const name = one(Object.keys(waits)), { f, call: begin, right } = compile(waits[name], size(), 0); if (waiting.length === WAITING) waiting.shift(); waiting.push({ go: begin(f), right, name }); };
const go = () => { if (!waiting.length) return; const at = below(waiting.length), { go: step, right, name } = waiting[at], ended = step(); if (ended) { waiting.splice(at, 1); expect(name, ended.value, right); } };
/** Memory runs out in the middle of a translation. What it gives is another thing with each engine, so only what follows is looked at. */
const starve = () => { const slot = below(LIVING); if (!globalThis.withMemory) return; const name = "plain"; living[slot] = Object.assign(compile(kinds.plain, size(), slot), { name }); withMemory(1 + below(12) * below(4000), () => { call(slot); }); for (let i = 0; i < 2; i++) call(slot); };

for (let seed = first; seed < first + count; seed++) {
  state = seed * 7919 + 1; living = []; waiting = []; hash = 0; wrong = []; made = 0; inside = 0;
  for (let i = 0; i < STEPS; i++) {
    const slot = below(LIVING), what = below(20);
    if (what < 7) make(slot);
    else if (what < 14) call(slot);
    else if (what < 16) wait();
    else if (what < 18) go();
    else if (what === 18) living[slot] = undefined;
    else if (below(4)) await null;
    else Bun.gc(true);
  }
  for (let slot = 0; slot < LIVING; slot++) if (living[slot]?.name === "plain") call(slot);
  console.log(`${seed}: ${hash >>> 0}${wrong.length ? " WRONG " + wrong.join("; ") : ""}`);
}
for (let seed = first; seed < first + Math.min(count, 10); seed++) {
  state = seed * 7919 + 2; living = []; waiting = []; wrong = []; inside = 0;
  for (let i = 0; i < 12; i++) starve();
  console.log(`${seed}: little memory${wrong.length ? " WRONG " + wrong.join("; ") : ""}`);
}
console.log(`${letGo > 0 ? "functions were let go of while they ran" : "WRONG no function was let go of while it ran"}`);
console.log(warm > 0 ? "some had run before" : "WRONG none had run before");
console.log("the last line");
