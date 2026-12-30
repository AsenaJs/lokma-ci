/** Lengths of what is like a list that do something when they are asked: they count, throw, change the object, say something else the next time, or run out of the stack. One
 *  line for each way to take a length: what came out, and in which order everything was asked. With `withMemory` (the engine alone) also with little memory. `script.js`.
 *  The stock Bun, the state before and the state after are compared, and the interpreter with the machine code. */
const show = v => { try { return typeof v === "string" ? JSON.stringify(v.slice(0, 60)) : typeof v === "symbol" ? "symbol" : v === null || typeof v !== "object" ? (Object.is(v, -0) ? "-0" : String(v).slice(0, 40)) : v instanceof Error ? v.name : Array.isArray(v) || ArrayBuffer.isView(v) ? "[" + Array.from(v).slice(0, 8).map(show) + (v.length > 8 ? ",.." + v.length : "") + "]" : "{" + Reflect.ownKeys(v).slice(0, 6).map(k => String(k) + ":" + show(v[k])) + "}"; } catch (e) { return "(" + e.name + ")"; } };
let log = [], budget = 0;
const tell = what => { if (--budget < 0) throw new EvalError("enough"); if (log.length < 14) log.push(what); };
const given = function () { return arguments.length + ":" + Array.prototype.slice.call(arguments, 0, 6).map(show); };
function Made() { this.given = given.apply(null, arguments); }

