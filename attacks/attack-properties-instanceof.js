const print = globalThis.console ? console.log : globalThis.print;
const vm = globalThis.process?.getBuiltinModule?.("node:vm");
const out = [];
const is = new Function("a", "b", "return a instanceof b"), readZero = new Function("c", "const { 0: z, prototype: p, name: n } = c; return [z, typeof p, n].join()");
const classes = () => { const r = [class A {}, function B() {}, class C extends Array {}, class D { static s = 1; }, class E { static s = 1; static t = 2; }, Map, Error, Object, Function, Array]; r[0].zero = 1; r[3][0] = "zero"; return r; };
const warm = list => { const v = [{}, [], new Map(), 1, "s", null, undefined, Symbol(), 1n, () => 1, new Proxy({}, {}), new Error("x"), Object.create(null)]; for (let i = 0; i < 400; i++) for (const c of list) { for (const x of v) is(x, c); is(new Proxy(class {}, {}).prototype, c); readZero(c); } return v; };
const say = (w, f) => { let r; try { r = f(); } catch (e) { r = e.name; } out.push(`${w}: ${r}`); };
const steps = {
  "prototype replaced": c => { const p = { mine: 1 }; if (Object.getOwnPropertyDescriptor(c, "prototype").writable) { c.prototype = p; return [is(Object.create(p), c), is({}, c)]; } return "fixed"; },
  "prototype a number": c => { if (Object.getOwnPropertyDescriptor(c, "prototype").writable) { c.prototype = 5; try { return is({}, c); } catch (e) { return e.name + is(5, c); } finally { c.prototype = {}; } } return "fixed"; },
  "own hasInstance": c => { Object.defineProperty(c, Symbol.hasInstance, { value: () => "yes", configurable: true }); const r = [is({}, c), is(1, c), is(null, c)]; delete c[Symbol.hasInstance]; return r.concat(is({}, c), is(1, c)); },
  "hasInstance getter": c => { let n = 0; Object.defineProperty(c, Symbol.hasInstance, { get() { n++; return n % 2 ? () => 1 : undefined; }, configurable: true }); const r = [is({}, c), is({}, c), is({}, c), n]; delete c[Symbol.hasInstance]; return r; },
  "hasInstance no function": c => { Object.defineProperty(c, Symbol.hasInstance, { value: 5, configurable: true }); try { return is({}, c); } catch (e) { return e.name; } finally { delete c[Symbol.hasInstance]; } },
  "inherited hasInstance": c => { const up = Object.getPrototypeOf(c); const mid = Object.create(up, { [Symbol.hasInstance]: { value: () => true, configurable: true } }); Object.setPrototypeOf(c, mid); const r = [is(1, c)]; delete mid[Symbol.hasInstance]; r.push(is(1, c)); Object.defineProperty(mid, Symbol.hasInstance, { value: () => true, configurable: true }); r.push(is(1, c)); Object.setPrototypeOf(c, up); r.push(is(1, c)); return r; },
  "prototype of nothing": c => { const up = Object.getPrototypeOf(c); Object.setPrototypeOf(c, null); const r = [is({}, c), is(1, c)]; Object.setPrototypeOf(c, up); return r; },
  "bound": c => { const b = c.bind(null); const o = Object.create(c.prototype); for (let i = 0; i < 100; i++) is(o, b); return [is(o, b), is({}, b), is(o, b.bind(null)), is(1, b)]; },
  "proxy of the class": c => { const p = new Proxy(c, {}); return [is(Object.create(c.prototype), p), is(1, p)]; },
  "proxy in the chain": c => { let n = 0; const p = new Proxy({}, { getPrototypeOf() { n++; return c.prototype; } }); return [is(p, c), is(Object.create(p), c), is(Object.create(Object.create(p)), c), n]; },
  "left changes": c => { const o = {}; const r = [is(o, c)]; Object.setPrototypeOf(o, c.prototype); r.push(is(o, c)); Object.setPrototypeOf(o, null); r.push(is(o, c)); return r; },
  "numbers in a pattern": c => readZero(c), "zero again": c => { c[0] = "null"; const r = readZero(c); delete c[0]; return [r, readZero(c)]; },
  "from above": c => { const up = Object.getPrototypeOf(c); if (up === Function.prototype) return "no"; return [is([], c), is(1, c)]; },
};
for (let round = 0; round < 2; round++) { const list = classes(); for (const [n, step] of Object.entries(steps)) { const v = warm(list); for (const c of list) { say(`${c.name} ${n}`, () => step(c)); say(`${c.name} after ${n}`, () => v.map(x => is(x, c))); } } }
for (const bad of [1, {}, null, "s", () => 1, { [Symbol.hasInstance]: () => 1 }, Object.create(class {}), new Proxy({}, {})]) { warm(classes()); say("not a class", () => is({}, bad)); }
if (vm) for (let r = 0; r < 3; r++) {
  const c = vm.createContext({}); const K = vm.runInContext("class K {}; globalThis.is = (a, b) => a instanceof b; K", c), A = vm.runInContext("Array", c), F = vm.runInContext("Function.prototype", c), is2 = vm.runInContext("is", c);
  for (let i = 0; i < 500; i++) { is(new K(), K); is([], A); is2([], Array); is2(new K(), K); is2({}, Object); is([], Array); }
  const own = Object.getOwnPropertyDescriptor(F, Symbol.hasInstance);
  say("another realm", () => [is(new K(), K), is([], A), is2([], Array), is2([], A), is({}, K), is(new A(), A), typeof own.value, own.writable]);
  say("own reaches into it", () => own.value.call(K, new K()));
}
class S { static [Symbol.hasInstance](x) { return x === 5; } } const sub = class extends S {}; warm([S, sub]); say("static", () => [is(5, S), is({}, S), is(5, sub), is(new S(), sub)]);
Symbol.x = 1; print(out.join("\n"));
