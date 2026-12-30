/** Fills the region of the real size with living functions, lets every second one die, fills it again with larger ones, and asks all of them each time. For the
 *  engine alone without sanitizers: `script.js <first> <count>`. A function has about 60 KB of machine code. */
const thing = { a: 1, b: { c: 2 }, l: [3, 4] }, wrong = [];
const make = (size, n) => ({ f: new Function("o", `let t = ${n};\n${Array.from({ length: size }, (_, i) => [`t += o.a;`, `t += o.b.c - 1;`, `t += { k${i % 5}: 1.5 + ${i % 3} }.k${i % 5} - ${0.5 + (i % 3)};`, `for (let k = 0; k < 1; k++) t += o.l[0] - 2;`][i % 4]).join("\n")}\nreturn t;`), right: n + size });
const ask = (what, list) => { let sum = 0; for (const one of list) { if (!one) continue; for (let k = 0; k < 2; k++) { const seen = one.f(thing); if (seen !== one.right && wrong.length < 3) wrong.push(`${what}: ${seen} instead of ${one.right}`); sum += seen; } } console.log(`${what}: ${sum}${wrong.length ? " WRONG " + wrong.join("; ") : ""}`); };
const all = [];
for (let i = 0; i < 2600; i++) { all.push(make(100 + (i % 20), i)); all[i].f(thing); }
ask("full", all);
for (let i = 0; i < all.length; i += 2) all[i] = undefined;
ask("every second one has died", all);
for (let i = 0; i < all.length; i += 2) { all[i] = make(i % 6 ? 60 + (i % 50) : 190, i + 5); all[i].f(thing); }
ask("filled again", all);
for (let i = 0; i < all.length; i++) if (i % 9) all[i] = undefined;
for (let i = 0; i < 300; i++) { const at = (i * 37) % all.length; all[at] = make(200 + (i % 100), i); all[at].f(thing); }
ask("large ones in the gaps", all);
console.log("the last line");
