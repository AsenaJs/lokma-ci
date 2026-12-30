/** `test`, `search`, `replaceAll`, `match` and `split` of an expression with every amount of memory, from nothing to enough (engine patches 0128 and
 *  0261). In the engine alone (`attack-unit`), it needs `withMemory`. The answer is right or the error of memory comes; afterwards the expression and
 *  `RegExp` still work, and the same call with enough memory gives the right answer. The sanitizers find what is left behind. */
const wide = "a€b,", long = "ab,cd;".repeat(30);
const cases = {
  "test": [/(b),/g, r => r.test("aab,c")], "test, no match": [/x+y/, r => r.test(long)], "test, wide": [/(€)/y, r => { r.lastIndex = 1; return r.test(wide); }], "test, many tries": [/(?:a|b|c)*?;$/, r => r.test(long)],
  "search": [/c(d)/, r => long.search(r)], "search, wide": [/€b/g, r => wide.search(r)], "search, no match": [/q$/, r => long.search(r)],
  "replaceAll": [/,/g, r => long.replaceAll(r, "-")], "replaceAll, longer": [/[,;]/g, r => long.replaceAll(r, "<€>")], "replaceAll, to nothing": [/./g, r => long.replaceAll(r, "")], "replaceAll, no length": [/(?:)/gu, r => wide.replaceAll(r, "x")], "replaceAll, no match": [/q/g, r => long.replaceAll(r, "x")],
  "replaceAll, a dollar": [/(b)/g, r => long.replaceAll(r, "$1$1")], "replaceAll, a function": [/(b)/g, r => long.replaceAll(r, m => m + 1)],
  "match": [/[a-d]+/g, r => long.match(r)], "match, wide": [/(€)|b/g, r => wide.match(r)], "match, no length": [/x*/gu, r => long.match(r)], "match, none": [/q/g, r => long.match(r)], "match, y": [/[abcd,;]/gy, r => long.match(r)],
  "split": [/[,;]/, r => long.split(r)], "split, brackets": [/(,)|(;)/, r => long.split(r)], "split, no length": [/(?:)/, r => wide.split(r)], "split, a limit": [/,/, r => long.split(r, 4)], "split, none": [/q/, r => long.split(r)], "split, large pieces": [/;/, r => ("x".repeat(3000) + ";" + "y".repeat(2000)).split(r)],
};
const kept = () => { try { return [RegExp.lastMatch, RegExp.$1, RegExp.leftContext.length, RegExp.rightContext.length].join("|"); } catch (e) { return "threw " + e.name; } };
const show = v => typeof v === "object" && v ? JSON.stringify(v) : typeof v + String(v);
let strange = 0, calls = 0, refusals = 0, said = 0;
const begin = rx => { /(z)/.exec("z"); rx.lastIndex = 0; }, wrong = text => { strange++; if (said++ < 4) console.log("STRANGE " + text); };
for (const [name, [rx, work]] of Object.entries(cases)) {
  for (let i = 0; i < 4; i++) { rx.lastIndex = 0; work(rx); }
  said = 0; begin(rx); const run = () => work(rx), right = show(run()), end = rx.lastIndex, after = kept();
  let refused = 0, done = 0, enough = 0;
  for (let room = 0; enough < 40 && room < 60000; room += room < 4000 ? 8 : 64) {
    begin(rx); calls++;
    const got = withMemory(room, run), at = rx.lastIndex, left = kept(), out = got === "refused";
    if (out) { refused++; enough = 0; } else { done++; enough++; if (show(got) !== right || at !== end || left !== after) wrong(`${name} with ${room} bytes: ${show(got).slice(0, 80)} ${at} ${left.slice(0, 80)}`); }
    if (out && (typeof at !== "number" || at < 0 || at > 6000 || left.startsWith("threw"))) wrong(`${name} refused with ${room} bytes: ${at} ${left.slice(0, 80)}`);
    if (/(b)c/.exec("abc")[1] !== "b" || RegExp.$1 !== "b") wrong(`${name}: exec is wrong after ${room} bytes`);
    begin(rx); if (show(run()) !== right || rx.lastIndex !== end || kept() !== after) wrong(`${name}: the next call is wrong after ${room} bytes`);
  }
  refusals += refused; console.log(name, `refused ${refused}, done ${done}`);
}
console.log(`all rooms were tried: ${calls} calls, ${refusals} refused, ${strange} strange`);
