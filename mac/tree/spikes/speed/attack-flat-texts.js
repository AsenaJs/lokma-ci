/** Attacks the short ways for flat texts, `join` of one element and short digits (patch 0124). */
const vm = require("node:vm");
const say = (name, value) => console.log(name, value);
const t = f => { try { const v = f(); return Object.is(v, -0) ? "-0" : typeof v + ":" + String(v); } catch (e) { return e.name; } };
const long = "0123456789".repeat(900) + "é", wide = "€" + "12345 abc ".repeat(900), atom = Object.keys({ "12345": 1, "a12": 2 });
const digits = ["", " 12 ", "1_000", "0x10", "-0", "1e400", "\u0661", "\uff11", "\u00a012", "12\u00a0", "000000000", "0000000001", "000000012", "999999999", "4294967295", "2147483648", "9999999999", "12\u0000", "+1", "1.", ".1", "Infinity", "0b11", "0o7", "1n", "9".repeat(400), long.slice(3, 9), wide.slice(1, 6), wide.slice(1, 4000), long.slice(0, 5000), atom[0], atom[1].slice(1), String(77), "1" + "2".repeat(3), "\t7", "7\n", "\ufeff7", "\u180e7"];
for (const d of digits) say(JSON.stringify(d.slice(0, 12)) + d.length, [() => Number(d), () => +d, () => -d, () => d * 2, () => d | 0, () => d >>> 0, () => d == 12, () => d < 5, () => d - 0, () => Math.max(d), () => isNaN(d), () => parseInt(d), () => parseFloat(d), () => [10, 11, 12][d], () => { let x = d; x++; return x; }, () => new Date(d).getTime(), () => new Number(d).valueOf(), () => "abcdefghij".at(d), () => Number(Object(d)), () => BigInt(d), () => new Uint8Array([d])[0], () => d ** 2, () => ~d].map(t).join());
const joins = { hole: () => [,].join(), nul: () => [null].join(), undef: () => [undefined].join("x"), num: () => [1].join(), obj: () => [{ toString() { return "o"; } }].join(), self: () => { const a = []; a[0] = a; return a.join(); }, nested: () => [["a"]].join(), sym: () => [Symbol()].join(), sep: () => ["a"].join(Symbol()), nullsep: () => ["a"].join(null), longer: () => { const a = ["a"]; a.length = 3; return a.join("-"); }, shorter: () => { const a = ["a", "b"]; a.length = 1; return a.join("-"); }, popped: () => { const a = ["a", "b"]; a.pop(); return a.join("-") + a; }, shifted: () => { const a = ["a", "b"]; a.shift(); return a.join("-") + a; }, frozen: () => Object.freeze(["a"]).join(), sub: () => new (class extends Array { get length() { return 1; } })("a").join(), rope: () => [long + wide].join().length, args: () => (function () { return Array.prototype.join.call(arguments); })("a"), locale: () => { const own = String.prototype.toLocaleString; String.prototype.toLocaleString = () => "L"; try { return ["a"].toLocaleString(); } finally { String.prototype.toLocaleString = own; } }, realm: () => vm.runInNewContext("[a].join()", { a: "x" }), other: () => Array.prototype.join.call(vm.runInNewContext("['a']")), sideeffect: () => { const a = ["a"]; return a.join({ toString() { a[0] = "b"; a.push("c"); return "-"; } }); }, proxy: () => Array.prototype.join.call(new Proxy(["a"], {})), templ: () => `${["a"]}` + ["b"], proto: () => { Array.prototype[1] = "P"; try { const a = ["a"]; a.length = 2; return a.join() + ["z"].join(); } finally { delete Array.prototype[1]; } } };
for (const [n, f] of Object.entries(joins)) say("join " + n, t(f));
let held = [], ok = true;
for (let i = 0; i < 3000; i++) {
  const base = "t" + i + (i % 3 ? "x".repeat(i % 90) : "€"), list = [base], u = list.join(), v = base.slice(0), w = base.replace(/q/g, ""), z = String(base);
  let a = u, b = v, c = w, d = z; for (let k = 0; k < 5; k++) { a += "1"; b += "2"; c += "3"; d += "€"; }
  held.push(list[0], u, v, w, z); const want = "t" + i + (i % 3 ? "x".repeat(i % 90) : "€"); ok &&= [list[0], u, v, w, z].every(s => s === want) && a === want + "11111" && b === want + "22222" && c === want + "33333" && d === want + "€€€€€";
}
{ let s = ["ab"].join(), l = null; for (let i = 0; i < 2000; i++) { const keep = [s].join(); s += "c"; if (keep.length !== s.length - 1 || keep.at(-1) === undefined) ok = false; } ok &&= s === "ab" + "c".repeat(2000); }
say("held texts never change", ok);
let seed = +process.argv[2] || 5, hash = ""; const next = n => (seed = seed * 48271 % 2147483647) % n, one = l => l[next(l.length)];
const pool = ["", "a", "b", "é", "€", "ab", "ba", "a€", "aab", "\u0161", "\u0061\u0100", "b€a".slice(0, 1), "€bab".slice(1), long, long.slice(9, 4000), long.slice(8990), wide, wide.slice(1), wide.slice(2, 5000), "0", "9é", "12345", "12345 abc 1"];
const places = [undefined, 0, 1, 2, 3, -1, -2, 9000, 9001, 9002, -9001, 2 ** 31 - 1, -(2 ** 31), 2 ** 31, 1.5, NaN, Infinity, -Infinity, null, "1", true, -0];
for (let i = 0; i < 60000; i++) {
  const s = one(pool), w = one(pool), p = one(places), q = one(places), n = one(["indexOf", "lastIndexOf", "includes", "startsWith", "endsWith", "slice", "split", "replaceAll", "concat"]);
  const args = n === "slice" ? [p, q].slice(0, next(3)) : n === "split" ? [w] : n === "replaceAll" ? [w || "a", "z"] : n === "concat" ? [w] : [w, p].slice(0, next(3));
  hash = Bun.hash(hash + n + JSON.stringify(s[n](...args))).toString();
}
say("random searches", hash);
let turns = 0; try { "a".includes(/a/); } catch (e) { say("includes of an expression", e.name); }
say("arguments that run", t(() => "abc".indexOf({ toString() { turns++; return "c"; } }, { valueOf() { return turns; } })) + t(() => "abc".startsWith("b", { valueOf: () => 1 })) + t(() => "abc".indexOf("a", 1n)) + t(() => "abc".indexOf("a", Symbol())));
const one1 = ["text"]; let t0 = performance.now(), x = 0; for (let i = 0; i < 1e6; i++) x += one1.join().length; console.error("join", Math.round(performance.now() - t0), "ms"); t0 = performance.now(); for (let i = 0; i < 1e6; i++) x += Number("25"); console.error("Number", Math.round(performance.now() - t0), "ms"); t0 = performance.now(); for (let i = 0; i < 1e6; i++) x += "name=a&page=3".indexOf("&"); console.error("indexOf", Math.round(performance.now() - t0), "ms");
