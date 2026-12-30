/** Attacks the layouts that `JSON.parse` remembers between documents (patch 0122). */
const vm = require("node:vm");
const say = (name, value) => console.log(name, typeof value === "string" && value.length > 300 ? value.length + ":" + Bun.hash(value) : value);
const show = v => { const seen = []; const walk = o => { if (o && typeof o === "object") { seen.push(Object.getPrototypeOf(o) === Object.prototype ? "O" : Array.isArray(o) ? "A" : "?"); for (const k of Reflect.ownKeys(o)) { const d = Object.getOwnPropertyDescriptor(o, k); seen.push(JSON.stringify(k), +d.writable, +d.enumerable, +d.configurable); walk(d.value); } } else seen.push(Object.is(o, -0) ? "-0" : typeof o + String(o)); }; walk(v); return seen.join(); };
const parse = (t, r) => { try { return show(JSON.parse(t, r)); } catch (e) { return e.name; } };
const docs = ['{"a":1,"b":2}', '{"a":1,"b":2,"c":3}', '{"a":1}', '{"b":1,"a":2}', '{"a":1,"a":2}', '{"a":1,"b":2,"a":3}', '{"a":1,"b":2,"b":3}', '{"__proto__":1,"a":2}', '{"a":1,"__proto__":{"b":1}}', '{"__proto__":null,"__proto__":3}', '{"0":1,"a":2}', '{"a":1,"0":2}', '{"-0":1,"a":2}', '{"a":1,"-0":2}', '{"":1}', '{"a":1,"":2}', '{"a":{"a":1,"b":2},"b":{"a":1,"b":3}}', '{"a":[{"a":1},{"a":1,"b":2},{"b":2}],"b":[]}', '{"a":1,"b"', '{"a":1,"b":', '{"a":1,"b":2', '{"a":1,"b":2,', '{"a":1,"b":2,}', '{"a":1,"b":{"a":1', '{"\\u0061":1,"b":2}', '{"a":1,"\\u0062":2}', '{"€":1,"a":2}', '{"a":1,"€":2}', '{"a":1,"b\\u0000":2}', '{"a":1,"bb":2}', '{"a":"\\ud800","b":2}', '{}', '{"a":{}}', '[{"a":1,"b":2},{"a":1,"b":2}]', '{"4294967294":1,"4294967295":2}', '{"01":1,"1":2}', '{"a name of more than sixteen":1,"another name, longer than 16":2}', '{"a name of more than sixteen":1,"another name, longer than 17":2}'];
let hash = "";
for (const t of docs) for (const u of docs) { const line = parse(t) + parse(t) + parse(u) + parse(t); hash = Bun.hash(hash + line).toString(); }
say("every document after every other", hash);
for (const t of docs) say(t, parse(t));
const lead = i => JSON.stringify(Object.fromEntries(Array.from({ length: i }, (_, k) => ["n" + k, k])));
for (const n of [47, 48, 49, 50, 1023, 1024, 1025, 3000]) say("names " + n, parse(lead(n)) === parse(lead(n)) && parse(lead(n)));
const two = '{"a":1,"b":{"c":1,"d":2},"e":3}';
for (let i = 0; i < 6; i++) { const o = JSON.parse(two); o.x = 1; delete o.a; Object.freeze(o.b); Object.defineProperty(o, "e", { get: () => 7 }); Object.setPrototypeOf(o, null); say("changed " + i, parse(two)); }
say("reviver", parse(two, function (k, v) { if (k === "c") { delete this.d; this.n = 1; JSON.parse(two); Bun.gc(true); } return v; }));
say("reviver frees", parse(two, function (k, v) { if (k === "a") { this.b = null; Bun.gc(true); } return v; }));
say("reviver context", parse(two, function (k, v, c) { return c && c.source ? c.source + k : v; }));
Object.defineProperty(Object.prototype, "a", { configurable: true, set() { throw new Error("called"); }, get() { return "no"; } });
Object.defineProperty(Object.prototype, "q", { configurable: true, value: 1, writable: false });
say("changed Object.prototype", parse(two) + parse('{"q":1,"a":2}'));
delete Object.prototype.a; delete Object.prototype.q;
Bun.gc(true); say("after a collection", parse(two) + parse(two));
const contexts = Array.from({ length: 6 }, () => vm.createContext({ two }));
for (let r = 0; r < 4; r++) for (const c of contexts) { const right = vm.runInContext("Object.getPrototypeOf(JSON.parse(two).b) === Object.prototype && Object.getPrototypeOf(JSON.parse(two)) === Object.prototype", c); if (!right || !parse(two).startsWith("O,")) say("realm", "WRONG"); }
for (let i = 0; i < 60; i++) { let r = vm.runInNewContext("JSON.parse(t); JSON.stringify(JSON.parse(t)); JSON.stringify(JSON.parse(t)); JSON.parse(t)", { t: `{"r${i % 9}":1,"s":{"r${i}":2}}` }); if (i % 13 === 0) Bun.gc(true); hash = Bun.hash(hash + JSON.stringify(r)).toString(); if (JSON.parse(`{"r${i % 9}":1,"s":{}}`) instanceof Object !== true) say("realm", "WRONG"); }
say("realms that end", hash);
let seed = +process.argv[2] || 7; const next = n => (seed = seed * 48271 % 2147483647) % n;
const make = d => { const o = {}; for (let i = next(6); i >= 0; i--) o[["a", "b", "c", "ab", "é", "€", "0", "x y"][next(8)]] = d && next(3) === 0 ? make(d - 1) : next(4) ? next(1000) - 500 : [make(0)]; return o; };
for (let i = 0; i < 4000; i++) { const o = make(3), t = JSON.stringify(o), u = JSON.stringify(JSON.parse(t)); if (t !== u) say("random", t + " " + u); hash = Bun.hash(hash + t).toString(); }
say("random", hash);
