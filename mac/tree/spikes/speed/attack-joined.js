/** Joined texts and `replace` (engine patch 0351): `script.js <first> <count>`, one line for each program, a number made of all that it saw. Random functions, each called often enough to be translated, in which texts are joined that a variable, an object, a list or nobody else holds: `a + a`, `s += s`, an empty one in front or behind, numbers, names,
 *  slices, ropes, 16 bits, lengths around 512 and 8,192. After each join all texts that somebody held before have to be as they were. Then expressions of one letter and others in `replace`, `replaceAll`, `split`, `test`, `exec`, with `lastIndex` anywhere, `$` in the replacement, and what `RegExp` remembers. With `withMemory` of the frame memory runs out in the middle. */
const [first = 0, count = 100] = process.argv.slice(2).map(Number);
let state = 0; const next = () => { state = (state + 0x6d2b79f5) | 0; let t = Math.imul(state ^ (state >>> 15), 1 | state); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const below = n => Math.floor(next() * n), one = l => l[below(l.length)];
globalThis.hits = 0; let refused = 0; Error.prepareStackTrace = () => { if (globalThis.hit) hit(); return "x"; };
let hash = 0; const note = v => { const s = typeof v === "string" ? v : String(v); hash = Math.imul(hash ^ s.length, 16777619) | 0; for (let i = 0; i < s.length; i += s.length > 200 ? 37 : 1) hash = Math.imul(hash ^ s.charCodeAt(i), 16777619) | 0; if (s.length) hash = Math.imul(hash ^ s.charCodeAt(s.length - 1), 16777619) | 0; };
const text = () => { const n = one([0, 0, 0, 1, 1, 2, 5, 15, 16, 17, 100, 255, 511, 512, 513, 600, 8191, 8192, 8193]), c = one(["a", "b", "ab", "é", "ж", "$"]); let s = c.repeat(n).slice(0, n); return one([() => s, () => (s + "x").slice(0, n), () => ("x" + s).slice(1), () => s.split("").join(""), () => Object.keys({ [s]: 1 })[0]])(); };
const NAMES = ["a", "b", "c", "o.t", "l[0]"], value = d => d <= 0 || next() < 0.45 ? one([...NAMES, ...NAMES, '""', '"q"', "7", "f", "a.slice(1)", "b.slice(0, 3)", "o.e"]) : `(${value(d - 1)} + ${value(d - 1)})`;
const step = () => one([() => `${one(NAMES)} += ${value(1)};`, () => `${one(["a", "b", "c"])} = ${value(2)};`, () => `out.push(${value(2)});`, () => `{ const was = ${one(NAMES)}, long = was.length, last = was.charCodeAt(long - 1); const r = was + ${value(1)}; if (was.length !== long || !Object.is(was.charCodeAt(long - 1), last)) throw "CHANGED"; out.push(r, was); }`, () => `a += a;`, () => `b = b + b;`, () => `for (let i = 0; i < 3; i++) c += ${value(0)};`, () => `if (a.length > 9000) a = a.slice(0, ${below(20)}); if (b.length > 9000) b = "";`, () => `o.t = o.t + ${value(0)};`, () => `l[0] = ${value(1)}; if (l[0].length > 9000) l[0] = "z";`])();
const said = f => { try { return f(); } catch (e) { return e === "CHANGED" ? (console.log("WRONG a held text has changed"), "WRONG") : e.name; } };
for (let program = first; program < first + count; program++) {
  state = program * 7919 + 13; hash = program;
  /(?:)/.exec("");
  const body = Array.from({ length: 3 + below(7) }, step).join("\n"), f = new Function("a", "b", "f", `"use strict"; let c = "", out = [];${program % 4 === 3 ? ' globalThis.hit = () => { hits++; a = "w" + f; c = ""; b = a + "v"; };' : ""} const o = { t: a, e: "" }, l = [b];\n${body}\nif (c.length > 9000) c = ""; return [a.length, b.length, c, o.t, l[0], ...out];`);
  const texts = Array.from({ length: 5 }, text);
  for (let i = 0; i < 24; i++) { const x = one(texts), y = one(texts), wasX = x.length, wasY = y.length, r = said(() => f(x, y, i % 4)); if (Array.isArray(r)) for (const v of r) note(v); else note(r); if (x.length !== wasX || y.length !== wasY) console.log("WRONG an argument has changed", program); }
  const kept = state;
  if (typeof withMemory === "function") for (let i = 0; i < 4; i++) { const x = one(texts), y = one(texts), n = x.length + y.length; const r = said(() => withMemory(below(3000), () => f(x, y, i))); if (!Array.isArray(r)) refused++; delete globalThis.hit; if (x.length + y.length !== n) console.log("WRONG after no memory", program); }
  state = kept;
  for (let i = 0; i < 14; i++) {
    const source = one(["a", "b", "x", "q", "é", "ж", "\\$", "ab", "a|b", "[ab]", "a+", "(a)", "(?:)", "a(?:)", "(){0}a", "a$", "^a", "a?", "\\x61", "(?=a)"]), flags = one(["g", "g", "g", "", "gi", "gu", "gd", "gy", "y", "u", "i", "gm", "gs", "d"]), rx = new RegExp(source, flags);
    const t = one([...texts.map(t => t.slice(0, 700)), "", "a", "xaxbxa", "aaaa", "baab", "éaжa", "😀a😀"]), by = one(["", "z", "$", "$$", "$&", "aaaaaaa$", "aaaaaaaa$", "ж", "ж$&", "ab", "$1", "longer than eight"]); rx.lastIndex = one([0, 0, 1, 3, 1000]);
    note(said(() => t.replace(rx, by))); note(rx.lastIndex); note(RegExp.lastMatch + "|" + RegExp.leftContext.length + "|" + RegExp.rightContext.length);
    note(said(() => t.replaceAll(rx, by))); note(said(() => t.split(rx).join("|"))); rx.lastIndex = below(5); note(said(() => rx.test(t))); note(rx.lastIndex); note(said(() => { const m = rx.exec(t); return m ? m.index + m.join("|") + m.length : "none"; })); note(rx.lastIndex); note(said(() => t.search(rx))); note(said(() => t.replace(rx, m => m + "!")));
  }
  console.log(program, hash);
}
if (typeof withMemory === "function") console.log("refused", refused, "hits", hits);
