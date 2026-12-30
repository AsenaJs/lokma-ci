/** 0334 beside 0256: `JS_CopyDataProperties()` puts the layout of a large object into the table, so that its copy shares it. A watched layout must not be shared: when the copy is let go of, the source is not watched any more either, and a remembered answer that rests on it stays although it is wrong.
 *  Runs in the engine alone and in a whole program. The last line is `shared copy done: …`. */
const say = globalThis.console?.log ?? globalThis.print, walk = "let w = a; while (w) w = Object.getPrototypeOf(w);" + " w = a; while (w) w = Object.getPrototypeOf(w);";
const collect = () => (globalThis.Bun?.gc?.(true) ?? globalThis.gc?.());
let asked = 0, wrong = 0, cases = 0;
const filled = (o, n) => { for (let i = 0; i < n; i++) o["n" + i] = i; o.mark = 1; return o; };
const sources = {
  "a prototype that is an object with a constructor": n => { const C = new Function("return function C() {}")(); C.prototype = filled({ constructor: C }, n); return C; },
  "the prototype of a class": n => { const C = new Function("return class C {}")(); filled(C.prototype, n); return C; },
};
const copies = { "{ ...p }": p => ({ ...p }), "Object.assign({}, p)": p => Object.assign({}, p), "a second class made the same way": (p, C, make, n) => { const all = { ...p }; return all.mark === undefined ? all : make(n).prototype; } };
const changes = {
  "written 3,000 times": c => { for (let i = 0; i < 3000; i++) c.n3 = i; }, "gets and loses a name": c => { for (let i = 0; i < 3000; i++) { c.more = i; delete c.more; } }, "gets and loses a name once": c => { c.more = 1; delete c.more; }, "loses a name": c => { delete c.n5; }, "written once": c => { c.mark = 77; }, "is defined over": c => { for (let i = 0; i < 1500; i++) Object.defineProperty(c, "n4", { value: i, writable: true, enumerable: true, configurable: true }); }, "nothing": () => {},
};
const ends = { "its value is replaced": p => { p.mark = 2; return 2; }, "it is defined over": p => { Object.defineProperty(p, "mark", { value: 3, writable: true, enumerable: true, configurable: true }); return 3; }, "it is deleted": p => { delete p.mark; return undefined; } };
for (const n of [140, 300, 100]) for (const [from, make] of Object.entries(sources)) for (const [how, copy] of Object.entries(copies)) for (const [what, change] of Object.entries(changes)) for (const [end, last] of Object.entries(ends)) {
  cases++; collect(); const C = make(n), p = C.prototype, a = new C(), ask = new Function(`const o = { f(a) { ${walk} return a.mark; } }; return a => o.f(a);`)(), name = `${from}, ${n} names, ${how} ${what}, then ${end}`; let told = false;
  const is = (times, right) => { for (let i = 0; i < times; i++) { asked++; const got = ask(a); if (got !== right) { wrong++; if (!told) { told = true; if (wrong < 4000 && cases % 7 === 1 || wrong < 20) say(`WRONG ${name}: ${got} instead of ${right}`); } } } };
  is(400, 1); const c = copy(p, C, make, n); is(20, 1); change(c); is(40, 1); is(1, 1); const right = last(p); is(40, right); if (c.mark === right && right !== undefined && what !== "written once") { wrong++; say(`WRONG ${name}: the copy has changed too`); }
}
say(`shared copy done: ${cases} cases, ${asked} questions, ${wrong} wrong`);
