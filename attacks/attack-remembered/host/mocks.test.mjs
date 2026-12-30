/** `mock.module` changes the variables of modules that others have imported already, `spyOn` a property under a function that has its answer. Each function has a twin that
 *  mentions `arguments` and is always asked anew. For `bun test`, prints one number. */
import { test, expect, mock, spyOn } from "bun:test"; import * as live from "./live.mjs"; import { kind, Type } from "./live.mjs"; import { basename } from "node:path"; import * as path from "node:path";
const walk = a => { let w = a; while (w) w = Object.getPrototypeOf(w); };
const here = { is(a) { let w = a; while (w) { if (kind in w) return w[kind]; w = Object.getPrototypeOf(w); } return a instanceof Type; }, space(a) { let w = a; while (w) { if (live.kind in w) return w[live.kind]; w = Object.getPrototypeOf(w); } return a instanceof live.Type; }, path(a) { let w = a; while (w) w = Object.getPrototypeOf(w); return "mark" in basename ? basename.mark : typeof path.basename; } };
const twin = { is(a) { arguments; let w = a; while (w) { if (kind in w) return w[kind]; w = Object.getPrototypeOf(w); } return a instanceof Type; }, space(a) { arguments; let w = a; while (w) { if (live.kind in w) return w[live.kind]; w = Object.getPrototypeOf(w); } return a instanceof live.Type; }, path(a) { arguments; let w = a; while (w) w = Object.getPrototypeOf(w); return "mark" in basename ? basename.mark : typeof path.basename; } };
class A { static mark = 1; get far() { return 1; } } class B extends A { static other = 2; } class C { static third = 3; }
const things = [A, B, C, new A(), new B(), new C(), {}, [], () => {}]; let hash = 0, asked = 0; const wrong = [];
const say = f => { try { return f(); } catch (e) { return "threw " + e.name; } }, text = v => (typeof v === "object" || typeof v === "function" ? typeof v : String(v));
const same = what => { for (let turn = 0; turn < 8; turn++) for (const [i, t] of things.entries()) for (const way of ["is", "space", "path"]) { const x = say(() => here[way](t)), y = say(() => twin[way](t)); asked++; if (!Object.is(x, y)) wrong.push(`${what}, ${way} of thing ${i}, turn ${turn}: ${text(x)} instead of ${text(y)}`); if (turn === 7) for (const c of `${what}${way}${text(y)}`) hash = (Math.imul(hash, 31) + c.charCodeAt(0)) | 0; } };
test("answers behind mock.module and spyOn", async () => {
  for (let i = 0; i < 60; i++) walk(A); same("before");
  const steps = [["other", A], ["other", B], ["mark", C], ["third", C], [Symbol.iterator, Array], ["mark", A], ["nothing", Object]];
  for (const [i, [k, t]] of steps.entries()) { await mock.module("./live.mjs", () => ({ kind: k, Type: t, set() {}, own: {} })); same(`mock ${i}`); A.mark = 10 + i; same(`mock ${i}, the class changed`); }
  await mock.module("node:path", () => ({ ...path, basename: Object.assign(() => "", { mark: "mocked" }), default: path })); same("a mock of the engine's own module");
  const spy = spyOn(C, "third"); same("a spy"); spy.mockRestore?.(); same("no spy"); C.f = () => 1; for (let i = 0; i < 6; i++) { const s = spyOn(C, "f").mockImplementation(() => i); const p = { q(a) { let w = a; while (w) w = Object.getPrototypeOf(w); return typeof a.f === "function" ? a.f() : 0; } }; for (let n = 0; n < 5; n++) if (p.q(C) !== i) wrong.push(`a spied function gives ${p.q(C)} instead of ${i}`); s.mockRestore(); if (p.q(C) !== 1) wrong.push("a restored function"); }
  mock.restore(); same("restored");
  console.log("mocks", asked, hash, wrong.slice(0, 8).join("\n")); expect(wrong).toEqual([]);
});
