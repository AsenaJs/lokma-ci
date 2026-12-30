/** Attacks `text.replace(/x/g, "...")` (patch 0123): random expressions and texts, what they leave behind, changed methods, stops. */
/// Expressions as literals: those are the ones that take the short ways (24 December). MADE=1 makes them with `new RegExp`, which has to give the same.
const literal = globalThis.process?.env?.MADE ? (s, f = "") => new RegExp(s, f) : (get => (s, f = "") => { const r = new RegExp(s, f); return (0, eval)("/" + Reflect.apply(get, r, []) + "/" + f); })(Object.getOwnPropertyDescriptor(RegExp.prototype, "source").get);
const vm = require("node:vm");
const say = (name, value) => console.log(name, value);
const statics = () => { try { return [RegExp.lastMatch, RegExp.leftContext, RegExp.rightContext, RegExp.lastParen, RegExp.$1, RegExp.$2, RegExp.input].map(v => JSON.stringify(v)).join(); } catch (e) { return e.name; } };
for (let i = 0; i < 6; i++) "q".replace(/q/g, "r");
const t1 = performance.now(); for (let i = 0; i < 100000; i++) "a bench".replace(/"/g, "-"); console.error("before the random ones: 100,000 times", Math.round(performance.now() - t1), "ms");
let seed = +process.argv[2] || 11; const next = n => (seed = seed * 48271 % 2147483647) % n, one = l => l[next(l.length)];
const atoms = ["a", "b", "x", ".", "\\d", "\\w", "[ab]", "[^a]", "é", "€", "\\s", "(a)", "(b|a)", "(?:ab)", "(?=a)", "(?!b)", "(?<=a)", "(?<!b)", "^", "$", "\\b", "(?<n>x)?", "😀", ""];
const texts = ["", "a", "ab", "aabbab x1", "é a é b", "€ab€ab", "😀a😀b", "\ud83da\ude00", "x\nab\nxa", "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", "KKk\u212a", "ababababab".repeat(20)];
const bys = ["", "-", "é", "€", "longer than the match", "$", "$$", "$&", "$1", "$2", "$<n>", "$`", "$'", "a", "😀"];
let hash = "", count = 0;
for (let i = 0; i < 12000; i++) {
  let source = ""; for (let k = next(3); k >= 0; k--) source += one(atoms) + one(["", "", "", "*", "+", "?", "*?", "{2}"]);
  let flags = "g" + one(["", "", "", "i", "m", "s"]) + one(["", "", "", "u", "v", "y", "d"]), rx;
  try { rx = literal(source, flags); } catch { continue; }
  let text = one(texts);
  if (next(5) === 0) text = ("..".repeat(600) + text + "a".repeat(600)).slice(next(1200));
  if (next(5) === 0) text = text + one(texts) + "b".repeat(next(40));
  if (next(4) === 0) RegExp.input = "mine";
  rx.lastIndex = one([0, 0, 1, 5, 1000, -1, 2 ** 31 - 1, 1.5, 2 ** 33]);
  const by = one(bys), before = rx.lastIndex, r = text.replace(rx, by), line = [source, flags, text, by, before, r, rx.lastIndex, statics()].join("|");
  hash = Bun.hash(hash + line).toString(); count++;
  if (process.env.ALL) say(i, line);
}
say("random " + count, hash);
for (const g of ["flags", "global", "unicode", "sticky", "ignoreCase", "hasIndices", "unicodeSets", "dotAll", "multiline"]) {
  const own = Object.getOwnPropertyDescriptor(RegExp.prototype, g); let seen = 0;
  Object.defineProperty(RegExp.prototype, g, { configurable: true, get() { seen++; return own.get.call(this); } });
  const r = "xaxa".replace(/a/g, "b"); Object.defineProperty(RegExp.prototype, g, own); const s = "xaxa".replace(/a/g, "b");
  say(g, [r, s, seen].join());
  Object.defineProperty(RegExp.prototype, g, { value: g === "flags" ? "" : false, configurable: true }); say(g + " as a value", "xaxa".replace(/a/g, "b"));
  delete RegExp.prototype[g]; let t; try { t = "xaxa".replace(/a/g, "b"); } catch (e) { t = e.name; } say(g + " deleted", t);
  Object.defineProperty(RegExp.prototype, g, own); say(g + " back", "xaxa".replace(/a/g, "b"));
}
const { exec, [Symbol.replace]: method } = RegExp.prototype;
{
  let n = 0; const rx = /a/g; Object.defineProperty(rx, "flags", { get() { n++; RegExp.prototype.exec = () => { RegExp.prototype.exec = exec; return null; }; return "g"; } });
  say("changed by a getter", "xaxa".replace(rx, "b") + n + "xaxa".replace(/a/g, "b"));
  RegExp.prototype.exec = null; say("exec null", "xaxa".replace(/a/g, "b")); RegExp.prototype.exec = 5; say("exec 5", "xaxa".replace(/a/g, "b")); RegExp.prototype.exec = exec;
  RegExp.prototype[Symbol.replace] = undefined; say("no Symbol.replace", "x/a/ga".replace(/a/g, "b")); RegExp.prototype[Symbol.replace] = String.prototype.replace; let r; try { r = "xaxa".replace(/a/g, "b"); } catch (e) { r = e.name; } say("other method", r); RegExp.prototype[Symbol.replace] = method;
  Object.defineProperty(RegExp.prototype, "exec", { get() { return exec; }, configurable: true }); say("exec as a getter", "xaxa".replace(/a/g, "b"));
  Object.defineProperty(RegExp.prototype, "exec", { value: exec, writable: true, configurable: true }); say("exec back", "xaxa".replace(/a/g, "b"));
}
class Mine extends RegExp { exec(t) { const m = super.exec(t); if (m) m[0] = "aa"; return m; } }
say("subclass", "xaxaaa".replace(new Mine("a", "g"), "b"));
{ const rx = /a/g; Object.setPrototypeOf(rx, Mine.prototype); say("other prototype", "xaxaaa".replace(rx, "b")); }
{ const rx = /a/g; rx.exec = () => null; say("own exec", "xaxa".replace(rx, "b")); }
{ const rx = /a/g; Object.defineProperty(rx, "lastIndex", { writable: false }); let r; try { r = "xaxa".replace(rx, "b"); } catch (e) { r = e.name; } say("lastIndex readonly", r); try { r = "xxx".replace(rx, "b"); } catch (e) { r = e.name; } say("lastIndex readonly, nothing found", r); }
{ const rx = /a/g; rx.lastIndex = { valueOf() { say("asked", 1); return 0; } }; say("lastIndex object", "xaxa".replace(rx, "b") + rx.lastIndex); }
{ const rx = /a/g; rx.compile("x", "g"); say("compiled", "xaxa".replace(rx, "b")); rx.compile("x", "gy"); say("compiled sticky", "xaxa".replace(rx, "b")); rx.compile("x"); say("compiled once", "xaxa".replace(rx, "b")); }
Object.setPrototypeOf(RegExp.prototype, { get flags() { return ""; } }); say("prototype of the prototype", "xaxa".replace(/a/g, "b")); Object.setPrototypeOf(RegExp.prototype, Object.prototype);
{ const names = ["RegExp.prototype.exec", "RegExp.prototype[Symbol.replace]", "Object.getOwnPropertyDescriptor(RegExp.prototype, 'global').get", "Object.getOwnPropertyDescriptor(RegExp.prototype, 'flags').get", "/a/g", "String.prototype.replace"], c = vm.createContext({});
  const [e, m, g, f, rx, r] = names.map(n => vm.runInContext(n, c)); /first/.exec("first"); vm.runInContext("/there/.exec('there')", c);
  const look = n => say(n, statics() + vm.runInContext("RegExp.lastMatch", c));
  RegExp.prototype.exec = e; "xax".replace(/a/g, "b"); look("exec of another realm"); RegExp.prototype.exec = exec; /first/.exec("first");
  "xax".replace(rx, "b"); look("expression of another realm"); r.call("xax", /a/g, "b"); look("replace of another realm"); r.call("xax", rx, "b"); look("both of another realm");
  const own = Object.getOwnPropertyDescriptor(RegExp.prototype, "global"); Object.defineProperty(RegExp.prototype, "global", { ...own, get: g }); let v; try { v = "xax".replace(/a/g, "b"); } catch (x) { v = x.name; } say("getter of another realm", v); Object.defineProperty(RegExp.prototype, "global", own);
}
{ const t = "x".repeat(300) + "a", kept = t.replace(/q/g, ""); let u = kept; u += "!"; say("not found gives the same text back", [t.length, kept.length, u.length].join()); }
for (const [name, code] of Object.entries({ matches: "t.replace(/a/g, 'b')", empty: "t.replace(/x*/g, 'b')", none: "t.replace(/b/g, 'c')", ahead: "t.replace(/a(?=a*b)/g, 'c')", many: "for (let i = 0; i < 300000; i++) 'aba'.replace(/a/g, 'b')", backtrack: "'a'.repeat(28).replace(/^(a|a)*$b/g, 'c')" })) {
  const t0 = performance.now(); let end = "ran to its end"; try { vm.runInNewContext("for (let i = 0; i < 4; i++) 'q'.replace(/q/g, 'r'); " + code, { t: "a".repeat(name === "ahead" ? 20000 : 5e6) }, { timeout: 10 }); } catch (e) { end = e.code || e.name; }
  const ms = performance.now() - t0; console.error(name, end, Math.round(ms), "ms"); if (end !== "ran to its end" && ms > 400) say("late stop", name);
}
const t0 = performance.now(); for (let i = 0; i < 200000; i++) "a bench".replace(/"/g, '""'); console.error("200,000 times", Math.round(performance.now() - t0), "ms");
