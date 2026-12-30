/** What stays from the first run of a case to the last one. `run` does the work of one saved version once, however often the file is run. */
const fs = require("node:fs"), path = require("node:path");
const told = path.join(__dirname, "told.txt"), seen = new Set(), tracked = [];
const write = line => fs.appendFileSync(told, line + "\n");
const text = v => { try { return typeof v === "string" ? v : typeof v === "function" ? "function" : v instanceof Error ? `${v.name}: ${v.message}` : JSON.stringify(v) ?? String(v); } catch (e) { return `(${e.name})`; } };
const G = {
  kept: {}, gates: {}, alive: null,
  gate(name) { return (G.gates[name] ??= Promise.withResolvers()); },
  check(what, got, want) { write(`${text(got) === text(want) ? "right" : "WRONG"}\t${what}\t${text(got)}\t${text(want)}`); },
  attempt(what, work, want) { let got; try { got = work(); } catch (e) { got = `threw ${e.name}: ${e.message}`; } G.check(what, got, want); },
  note(what, v) { write(`note\t${what}\t${text(v)}`); },
  track(...functions) { for (const f of functions) tracked.push(new WeakRef(f)); },
  sleep: ms => new Promise(done => setTimeout(done, ms)),
  stir() {
    Bun.gc(true); const l = [];
    for (let i = 0; i < 6000; i++) { l.push(new Uint8Array(16 + (i % 60) * 8).fill(0xa5)); const o = {}; for (let j = 0; j < i % 12; j++) o["stir" + j] = i; l.push(o, () => i, "stir" + i); }
    Bun.gc(true); return l.length;
  },
  run(version, work) {
    if (seen.has(version)) return;
    seen.add(version); clearInterval(G.alive); G.alive = setInterval(() => {}, 100000);
    (async () => {
      try { await work(); } catch (e) { G.check(`version ${version} runs to its end`, `threw ${e?.name}: ${e?.message}`, "done"); }
      write(`ready\t${version}`);
    })();
  },
  async count(what) { for (let i = 0; i < 4; i++) { Bun.gc(true); await G.sleep(5); } G.note(what, `${tracked.filter(r => r.deref()).length} of ${tracked.length} old functions alive`); },
};
module.exports = G;
