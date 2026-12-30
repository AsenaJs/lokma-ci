/** `Object.assign` to a prototype that nobody used yet and to the global object, right after a remembered answer that rests on it (0256): the only one of my scripts that notices when that place forgets to tell. Prints `250 of 250`. */
const o = { f(a, t) { let w = a; while (w) w = Object.getPrototypeOf(w); return t.prototype.mark; } }, assign = (p, v) => Object.assign(p, { mark: v }), out = [];
for (let r = 0; r < 200; r++) { const T = class {}; T.prototype.mark = 1; for (let i = 0; i < 5; i++) o.f({}, T); assign(T.prototype, 2 + r); out.push(o.f({}, T) === 2 + r); }
globalThis.g = 1; const q = { f(a, t) { let w = a; while (w) w = Object.getPrototypeOf(w); return a instanceof t ? g : 0; } };
for (let r = 0; r < 50; r++) { for (let i = 0; i < 5; i++) q.f({}, Object); Object.assign(globalThis, { g: r }); out.push(q.f({}, Object) === r); }
console.log(out.filter(x => x).length + " of " + out.length);
