const print = globalThis.console ? console.log : globalThis.print;
const out = new Map();
const often = (name, f, n = 400) => { const all = new Map(); for (let i = 0; i < n; i++) { let r; try { r = String(f(i)); } catch (e) { r = e.name; } all.set(r, (all.get(r) || 0) + 1); } out.set(name, [...all].slice(0, 5).map(([k, c]) => `${c}x ${k.slice(0, 260)}`).join(" ; ")); };
const m = (a, b) => new Function(...a.split(","), b);
const put = m("o,k,v", "'use strict'; o[k] = v"), get = m("o,k", "return o[k]"), has = m("o,k", "return k in o");
const attempt = (o, k, v) => { try { put(o, k, v); return "ok"; } catch (e) { return e.name; } };
const names = ["0", "-0", "1", "1.5", "4294967295", "4294967294", "4294967296", "2147483648", "2147483647", "00", "01", "1e3", "NaN", "Infinity", "-1", "length", "", " 0", "constructor", "__proto__", "x"];
const makers = {
  array: () => [1, 2, 3], holes: () => [, 1, , 2], frozenArray: () => Object.freeze([1, 2]), sealedArray: () => Object.seal([1, 2]), closedArray: () => Object.preventExtensions([1, 2]), fixedLength: () => Object.defineProperty([1, 2], "length", { writable: false }),
  bytes: () => new Uint8Array(3), floats: () => new Float64Array(2), string: () => new String("ab"), args: () => (function () { return arguments; })(1, 2), sloppy: () => new Function("a", "b", "return arguments")(1, 2),
  plain: () => ({ q: 1 }), empty: () => ({}), bare: () => Object.create(null), func: () => () => 1, klass: () => class A {}, onArray: () => Object.create([7, 8, 9]), onBytes: () => Object.create(new Uint8Array(2)), onString: () => Object.create(new String("ab")), map: () => new Map(), date: () => new Date(0), regexp: () => /a/, error: () => { const e = new Error("m"); delete e.stack; return e; }, rowOf: () => new (class R extends Array { u = 1; })(), buffer: () => new ArrayBuffer(2),
};
const tell = o => Reflect.ownKeys(o).map(k => { const d = Object.getOwnPropertyDescriptor(o, k); return `${String(k)}=${typeof d.value === "function" ? "f" : d.value}${+!!d.writable}${+!!d.enumerable}${+!!d.configurable}`; }).join();
for (const [kind, make] of Object.entries(makers)) for (const n of names) {
  if (kind === "klass" || kind === "func" || kind === "regexp" || kind === "error" || kind === "sloppy") { if (n !== "x" && n !== "1.5" && n !== "0") continue; }
  often(`${kind} ${n}`, i => { const o = make(); const before = has(o, n), r = attempt(o, n, 5 + i % 2), again = attempt(o, n, 8), late = String(get(o, n)); let more = ""; if (kind.startsWith("arr") || kind === "rowOf") { o.push(4); more = o.length; } return [before, r, again, late.length > 30 ? "long" : late, more, tell(o).slice(0, 200)]; }, 40);
}
for (const n of names) often(`made at run time ${n}`, i => { const k = ("z" + n + "z").slice(1, -1), rope = n.slice(0, 1) + n.slice(1), o = { a: 1 }, r = []; r.push(attempt(o, k, i % 2), get(o, n) === get(o, rope), has(o, rope)); if (n !== "__proto__") r.push(tell(o)); return r; }, 200);
often("many kinds of write", i => { const o = {}; for (let j = 0; j < 20; j++) o["a" + ((i * 3 + j) % 50)] = j; let s = 0; for (const k in o) s += o[k] * k.length; return s; }, 2000);
const longs = Array.from({ length: 30 }, (_, i) => "long".repeat(200 + i)); often("very long names", i => { const o = {}; for (const k of longs) { o[k] = i; if (o[k + ""] !== i) return "wrong"; } return longs.every(k => o[k.slice(0, 5) + k.slice(5)] === i && !((k + "!") in o)); }, 200);
const sizes = Array.from({ length: 7 }, (_, n) => () => { const o = {}; for (let i = 0; i < n; i++) o["s" + i] = i; return o; });
for (const closing of ["freeze", "seal", "preventExtensions"]) for (const k of ["x", "s0", Symbol("t")]) often(`${closing} ${String(k)}`, i => { const r = []; for (const f of sizes) { const a = f(), b = Object[closing](f()); r.push(attempt(a, k, i), attempt(b, k, i), attempt(b, k, i), Reflect.ownKeys(a).length, Reflect.ownKeys(b).length, a[k] === i, b[k] === i); } return r.join(); });
const born = m("v", "return { s0: 0, s1: v }"), setS = m("o,v", "'use strict'; o.s0 = v; o.added = v; return o");
often("closed later at a warm place", i => { const o = born(i); if (i > 200) Object[["freeze", "seal", "preventExtensions"][i % 3]](o); try { setS(o, "n"); } catch (e) { return e.name + o.s0 + o.added; } return Object.keys(o); });
often("a prototype at a warm place", i => { const o = born(i % 2); if (i % 5 === 0) { const c = Object.create(o); const a = c.added, b = get(c, "added"); setS(o, "n"); return [a, b, c.added, get(c, "added"), has(c, "added")]; } return Object.keys(setS(o, "n")); });
const std = {
  then: () => { const P = Promise.prototype, t = P.then; let n = 0; put(P, "then", function (...a) { n++; return t.apply(this, a); }); const p = Promise.resolve(1); p.catch(() => 1); Promise.all([p, p]); put(P, "then", t); return n; },
  exec: () => { const R = RegExp.prototype, e = R.exec; let n = 0; put(R, "exec", function (s) { n++; return e.call(this, s); }); "abcabc".replace(/b/g, "x"); /b/.test("abc"); "a-b".split(/-/); put(R, "exec", e); return n; },
  iterator: () => { const A = Array.prototype, it = A[Symbol.iterator]; let n = 0; put(A, Symbol.iterator, function () { n++; return it.call(this); }); for (const x of [1, 2]); [...[1]]; const [a] = [1]; new Set([1]); Math.max(...[1, 2]); put(A, Symbol.iterator, it); return n; },
  mapSet: () => { const M = Map.prototype, s = M.set; let n = 0; put(M, "set", function (a, b) { n++; return s.call(this, a, b); }); new Map([[1, 2], [3, 4]]); put(M, "set", s); return n; },
  setAdd: () => { const M = Set.prototype, s = M.add; let n = 0; put(M, "add", function (a) { n++; return s.call(this, a); }); new Set([1, 2]); put(M, "add", s); return n; },
  toJSON: () => { put(Object.prototype, "toJSON", function () { return "j"; }); const r = JSON.stringify({ a: 1 }) + JSON.stringify([1]); delete Object.prototype.toJSON; return r + JSON.stringify({ a: 1 }); },
  valueOf: () => { const D = Date.prototype, s = D.toISOString; put(D, "toISOString", () => "iso"); const r = JSON.stringify(new Date(0)); put(D, "toISOString", s); return r + JSON.stringify(new Date(0)); },
  push: () => { const A = Array.prototype, p = A.push; let n = 0; put(A, "push", function (...a) { n++; return p.apply(this, a); }); const l = []; for (let i = 0; i < 20; i++) l.push(i); put(A, "push", p); return n + l.length; },
  call: () => { const F = Function.prototype, c = F.call; let n = 0; put(F, "call", function () { n++; return 7; }); const f = function () { return 1; }; const r = f.call(null); put(F, "call", c); return n + "," + r + f.call(null); },
  has: () => { const O = Object.prototype, h = O.hasOwnProperty; put(O, "hasOwnProperty", () => "mine"); const r = ({}).hasOwnProperty("a"); put(O, "hasOwnProperty", h); return r + ({}).hasOwnProperty("a"); },
  zero: () => { put(Array.prototype, "3", "up"); const a = [1, 2], r = [a[3], 3 in a]; a[3] = 5; delete Array.prototype[3]; const l = [1, , 2]; put(Object.prototype, "1", "o"); r.push(l[1], [..."ab"][5]); delete Object.prototype[1]; r.push(l[1], a.length); return r; },
};
for (const [n, f] of Object.entries(std)) { often("built-in " + n, f, 60); }
for (const [n, f] of Object.entries(std)) { often("built-in once more " + n, f, 60); }
print([...out].map(([k, v]) => `${k}: ${v}`).join("\n"));
