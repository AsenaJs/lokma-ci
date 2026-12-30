/** Attacks `Object.keys`, `values`, `entries`, the spread and `Object.assign` (engine patch 0264): random objects with random histories, each answer beside the
 *  same written out by the names of `Reflect.ownKeys`, what a script hears on the way, and prototypes that change in between. Prints every difference and a sum
 *  that has to be the same in the stock `bun`. attack-names-and-copies.js [first number] [rounds]; ALL=1 prints each line. */
const seed = Number(process.argv[2] ?? 1), rounds = Number(process.argv[3] ?? 20000);
let state = seed * 2654435761 >>> 0 || 1;
const below = n => { state ^= state << 13; state >>>= 0; state ^= state >>> 17; state ^= state << 5; state >>>= 0; return state % n; }, pick = l => l[below(l.length)];
const symbols = [Symbol("one"), Symbol("two"), Symbol.iterator, Symbol.toStringTag], names = ["a", "b", "c", "casing", "escape", "inline", "start", "length", "name", "0", "1", "7", "01", "-1", "4294967294", "4294967295", "9x", "", "€", "constructor", "toString", "__proto__x", ...symbols];
const values = [1, 2.5, "text", undefined, null, true, 10n, "€"], log = [];
const text = v => typeof v === "symbol" ? String(v) : typeof v === "bigint" ? v + "n" : typeof v === "string" ? JSON.stringify(v) : Array.isArray(v) ? "[" + v.map(text) + "]" : typeof v === "object" && v ? "{" + Object.keys(v).length + "}" : String(v);
const hear = (what, v) => (log.push(what), v);
const parents = [Object.prototype, null, { up: 1 }, Object.create({ far: 1 })], classes = [class { a = 1; #p = 2; b = 3; }, class extends Array {}, class { get casing() { return 1; } start = 2; }];
const born = () => { switch (below(12)) { case 0: return [1, , 3]; case 1: return new (pick(classes))(); case 2: return Object.create(pick(parents)); case 3: return Object.assign(() => 1, { x: 1 }); case 4: return new String("ab"); case 5: return new Uint8Array(2); case 6: return (function () { return arguments; })(1, 2); case 7: return { casing: 1, escape: 2, inline: 3, start: 4 }; case 8: return { a: 1, b: 2 }; case 9: return new Map([[1, 2]]); case 10: { const t = { a: 1, b: 2, 5: 3 }; return new Proxy(t, { ownKeys: x => hear("keys", Reflect.ownKeys(x)), get: (x, k) => hear("get " + String(k), x[k]), getOwnPropertyDescriptor: (x, k) => hear("own " + String(k), Reflect.getOwnPropertyDescriptor(x, k)) }); } default: return {}; } };
const steps = [];
const change = (o, step) => { const [how, name, value, other] = step; try { switch (how) {
  case 0: case 1: case 2: case 3: o[name] = value; break; case 4: delete o[name]; break; case 5: Object.defineProperty(o, name, { value, enumerable: false, configurable: true, writable: true }); break;
  case 6: Object.defineProperty(o, name, { get() { return hear("read " + String(name), value); }, enumerable: true, configurable: true }); break; case 7: Object.defineProperty(o, name, { value, enumerable: true }); break;
  case 8: Object.defineProperty(o, name, { enumerable: true, configurable: true, get() { hear("change", 0); delete this[other]; this.late = 1; try { Object.defineProperty(this, "b", { enumerable: false }); } catch {} return value; } }); break; case 9: Object[pick2[value === 1 ? 0 : 1]](o); break; } } catch {} };
const pick2 = ["freeze", "preventExtensions"];
const usual = (o, kind) => { const out = []; for (const k of Reflect.ownKeys(o)) { if (typeof k !== "string") continue; const d = Reflect.getOwnPropertyDescriptor(o, k); if (!d || !d.enumerable) continue; out.push(kind === "keys" ? k : kind === "values" ? o[k] : [k, o[k]]); } return out; };
const copied = (t, o, assigns) => { for (const k of Reflect.ownKeys(o)) { const d = Reflect.getOwnPropertyDescriptor(o, k); if (!d || !d.enumerable) continue; if (assigns) { "use strict"; if (!Reflect.set(t, k, o[k], t)) throw new TypeError("assign"); } else Object.defineProperty(t, k, { value: o[k], writable: true, enumerable: true, configurable: true }); } return t; };
const whole = o => Reflect.ownKeys(o).map(k => { const d = Reflect.getOwnPropertyDescriptor(o, k); return String(k) + ":" + ("value" in d ? text(d.value) : "getter") + +!!d.writable + +d.enumerable + +d.configurable; }).join() + "|" + parents.indexOf(Object.getPrototypeOf(o)) + Object.isExtensible(o);
const attempt = f => { log.length = 0; let r; try { r = f(); } catch (e) { r = "threw " + e.name; } return r + " " + log.join(); };
let hash = "", different = 0, lines = 0;
const compare = (what, a, b) => { lines++; if (a !== b && different++ < 6) console.log("DIFFERENT", what, "\n  ", a.slice(0, 400), "\n  ", b.slice(0, 400)); if (process.env.ALL) console.log(what, a); hash = Bun.hash(hash + a).toString(36); };
for (let i = 0; i < rounds; i++) {
  const history = Array.from({ length: below(9) }, () => [below(24) < 18 ? below(4) : below(10), pick(names), pick(values), pick(names)]), first = state;
  const make = () => { const kept = state; state = first; const o = born(); state = kept; for (const s of history) change(o, s); return o; };
  const disturbed = below(9) === 0 ? pick(["casing", "a", "inline", "late"]) : null, how = below(3);
  if (disturbed) Object.defineProperty(Object.prototype, disturbed, how === 0 ? { configurable: true, set(v) { hear("set " + disturbed, 0); } } : how === 1 ? { configurable: true, value: 0, writable: false } : { configurable: true, value: 0, writable: true });
  for (const kind of ["keys", "values", "entries"]) compare(kind, attempt(() => text(Object[kind](make()))), attempt(() => text(usual(make(), kind))));
  const target = pick([() => ({}), () => ({}), () => ({ a: 0, inline: 0 }), () => Object.create(null), () => Object.create(parents[2]), () => Object.preventExtensions({}), () => Object.freeze({ a: 1 })]);
  compare("spread", attempt(() => whole({ ...make() })), attempt(() => whole(copied({}, make(), false))));
  compare("assign", attempt(() => whole(Object.assign(target(), make()))), attempt(() => whole(copied(target(), make(), true))));
  compare("named", attempt(() => whole({ ...make(), inline: 5, a: 6 })), attempt(() => { const o = copied({}, make(), false); Object.defineProperty(o, "inline", { value: 5, writable: true, enumerable: true, configurable: true }); Object.defineProperty(o, "a", { value: 6, writable: true, enumerable: true, configurable: true }); return whole(o); }));
  if (disturbed) delete Object.prototype[disturbed];
}
console.log(`${rounds} rounds, ${lines} answers, ${different} differences, ${hash}`);
