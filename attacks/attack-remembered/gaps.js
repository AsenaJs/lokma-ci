/** Only for the engine alone: what random.js and fixed.js cannot find, because one question hides the next. The number of arguments, a `let` of all scripts that comes late, and a prototype that only the evaluator has looked at. */
const wrong = [], is = (what, x, y) => { if (!Object.is(x, y) && wrong.length < 20) wrong.push(`${what}: ${String(x)} instead of ${String(y)}`); };
{
  const o = { f(a, b, c) { let w = a; while (w) w = Object.getPrototypeOf(w); return c !== undefined ? 3 : b !== undefined ? 2 : a !== undefined ? 1 : 0; } }, v = { x: 1 }, u = {};
  for (let i = 0; i < 60; i++) { is("three arguments", o.f(v, u, 1), 3); is("two behind three", o.f(v, u), 2); is("one behind two", o.f(v), 1); is("two behind one", o.f(v, u), 2); is("none", o.f(), 0); is("one that is missing", o.f(v, undefined), 1); is("three again", o.f(v, undefined, 1), 3); }
}
{
  globalThis.Late = class { static mark = 1; }; const text = body => (0, eval)(`({ f(a) { let w = a; while (w) w = Object.getPrototypeOf(w); ${body} } })`);
  const reads = text("return Late.mark;"), asks = text("return a instanceof Late;"), kinds = text("return 'mark' in Late ? typeof Late : 0;"), v = new Late(), u = {};
  for (let i = 0; i < 40; i++) { is("a property of the global object", reads.f(u), 1); is("its class", asks.f(v), true); is("its class", asks.f(u), false); is("its kind", kinds.f(u), "function"); }
  evalScript("let Late = class { static mark = 2 }; undefined");
  for (let i = 0; i < 3; i++) { is("a let that comes late", reads.f(u), 2); is("a let that comes late, its class", asks.f(v), false); }
  evalScript("Late.mark = 3"); is("the let is changed", reads.f(u), 3); evalScript("Late = { note: 1 }"); is("the let is another one", kinds.f(u), 0);
}
{
  const ways = { defineProperty: (P, k) => Object.defineProperty(P, k, { value: 1, configurable: true, writable: true }), reflect: (P, k) => Reflect.defineProperty(P, k, { value: 1, configurable: true }), set: (P, k) => Reflect.set(P, k, 1), assign: (P, k) => Object.assign(P, { [k]: 1 }), write: (P, k) => { P[k] = 1; }, parse: (P, k) => JSON.parse("[1]", (n, x) => { if (n === "0") P[k] = 1; return x; }) };
  for (const [name, way] of Object.entries(ways)) for (const depth of [1, 2, 3]) {
    const k = Symbol(name), P = {}; let v = P; for (let i = 0; i < depth; i++) v = Object.create(v);
    const o = { f(a) { let w = a; while (w) { if (k in w) return 1; w = Object.getPrototypeOf(w); } return 0; } }, step = () => { delete P[k]; const before = o.f(v); way(P, k); const after = o.f(v); return before * 10 + after; };
    for (let i = 0; i < 40; i++) is(`a name that comes to a prototype by ${name}, ${depth} above`, step(), 1);
    const u = { f(a) { let w = a; while (w) { if (k in w) return w[k]; w = Object.getPrototypeOf(w); } return 0; } }, moves = () => { const M = Object.getPrototypeOf(v); delete P[k]; const before = u.f(v); Object.setPrototypeOf(M, { [k]: 5 }); const after = u.f(v); Object.setPrototypeOf(M, depth > 1 ? P : Object.prototype); return before * 10 + after; };
    for (let i = 0; i < 40; i++) is(`another prototype above a prototype, ${name} ${depth}`, moves(), 5);
  }
}
console.log(wrong.length ? "WRONG " + wrong.join("\n") : "every answer is still true");
