/** A fixed program for `--cpu-prof`: which functions the profile names, with their lines, and who has called whom. The counts depend on chance, so only the set is printed by tell.mjs. */
const spin = ms => { const end = performance.now() + ms; let n = 0; while (performance.now() < end) n += Math.sqrt(n); return n; };
class Work { constructor() { this.a = this.inside(); } inside() { return spin(25) + 0; } get got() { const r = spin(25); return r; } static made() { const r = new Work(); return r; } }
function outer() { const r = [1, 2].map(function mapped() { const x = spin(20); return x; }); return r; } function* generated() { yield spin(25); const r = spin(25); yield r; } async function waits() { await null; const r = spin(25); return r; }
function strictTail() { "use strict"; return spin(25); } const evaluated = (0, eval)("(function evaluated(f) { const r = f(25); return r; })\n//# sourceURL=evaluated.js");
for (let i = 0; i < 3; i++) { outer(); Work.made().got; [...generated()]; await waits(); strictTail(); evaluated(spin); [3, 1, 2].sort(function compared(a, b) { spin(8); return a - b; }); JSON.parse("[1,2]", function revived(k, v) { spin(8); return v; }); }
