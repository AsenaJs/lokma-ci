/** Fixed questions to functions whose answers may be remembered: one change after the other, and after each the function and its twin (which mentions `arguments`) have to say the same. Prints every answer of the twin as one number, for a comparison with another engine. */
globalThis.structuredClone ??= x => x; const wrong = [], only = globalThis.Bun ? process.argv[2] : 0; let hash = 0, asked = 0;
const isObject = v => (typeof v === "object" && v !== null) || typeof v === "function";
const get = Object.getPrototypeOf, has = Object.prototype.hasOwnProperty, isArray = Array.isArray, call = Function.prototype.call, define = Object.defineProperty, collect = globalThis.Bun?.gc ?? (() => {});
const text = v => (isObject(v) ? typeof v : typeof v === "symbol" ? v.toString() : typeof v + String(v));
const alone = /alone/.test((globalThis.process?.argv ?? []).join()) || globalThis.attackAlone, longs = ["let w = a; while (w && typeof w === 'object') { if (w === stop) return 'stop'; w = Object.getPrototypeOf(w); } ", "let w = a; while (w && typeof w === 'object') w = Object.getPrototypeOf(w); ", ""];
let long = longs[0];
/** `vars`: the names of the captured variables. Gives { ask(...args), set(name, value) }. */
function pair(params, body, vars = {}) {
  const names = Object.keys(vars), one = extra => new Function(...names, "stop", `const o = { f(${params}) { ${extra} ${long.replace(/\ba\b/, params.split(",")[0].trim())} ${body} } }; return { ask: (${params}) => o.f(${params}), o, set(name, value) { switch (name) { ${names.map(n => `case "${n}": ${n} = value; break;`).join(" ")} } } };`)(...Object.values(vars), {});
  const looks = one(""), plain = one("arguments;");
  return { looks, plain, set(name, value) { looks.set(name, value); plain.set(name, value); } };
}
const said = (ask, args) => { try { return ask(...args); } catch (error) { return "threw " + error.name; } };
function same(what, p, lists) {
  for (const args of lists) {
    asked++;
    if (alone) { for (let turn = 0; turn < 4; turn++) { const x = text(said(p.looks.ask, args)); if (turn % 3 === 0) for (const c of x) hash = (Math.imul(hash, 31) + c.charCodeAt(0)) | 0; } continue; }
    const y = said(p.plain.ask, args);
    for (let turn = 0; turn < 7; turn++) { const x = said(p.looks.ask, args); if (!Object.is(x, y)) { if (wrong.length < 40) wrong.push(`${what}, turn ${turn}: ${text(x)} instead of ${text(y)}`); break; } }
    for (const c of text(y)) hash = (Math.imul(hash, 31) + c.charCodeAt(0)) | 0;
  }
}
const cases = {
  "closures of one code"() {
    const make = extra => new Function(`const made = []; for (let n = 0; n < 70; n++) { let m = n; const o = { f(a) { ${extra} let w = a; while (w) { if (w === m) return 1; w = Object.getPrototypeOf(w); } return m; } }; made.push({ ask: a => o.f(a), next() { m += 70; } }); } return made;`)(), x = make(""), y = make("arguments;"), one = {}, two = [];
    for (let i = 0; i < 4; i++) for (let n = 0; n < 70; n++) { same(`closure ${n}, ${i}`, { looks: x[n], plain: y[n] }, [[one], [two], [null]]); if (i % 2) { x[n].next(); y[n].next(); } }
    const method = extra => new Function(`return class { constructor(v) { this.v = v; } is(a) { ${extra} let w = a; while (w) { if ("v" in w) return w.v; w = Object.getPrototypeOf(w); } return 0; } };`)(), X = method(""), Y = method("arguments;"), xs = [new X(1), new X(2)], ys = [new Y(1), new Y(2)];
    for (let i = 0; i < 3; i++) for (let n = 0; n < 2; n++) same("a method of a class", { looks: { ask: a => xs[n].is(a) }, plain: { ask: a => ys[n].is(a) } }, [[{ v: 7 }], [{ v: 8 }], [{}], [Object.create({ v: 9 })]]);
  },
  "own names and own values"() {
    const p = pair("a", "return Object.prototype.hasOwnProperty.call(a, k);", { k: "x" }), q = pair("a", "return Object.prototype.hasOwnProperty.call(a, k) ? a.x : k in a;", { k: "x" }), z = pair("a", "return a.x;"), F = function () {}, G = function () {}; F.x = 1;
    const o = {}, things = [{ x: 1 }, {}, { x: 2 }, { y: 1 }, { x: undefined }, Object.create({ x: 3 }), o, F, G, () => 1, new Map(), class { static x = 4; }, Object.create(null), Object.assign(Object.create(null), { x: 5 })];
    for (const [i, step] of [() => {}, () => { o.x = 1; }, () => { delete o.x; }, () => { G.x = 2; }, () => { delete F.x; }, () => { Object.prototype.x = 6; }, () => { delete Object.prototype.x; }, () => { p.set("k", "y"); q.set("k", "y"); }].entries()) { step(); for (const which of [p, q, z]) same(`own ${i}`, which, things.map(t => [t])); }
  },
  "only the class differs"() {
    const p = pair("a", "return typeof a === 'function' ? 'f' : Array.isArray(a) ? 'l' : 'o';"), protos = [Array.prototype, Function.prototype, Object.prototype, null, Map.prototype];
    const things = []; for (const proto of protos) for (const t of [{}, [], () => 1, function () {}, new Map(), class {}, async () => 1, (() => 1).bind(1), new Error(), new Proxy({}, {}), new Proxy([], {}), new Proxy(() => 1, {})]) { try { things.push([Object.setPrototypeOf(t, proto)]); } catch {} }
    same("one prototype, many classes", p, things); same("backwards", p, [...things].reverse());
  },
  "many answers"() {
    const p = pair("a, b, c, d", "return a === b ? c : 'x' in a ? d : b;"), l = Array.from({ length: 40 }, (_, i) => (i % 2 ? { x: i } : { y: i })), all = []; for (let i = 0; i < 40; i++) for (const n of [1, 2, 3, 4]) all.push([l[i], l[(i * 7) % 40], i, "d"].slice(0, n)); same("many", p, all); same("many again", p, all); const f = (n) => pair(["a", "a, b", "a, b, c"][n - 1], "return typeof a === 'object' ? a : 1;"); for (const n of [1, 2, 3]) same("fewer names", f(n), all.map(x => x.slice(0, n)));
  },
  "values of the class"() {
    const kind = Symbol("kind"); class A { static [kind] = "A"; } class B extends A { static [kind] = "B"; } class C extends B {}
    const p = pair("value, type", "if (value instanceof type) return true; if (!Object.prototype.hasOwnProperty.call(type, kind)) throw new Error('no'); let c = Object.getPrototypeOf(value).constructor; while (c) { if (kind in c && c[kind] === type[kind]) return true; c = Object.getPrototypeOf(c); } return false;", { kind });
    const b = new B(), lists = [[b, A], [b, B], [b, C], [new C(), B], [{}, A], [Object.create(b), A]];
    const steps = [() => {}, () => { C[kind] = "C"; }, () => { C[kind] = "B"; }, () => { B.prototype.constructor = C; }, () => { B.prototype.constructor = null; }, () => { delete B.prototype.constructor; }, () => { B.prototype.constructor = B; }, () => { delete B[kind]; }, () => { B[kind] = "B"; }, () => { define(B, kind, { get: () => "A", configurable: true }); },
      () => { define(B, kind, { value: "A", configurable: true }); }, () => { define(B, kind, { value: "A", writable: true, configurable: true }); }, () => { delete B[kind]; B[kind] = "A"; }, () => { B[kind] = "Z"; }, () => { Object.setPrototypeOf(B, null); }, () => { Object.setPrototypeOf(B, A); }, () => { Object.setPrototypeOf(B.prototype, null); }, () => { Object.setPrototypeOf(B.prototype, A.prototype); }, () => { Object.setPrototypeOf(b, C.prototype); }, () => { Object.setPrototypeOf(b, null); }, () => { Object.setPrototypeOf(b, B.prototype); },
      () => { Object.freeze(B); }, () => { A[kind] = undefined; }, () => { delete A[kind]; }, () => { p.set("kind", "text"); }, () => { A.text = B.prototype.text = 1; }, () => { define(Object.prototype, "text", { value: 1, configurable: true }); }, () => { delete Object.prototype.text; }, () => { p.set("kind", kind); }];
    for (const [i, step] of steps.entries()) { step(); same(`class ${i}`, p, lists); }
  },
  "built-in functions that change"() {
    const p = pair("a, k", "return Object.prototype.hasOwnProperty.call(a, k) ? 'own' : Array.isArray(a) ? 'list' : Object.getPrototypeOf(a) === Object.prototype;"), lists = [[{ x: 1 }, "x"], [{ x: 1 }, "y"], [[1], "x"], [Object.create({}), Symbol.iterator]];
    const bad = [() => null, () => true, get, has, isArray, undefined, 1, {}, new Proxy(get, {}), get.bind(null)];
    for (const [holder, name] of [[Object, "getPrototypeOf"], [Object.prototype, "hasOwnProperty"], [Array, "isArray"], [Function.prototype, "call"]]) {
      const right = Object.getOwnPropertyDescriptor(holder, name);
      for (const [i, other] of bad.entries()) { define(holder, name, { ...right, value: other }); same(`${name} ${i}`, p, lists); define(holder, name, right); same(`${name} ${i} back`, p, lists); }
      define(holder, name, { get: () => right.value, configurable: true }); same(`${name} got`, p, lists); define(holder, name, right);
      if (holder !== Function.prototype) { delete holder[name]; same(`${name} deleted`, p, lists); define(holder, name, right); same(`${name} there again`, p, lists); }
    }
    define(has, "call", { value: () => 0, configurable: true }); same("call of its own", p, lists); delete has.call; same("call of its own gone", p, lists);
    Object.setPrototypeOf(has, null); same("a function without call", p, lists); Object.setPrototypeOf(has, Function.prototype); same("with call again", p, lists);
  },
  "global variables"() {
    const p = pair("a", "return a instanceof Thing ? Thing.mark : typeof Thing;"), at = globalThis, X = class { static mark = 1; }, Y = class { static mark = 2; }, lists = [[new X()], [new Y()], [{}], [1]];
    for (const [i, step] of [() => {}, () => { at.Thing = X; }, () => { at.Thing = Y; }, () => { X.mark = 5; at.Thing = X; }, () => { delete at.Thing; }, () => { define(at, "Thing", { get: () => Y, configurable: true }); }, () => { define(at, "Thing", { value: X, configurable: true, writable: false }); }, () => { delete at.Thing; Object.assign(at, { Other: 1 }); at.Thing = Y; }, () => { delete at.Thing; Object.setPrototypeOf(at, Object.create(get(at), { Thing: { value: Y, configurable: true } })); }, () => { delete get(at).Thing; }, () => { at.Thing = 7; }, () => { delete at.Thing; }].entries()) { step(); same(`global ${i}`, p, lists); }
  },
  "Symbol.hasInstance"() {
    const make = () => { class A {} class B extends A {} function F() {} const bound = F.bind(null); return { A, B, F, bound }; };
    const { A, B, F, bound } = make(), p = pair("a, t", "return a instanceof t;"), lists = [[new B(), A], [new B(), B], [{}, B], [new F(), F], [new F(), bound], [1, F], [{}, Object], [{}, 1], [1, 1], [{}, {}], [new Proxy(new B(), {}), A], [new Proxy(new B(), { getPrototypeOf: () => F.prototype }), F]];
    const h = Symbol.hasInstance, right = Function.prototype[h];
    for (const [i, step] of [() => {}, () => define(B, h, { value: () => false, configurable: true }), () => define(A, h, { value: () => true, configurable: true }), () => delete B[h], () => delete A[h], () => define(B, h, { value: right, configurable: true }), () => define(B, h, { value: undefined, configurable: true }), () => define(B, h, { value: null, configurable: true }), () => define(B, h, { value: 1, configurable: true }), () => delete B[h], () => define(A, h, { get: () => () => 1, configurable: true }), () => delete A[h],
      () => { F.prototype = { a: 1 }; }, () => { F.prototype = Object.prototype; }, () => { F.prototype = 1; }, () => { F.prototype = F; }, () => { define(F, "prototype", { writable: false }); }, () => { Object.setPrototypeOf(F, null); }, () => { Object.setPrototypeOf(F, A); }, () => { Object.setPrototypeOf(F, Function.prototype); }, () => { Object.setPrototypeOf(B, null); }, () => { Object.setPrototypeOf(B, Function.prototype); }].entries()) { step(); same(`instance ${i}`, p, lists); }
  },
  "who writes"() {
    const o = { mark: 1, kind: 2 }, q = { mark: 1, kind: 2 }, above = { above: 1 }, p = pair("a, k", "if (k in a) return a[k]; return a.mark === 1 ? a.kind : a.above;"); Object.setPrototypeOf(q, above);
    const lists = [[o, "none"], [q, "none"], [q, "above"], [o, "mark"]], ways = [() => Object.assign(o, { mark: 3 }), () => Object.assign(o, { mark: 1, kind: 9 }), () => Object.defineProperties(o, { kind: { value: 4 } }), () => Reflect.set(o, "kind", 5), () => Reflect.set({}, "kind", 6, o), () => Reflect.defineProperty(o, "kind", { value: 7 }), () => { ({ x: o.kind } = { x: 8 }); }, () => { [o.kind] = [10]; }, () => { for (o.kind of [11, 12]); }, () => { for (o.kind in { z: 1 }); }, () => { o.kind = 1; o.kind++; }, () => { o.kind += 5; }, () => { o.kind ??= 1; o.kind &&= 0; o.kind ||= 14; },
      () => JSON.parse("[1]", () => { o.kind = 15; return 1; }), () => JSON.stringify({ toJSON() { o.kind = 16; } }), () => [1].map(() => { o.kind = 17; }), () => "a".replace(/a/, () => { o.kind = 18; }), () => new Proxy(o, {}).kind = 19, () => Object.setPrototypeOf({ __proto__: o }, null).kind = 1, () => { with_(o, 20); }, () => { above.above = 21; }, () => { above.mark = 5; delete q.mark; }, () => { q.mark = 1; }, () => { Object.assign(above, { above: 22 }); }, () => { above.none = 1; }, () => { delete above.none; }, () => { Object.prototype.none = 1; }, () => { delete Object.prototype.none; }, () => { o.__defineGetter__("kind", () => 23); }, () => { delete o.kind; o.kind = 23; }, () => { delete o.kind; delete o.mark; o.kind = 1; o.mark = 1; }, () => { o.__proto__ = { none: 7 }; }, () => { o.__proto__ = Object.prototype; }, () => structuredClone({}, {}), () => { Object.freeze(o); }, () => { Reflect.deleteProperty(q, "kind"); q.kind = 1; }, () => { ({ ...q }); Object.groupBy?.([1], () => { q.kind = 24; return 1; }); }, () => { new (class extends (function () { return q; }) { kind = 25; })(); }, () => { new (class extends (function () { return q; }) { none = 25; })(); }];
    const with_ = new Function("o", "v", "with (o) { kind = v; }");
    for (const [i, way] of [() => {}, ...ways].entries()) { way(); same(`write ${i}`, p, lists); }
  },
  "captured variables"() {
    const p = pair("a", "return a === null ? one : typeof a === 'object' && a.x === two ? one : two;", { one: 1, two: 2 }), o = { x: 2 }, lists = [[o], [null], [{ x: 2 }], [{ x: 3 }]];
    for (const [i, [n, v]] of [["one", 1], ["one", "1"], ["two", 3], ["two", 2], ["one", undefined], ["one", o], ["one", -0], ["one", 0], ["one", NaN], ["one", false], ["one", null], ["one", 1.5], ["one", 3n], ["two", NaN], ["two", undefined], ["two", o], ["two", Symbol.iterator]].entries()) { p.set(n, v); same(`captured ${i}`, p, lists); }
    const made = [1, 2, 3].map(n => { const make = extra => new Function("n", `let m = n * 10; const o = { f(a) { ${extra} let w = a; while (w) { if (w === m) return 1; w = Object.getPrototypeOf(w); } return m; } }; return { ask: a => o.f(a), next() { m++; } };`)(n); const looks = make(""), plain = make("arguments;"); return { looks, plain, next() { looks.next(); plain.next(); } }; });
    for (let i = 0; i < 6; i++) { for (const m of made) { same(`one text, many functions ${i}`, m, [[o], [{}], [null]]); m.next(); } }
    function run() { let later; const f = a => { let w = a; while (w) { if (typeof w === "string") return w; w = Object.getPrototypeOf(w); } return later; }, g = a => f(a); const out = []; for (let i = 0; i < 300; i++) { if (i % 50 === 0) later = i; out.push(g(o)); } return { out: out.every((v, i) => v === i - (i % 50)), g, f, set(v) { later = v; } }; }
    const r = run(); if (!r.out) wrong.push("a variable of a frame that runs"); for (let i = 0; i < 40; i++) { r.set("t" + (i >> 2)); if (r.g(o) !== "t" + (i >> 2)) { wrong.push("a variable after its frame"); break; } }
    function* gen() { let v = 0; const f = a => { let w = a; while (w) { if (w === 1) return 0; w = Object.getPrototypeOf(w); } return v; }, g = a => f(a); while (true) { let all = true; for (let i = 0; i < 60; i++) all &&= g(o) === v; yield all; v++; } }
    const it = gen(); for (let i = 0; i < 20; i++) if (!it.next().value) { wrong.push("a variable of a generator"); break; }
  },
  "one shape, many objects"() {
    const p = pair("a, b", "if (a === b) return 'same'; if (a.next === b) return 'next'; if (b.next === a) return a.v; return a.v === b.v ? Object.getPrototypeOf(a) === Object.getPrototypeOf(b) : b.v;"), make = v => ({ v, next: null }), a = make(1), b = make(1), c = make(2), d = make({});
    const lists = [[a, a], [a, b], [b, a], [a, c], [c, a], [d, c], [d, d]];
    for (const [i, step] of [() => {}, () => { a.next = b; }, () => { b.next = b; }, () => { a.next = null; b.next = a; }, () => { a.v = 2; }, () => { c.v = a; }, () => { a.v = a; }, () => { Object.setPrototypeOf(b, null); }, () => { a.next = a; b.next = null; }].entries()) { step(); same(`shape ${i}`, p, lists); }
    const read = pair("a", "return Object.getPrototypeOf(a) === null ? 0 : a.v;");
    for (let i = 0; i < 400; i++) same("a new object at an old address", read, [[make(i)], [make(-i)]]);
    const type = pair("a, t", "return a instanceof t ? t.mark : Object.getPrototypeOf(a).constructor.mark;");
    for (let i = 0; i < 300; i++) { const X = class { static mark = i; }, Y = class { static mark = -i; }; same("a new class at an old address", type, [[new X(), X], [new X(), Y], [new Y(), X]]); if (i % 100 === 99) collect(true); }
  },
  "many names, few names"() {
    const p = pair("a, k", "return k in a ? a[k] : a.last;"), o = { last: 0 }, k = Symbol("k"), K = ["n5", "n900", k, "last"];
    for (let i = 0; i < 1500; i++) { o["n" + i] = i; if (i % 100 === 0) { o.last = i; same(`many ${i}`, p, K.map(n => [o, n])); } }
    for (let i = 0; i < 1500; i += 1) { delete o["n" + i]; if (i % 100 === 0) same(`fewer ${i}`, p, K.map(n => [o, n])); }
    o[k] = 1; same("a symbol", p, K.map(n => [o, n])); delete o[k]; same("no symbol", p, K.map(n => [o, n])); o[k] = undefined; same("undefined", p, K.map(n => [o, n]));
  },
  "names and kinds"() {
    const k = ["length", "name", "prototype", "constructor", "0", "1", "1.5", "-0", "NaN", "Infinity", "", "__proto__", "callee", "message", "stack2", "lastIndex", "size", "description", Symbol.iterator, Symbol.toStringTag, Symbol.unscopables];
    const things = [[], [1, 2], new Array(5), new Uint8Array(2), new Float64Array(2), new String("ab"), (function () { return arguments; })(1), (function (x) { return arguments; })(1), new Error("m"), /a/g, new Map([[1, 1]]), Object(1), Object(Symbol("d")), Object(1n), function named(a, b) {}, class Named { static length = "l"; }, () => 1, Math, JSON, Reflect, globalThis, new Date(0), new ArrayBuffer(2), new DataView(new ArrayBuffer(2)), Promise.resolve(1), new WeakMap(), Object.create([1, 2]), Object.create(new String("ab")), Object.create(new Uint8Array(2)), Object.create(function (a) {}), Object.freeze([1]), class extends Array {}, new (class extends Array {})(3), new (class extends Uint8Array {})(3)];
    const captured = pair("a", "return k in a ? typeof a[k] : 'none';", { k: "" }), read = pair("a", "return a[k];", { k: "" }), hasIt = pair("a", "return Object.prototype.hasOwnProperty.call(a, k);", { k: "" }), what = pair("a", "return Array.isArray(a) ? 'list' : typeof a;");
    for (const n of k) for (const p of [captured, read, hasIt]) { p.set("k", n); same(`name ${String(n)}`, p, things.map(t => [t])); }
    same("kinds", what, [...things, null, undefined, 1, 1.5, "a", "", 1n, Symbol(), true].map(t => [t]));
    const list = [1, 2, 3]; read.set("k", "length"); for (const step of [() => list.push(4), () => list.pop(), () => { list.length = 1; }, () => { list[9] = 1; }, () => { list.unshift(1, 2); }, () => { list.splice(0, 3); }, () => { delete list[0]; list.length = 50; }, () => { list.sort(); }, () => { list.fill(0).push(1); }]) { step(); same("length of a list", read, [[list], [Object.create(list)]]); }
  },
  "plain values"() {
    const values = [0, -0, 1, -1, 1.5, NaN, Infinity, 2 ** 31, 2 ** 31 - 1, "", "a", "ab", "a" + "b".repeat(300), true, false, null, undefined, 0n, 1n, 2n ** 70n, Symbol.iterator, Symbol("a"), {}, []];
    const p = pair("a, b", "if (a === b) return 1; if (a == b) return 2; if (!a) return typeof b; if (b == null) return a; return b ? 3 : a;"); for (const a of values) same("two plain values", p, values.map(b => [a, b]));
    const q = pair("a, b", "if (b in a) return a[b]; return typeof b;"), o = { a: 1, 0: "zero", 1: "one", [-1]: "minus", true: "yes", null: "no", undefined: "un", "": "empty", ab: "ab", NaN: "nan", [Symbol.iterator]: "it" }; same("any value as a name", q, values.map(b => [o, b])); same("a list and any value", q, values.map(b => [[7, 8], b]));
  },
  "how it is called"() {
    const make = extra => new Function(`const o = { f(a, b) { ${extra} let w = a; while (w) { if (w === b) return "b"; w = Object.getPrototypeOf(w); } return a === undefined ? "nothing" : b === undefined ? a : typeof b; } };
      return { o, zero: () => o.f(), one: a => o.f(a), two: (a, b) => o.f(a, b), three: (a, b) => o.f(a, b, a), called: (a, b) => o.f.call(o, a, b), applied: (a, b) => o.f.apply(null, [a, b]), spread: (...l) => o.f(...l), bound: (a, b) => (0, o.f.bind(null, a))(b), many: (a, b) => [a, b].map(o.f)[0], loose: (a, b) => { const f = o.f; return f(a, b); }, reflect: (a, b) => Reflect.apply(o.f, 1, [a, b]), optional: (a, b) => o?.f?.(a, b), tagged: () => o.f\`x\`.length };`)();
    const looks = make(""), plain = make("arguments;"), a = { z: 1 }, b = Object.create(a);
    for (const way of Object.keys(looks)) if (way !== "o") same(`called by ${way}`, { looks: { ask: looks[way] }, plain: { ask: plain[way] } }, [[a, b], [b, a], [b, Object.prototype], [a], [undefined, 1], [null, null], [1, 2]]);
    const other = extra => new Function(`const o = { f(a) { ${extra} let w = a; while (w) w = Object.getPrototypeOf(w); return 1; } }; return { o, ask: a => o.f(a) };`)(), x = other(""), y = other("arguments;"); same("before the method is another", { looks: x, plain: y }, [[a], [b]]); for (const v of [() => 2, x.o.f, function () { return typeof this; }]) { x.o.f = v; y.o.f = v; same("the method is another", { looks: x, plain: y }, [[a], [b]]); }
    for (const way of ["f(x, a)", "f(a, x)"]) { const make2 = extra => new Function(`const f = (a, b) => { ${extra ? "a = [a][0];" : ""} let w = a; while (w) { if (w === b) return true; w = Object.getPrototypeOf(w); } return a; }; return { ask: (a, x) => ${way} };`)(); same(`order ${way}`, { looks: make2(0), plain: make2(1) }, [[a, b], [b, a], [a, a]]); }
  },
  "nearly only looks"() {
    const seen = []; let count = 0;
    const p = pair("a, b", "if (a.v === 7) { log(b); return 'told'; } if (a.v === 8) throw new RangeError('eight'); if (a.v === 9) b.x = 1; let c = a; while (c) { if (c === b) return 1; c = Object.getPrototypeOf(c); } return b.x;", { log: v => { count++; } }), o = { v: 1 }, t = { x: 0 };
    for (const v of [1, 7, 1, 8, 1, 9, 1, 7, 10, "7", 7.0, 1]) { o.v = v; t.x = 0; const before = count; same(`rare way ${v}`, p, [[o, t]]); seen.push(count - before); t.x = 5; same(`after it ${v}`, p, [[o, t]]); }
    if (!alone && seen.join() !== "0,8,0,0,0,0,0,8,0,0,8,0") wrong.push("a rare way was taken another number of times: " + seen);
    let got = 0; const g = pair("a", "return a.kind;"), h = { get kind() { return ++got; } }; for (let i = 0; i < 50; i++) g.looks.ask(h); if (got !== 50) wrong.push("a getter ran " + got + " times instead of 50");
    let trapped = 0; const px = new Proxy({}, { has() { trapped++; return false; }, getPrototypeOf() { trapped++; return null; } }), tr = pair("a", "return 'k' in a;"); trapped = 0; for (let i = 0; i < 50; i++) tr.looks.ask(px); if (trapped !== (long ? 100 : 50)) wrong.push("a trap ran " + trapped + " times");
  },
  "proxies in the chain"() {
    const inner = { mark: 1 }, traps = {}, p = pair("a", "return 'mark' in a ? a.mark : Object.getPrototypeOf(a) === null ? 'end' : a instanceof T;", { T: class {} }), o = Object.create(new Proxy(inner, traps)), lists = [[o], [Object.create(o)], [new Proxy(o, {})]];
    for (const [i, step] of [() => {}, () => { inner.mark = 2; }, () => { delete inner.mark; }, () => { traps.has = () => true; }, () => { traps.get = () => "got"; }, () => { traps.has = () => false; }, () => { traps.getPrototypeOf = () => null; }, () => { Object.setPrototypeOf(o, inner); inner.mark = 4; }, () => { Object.setPrototypeOf(o, new Proxy({ mark: 6 }, {})); }].entries()) { step(); same(`proxy ${i}`, p, lists); }
  },
  "goes back to an old shape"() {
    const p = pair("a", "return 'x' in a ? a.x : 'extra' in a ? a.extra : 'none';"), o = { y: 1 };
    for (let i = 0; i < 60; i++) { const step = i % 6; if (step === 0) o.x = i; else if (step === 1) delete o.x; else if (step === 2) o.extra = i; else if (step === 3) delete o.extra; else if (step === 4) { o.x = 1; delete o.x; o.x = 2; } else delete o.x; same(`back and forth ${i}`, p, [[o], [{ y: 1 }], [{ y: 1, x: i }]]); }
  },
};
for (const prefix of longs) for (const [name, run] of Object.entries(cases)) if (!only || only === "alone" || name === only) { long = prefix; try { run(); } catch (error) { wrong.push(`${name}: ${error.name} ${error.message}`); } console.log(name, asked, hash); }
console.log(wrong.length ? wrong.join("\n") : "every answer is still true");
