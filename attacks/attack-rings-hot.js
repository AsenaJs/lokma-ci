/** Objects that hold themselves (C12) while the program is loaded again and again: `cp attack-rings-hot.js <folder>/hot.js`, then `<program> --hot <folder>/hot.js`. It writes its own file to be loaded again, ten times, and ends itself. What an earlier load has left in a variable of the world must still be whole. */
const fs = require("node:fs"), load = (globalThis.loads = (globalThis.loads ?? 0) + 1), kept = (globalThis.kept ??= []);
class Ring { constructor(id) { this.id = id; } a = () => this; b = async () => { await null; return this; }; }
const rest = n => new Promise(done => { const step = () => (n-- > 0 ? setImmediate(step) : done()); step(); });
for (let i = 0; i < 300; i++) { const o = new Ring(load * 1000 + i); if (i % 60 === 0) kept.push(o.a, o); if (i % 100 === 7) setTimeout(() => { if (o.a() !== o) console.log("WRONG in a timer"); }, 3); }
(async () => {
  await rest(5); let wrong = 0; for (let i = 0; i < kept.length; i += 2) { const o = kept[i](); if (o !== kept[i + 1] || o.a() !== o || (await o.b()) !== o || typeof o.id !== "number") wrong++; }
  console.log("load", load, "held", kept.length / 2, wrong ? "WRONG " + wrong : "right"); if (load % 3 === 0) Bun.gc(true);
  if (load < 10) { new Ring(1); fs.writeFileSync(__filename, fs.readFileSync(__filename, "utf8").replace(/\n?$/, "\n\n")); } else { console.log("the last line"); process.exit(0); }
})();
setTimeout(() => { console.log("not loaded again after load", load); process.exit(3); }, 8000).unref?.();





































































