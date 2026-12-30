/// A write that hides a plain value of the prototype, where the engine or the program could notice that it was remembered. The output has to be that of the stock bun. ROUNDS (3000) warm each place.
const ROUNDS = Number(process.env.ROUNDS ?? 3000), out = [];
const say = (name, value) => out.push(`${name}: ${typeof value === "string" ? value : JSON.stringify(value)}`);
const tried = f => { try { return f(); } catch (e) { return `${e.name}: ${e.message}`; } };
const own = (o, k) => { const d = Object.getOwnPropertyDescriptor(o, k); return d ? `${"value" in d ? (typeof d.value === "function" ? "f" : String(d.value)) : "accessor"} ${+!!d.writable}${+!!d.enumerable}${+!!d.configurable}` : "none"; };
const warm = f => { let last; for (let i = 0; i < ROUNDS; i++) last = f(i); return last; };

const iterate = by => { const l = [1, 2, 3]; if (by) l[Symbol.iterator] = by; return l; };
const twice = function* () { for (let i = 0; i < this.length; i++) { yield this[i]; yield this[i]; } };
warm(() => iterate(twice));
say("an array with its own iterator", [[...iterate(twice)], [...iterate()], Array.from(iterate(twice)), Math.max(...iterate(twice)), (([a, b]) => [a, b])(iterate(twice)), new Set(iterate(twice)).size]);
const mapped = () => { const l = [1, 2, 3]; l.map = () => "own map"; l.constructor = { [Symbol.species]: function () { this.mine = true; } }; return l; };
warm(mapped);
say("an array with its own map and constructor", [mapped().map(x => x), Reflect.ownKeys(mapped().filter(() => true)).join(), own(mapped(), "map")]);

const thenable = v => { const p = Promise.resolve(1); p.then = function (f) { return Promise.prototype.then.call(Promise.resolve(v), f); }; return p; };
warm(thenable);
const asked = [];
const built = v => { const p = Promise.resolve(v); p.constructor = function (run) { asked.push("species"); return new Promise(run); }; return p; };
warm(built);

const failed = m => { const e = new TypeError("first"); e.name = "Mine"; e.message = m; e.toString = () => `own ${m}`; return e; };
warm(failed);
say("an error", [String(failed("x")), Error.prototype.toString.call(failed("y")), own(failed("z"), "name"), own(failed("z"), "message")]);

const regexp = () => { const r = /a/g; r.exec = () => null; return r; };
warm(regexp);
say("a pattern with its own exec", ["aaa".replace(regexp(), "b"), regexp().test("a"), "aaa".replace(/a/g, "b")]);
const date = () => { const d = new Date(0); d.toJSON = () => "own"; d.valueOf = () => 7; return d; };
warm(date);
say("a date", [JSON.stringify({ d: date() }), +date(), own(date(), "toJSON")]);
const map = () => { const m = new Map([[1, 2]]); m.get = () => "own get"; m.set = () => "own set"; return m; };
warm(map);
say("a map", [map().get(1), map().set(1), Map.prototype.get.call(map(), 1)]);

const func = () => { const f = function (a, b) {}; f.call = () => "own call"; f.apply = () => "own apply"; f.bind = () => "own bind"; f.toString = () => "own text"; return f; };
warm(func);
say("a function", [func().call(1), func().apply(1), func().bind(1), String(func())]);
const below = () => { "use strict"; const o = Object.create(function named(a) {}); o.name = 1; return o; };
say("below a function, name", [tried(() => own(warm(below), "name")), tried(() => own(below(), "name"))]);

for (const [name, proto, key] of [["Math", Math, "max"], ["Array.prototype", Array.prototype, "flatMap"], ["globalThis", globalThis, "parseInt"], ["globalThis late", globalThis, "WeakRef"], ["Reflect", Reflect, "ownKeys"], ["JSON", JSON, "parse"], ["process", process, "cwd"], ["a list", [1, 2, 3], "length"], ["bytes", new Uint8Array(4), "length"], ["a text", new String("abc"), "length"], ["arguments", (function () { return arguments; })(1, 2), "length"]]) {
  const put = () => { const o = Object.create(proto); o[key] = 5; return o; };
  say(`below ${name}`, tried(() => `${own(put(), key)} | ${own(warm(put), key)} | ${typeof proto[key]}`));
}

