const kinds = {
  arrow: () => { const f = async () => 1; return () => f(); },
  method: () => { const o = { async f() { return 1; } }; return () => o.f(); },
  args: () => { const f = async (a, b, c) => a; return () => f(1, 2, 3); },
  awaits: () => { const f = async () => { await 1; return 2; }; return () => f(); },
  generator: () => { async function* g() { yield 1; } return () => (g(), Promise.resolve(1)); },
  next: () => { async function* g() { yield 1; yield 2; } return () => g().next(); },
  nextOfOne: () => { async function* g() { for (;;) yield 1; } const one = g(); return () => one.next(); },
  calls: () => { const h = () => 1; const f = async () => h(); return () => f(); },
  parameter: () => { const h = () => 1; const f = async (a = h()) => a; return () => f(); },
  bound: () => { const f = (async () => 1).bind(null); return () => f(); },
  through: () => { const f = async () => 1; return () => f.call(null); },
};
let unhandled = 0;
process.on("unhandledRejection", () => { unhandled++; });
const said = {};
const only = (process.argv[2] ?? "").split(","), sizes = Number(process.argv[3] ?? 12);
for (const [name, make] of Object.entries(kinds)) {
  if (only[0] && !only.includes(name)) continue;
  let rejected = 0, thrown = 0, other = 0;
  for (let n = 0; n < sizes; n++) {
    const f = make(), locals = Array.from({ length: n }, (_, i) => `v${i}`), kept = { last: null };
    const down = new Function("f", "kept", `return function down(${locals.join()}) { kept.last = f(); down(${locals.map(() => 1).join()}); }`)(f, kept);
    try { down(); } catch (e) { e instanceof RangeError ? thrown++ : other++; }
    await kept.last?.then(() => {}, e => { rejected++; });
  }
  said[name] = `${rejected} of ${sizes} rejected, ${thrown} thrown${other ? `, ${other} other` : ""}`;
}
await new Promise(r => setTimeout(r, 5));
for (const [k, v] of Object.entries(said)) console.log(k.padEnd(10), v);
console.log("unhandled", unhandled);
