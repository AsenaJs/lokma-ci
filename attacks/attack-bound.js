/** Bound functions, and functions of the engine that get too few arguments, called from machine code (0268). Random callees, bindings, arguments and ways to call. `attack-bound.js [first] [count]` prints one line for each program; the same in the stock `bun`, with the JIT and without. */
const [first = 1, count = 300] = process.argv.slice(2).map(Number);
globalThis.process?.on?.("unhandledRejection", () => {});
let seed = 0;
const next = n => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 16) % n; };
const pick = list => list[next(list.length)];
const log = [], after = [];
const show = v => { try { return typeof v === "function" ? `f:${v.name}/${v.length}` : typeof v === "symbol" ? String(v) : typeof v === "bigint" ? `${v}n` : Object.is(v, -0) ? "-0" : v instanceof Error ? `${v.name}:${v.message.slice(0, 40)}` : v === globalThis ? "global" : v && typeof v === "object" ? (Array.isArray(v) ? `[${v.map(show)}]` : v instanceof Promise ? "promise" : `{${Object.keys(v).map(k => k + ":" + show(v[k]))}}`) : typeof v === "string" ? JSON.stringify(v.slice(0, 60)) + v.length : `${typeof v}:${v}`; } catch (e) { return "unshown"; } };
const thrower = { valueOf() { log.push("asked"); throw new RangeError("no"); }, toString() { log.push("said"); throw new RangeError("no"); } };
const counter = { n: 0, valueOf() { return ++this.n % 5; } };
const values = [() => undefined, () => null, () => 0, () => -0, () => 1.5, () => "12", () => "x", () => 7n, () => Symbol.iterator, () => [1, 2], () => ({ v: 3 }), () => thrower, () => counter, () => NaN, () => true, () => a => a];
const strict = function (a, b) { "use strict"; return [this, a, b, arguments.length, new.target === undefined]; };
const sloppy = function (a, b) { a = [a]; return [typeof this, a, b, arguments.length, arguments[0]]; };
const callees = {
  strict: () => strict, sloppy: () => sloppy, arrow: () => (a, b = "d", ...r) => [a, b, r.length], keeps: () => function (a) { return () => [this, a]; }, throws: () => function (a) { throw new TypeError(show(a)); },
  catches: () => function (a) { try { return a.b.c; } catch (e) { return [e.name, this]; } finally { a = 1; } }, large: () => function (a, b, c, d, e, f, g, h, i, j) { let k = [a, b, c, d], l = [e, f, g, h, i, j], m = 0; for (const x of k) m += x === undefined ? 1 : 2; return [m, l.length, this]; },
  method: () => ({ m(a) { return [this, a, super.toString === Object.prototype.toString]; } }).m, getter: () => Object.getOwnPropertyDescriptor(class { get x() { return this?.v; } }.prototype, "x").get, klass: () => class A { constructor(a) { this.a = a; } }, async: () => async function (a) { return this; }, generator: () => function* (a) { yield this; yield a; },
  proxy: () => new Proxy(strict, {}), trap: () => new Proxy(strict, { apply(t, self, args) { return ["trap", self, args.length]; } }), revoked: () => { const r = Proxy.revocable(strict, {}); after.push(r.revoke); return r.proxy; },
  round: () => Math.round, atan2: () => Math.atan2, max: () => Math.max, number: () => Number, string: () => String, boolean: () => Boolean, object: () => Object, array: () => Array, date: () => Date, map: () => Map, symbol: () => Symbol, bigint: () => BigInt, parse: () => JSON.parse, stringify: () => JSON.stringify, isArray: () => Array.isArray, from: () => Array.from,
  slice: () => String.prototype.slice, padEnd: () => String.prototype.padEnd, at: () => Array.prototype.at, indexOf: () => Array.prototype.indexOf, push: () => Array.prototype.push, reduce: () => Array.prototype.reduce, splice: () => Array.prototype.splice, fill: () => Array.prototype.fill, call: () => Function.prototype.call, apply: () => Function.prototype.apply, bindIt: () => Function.prototype.bind, keys: () => Object.keys, assign: () => Object.assign, define: () => Object.defineProperty, create: () => Object.create, parseInt: () => parseInt, isNaN: () => isNaN, fromCharCode: () => String.fromCharCode, regexp: () => RegExp, test: () => RegExp.prototype.test, error: () => Error, reflectApply: () => Reflect.apply, construct: () => Reflect.construct, encode: () => encodeURIComponent, resolve: () => Promise.resolve,
};
const ways = {
  plain: (f, a) => a.length === 0 ? f() : a.length === 1 ? f(a[0]) : a.length === 2 ? f(a[0], a[1]) : f(a[0], a[1], a[2]),
  method: (f, a) => { const o = { f, v: "o" }; return a.length === 0 ? o.f() : a.length === 1 ? o.f(a[0]) : a.length === 2 ? o.f(a[0], a[1]) : o.f(a[0], a[1], a[2]); },
  goes: (f, a) => { const o = { f }; const g = () => { const r = o.f; o.f = null; f = null; return r(a[0]); }; return g(); },
  spread: (f, a) => f(...a), twice: (f, a) => [f(a[0]), f(a[1])], nested: (f, a) => f(f(a[0])), isNew: (f, a) => new f(a[0]), through: (f, a) => f.call("self", a[0], a[1]), list: (f, a) => a.map(x => f(x)), argument: (f, a) => { let x = a[0]; return [f(x, x = 5), x]; },
};
const names = Object.keys(callees);
for (let number = first; number < first + count; number++) {
  seed = number * 7919;
  const name = pick(names), callee = callees[name](), given = Array.from({ length: next(4) }, () => pick(values)()), way = pick(Object.keys(ways)), self = pick([undefined, null, 5, "abc", [3, 1, 2], { v: 1 }, /a/g, Math])
  let f = callee, how = "as it is", layers = next(4);
  for (let i = 0; i < layers; i++) { const extra = next(3) ? [] : [pick(values)()]; f = Function.prototype.bind.call(f, i ? "outer" : self, ...extra); how = `bound ${layers}`; }
  while (after.length) after.pop()();
  let answer = "";
  log.length = 0; counter.n = 0;
  for (let turn = 0; turn < 40; turn++) { let r; try { r = show(ways[way](f, given)); } catch (e) { r = `threw ${show(e)}`; } if (turn === 0 || turn === 39) answer += ` | ${r}`; }
  console.log(`${number} ${name} ${how} ${way} ${given.length}:${answer.slice(0, 300)} ${log.length}`);
}
