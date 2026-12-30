/** Memory runs out at every place inside of a translation, one after the other: a new function is called while the engine gets only `n` more bytes, for a rising `n`.
 *  Afterwards it and those that were alive before have to answer as always. Needs `withMemory` of the engine alone. One line for each size: `WRONG` says what broke. */
const thing = { a: 1, b: { c: 2 }, l: [3, 4] }, wrong = [];
const make = (size, n) => new Function("o", `let t = ${n};\n${Array.from({ length: size }, (_, i) => [`t += o.a;`, `t += o.b.c - 1;`, `t += { k${i % 5}: 1.5 + ${i % 3} }.k${i % 5} - ${0.5 + (i % 3)};`, `for (let k = 0; k < 1; k++) t += o.l[0] - 2;`][i % 4]).join("\n")}\nreturn t;`);
const check = (what, f, right) => { const seen = f(thing); if (seen !== right && wrong.length < 3) wrong.push(`${what}: ${seen} instead of ${right}`); };
let target;
/** Twice, so that a function that is translated at its second call is translated in here too. */
const go = () => { target(thing); return target(thing); };
let all = 0;
target = make(3, 0);
for (let i = 0; i < 20; i++) go();
for (const [size, step] of [[1, 4], [4, 8], [12, 16], [40, 32], [90, 64]]) {
  let refused = 0, tried = 0;
  const others = Array.from({ length: 4 }, (_, i) => ({ f: make(3 + i, i), right: 3 + 2 * i }));
  for (let n = 0; tried < 1800; n += step) {
    tried++;
    target = make(size, tried);
    const seen = withMemory(n, go);
    if (seen === "refused") refused++;
    else if (seen !== tried + size) wrong.push(`with ${n} bytes: ${seen} instead of ${tried + size}`);
    for (let k = 0; k < 3; k++) check(`after ${n} bytes`, target, tried + size);
    for (const other of others) check(`another one after ${n} bytes`, other.f, other.right);
    if (tried % 3 === 0) { const i = tried % 4, more = 1 + (tried % 9); others[i] = { f: make(more, tried), right: tried + more }; }
  }
  all += refused;
  console.log(`${size} lines: ${tried} tried${wrong.length ? " WRONG " + wrong.slice(0, 3).join("; ") : ""}`);
}
if (!all) console.log("WRONG no memory was refused");
console.log("the last line");
