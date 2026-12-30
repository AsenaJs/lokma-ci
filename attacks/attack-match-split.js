/** Attacks `match` with `g` and `split` with an expression (engine patch 0261): random expressions, flags, texts and limits, each beside the same call
 *  on an expression with a property of its own, which goes the usual way. Prints a number that has to be the same in the stock `bun`, and every
 *  difference between the two ways, but for this one: after `split` RegExp remembers a match at the end of the text only without that property, in Bun
 *  as in Lokma. attack-match-split.js [first number] [rounds]; ALL=1 prints each call. */
/// Expressions as literals: those are the ones that take the short ways (24 December). MADE=1 makes them with `new RegExp`, which has to give the same.
const literal = globalThis.process?.env?.MADE ? (s, f = "") => new RegExp(s, f) : (get => (s, f = "") => { const r = new RegExp(s, f); return (0, eval)("/" + Reflect.apply(get, r, []) + "/" + f); })(Object.getOwnPropertyDescriptor(RegExp.prototype, "source").get);
const seed = Number(process.argv[2] ?? 1), rounds = Number(process.argv[3] ?? 20000);
let state = seed * 2654435761 >>> 0 || 1;
const below = n => { state ^= state << 13; state >>>= 0; state ^= state >>> 17; state ^= state << 5; state >>>= 0; return state % n; };
const pick = list => list[below(list.length)];
const atoms = [",", ",", "a", "b", "€", "\\u{1f600}", ".", "[ab]", "[^a]", "\\w", "\\s", "(a)", "(,)", "(?:ab)", "(?<n>b)", "\\b", "^", "$", "(?=b)", "(?!a)", "(?<=a)", "(?<!b)", "\\1", "(a|b)", "(a|ab)(c|bcd)", "x", "|", "\\ud83d", ""];
const times = ["", "", "", "*", "+", "?", "*?", "{1,2}", "{0}"], flags = ["", "", "g", "g", "g", "y", "gy", "gi", "gm", "gs", "u", "gu", "gyu", "v", "gv", "gd"];
const letters = ["a", "b", ",", ",", "ab", "€", "\u{1f600}", "\ud83d", "\ude00", " ", "\n", "A", "abcd", ""];
const limits = [undefined, undefined, undefined, 0, 1, 2, 3, 5, -1, 2 ** 32, 2 ** 32 + 1, 1.5, "2", null, NaN];
const expression = () => { for (;;) { let s = ""; for (let i = 1 + below(4); i--;) { const a = pick(atoms); s += a + (a && a !== "|" && below(2) ? pick(times) : ""); } try { const f = pick(flags); literal(s, f); return [s, f]; } catch {} } };
const text = () => { let s = ""; for (let i = below(14); i--;) s += pick(letters); const k = below(14); return k === 0 ? s.repeat(150) : k === 1 ? (s + "a,b".repeat(500)).slice(below(5)) : k === 2 ? s.slice(1) : s; };
const kept = () => JSON.stringify([RegExp.lastMatch, RegExp.$1, RegExp.$2, RegExp.lastParen, RegExp.leftContext, RegExp.rightContext, RegExp.input]);
const show = list => JSON.stringify(list && list.map(x => x === undefined ? 0 : x));
let hash = "", different = 0, lists = 0, warm = 0;
for (let i = 0; i < 50; i++) warm += "a,b".split(/,/).length + "aa".match(/a/g).length;
const begun = performance.now(); for (let i = 0; i < 100000; i++) "a bench,of names".split(/,/); console.error("100,000 times split:", Math.round(performance.now() - begun), "ms");
for (let i = 0; i < rounds; i++) {
  const [s, f] = expression(), t = text(), limit = pick(limits), at = pick([0, 0, 1, 7, -1, 1.5]);
  const run = (own, work) => { const rx = literal(s, f); if (own) rx.own = 1; rx.lastIndex = at; /q/.exec("q"); const got = work(rx); if (got) lists++; return show(got) + rx.lastIndex + kept(); };
  for (const work of [rx => t.match(rx), rx => limit === undefined ? t.split(rx) : t.split(rx, limit)]) {
    const plain = run(false, work), at_end = t !== "" && RegExp.leftContext === t && RegExp.lastMatch === "", usual = run(true, work);
    const same = plain === usual || (at_end && plain.slice(0, plain.lastIndexOf('[""')) === usual.slice(0, usual.lastIndexOf('["q"') < 0 ? usual.lastIndexOf('["') : usual.lastIndexOf('["q"')));
    if (!same && different++ < 5) console.log("DIFFERENT", s, f, JSON.stringify(t.slice(0, 80)), limit, plain.slice(0, 300), usual.slice(0, 300));
    if (process.env.ALL) console.log(i, s, f, JSON.stringify(t), limit, plain);
    hash = Bun.hash(hash + plain).toString(36);
  }
}
console.log(`${rounds} rounds, ${lists} lists, ${different} differences, ${hash}`);