/** Each user gets a function that makes the object, whose `length` is the odd one, with the elements "a" and "b". */
const users = {
  apply: make => given.apply(null, make()), "Reflect.apply": make => Reflect.apply(given, null, make()), "Reflect.construct": make => Reflect.construct(Made, make()).given,
  "call of apply": make => Function.prototype.apply.call(given, null, make()), "bound apply": make => given.bind(null, "first").apply(null, make()),
  spread: make => { const o = make(); o[Symbol.iterator] = Array.prototype.values; return [...o]; }, "spread into a call": make => { const o = make(); o[Symbol.iterator] = Array.prototype.values; return given(...o); },
  "spread into new": make => { const o = make(); o[Symbol.iterator] = Array.prototype.values; return new Made(...o).given; }, "for of": make => { const o = make(), out = []; o[Symbol.iterator] = Array.prototype.values; for (const v of o) out.push(v); return out; },
  destructuring: make => { const o = make(); o[Symbol.iterator] = Array.prototype.values; const [a, b = "d", c = "e", ...rest] = o; return [a, b, c, rest.length]; },
  keys: make => { const it = Array.prototype.keys.call(make()), out = []; for (let i = 0; i < 4; i++) { const { value, done } = it.next(); out.push(value, done); } return out; },
  entries: make => { const it = Array.prototype.entries.call(make()), out = []; for (let i = 0; i < 4; i++) { const { value, done } = it.next(); out.push(value, done); } return out; },
  ownKeys: make => Reflect.ownKeys(new Proxy({}, { ownKeys: make })), "keys of a proxy": make => Object.keys(new Proxy({ a: 1, b: 2 }, { ownKeys: make })),
  "spread of a proxy": make => ({ ...new Proxy({ a: 1, b: 2 }, { ownKeys: make }) }), "for in of a proxy": make => { const out = []; for (const k in new Proxy({ a: 1, b: 2 }, { ownKeys: make })) out.push(k); return out; },
  replace: make => { const x = /x/; x.exec = () => Object.assign(make(), { index: 1 }); return "axb".replace(x, "[$&|$1|$2]"); }, "replace by a function": make => { const x = /x/; x.exec = () => Object.assign(make(), { index: 1 }); return "axb".replace(x, (...all) => given(...all)); },
  "replace of all": make => { const x = /x/g; let n = 0; x.exec = () => (n++ < 2 ? Object.assign(make(), { index: n }) : null); return "axbx".replace(x, "[$1]"); },
  reviver: make => { const seen = []; const last = JSON.parse('{"p":0,"q":0}', function (k, v) { if (k === "p") { const o = make(), t = ["a", "b"]; this.q = new Proxy(t, { get: (t, k) => (k === "length" || k === "2" ? o[k] : t[k]) }); } else seen.push(k); return v; }); return [seen, last && Object.keys(last).length]; },
  "Array.from": make => Array.from(make()), "Uint8Array": make => new Uint8Array(make()), concat: make => { const o = make(); o[Symbol.isConcatSpreadable] = true; return ["z"].concat(o); }, "slice": make => Array.prototype.slice.call(make()), stringify: make => { const o = make(); return JSON.stringify(new Proxy(["a", "b"], { get: (t, k) => (k === "length" || k === "2" ? o[k] : t[k]) })); },
};
const filled = o => { let a = "a", b = "b"; Object.defineProperty(o, 0, { get() { tell("0"); return a; }, set(v) { a = v; }, enumerable: true, configurable: true }); Object.defineProperty(o, 1, { get() { tell("1"); return b; }, set(v) { b = v; }, enumerable: true, configurable: true }); return o; };
/** Whoever has a length beyond every list, or below zero, has a third element that throws: nobody may walk through four billion of them. */
const stopper = o => Object.defineProperty(o, 2, { get() { tell("2"); throw new SyntaxError("the third"); }, enumerable: true });
const huge = get => () => stopper(like(get)());
const like = get => () => { let n = 0; return Object.defineProperty(filled({}), "length", { get() { tell("length"); return get.call(this, n++); }, enumerable: false, configurable: true }); };
const number = says => ({ valueOf() { tell("valueOf"); return says(); } });
const args = change => () => { const o = (function () { return arguments; })("a", "b"); change(o); return o; };
const list = change => () => { const o = ["a", "b"]; change(o); return o; };
const chaos = o => { delete o[0]; o[1] = "new"; for (let i = 0; i < 40; i++) o["more" + i] = i; globalThis.Bun?.gc?.(true); };
let depth = 0;
const lengths = {
  "2, then 3": like(n => (n ? 3 : 2)), "2, then -1": huge(n => (n ? -1 : 2)), "-1, then 2": huge(n => (n ? 2 : -1)), "2, then 2^32+1": huge(n => (n ? 2 ** 32 + 1 : 2)), "2^32+1, then 1": huge(n => (n ? 1 : 2 ** 32 + 1)), "2^32, then 2": huge(n => (n ? 2 : 2 ** 32)),
  "the first throws": like(() => { throw new URIError("length"); }), "the second throws": like(n => { if (n) throw new URIError("length"); return 2; }), "the third throws": like(n => { if (n > 1) throw new URIError("length"); return 2; }),
  "changes the object": like(function () { chaos(this); return 2; }), "takes itself away": like(function () { Object.defineProperty(this, "length", { value: 1, configurable: true }); return 2; }), "grows": like(function (n) { this[n + 2] = n; return Math.min(n + 2, 5); }),
  "a number that asks": like(() => number(() => 2)), "a number below zero": huge(() => number(() => -7)), "a number that throws": like(() => number(() => { throw new URIError("valueOf"); })), "no number at all": like(() => ({ valueOf: () => ({}), toString: () => ({}) })),
  "by toString": like(() => ({ valueOf: () => ({}), toString() { tell("toString"); return "2"; } })), "by toPrimitive": like(() => ({ [Symbol.toPrimitive](hint) { tell(hint); return "0x2"; } })), "a symbol": like(() => Symbol()), "a BigInt": like(() => 2n), "a text": like(() => " 1.9e0 "),
  "more than there is": like(() => 5), "1.9999": like(() => 1.9999), "-2^63": huge(() => -(2 ** 63)), "2^64": huge(() => 2 ** 64),
  "arguments, -1": args(o => { o.length = -1; stopper(o); }), "arguments, 5": args(o => { o.length = 5; }), "arguments, 1": args(o => { o.length = 1; }), "arguments that change": args(o => { o.length = number(() => { chaos(o); return 2; }); }), "arguments that shrink": args(o => { o.length = number(() => { delete o[1]; return 2; }); }),
  "arguments, a getter": args(o => { let n = 0; Object.defineProperty(o, "length", { get() { tell("length"); return n++ ? -1 : 2; } }); stopper(o); }), "arguments without a length": args(o => { delete o.length; }),
  "a list with holes": list(o => { o.length = 4; }), "a long list": list(o => { o.length = 700; }), "a list that is slow": list(o => { Object.defineProperty(o, 1, { get() { tell("1"); o.length = 1; return "b"; }, configurable: true }); }), "a frozen list": list(o => { Object.freeze(o); }),
  "a proxy of a list": () => { let n = 0; return new Proxy(["a", "b"], { get(t, k) { if (k === "length") { tell("length"); return n++ ? 1 : 2; } return Reflect.get(t, k); } }); },
  "deep": like(() => { if (depth > 40) return 2; depth++; try { return given.apply(null, lengths.deep()).length > 0 ? 2 : 0; } finally { depth--; } }),
};
const outcome = (use, make) => { log = []; budget = 400; let r; try { r = show(use(make)); } catch (e) { r = "throws " + (e?.name ?? e); } return r + " | " + log.join(" "); };
for (const [name, use] of Object.entries(users)) for (const [what, make] of Object.entries(lengths)) {
  let r; for (let k = 0; k < 4; k++) { const now = outcome(use, make); if (k && now !== r) r = "NOT THE SAME EACH TIME " + r + " / " + now; else r = now; }
  console.log(`${name}, ${what}: ${r}`);
}
const count = f => { try { return f(); } catch (e) { return e.name; } };
const plain = n => ({ length: n }), sum = function () { return arguments.length; };
for (const n of [65534, 65535, 65536, 65537, 100000, 655359, 655360, 655361, 2 ** 31 - 1, 2 ** 31, 2 ** 32 - 1, 2 ** 32]) { console.log(`limit ${n}: apply ${count(() => sum.apply(null, plain(n)))}, Reflect ${count(() => Reflect.apply(sum, null, plain(n)))}, construct ${count(() => Reflect.construct(function () { this.n = arguments.length; }, plain(n)).n)}`); }
let asked = 0; const down = n => { asked++; return sum.apply(null, { get length() { return n ? down(n - 1) && 1 : 1; } }); };
console.log("deep: " + count(() => down(200)) + ", without an end: " + count(() => down(1e9)) + ", " + (asked > 400 ? "went deep" : "did not go deep") + ", after it: " + sum.apply(null, plain(3)));
/** Not `bind`: with little memory it had a mistake of its own, which another patch repairs. */
if (globalThis.withMemory) for (const [name, use] of Object.entries(users)) if (name !== "bound apply") for (const what of ["2, then 3", "more than there is", "arguments, 5", "a long list", "a number that asks"]) {
  const right = outcome(use, lengths[what]); let bad = "";
  for (let bytes = 0; bytes < 9000; bytes += bytes < 1500 ? 24 : 200) { const r = withMemory(bytes, () => outcome(use, lengths[what])); if (r !== "refused" && r !== right && !/^throws InternalError|^throws RangeError|^throws undefined|^throws null|\(/.test(r) && !bad) bad = `${bytes} bytes: ${r}`; }
  if (bad || outcome(use, lengths[what]) !== right) console.log(`little memory, ${name}, ${what}: LOOK ${bad} in place of ${right}`);
}
console.log("the last line");
