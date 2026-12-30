/** Endless loops whose condition has several parts, so that its jumps are led further: a timeout has to stop each of them. */
import vm from "node:vm";
const parts = ["a || b", "b || a", "!(!a || !b)", "a && b", "!!(a || b)", "!(!(a) || !(b))", "(a || c) || a", "(c || a) && b", "!c || a", "!!!c", "!0", "!(!1 && a)", "a ?? c", "(a ? b : c)", "(c ? c : a) || c", "a != null || b", "typeof a === 'number' || c", "(c && a) || (b && a)", "!(c || c || c) || c", "'x' in o || c", "o instanceof Object && a", "!(o instanceof Array) || c", "g || c", "o.x || c"];
const loops = [c => `do {} while (${c});`, c => `while (${c}) ;`, c => `while (${c}) { n++; if (c) break; }`, c => `for (; ${c}; ) n = n || 1;`, c => `do { if (n) continue; n = o; } while (${c});`, c => `for (;;) { if (${c}) continue; break; }`, c => `while (true) { if (!(${c})) break; }`, c => `l: for (;;) { do { if (${c}) continue l; } while (${c}); }`, c => `for (const x of (function* () { for (;;) yield 1; })()) { if (${c}) continue; else break; }`];
const bad = []; let ran = 0;
for (const part of parts) for (const loop of loops) {
  const text = `(() => { let g = 1; const run = (a, b, c, o) => { let n = 0; ${loop(part)} return n; }; return run(1, 1, 0, { x: 1 }); })()`; const start = performance.now(); let end = "ended"; ran++;
  try { vm.runInNewContext(text, {}, { timeout: 4 }); } catch (e) { end = e.code ?? e.name; } if (end !== "ERR_SCRIPT_EXECUTION_TIMEOUT" || performance.now() - start > 1000) bad.push(loop(part) + " " + end);
}
console.log(ran, bad.length ? bad.join("\n") : "every loop was stopped"); process.exit(0);
