/** What a program pays that keeps writing to something a remembered answer rests on (0256): nanoseconds for one round, best of seven. Run it on the program before, on the one with the patch and on the stock `bun`. */
const is = { f(value, type) { if (!value || typeof value !== "object") return false; if (value instanceof type) return true; if (!Object.prototype.hasOwnProperty.call(type, "kind")) return null; let c = Object.getPrototypeOf(value).constructor; while (c) { if ("kind" in c && c.kind === type.kind) return true; c = Object.getPrototypeOf(c); } return false; } };
class A { static kind = "A"; static made = 0; } class B extends A { static kind = "B"; } class C extends B { static kind = "C"; } class D { static kind = "D"; } class Quiet { static made = 0; }
const c = new C(), d = new D(), values = [c, d, new B(), new A(), c, d, new C(), new D()], types = [A, B, C, D]; let sink = 0; globalThis.counted = 0;
const rows = {
  "32 questions, nothing written": () => { for (const v of values) for (const t of types) sink += is.f(v, t) === true; },
  "32 questions, one write to a class that is asked": () => { A.made++; for (const v of values) for (const t of types) sink += is.f(v, t) === true; },
  "32 questions, a write before each": () => { for (const v of values) for (const t of types) { A.made++; sink += is.f(v, t) === true; } },
  "32 questions, one write to a global name": () => { globalThis.counted++; for (const v of values) for (const t of types) sink += is.f(v, t) === true; },
  "32 questions, Error.stackTraceLimit set and put back": () => { const l = Error.stackTraceLimit; Error.stackTraceLimit = 0; Error.stackTraceLimit = l; for (const v of values) for (const t of types) sink += is.f(v, t) === true; },
  "32 writes to a class that is asked": () => { for (let i = 0; i < 32; i++) A.made++; }, "32 writes to a class that nobody asks": () => { for (let i = 0; i < 32; i++) Quiet.made++; }, "32 writes to a global name": () => { for (let i = 0; i < 32; i++) globalThis.counted++; },
};
const nameOf = { f(e) { let p = e, n = 0; while (p) { n++; p = Object.getPrototypeOf(p); } p = e; while (p) { n++; p = Object.getPrototypeOf(p); } return e instanceof Error ? n : e instanceof Map; } }; for (let i = 0; i < 3000; i++) { nameOf.f(c); nameOf.f(new Map()); }
for (const k in rows) { const f = rows[k]; for (let i = 0; i < 3000; i++) f(); let best = Infinity; for (let r = 0; r < 7; r++) { const t = performance.now(); for (let i = 0; i < 6000; i++) f(); best = Math.min(best, (performance.now() - t) / 6000 * 1e6); } console.log(best.toFixed(0).padStart(7) + "  " + k); }
console.log("cost done " + (sink > 0));