{
  class K { a() {} b() {} }
  const make = change => { const o = new K(); o.a = change ? (change(), 1) : 1; o.b = 2; return o; };
  warm(() => make());
  say("the prototype changes while the value is made", tried(() => { const o = make(() => Object.defineProperty(K.prototype, "a", { set(v) { this.seen = v; }, configurable: true })); return [own(o, "a"), own(o, "seen"), own(o, "b")]; }));
  say("and stays so", tried(() => { const o = make(); return [own(o, "a"), own(o, "seen")]; }));
  Object.defineProperty(K.prototype, "a", { value: 1, writable: true, configurable: true });
  say("a value again", [own(make(), "a"), own(warm(() => make()), "a")]);
  say("locked while the value is made", tried(() => { "use strict"; return own(make(() => Object.freeze(K.prototype)), "a"); }));
}
{
  class A { m() {} } class B extends A {} class C extends B {}
  const make = () => { const o = new C(); o.m = 1; return o; };
  warm(make);
  Object.defineProperty(B.prototype, "m", { get() { return "between"; }, set(v) { this.caught = v; }, configurable: true });
  say("a setter comes between", [own(make(), "m"), own(make(), "caught")]);
  warm(make); delete B.prototype.m; say("and goes", [own(make(), "m"), own(make(), "caught")]);
  warm(make); Object.setPrototypeOf(B.prototype, Object.freeze({ m: 1 })); say("another chain, locked", tried(() => { "use strict"; return own(make(), "m"); }));
}
{
  const proto = { x: 0 }, put = f => { const o = Object.create(proto); if (f) f(o); o.x = 1; return o; };
  warm(() => put());
  say("no more properties", [tried(() => own(put(Object.preventExtensions), "x")), tried(() => own(put(Object.seal), "x")), tried(() => own(put(Object.freeze), "x"))]);
  const child = o => Object.create(o); const p = put(child); say("a prototype itself", own(p, "x"));
  let held = put(); const inner = Object.create(held); held.x = 9; say("read through a prototype that hides", [inner.x, own(inner, "x")]);
  const byKey = k => { const o = Object.create({ p: 0, q: 0, 7: 0 }); o[k] = 1; return o; };
  warm(i => byKey(["p", "q", 7][i % 3])); say("in brackets", ["p", "q", 7, "r"].map(k => own(byKey(k), k)));
}
{
  const names = []; for (let i = 0; i < 400; i++) names.push(`k${i}`);
  const wide = Object.fromEntries(names.map(n => [n, 0])), fill = () => { const o = Object.create(wide); for (const n of names) o[n] = n; return o; };
  for (let i = 0; i < 40; i++) fill();
  const o = fill(); say("400 names that hide", [Object.keys(o).length, names.every(n => o[n] === n), names.every(n => wide[n] === 0), Object.keys(o).join() === names.join()]);
}
{
  const whole = v => ({ value: `made of ${v}`, writable: true, enumerable: true, configurable: true });
  const once = { set lazy(v) { Object.defineProperty(this, "lazy", whole(v)); } }, trap = new Proxy({}, { set: (t, k, v, r) => Reflect.defineProperty(r, k, whole(v)) }), far = Object.create(Object.create(once));
  class Sub extends (class { set lazy(v) { Object.defineProperty(this, "lazy", whole(v)); } }) { constructor(v) { super(); this.lazy = v; } }
  for (const [name, make] of [["a setter", v => { const o = Object.create(once); o.lazy = v; return o; }], ["a trap", v => { const o = Object.create(trap); o.lazy = v; return o; }], ["a setter far below", v => { const o = Object.create(far); o.lazy = v; return o; }], ["a setter of a class", v => new Sub(v)], ["a setter, in brackets", v => { const o = Object.create(once); o[["lazy"][0]] = v; return o; }]])
    say(`${name} that makes the property itself`, [make(1).lazy, warm(make).lazy, make(2).lazy, own(make(3), "lazy")]);
}
const a = await thenable(5), b = await built(6).then(v => v);
say("a promise with its own then and constructor", [a, b, asked.length]);
console.log(out.join("\n"));
