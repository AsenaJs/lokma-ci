/** Random calls at places that remember the function they called last. `<first> <how many> [alone]`. Each call is made at a place that stays, and once more at a place made for this call only, which has nothing to remember. Both have to say the same. Prints a number for each program, for a comparison with the interpreter and with another engine. */
const [first, count, alone] = [Number(process.argv[2]) || 1, Number(process.argv[3]) || 20, process.argv[4] === "alone" || globalThis.attackAlone];
const collect = globalThis.Bun?.gc ?? (() => {}); let seed = 1, hash = 0, wrong = 0, id = 0;
const random = n => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 11) % n; }, pick = list => list[random(list.length)];
const note = t => { for (let i = 0; i < t.length; i++) hash = (Math.imul(hash, 31) + t.charCodeAt(i)) | 0; };
const whose = "(this === undefined ? 'none' : this === globalThis ? 'global' : typeof this === 'object' && this !== null ? 'tag ' + this.tag : typeof this)";
/** An ordinary function with so many parameters and variables. */
function plain() {
  const n = ++id, params = "abcdef".slice(0, random(7)).split(""), locals = pick([0, 0, 1, 3, 9, 20, 60, 200]), names = Array.from({ length: locals }, (_, i) => "v" + i);
  const strict = random(2) ? '"use strict"; ' : "", held = random(4) === 0 && locals ? "const hold = () => v0; " : "", all = random(5) === 0 ? " + '/' + arguments.length" : "", rest = random(9) === 0 ? "...rest" : "";
  const list = [...params, ...(rest ? [rest] : [])].join();
  const next = random(5) === 0 && params.length > 1 ? `if (typeof a === "function") return "${n}>" + a(b); ` : "", throws = random(8) === 0 ? `if (${params[0] ?? "this"} === 3) throw new RangeError("${n}"); ` : "";
  return new Function(`${random(2) ? "" : ""}return function f${n}(${list}) { ${rest ? "" : strict}let ${[...names.map((v, i) => `${v} = ${i}`), "sum = 0"].join()}; ${held}${next}${throws}${locals ? `sum = v0 + v${locals - 1}; ` : ""}return ["${n}", ${[...params, ...(rest ? ["rest.length"] : [])].map(p => `typeof ${p} === "function" ? "f" : ${p}`).concat(`${whose}`, "sum").join()}].join("|")${all}${held ? " + hold()" : ""}; };`)();
}
function closures() { const make = new Function(`return function (n) { let kept = n; return { f(a, b) { kept++; return "k" + kept + "|" + a + "|" + b; }, g: (a) => "g" + kept + a }; };`)(); return Array.from({ length: 3 }, (_, i) => make(i * 100)).flatMap(o => [o.f, o.g]); }
const others = [
  () => (a, b) => `arrow ${++id > 0} ${a} ${b}`, () => ({ m(a) { return "method " + a + (this === undefined ? "none" : typeof this); } }).m, () => class { static tag = 1; }, () => Math.max, () => String, () => plain().bind({ tag: "bound" }, 1), () => new Proxy(plain(), {}), () => new Proxy(plain(), { apply: (f, t, l) => "trap " + l.length }),
  () => function* (a) { yield a; }, () => async a => a, () => async function (a) { return a; }, () => ({ __proto__: Function.prototype }), () => 5, () => null, () => undefined, () => "f", () => Object.getPrototypeOf, () => Object.prototype.hasOwnProperty, () => Array.isArray, () => parseInt, () => class A extends Object { constructor() { super(); } }, () => { const p = Proxy.revocable(plain(), {}); p.revoke(); return p.proxy; }, () => new Function("return typeof this"), () => function self(n) { return typeof n === "number" && n > 0 && n < 30 ? self(n - 1) + "." : "end"; },
];
/** The text of a place. `f` is what is called. */
const forms = [["f(a, b)", 2], ["f()", 0], ["f(a)", 1], ["f(a, b, c)", 3], ["f(a, b, c, a, b, c, a)", 7], ["o.m(a, b)", 2, true], ["o.m()", 0, true], ["o.m(a, b, c, a)", 4, true], ["o[k](a)", 1, true], ["o.getPrototypeOf(a)", 1, "getPrototypeOf"], ["o.hasOwnProperty.call(a, b)", 2, "hasOwnProperty"], ["(0, o.m)(b)", 1, true], ["[a, b].map(x => f(x)).join()", 1], ["f(f, a)", 2], ["f?.(a)", 1]];
const text = ([call, , method], tail) => `const k = "m"; return function (f, a, b, c, o) { ${tail ? `return ${call};` : `const r = ${call}; return r;`} };`;
const show = v => (typeof v === "function" ? "function" : typeof v === "object" && v !== null ? (typeof v.then === "function" ? "promise" : typeof v.next === "function" ? "generator " + String(v.next().value) : Array.isArray(v) ? "list" : "object") : typeof v === "symbol" ? "symbol" : typeof v + v);
function said(place, f, a, b, c, method) {
  const o = { tag: "o" }; o[typeof method === "string" ? method : "m"] = f;
  try { return show(place(f, a, b, c, o)); } catch (e) { return "threw " + (e instanceof RangeError ? "Range " + (/^\d+$/.test(e.message) ? e.message : "deep") : e?.name); }
}
for (let program = first; program < first + count; program++) {
  seed = program * 7919; hash = id = 0;
  let pool = [...Array.from({ length: 8 }, plain), ...closures(), pick(others)(), pick(others)(), pick(others)()];
  const places = Array.from({ length: 7 }, () => { const form = pick(forms), tail = random(2); return { form, tail, stays: new Function(text(form, tail))(), last: pick(pool) }; });
  const args = () => pick([0, 1, 3, "t", null, undefined, true, 2.5, pick(pool), { tag: "a" }]);
  for (let round = 0; round < 500; round++) {
    const p = pick(places), a = args(), b = args(), c = args(); if (random(p.form[1] % 2 ? 4 : 9) === 0) p.last = pick(pool);
    const f = p.last, counts = id, x = said(p.stays, f, a, b, c, p.form[2]);
    if (alone) note(x);
    else { id = counts; const once = new Function(text(p.form, p.tail))(), y = said(once, f, a, b, c, p.form[2]), plainText = t => t.replace(/k\d+\|/g, "k|").replace(/g\d+/g, "g"); if (plainText(x) !== plainText(y) && wrong++ < 8) console.log(`program ${program}, round ${round}: ${x.slice(0, 200)} instead of ${y.slice(0, 200)} at ${p.form[0]}`); note(y); }
    if (random(12) === 0) pool[random(pool.length)] = random(3) ? plain() : pick(others)();
    if (random(40) === 0) { const old = pool[random(pool.length)]; for (const q of places) if (q.last === old) q.last = pick(pool); pool = pool.map(g => (g === old ? plain() : g)); if (random(3) === 0) collect(true); }
    if (random(60) === 0) { const form = pick(forms); places[random(places.length)] = { form, tail: 1, stays: new Function(text(form, 1))(), last: pick(pool) }; }
  }
  console.log(program, hash);
}
console.log(wrong ? `WRONG ${wrong}` : "every call reached its function");
