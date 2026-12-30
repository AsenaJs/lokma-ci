/** Does the target of a `WeakRef` live until the job is over, as the language says? Each line says what was read, so that a check that cannot fail is seen. */
const say = (k, v) => console.log(k.padEnd(58), v);
let died = 0; for (let i = 0; i < 100; i++) { const r = new WeakRef({ a: 1 }); if (r.deref() === undefined) died++; } say("target never held, lost in the same statement list", died);
died = 0; for (let i = 0; i < 100; i++) { let o = { a: 1 }; const r = new WeakRef(o); o = null; if (r.deref() === undefined) died++; } say("held, let go, read", died);
died = 0; for (let i = 0; i < 100; i++) { let o = { a: 1 }; const r = new WeakRef(o); o = null; const first = r.deref()?.a; if (first !== 1 || r.deref() === undefined) died++; } say("let go, read twice", died);
const make = () => new WeakRef({ a: 1 }); died = 0; for (let i = 0; i < 100; i++) if (make().deref() === undefined) died++; say("made in a function, read by the caller", died);
died = 0; const list = []; for (let i = 0; i < 100; i++) { const o = { a: 1 }; o.o = o; list.push(new WeakRef(o)); } (globalThis.Bun ? Bun.gc : gc)(true); for (const r of list) if (r.deref() === undefined) died++; say("rings, a collection in the same job", died);
const s = new Map([["k", new WeakRef([1, 2, 3])]]); let text; try { text = s.get("k").deref().length; } catch (e) { text = String(e); } say("a cache of WeakRefs, read back at once", text);
died = 0; const later = Array.from({ length: 100 }, () => new WeakRef({ a: 1 })); await new Promise(r => setTimeout(r, 20)); (globalThis.Bun ? Bun.gc : gc)(true); await new Promise(r => setTimeout(r, 20)); (globalThis.Bun ? Bun.gc : gc)(true); for (const r of later) if (r.deref() === undefined) died++; say("CONTROL, jobs later and collected: must be lost", died);
console.log("the last line");
