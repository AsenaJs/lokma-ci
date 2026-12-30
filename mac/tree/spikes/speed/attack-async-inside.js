/// Random programs whose async functions call small functions that can stand in place of their calls: captured variables that are read, rest arguments, up to six inside of each other, errors, finally, for await, many that wait at the same time, some that never go on and die with their frame, others that take their place. The seed as argument; the same text is wanted from every engine and setting.
const say = globalThis.console?.log ?? print, seed0 = Number((globalThis.process?.argv?.slice(2) ?? scriptArgs.slice(1))[0] ?? 1); let seed = seed0 * 7919 + 13;
const rnd = n => { seed = (seed * 48271) % 2147483647; return seed % n; }, pick = l => l[rnd(l.length)], out = []; let hash = 7;
const note = v => { const t = typeof v === "object" ? JSON.stringify(v) : String(v); for (let i = 0; i < t.length; i++) hash = (hash * 31 + t.charCodeAt(i)) | 0; };
const later = []; const gate = v => new Promise((yes, no) => later.push(rnd(9) ? () => yes(v) : () => no(new Error("no " + v)))), never = new Promise(() => {});
const source = [], names = [], count = 5 + rnd(5); let calls = 0;
const call = args => { if (!names.length || calls-- <= 0) return pick(args); return pick(names.slice(-3)); };
const expr = (args, d) => { const a = () => pick(args); switch (rnd(d > 2 ? 4 : 13)) { case 0: return String(rnd(9)); case 1: return a(); case 2: return `cap${rnd(4)}`; case 3: return `box.v`; case 4: return `(${expr(args, d + 1)} ${pick(["+", "-", "*", "|", "^", "&"])} ${expr(args, d + 1)})`; case 5: return `(${a()} > ${rnd(20)} ? ${expr(args, d + 1)} : ${expr(args, d + 1)})`; case 6: { const f = call(args); return args.includes(f) ? f : `${f}(${expr(args, d + 1)}, ${expr(args, d + 1)})`; } case 7: return `[${a()}, cap0].length`; case 8: return `(typeof cap${rnd(4)}).length`; case 9: return `box.get(${a()})`; case 10: return `sum(${a()}, cap1, ${rnd(5)})`; case 11: { const f = call(args); return args.includes(f) ? f : `${f}(${a()})`; } default: return `({ x: ${a()}, y: cap2 }).x`; } };
source.push(`let cap0 = 1, cap1 = 2, cap2 = 3, cap3 = 4; const box = { v: 5, get(k) { return this.v + (k | 0); } }; const sum = (...l) => { let r = 0; for (const x of l) r += x | 0; return r; };`);
for (let i = 0; i < count; i++) { calls = i % 3 ? 1 : 2; const n = `f${i}`, body = expr(["a", "(b | 0)"], 0), kind = rnd(5); source.push(kind === 0 ? `function ${n}(a, b) { "use strict"; if ((a | 0) % 97 === 96) throw new RangeError("${n} " + a); return (${body}) | 0; }` : kind === 1 ? `const ${n} = (a, ...r) => { const b = r[0]; return (${body}) | 0; };` : `const ${n} = (a, b) => { const c = (${body}) | 0; return c; };`); names.push(n); }
const waits = () => pick(["await null;", "await i;", "await gate(i);", "r += await gate(i) | 0;", "await Promise.resolve(i);", "if (i % 3 === 0) await null;", "", ""]);
const async = [];
for (let i = 0; i < 4 + rnd(4); i++) {
  const n = `w${i}`, uses = () => `r = (r + (${expr(["a", "i", "r"], 1)} | 0)) | 0;`;
  calls = 4; const inner = `${uses()} ${waits()} ${uses()} ${rnd(3) ? "" : "cap" + rnd(4) + " = (r & 15);"} ${async.length && !rnd(3) ? `r = (r + (await ${pick(async)}(i, 1) | 0)) | 0;` : ""}`;
  const text = rnd(4) === 0 ? `for (let i = 0; i < n; i++) { try { ${inner} if (i === 3 && a % 11 === 5) return r; } catch (e) { r = (r + e.message.length) | 0; ${rnd(2) ? "await null;" : ""} } finally { ${uses()} ${rnd(2) ? "await i;" : ""} } }` : rnd(4) === 0 ? `for await (const i of [1, gate(2), 3]) { ${uses()} }` : `for (let i = 0; i < n; i++) { ${inner} }`;
  source.push(`async function ${n}(a, n) { let r = a | 0; ${rnd(5) ? "" : "if (a % 13 === 7) await never;"} ${text} ${rnd(4) ? "" : "const f = () => r + a; r = f();"} return r; }`); async.push(n);
}
source.push(`return { run: [${async}], turn() { cap0 = (cap0 + 1) & 7; box.v ^= 3; } };`);
const { run, turn } = new Function("gate", "never", source.join("\n"))(gate, never);
const collect = globalThis.Bun?.gc ? () => Bun.gc(true) : globalThis.std?.gc ?? (() => {});
let done = 0, wrong = 0; const all = Number(globalThis.process?.env?.TURNS ?? 1600);
const main = async () => {
  for (let i = 0; i < all; i++) {
    const f = run[i % run.length], many = i % 40 === 0 ? 30 : 1;
    for (let k = 0; k < many; k++) f(i + k, 1 + (i % 4)).then(v => { done++; note(v); }, e => { wrong++; note(e.message); });
    if (i % 5 === 0) turn();
    if (i % 3 === 0) { await null; while (later.length) later.splice(rnd(later.length), 1)[0](); }
    if (i % 400 === 399) collect();
  }
  for (let i = 0; i < 400; i++) { await null; while (later.length) later.pop()(); }
  say(`seed ${seed0}: ${done} done, ${wrong} wrong, ${hash}`);
};
main().catch(e => say("main " + e.stack));
