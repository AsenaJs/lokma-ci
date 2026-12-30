/** Objects of the host and long mixed runs through `JSON` (patches 0120, 0122): what a server does, with collections, realms and changed prototypes in between. */
const vm = require("node:vm"), say = (n, v) => console.log(n, v);
const often = (n, f) => { const all = new Set; for (let i = 0; i < 6; i++) { try { all.add(JSON.stringify(f())); } catch (e) { all.add(e.name); } } say(n, [...all].join(" | ").slice(0, 400)); };
often("url", () => new URL("http://a/b?c=1")); often("headers", () => new Headers({ a: "1", b: "2" })); often("buffer", () => ({ b: Buffer.from("ab"), a: 1 })); often("params", () => new URLSearchParams("a=1"));
often("env", () => Object.keys({ ...process.env }).length > 0 && typeof JSON.stringify(process.env)); often("error", () => { const e = new Error("x"); return { m: e.message, k: Object.keys(e) }; }); often("module", () => ({ j: JSON, m: Math, r: Reflect }));
often("raw", () => ({ a: JSON.rawJSON ? JSON.rawJSON("1e1000") : 1, b: 2 })); often("symbols", () => ({ [Symbol("s")]: 1, a: 1 })); often("private", () => new (class { #p = 1; a = 2; get p() { return this.#p; } }));
often("accessor made plain", () => { const o = { get a() { return 1; }, b: 2 }; Object.defineProperty(o, "a", { value: 3 }); return o; }); often("readonly", () => Object.defineProperty({ b: 1 }, "a", { value: 3, enumerable: true }));
often("function with names", () => Object.assign(() => 1, { a: 1 })); often("array with names", () => Object.assign([1], { a: 1 })); often("sealed", () => Object.seal({ a: 1, b: { c: 1 } }));
(async () => {
  const texts = []; for (let i = 0; i < 40; i++) { const o = { id: i, user: { id: i, name: "n" + i }, tags: ["a", { id: 1, name: "€" }], ["extra" + i % 5]: i % 3 ? { id: i } : null }; texts.push(await new Response(JSON.stringify(o)).text(), await Response.json(o).text(), JSON.stringify(await new Response(texts[0] ?? "{}").json())); }
  say("responses", Bun.hash(texts.join()).toString());
  let hash = "", seed = +process.argv[2] || 3; const next = n => (seed = seed * 48271 % 2147483647) % n, names = Array.from({ length: 30 }, (_, i) => ["name", "a name of some length ", "é", "€", ""][i % 5] + (i > 4 ? i : ""));
  const protos = [Object.prototype, null, { own: 1 }, { toJSON() { return "T"; } }, class {}.prototype, Object.create(null)];
  const c = vm.createContext({}), there = vm.runInContext("({ parse: JSON.parse, stringify: JSON.stringify, make: () => ({ }), proto: Object.prototype })", c);
  for (let i = 0; i < 30000; i++) {
    const make = d => { const o = next(9) ? {} : next(2) ? there.make() : Object.create(protos[next(6)]); for (let k = next(7); k > 0; k--) { const n = names[next(next(2) ? 4 : 30)], w = next(20); o[n] = w < 6 ? next(1000) : w < 10 ? "text" + next(9) : w < 13 && d ? make(d - 1) : w === 14 ? "€" : w === 15 ? undefined : w === 16 ? { toJSON() { if (next(2)) delete o[names[next(4)]]; else o[names[next(4)]] = "changed"; if (next(40) === 0) Bun.gc(true); return next(3) ? 1 : { name: 2 }; } } : w === 17 ? next(100) / 8 : null; } if (next(30) === 0) Object.defineProperty(o, "late", { enumerable: true, configurable: true, get() { delete o[names[0]]; return "g"; } }); if (next(40) === 0) delete o[names[next(4)]]; return o; };
    if (next(400) === 0) { const p = [Object.prototype, there.proto, protos[2]][next(3)]; p.toJSON ? delete p.toJSON : p.toJSON = function () { return Object.keys(this).length; }; }
    const o = make(2), J = next(5) ? JSON : there; let t; try { t = J.stringify(o); } catch (e) { t = e.name; } hash = Bun.hash(hash + t).toString();
    if (typeof t === "string") { let u; try { const back = J.parse(t); u = Object.getPrototypeOf(back) === (J === JSON ? Object.prototype : there.proto) || typeof back !== "object" || Array.isArray(back); if (next(3) === 0 && back) back.more = 1; hash = Bun.hash(hash + u + JSON.stringify(back)).toString(); } catch (e) { hash = Bun.hash(hash + e.name).toString(); } }
    if (i % 5000 === 4999) say("random up to " + i, hash);
  }
  delete Object.prototype.toJSON;
})();
