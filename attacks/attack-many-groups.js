/** Expressions with many groups for a search by the first letter and a loop without places to come back to (engine patch 0262 behind 0271, which gave the numbers of groups two bytes): `script.js <first> <count>`.
 *  One line for each program of 40 expressions, with a number computed from all that it saw. Every tenth program has one expression with up to 65,536 groups. The references lead to groups around 255, 256 and the last one, also in front of a loop, inside
 *  of one and in a look behind, and loops have groups of their own that are emptied in each round. Compare with the engine without the patch and with the stock `bun`. `SHOW=1` prints every answer. With the first number 999999999 it only says which numbers of groups are taken. */
const [first = 0, count = 100] = process.argv.slice(2).map(Number), SHOW = process.env.SHOW, tally = { expressions: 0, refused: 0, questions: 0, found: 0, wrong: 0 };
let state = 0, hash = 0;
const next = () => { state = (state + 0x6d2b79f5) | 0; let t = Math.imul(state ^ (state >>> 15), 1 | state); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const below = n => Math.floor(next() * n), one = l => l[below(l.length)], maybe = p => next() < p;
const note = s => { tally.questions++; if (SHOW) console.log("     " + s.slice(0, 300)); for (let i = 0; i < s.length; i++) hash = (Math.imul(hash, 31) + s.charCodeAt(i)) | 0; };
const COUNTS = [0, 1, 2, 3, 9, 10, 99, 126, 127, 128, 129, 253, 254, 255, 256, 257, 258, 259, 511, 512, 513, 767, 768, 1000], LARGE = [4095, 32767, 32768, 65279, 65280, 65530, 65531, 65532, 65533, 65534, 65535, 65536];
const FILLS = ["()", "(x)?", "(x)?", "(?:(x)|)", "(x|)", "(?=(a)?)", "(?:(x)()|)"], SETS = ["a", "b", "[a-y]", "[^,]", "[a-c]", "\\w", "\\s", "[^z]", "[\\u20ac-\\u20b0]", "."], ENDS = ["z", ",", "b", "$", "\\b", "", "[xyz]", "\\u20ac", "(?=z)"];
const FORMS = ["RS*K", "(S)RS*K", "(S*)K", "(S+)KR", "(?:RS*K)+", "(?:(S)|K)*S*K", "(?:(S)*K)*", "(?:(S+)K)*?R", "(?:(a)|(b)|R)*S*K", "(?<=R(S))S*K", "(?<=(S)R)S*K", "(?=(S*)K)R", "(?!RS*K)S+", "(?:(?:(a)|b)*S*K){2}", "(b)|RS*K", "(?:(a)|b){0,3}RS*K", "(?<n>b)?\\k<n>S*K", "S*K", "S+(a)?K"];
const PIECES = ["a", "a", "b", "b", "c", "z", ",", "x", " ", "\u20ac", "\n"];
const shown = (m, near) => m === null ? "no" : `${m.index}:${m[0]}:${m.length}:${near.map(n => m[n] === undefined ? "-" : `<${m[n]}>`).join("")}${m.groups ? JSON.stringify(m.groups) : ""}${m.indices ? near.map(n => String(m.indices[n])).join(";") : ""}`;
const program = number => {
  state = number * 7919 + 101; hash = 0; /()/.exec("");
  for (let i = 0, large = number % 10 === 9; i < (large ? 1 : 40); i++) {
    const fill = one(FILLS), each = fill.split("(").length - 1 - (fill.match(/\(\?[:=]/g)?.length ?? 0), groups = large ? one(LARGE) : one(COUNTS), times = Math.floor(groups / each), all = times * each, S = one(SETS);
    const near = [1, 2, 9, all - 1, all, all + 1, all + 2, all + 3, 254, 255, 256, 257, 258, 511, 512, 513, 65280].filter(n => n > 0), form = one(FORMS);
    const own = form.split("(").length - 1 - (form.match(/\(\?(?:[:=!]|<[=!])/g)?.length ?? 0), body = form.replaceAll("S", () => maybe(0.7) ? S : one(SETS)).replaceAll("K", () => one(ENDS)).replaceAll("R", () => "(?:\\" + one(near.filter(n => n <= Math.max(all + own, 1))) + ")");
    const flags = one(["", "", "", "i", "u", "iu", "m", "s", "v"]) + one(["", "", "g", "y", "d"]), source = maybe(0.8) ? fill.repeat(times) + body : body + fill.repeat(times);
    let r; try { r = new RegExp(source, flags); tally.expressions++; } catch (e) { tally.refused++; note(e.name); continue; }
    if (SHOW) console.log(`   ${times} times ${fill}, ${source === body ? "" : body}/${flags}`);
    for (let k = 0; k < (large ? 2 : 6); k++) {
      let t = ""; for (let j = 0, n = one([0, 1, 2, 3, 5, 8, 12]); j < n; j++) t += one(PIECES);
      const at = r.global || r.sticky ? below(t.length + 1) : 0; r.lastIndex = at; const m = r.exec(t); if (m) tally.found++; note(`${JSON.stringify(t)} ${at} ${shown(m, near)} ${r.lastIndex}`);
      r.lastIndex = at; note(`${r.test(t)} ${r.lastIndex} ${RegExp.$1}|${RegExp.$9}|${RegExp.lastMatch}`);
      if (m && !r.sticky && !r.unicode && !r.unicodeSets) { const s = new RegExp(source, flags.replace("g", "") + "y"); for (let from = at; from <= m.index; from++) { s.lastIndex = from; const n = s.exec(t); if ((n !== null) !== (from === m.index) || (n && shown(n, near) !== shown(m, near))) { tally.wrong++; console.log(`WRONG ${number} ${i} ${JSON.stringify(t)} at ${from}: ${shown(n, near)} beside ${shown(m, near)}`); break; } } }
      if (!large) { r.lastIndex = 0; note(maybe(0.5) ? t.replace(r, (...l) => `<${l[0]}${l[all]}>`) : JSON.stringify(t.split(r, 9).slice(0, 9))); }
    }
  }
  return `${number} ${hash >>> 0} 0`;
};
if (first === 999999999) for (const n of [254, 255, 256, 257, 65533, 65534, 65535, 65536]) { let said; try { const m = new RegExp("(x)?".repeat(n - 1) + "(b)(?:\\" + n + ")[a-y]*z").exec("..bbaaz"); said = `${m.index} ${m[0]} ${m.length} ${m[n]}`; } catch (e) { said = `${e.name}: ${e.message.slice(-60)}`; } console.log(n, said); }
else { for (let number = first; number < first + count; number++) { let line; try { line = program(number); } catch (e) { line = `${number} escaped ${e?.stack}`; } console.log(line); } console.log("the last line " + JSON.stringify(tally)); }
