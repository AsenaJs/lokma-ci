/** Attacks the remembered names of `JSON.stringify` (patch 0120). Each case runs several times, so that the short way is open. Prints one line for each case. */
const vm = require("node:vm");
const say = (name, value) => console.log(name, typeof value === "string" && value.length > 300 ? value.length + ":" + Bun.hash(value) : value);
const often = (name, make, ...rest) => {
  let last, all = new Set();
  for (let i = 0; i < 12; i++) {
    try { last = JSON.stringify(make(i), ...rest); } catch (e) { last = e.name; }
    all.add(last);
  }
  say(name, [...all].join(" | "));
};
const names = ["", "\"", "\\", "\n", "\u0000", "\u007f", "\u0080", "é", "€", "\ud800", "\udc00x", "__proto__", "0", "01", "-0", "4294967295", "4294967294", "1.5", "a\"b", "a".repeat(15), "a".repeat(16), "a".repeat(17), "x".repeat(1020), "x".repeat(1021), "x".repeat(2000), "constructor", "toString", "toJSO", "length"];
names.forEach((n, i) => {
  often("name " + i, () => { const o = {}; Object.defineProperty(o, n, { value: 1, enumerable: true, writable: true, configurable: true }); o.z = "t"; return o; });
  often("name after " + i, () => { const o = { a: "\u20ac", b: 1 }; Object.defineProperty(o, n, { value: [n], enumerable: true, writable: true, configurable: true }); o.c = 3; return o; });
});
for (const k of [47, 48, 49, 100]) often("count " + k, () => Object.fromEntries(Array.from({ length: k }, (_, i) => ["p" + i, i % 3 ? i : "s" + i])));
often("free inner", () => { const o = { a: 1, b: { x: { toJSON() { delete o.b; o.b = 1; Bun.gc(true); return "J"; } }, y: "still" + Math.random().toFixed(0).length }, c: 3 }; return o; });
often("free own value", () => { const o = { a: 1, b: { deep: { toJSON() { o.b = null; o.c = undefined; for (let i = 0; i < 300; i++) ({ i, j: [i] }); Bun.gc(true); return { k: 1 }; } }, y: ["q", { z: 5 }] }, c: "c" }; return o; });
often("free itself", () => { let holder = [{ a: { toJSON() { holder.length = 0; holder.push(5); Bun.gc(true); for (let i = 0; i < 300; i++) ({ a: "n", b: i, c: i }); return "gone"; } }, b: "text " + holder, c: [1, 2] }]; return holder; });
often("append in the middle", () => { const o = { a: { toJSON() { o.n = 1; return 1; } }, b: 2 }; return o; });
often("freeze in the middle", () => { const o = { a: { toJSON() { Object.freeze(o); return 1; } }, b: 2 }; return o; });
often("hide in the middle", () => { const o = { a: { toJSON() { Object.defineProperty(o, "b", { enumerable: false }); return 1; } }, b: 2, c: 3 }; return o; });
often("getter in the middle", () => { const o = { a: { toJSON() { Object.defineProperty(o, "b", { get() { delete o.c; return "g"; } }); return 1; } }, b: 2, c: 3 }; return o; });
often("prototype in the middle", () => { const o = { a: { toJSON() { Object.setPrototypeOf(o, { b: "from proto", toJSON() { return "no"; } }); delete o.b; return 1; } }, b: 2, c: { d: 1 } }; return o; });
often("toJSON on Object.prototype in the middle", () => {
  delete Object.prototype.toJSON;
  return { a: { toJSON() { Object.prototype.toJSON = function (k) { return "P" + k; }; return 1; } }, b: { x: 1 }, c: { x: 1 } };
});
delete Object.prototype.toJSON;
often("after it was taken back", () => ({ a: 1, b: { x: 1 }, c: { x: 1 } }));
often("nested stringify changes the same layout", () => { const o = { a: { toJSON() { return JSON.stringify({ a: 1, b: { x: 1 }, c: 2 }); } }, b: "€", c: 2 }; return o; });
often("value becomes wide", () => ({ a: "n", b: "€".repeat(30), c: 1, d: { a: "n", b: "é", c: 2 } }));
often("indent", () => ({ a: 1, b: { a: 1, b: 2 } }), null, 2);
often("indent text", () => ({ a: 1, b: { a: 1, b: 2 } }), null, "€");
often("list", () => ({ a: 1, b: { a: 1, b: 2, c: 3 }, c: 3 }), ["c", "a", "a", 1]);
often("function", () => ({ a: 1, b: { a: 1, b: 2, c: 3 }, c: 3 }), function (k, v) { if (k === "a" && this.c) delete this.c; return v; });
often("other order", i => i % 2 ? { a: 1, b: 2 } : { b: 2, a: 1 });
often("dictionary", () => { const o = { a: 1, b: 2, c: 3 }; delete o.a; o.a = 4; return o; });
often("proxy", () => new Proxy({ a: 1, b: { a: 1 } }, {}));
often("proxy as prototype", () => Object.create(new Proxy({}, { get: (t, k) => k === "toJSON" ? () => "seen" : undefined }), { a: { value: 1, enumerable: true } }));
often("prototype gets a proxy above it", i => { class A { constructor() { this.a = 1; } } const o = new A; JSON.stringify(o); JSON.stringify(o); if (i > 5) Object.setPrototypeOf(A.prototype, { toJSON: () => "up" }); return o; });
often("null prototype", () => Object.assign(Object.create(null), { a: 1, b: { c: 1 } }));
often("null prototype with toJSON", () => Object.assign(Object.create(null), { a: 1, toJSON() { return "own"; } }));
often("values", () => ({ a: -0, b: NaN, c: 1e21, d: 1.5, e: true, f: null, g: undefined, h: () => 1, i: Symbol(), j: new Date(0), k: Object(1), l: Object("s"), m: Object(false), n: [], o: {}, p: new Map, q: /x/, r: new Uint8Array(3) }));
often("bigint", () => ({ a: 1, b: 1n }));
often("cycle", () => { const o = { a: 1, b: {} }; o.b.o = o; return o; });
often("rope", () => { let s = "x".repeat(5000); s += "€"; return { a: s, b: s + "y" }; });
const there = vm.createContext({});
for (let i = 0; i < 4; i++) vm.runInContext("var o = { a: 1, b: { c: 1 } }; JSON.stringify(o)", there);
vm.runInContext("Object.prototype.toJSON = () => 'there'", there);
say("realm", vm.runInContext("JSON.stringify(o)", there) + JSON.stringify(there.o) + JSON.stringify({ a: 1, b: { c: 1 } }));
let deep = {}; for (let i = 0; i < 400; i++) deep = { a: i, b: deep, c: "e" };
often("deep", () => deep);
let hash = "";
for (let r = 0; r < 3; r++) for (let i = 0; i < 400; i++) { const o = { ["k" + i]: i, ["m" + i % 7]: { ["k" + (i * 7) % 400]: "v" } }; hash = Bun.hash(hash + JSON.stringify(o) + JSON.stringify(o)).toString(); if (i % 131 === 0) Bun.gc(true); }
say("many layouts", hash);
const record = { identifier: 1, description: "text", quantity_of_things: 3, available: true }, t0 = performance.now();
for (let i = 0; i < 200000; i++) JSON.stringify(record);
console.error("200,000 records", Math.round(performance.now() - t0), "ms");
