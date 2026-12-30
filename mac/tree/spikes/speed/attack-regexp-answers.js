/// Expressions as literals: those are the ones that take the short ways (24 December). MADE=1 makes them with `new RegExp`, which has to give the same.
const literal = globalThis.process?.env?.MADE ? (s, f = "") => new RegExp(s, f) : (get => (s, f = "") => { const r = new RegExp(s, f); return (0, eval)("/" + Reflect.apply(get, r, []) + "/" + f); })(Object.getOwnPropertyDescriptor(RegExp.prototype, "source").get);
const seed = Number(process.argv[2] ?? 1), rounds = Number(process.argv[3] ?? 20000);
let state = seed * 2654435761 >>> 0 || 1;
const below = n => { state ^= state << 13; state >>>= 0; state ^= state >>> 17; state ^= state << 5; state >>>= 0; return state % n; };
const pick = list => list[below(list.length)];
const atoms = ["a", "b", "€", "\\u{1f600}", ".", "[ab]", "[^a]", "\\w", "\\d", "\\s", "(a)", "(?:ab)", "(?<n>b)", "\\b", "^", "$", "(?=b)", "(?!a)", "(?<=a)", "(?<!b)", "\\1", "(a|b)", "(a|ab)(c|bcd)", "x"];
const times = ["", "", "", "*", "+", "?", "*?", "{1,2}", "{0}"];
const flags = ["", "g", "y", "gy", "i", "gi", "m", "gm", "s", "u", "gu", "yu", "v", "gv", "d", "gd"];
const letters = ["a", "b", "ab", "€", "\u{1f600}", "\ud83d", " ", "1", "\n", "A", "abcd", ""];
const expression = () => { for (;;) { let s = ""; for (let i = 1 + below(4); i--;) s += pick(atoms) + (below(2) ? pick(times) : ""); try { const f = pick(flags); literal(s, f); return [s, f]; } catch {} } };
const text = () => { let s = ""; for (let i = below(12); i--;) s += pick(letters); const k = below(12); return k === 0 ? s.repeat(200) : k === 1 ? (s + "abab".repeat(500)).slice(below(5)) : k === 2 ? s.slice(1) : s; };
const places = [0, 0, 0, 1, 2, 3, 7, 5000, -1, 2 ** 31, 1.5, NaN, "1", undefined, null, { valueOf: () => 1 }, -0];
const by = ["", "-", "xyz", "$&", "$1", "$$", "€", () => "f", (...all) => all.length + ""];
const told = work => { try { const v = work(); return typeof v + ":" + String(v); } catch (e) { return "throws " + e.name; } };
const seen = () => [RegExp.lastMatch, RegExp.$1, RegExp.$2, RegExp.lastParen, RegExp.leftContext.length, RegExp.rightContext.length].join("|");
const at = r => { try { return Object.is(r.lastIndex, -0) ? "-0" : typeof r.lastIndex + String(r.lastIndex); } catch { return "?"; } };
let wrong = 0, sum = 0;
const hash = s => { for (let i = 0; i < s.length; i++) sum = Math.imul(sum, 31) + s.charCodeAt(i) | 0; };
const exec = RegExp.prototype.exec, match = Object.getOwnPropertyDescriptor(RegExp.prototype, Symbol.match);
class Own extends RegExp {}
for (let i = 0; i < rounds; i++) {
  const [source, f] = expression(), s = text(), place = pick(places), touched = below(40), kind = pick(["test", "search", "replaceAll", "test"]), rep = pick(by);
  const make = () => { const r = touched === 0 ? new Own(source, f) : literal(source, f); r.lastIndex = place; if (touched === 1) r.exec = exec; if (touched === 2) r.extra = 1; if (touched === 3) Object.freeze(r); return r; };
  let calls = 0;
  if (touched === 4) RegExp.prototype.exec = function (t) { calls++; return exec.call(this, t); };
  if (touched === 5) Object.defineProperty(RegExp.prototype, "exec", { configurable: true, get() { calls++; return exec; } });
  if (touched === 6) Object.defineProperty(RegExp.prototype, Symbol.match, { configurable: true, get() { calls++; return match.value; } });
  const one = make(), two = make(), given = below(30) ? s : pick([12, null, new String(s), { toString: () => s }]);
  exec.call(/q/, "q");
  const got = told(() => kind === "test" ? one.test(given) : kind === "search" ? s.search(one) : s.replaceAll(one, rep)), after = [got, at(one), seen(), calls].join(";");
  if (kind !== "replaceAll") {
    exec.call(/q/, "q"); calls = 0;
    const want = told(() => { if (kind === "test") { const e = two.exec; const m = e.call(two, String(given)); return m !== null; }
      const before = two.lastIndex; if (!Object.is(before, 0)) two.lastIndex = 0; const m = two.exec(s); if (!Object.is(two.lastIndex, before)) two.lastIndex = before; return m === null ? -1 : m.index; });
    const expected = [want, at(two), seen()].join(";");
    if (touched !== 3 && [got, at(one), after.split(";")[2]].join(";") !== expected && wrong++ < 8) console.log("WRONG", i, kind, JSON.stringify([source, f, s.slice(0, 40), String(place), touched]), after.slice(0, 200), expected.slice(0, 200));
  } else if (f.includes("g")) {
    const want = told(() => s.split("").length >= 0 && s.replace(two, rep));
    if (got !== want && wrong++ < 8) console.log("WRONG", i, kind, JSON.stringify([source, f, s.slice(0, 40), touched]), got.slice(0, 80), want.slice(0, 80));
  }
  hash(after);
  if (touched >= 4 && touched <= 5) Object.defineProperty(RegExp.prototype, "exec", { value: exec, writable: true, enumerable: false, configurable: true });
  if (touched === 6) Object.defineProperty(RegExp.prototype, Symbol.match, match);
}
console.log(wrong ? wrong + " wrong" : "every answer is right", sum);
