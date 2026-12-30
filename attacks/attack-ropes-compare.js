/** The smallest form of what `attack-ropes-keys.js` found: every comparison of a rope with a flat text, a number and others, against the same text made flat. */
const mid = "m".repeat(9000), flat = s => Buffer.from(s, "utf16le").toString("utf16le");
const makers = { plus: n => "a" + n + mid + "b", template: n => `a${n}${mid}b`, digits: n => "0".repeat(9000) + n };
const ops = { "===": (a, b) => a === b, "==": (a, b) => a == b, "!==": (a, b) => a !== b, "!=": (a, b) => a != b, "<": (a, b) => a < b, ">": (a, b) => a > b, "<=": (a, b) => a <= b, ">=": (a, b) => a >= b, "Object.is": Object.is, localeCompare: (a, b) => String(a).localeCompare(String(b)), switch: (a, b) => { switch (a) { case b: return 1; } return 0; }, includes: (a, b) => [a].includes(b), indexOf: (a, b) => [a].indexOf(b) };
let differences = 0;
for (const [m, make] of Object.entries(makers)) for (const [o, f] of Object.entries(ops)) {
  const others = { "itself anew": () => make(1), "another": () => make(2), "flat same": () => flat(make(1)), "flat other": () => flat(make(2)), "5": () => 5, "1": () => 1, "NaN": () => NaN, null: () => null, true: () => true, "1n": () => 1n, "'b'": () => "b", "''": () => "", object: () => ({ toString: () => make(1) }) };
  for (const [n, other] of Object.entries(others)) for (const turned of [false, true]) {
    const run = t => { try { const x = t(make(1)), y = other(); return turned ? f(y, x) : f(x, y); } catch (e) { return e.name; } };
    const r = run(x => x), w = run(flat); if (r !== w) { differences++; console.log(m, turned ? `${n} ${o} rope` : `rope ${o} ${n}`, "is", r, "and flat", w); }
  }
}
console.log("differences", differences);
