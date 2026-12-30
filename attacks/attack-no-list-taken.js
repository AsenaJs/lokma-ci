/** Nanoseconds for one call of `test`, `search` and `replaceAll`, on the short way and off it (an expression with a name of its own). */
const texts = Array.from({ length: 64 }, (_, i) => "abc def " + i + ", ghi (jkl) " + i * 7 + " mno"), g = Object.assign(/[(,)]/g, { own: 1 }), s = Object.assign(/\((\w+)\)/, { own: 1 }), n = 60000;
const ways = { test: [/\((\w+)\)/, s, (r, t) => r.test(t)], search: [/\((\w+)\)/, s, (r, t) => t.search(r)], replaceAll: [/[(,)]/g, g, (r, t) => t.replaceAll(r, "-")] }, out = [];
for (const [name, [short, long, f]] of Object.entries(ways)) for (const [way, r] of [["short", short], ["long", long]]) { let best = 1e9; for (let k = 0; k < 7; k++) { const at = performance.now(); for (let i = 0; i < n; i++) f(r, texts[i & 63]); best = Math.min(best, performance.now() - at); } out.push(`${name} ${way} ${(best / n * 1e6).toFixed(0)}`); }
console.log(out.join(", "));
