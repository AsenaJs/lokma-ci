"use strict";
/** Copies whose layouts are known (engine patch 0353): `script.js <first> <count>`, one line for each program, a number made of all that it saw. `Object.assign` onto names that are there, spread, `push(...list)` and `join` of one text, each often enough to be remembered and translated, while the objects change between learning and using:
 *  getters, setters, read-only and hidden names, frozen, sealed, prototypes, deleted names, more than four, symbols, numbers as names, one object as both, old values that hold the source, lists with holes, iterators of their own, changed `Array.prototype`. In the frame memory runs out in the middle as well. */
const [first = 0, count = 100] = process.argv.slice(2).map(Number);
let state = 0; const next = () => { state = (state + 0x6d2b79f5) | 0; let t = Math.imul(state ^ (state >>> 15), 1 | state); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const below = n => Math.floor(next() * n), one = l => l[below(l.length)];
let hash = 0; const note = v => { const s = String(v); for (let i = 0; i < s.length; i++) hash = Math.imul(hash ^ s.charCodeAt(i), 16777619) | 0; hash = Math.imul(hash ^ s.length, 16777619) | 0; };
const S = Symbol("s"), NAMES = ["a", "b", "c", "d", "e", "f", "g", "1", "0", S, "__proto__"]; let calls = [];
const value = v => typeof v === "function" ? "f" : typeof v === "symbol" ? "s" : v && typeof v === "object" ? Array.isArray(v) ? `[${v.length}]` : `{${Object.keys(v).length}}` : String(v);
const shown = o => `${Object.isExtensible(o) ? "" : "x"}${Reflect.ownKeys(o).slice(0, 14).map(k => { const d = Object.getOwnPropertyDescriptor(o, k); return `${String(k)}${d.writable ? "w" : ""}${d.enumerable ? "e" : ""}${d.configurable ? "c" : ""}:${"value" in d ? value(d.value) : "get" in d ? "G" : ""}`; }).join()}`;
const safe = f => { try { return f(); } catch (e) { return e.name; } };
const make = names => { const o = {}; for (const n of names) Object.defineProperty(o, n, { value: one([1, 2.5, "t", null, undefined, [1], { z: 1 }]), writable: true, enumerable: true, configurable: true }); return o; };
const some = most => { const l = [...NAMES], r = []; for (let n = below(most + 1); n > 0; n--) r.push(l.splice(below(l.length), 1)[0]); return r; };
const change = (o, all) => one([
  () => { o[one(NAMES.slice(0, 10))] = one([7, "n", all[below(all.length)]]); }, () => { delete o[one(NAMES)]; }, () => { Object.defineProperty(o, one(NAMES), { get() { calls.push("g"); return 5; }, set(v) { calls.push("s" + value(v)); }, enumerable: next() < 0.7, configurable: true }); },
  () => { Object.defineProperty(o, one(NAMES), { value: 3, writable: false, enumerable: true, configurable: true }); }, () => { Object.defineProperty(o, one(NAMES), { value: 4, writable: true, enumerable: false, configurable: true }); }, () => { Object.freeze(o); }, () => { Object.seal(o); }, () => { Object.preventExtensions(o); },
  () => { Object.setPrototypeOf(o, { set a(v) { calls.push("pa" + value(v)); }, get b() { calls.push("pb"); return 1; } }); }, () => { Object.setPrototypeOf(o, Object.freeze({ c: 1 })); }, () => { Object.setPrototypeOf(o, null); }, () => { Object.create(o).q = 1; }, () => { o.held = { source: all[below(all.length)] }; }])();
const assign = (t, s) => Object.assign(t, s), assign2 = (t, s, u) => Object.assign(t, s, u), spread = s => ({ ...s }), spread2 = (s, u) => ({ ...s, b: 1, ...u }), rest = ({ a, ...r }) => r;
const push = (l, m) => l.push(...m), push2 = (l, m) => l.push(1, ...m), pushOwn = l => l.push(...l), join = l => l.join(), join2 = (l, s) => l.join(s);
const listed = l => `${l.length}:${Object.keys(l).slice(0, 12).join("")}:${Array.prototype.slice.call(l, 0, 12).map(value).join()}${Object.isFrozen(l) ? "F" : ""}`;
const lists = () => [[], [1], ["t"], ["é", "ж"], [1, , 3], Array.from({ length: 40 }, (_, i) => i), Object.freeze([1, 2]), Object.seal([3]), (l => { Object.defineProperty(l, "length", { writable: false }); return l; })([4, 5]), new (class L extends Array { })(1, 2, 3), (l => { l[Symbol.iterator] = function* () { calls.push("i"); yield "own"; }; return l; })([1, 2]), (l => { l.more = 1; return l; })(["m"]), "text", new Set([1, 2]), new Uint8Array([9, 8]), (l => { l.length = 5; return l; })([1]), Object.setPrototypeOf([1, 2], null), Object.setPrototypeOf([6], { __proto__: Array.prototype, set 1(v) { calls.push("li"); } })];
for (let program = first; program < first + count; program++) {
  state = program * 7919 + 13; hash = program; calls = [];
  const layouts = Array.from({ length: 4 }, () => some(one([1, 2, 3, 4, 4, 5, 7]))); layouts.push([...layouts[0], ...some(2).filter(n => !layouts[0].includes(n))], [...some(3).filter(n => !layouts[1].includes(n)), ...layouts[1]]);
  const all = layouts.map(make);
  for (let round = 0; round < 40; round++) {
    const i = below(all.length), j = next() < 0.12 ? i : below(all.length), k = below(all.length), how = below(6), times = one([1, 4, 9, 14]);
    for (let n = 0; n < times; n++) {
      const t = next() < 0.3 ? all[i] : make(layouts[i]), s = next() < 0.4 ? all[j] : i === j ? t : make(layouts[j]);
      const r = safe(() => [() => assign(t, s), () => assign2(t, s, all[k]), () => spread(s), () => spread2(s, all[k]), () => rest(s), () => assign({}, s)][how]()); note(typeof r === "string" ? r : shown(r));
    }
    if (next() < 0.35) { const o = one(all); note(safe(() => change(o, all)) ?? "changed"); note(shown(o)); }
    const isShort = next() < 0.2;
    if (typeof withMemory === "function" && isShort) { const kept = state, t = make(layouts[i]), e = {}, s = make(layouts[j]); for (let bytes = 0; bytes < 500; bytes += 35) { withMemory(bytes, () => (assign(e, s), 0)); withMemory(bytes, () => (assign(t, s), 0)); } if (Reflect.ownKeys(t).length < layouts[i].length) console.log("WRONG a name is gone", program); state = kept; }
  }
  note(calls.join("")); calls = [];
  for (let round = 0; round < 14; round++) {
    const a = lists(), b = lists(), i = below(a.length), j = below(b.length), sep = one([undefined, "", "-", "é", 5, null, { toString() { calls.push("o"); return "+"; } }]);
    for (let n = 0; n < one([2, 6]); n++) { const l = a[i]; note(safe(() => push(l, b[j]))); if (n < 2) { note(safe(() => push2(l, b[j]))); note(l.length < 200 ? safe(() => pushOwn(l)) : ""); } if (typeof l !== "string" && l.length !== undefined) note(safe(() => listed(l))); note(safe(() => join2(a[2], sep))); note(safe(() => join(b[j]))); }
  }
  { const l = ["x"], around = { toString() { return "<" + l.join() + ">"; } }; note(l.join(around)); const m = [l]; l[0] = m; note(m.join() + l.join()); l[0] = "x"; note([["in"]].join(around)); note([l].toString() + l.toLocaleString()); }
  if (program % 10 === 9) {
    const was = Array.prototype[Symbol.iterator], proto = Object.getPrototypeOf([][Symbol.iterator]()), step = proto.next;
    Array.prototype[Symbol.iterator] = function () { calls.push("I"); return was.call(this); }; for (let n = 0; n < 6; n++) note(safe(() => { const l = [1]; push(l, [2, 3]); return listed(l); })); Array.prototype[Symbol.iterator] = was;
    proto.next = function () { calls.push("N"); return step.call(this); }; for (let n = 0; n < 6; n++) note(safe(() => { const l = [1]; push(l, [2, 3]); return listed(l); })); proto.next = step;
    Object.defineProperty(Array.prototype, 2, { set(v) { calls.push("S" + v); }, configurable: true }); for (let n = 0; n < 6; n++) note(safe(() => { const l = [1]; push(l, [2, 3]); return listed(l); })); delete Array.prototype[2];
    const theirs = Array.prototype.push; Array.prototype.push = function (...v) { calls.push("P" + v.length); return theirs.apply(this, v); }; for (let n = 0; n < 4; n++) note(safe(() => push([1], [2, 3]))); Array.prototype.push = theirs; for (let n = 0; n < 4; n++) note(safe(() => push([1], [2, 3])));
  }
  note(calls.join("")); console.log(program, hash);
}
