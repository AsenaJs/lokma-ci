const print = globalThis.console ? console.log : globalThis.print; const collect = () => globalThis.Bun?.gc(true);
let seed = +(globalThis.process?.argv?.[2] ?? 1) * 104729; const rnd = n => { seed = (Math.imul(seed, 1664525) + 1013904223) | 0; return (seed >>> 8) % n; }, pick = l => l[rnd(l.length)];
let h = 0; const lines = globalThis.process?.argv?.[3] ? [] : null; let now = ""; const add = v => { const s = String(v); lines?.push(now + s); for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0; };
const syms = [Symbol("p"), Symbol("q"), Symbol.toStringTag, Symbol.hasInstance], names = ["a", "b", "c", "d", "e", "f", "length", "next", "toString", "4294967294", ...syms];
const m = (a, b) => new Function(...a.split(","), b), safe = f => { try { const v = f(); return typeof v === "function" ? "f" : Object(v) === v ? "o" + Reflect.ownKeys(v).length : String(v); } catch (e) { return e.name; } };
const get = m("o,k", "return o[k]"), has = m("o,k", "return k in o"), put = m("o,k,v", "'use strict'; o[k] = v"), loose = m("o,k,v", "o[k] = v"), is = m("a,b", "return a instanceof b"), field = m("R,k", "return class extends R { [k] = 'field' }")
const named = Object.fromEntries(names.slice(0, 9).map(k => [k, [m("o", `return o.${k}`), m("o,v", `'use strict'; o.${k} = v`), m("o", `return '${k}' in o`), m("o", `const { ${k}: x = 'none' } = o; return x`)]]));
const Give = class { constructor(o) { return o; } }, fields = names.map(k => field(Give, k));
let tick = 0; const objects = [];
const birth = () => { const p = rnd(3) && objects.length ? pick(objects) : pick([Object.prototype, null, Array.prototype, Function.prototype]); const o = pick([() => Object.create(p), () => Object.create(p), () => Object.create(p), () => ({ a: 1, b: tick }), () => ({ a: 1, b: tick, c: 3 }), () => [1, 2], () => function () {}, () => class { static a = 1; }, () => new (pick(objects.filter(x => typeof x === "function" && x.prototype && Object(x.prototype) === x.prototype)) ?? Object)(), () => new Proxy({ a: tick, d: 1 }, { setPrototypeOf() { return false; } }), () => new Uint8Array(2), () => new String("ab")])(); return o; };
for (let i = 0; i < 24; i++) objects.push(birth());
const change = [
  () => put(pick(objects), pick(names), ++tick), () => loose(pick(objects), pick(names), ++tick), () => { const k = pick(Object.keys(named)); named[k][1](pick(objects), ++tick); }, () => delete pick(objects)[pick(names)],
  () => Object.setPrototypeOf(pick(objects), rnd(5) ? pick(objects) : null), () => { const t = ++tick; Object.defineProperty(pick(objects), pick(names), { get() { return t; }, set(v) { add("set" + v + t); }, configurable: true, enumerable: !rnd(2) }); },
  () => { const t = ++tick, o = pick(objects), k = pick(names); Object.defineProperty(o, k, { get() { delete o[k]; o.b = t; return t; }, configurable: true }); }, () => Object.defineProperty(pick(objects), pick(names), { value: ++tick, writable: !rnd(2), configurable: true, enumerable: !rnd(2) }),
  () => { if (!rnd(6)) Object[pick(["freeze", "seal", "preventExtensions"])](pick(objects)); }, () => Object.assign(pick(objects), pick(objects)), () => Object.assign(pick(objects), { a: ++tick, c: 2, f: 3 }), () => { objects[rnd(24)] = birth(); }, () => { objects[rnd(24)] = birth(); },
  () => new (pick(fields))(pick(objects)), () => { const f = pick(objects); if (typeof f === "function") f.prototype = pick(objects); }, () => { if (!rnd(12)) collect(); }, () => { objects[rnd(24)] = { ...pick(objects), a: ++tick }; },
];
for (let step = 0; step < 2500; step++) {
  now = "step " + step + " change: "; const changing = pick(change); if (lines) now += String(changing).slice(0, 110) + " => "; add(safe(changing)); now = "step " + step + " ";
  for (let i = 0; i < 14; i++) { const o = pick(objects), k = pick(names); add(safe(() => get(o, k))); add(safe(() => has(o, k))); add(safe(() => is(o, pick(objects)))); const n = pick(Object.keys(named)); add(safe(() => named[n][0](o))); add(safe(() => named[n][2](o))); add(safe(() => named[n][3](o))); if (typeof o !== "function") for (const x of [0, 1]) add(safe(() => get(o, k))); }
  if (step % 40 === 0) for (const o of objects) add(safe(() => Reflect.ownKeys(o).map(String).join()));
}
if (lines) print(lines.join("\n")); print(`${h}`);
