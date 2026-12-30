/** usage: tools/limited run bun load.mjs <program, or bun> [saves] [requests at a time]. A server that is saved while it answers. The last line begins with "load done". */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const hub = join(import.meta.dir, "../../.."), [program, saves = "40", width = "32"] = process.argv.slice(2);
if (!program) { console.error("usage: load.mjs <program, or bun> [saves] [requests at a time]"); process.exit(2); }
const folder = join("/tmp/speed/attack-hot", "load-" + process.pid), file = join(folder, "index.js");
mkdirSync(folder, { recursive: true });
const files = n => ({
  "names.js": `export * as deep from "./deep.js"; export * as path from "node:path"; export * as proc from "node:process"; export const names = ${n};`,
  "deep.js": `export * as back from "./names.js"; export const deep = ${n}; export class Shape { constructor(i) { this.i = i; } of() { return ${n}; } where() { return import.meta; } } export const first = import.meta;`,
  "part.js": `import { deep } from "./deep.js"; const waited = await new Promise(done => setTimeout(done, ${n % 7}, ${n})); export const part = () => [waited, deep]; export const meta = () => import.meta, first = import.meta;`,
  "slow.js": "", "asks.mjs": `import { slow } from "./slow.js"; export const asked = slow;`,
  "old.cjs": `const own = ${n}; exports.own = () => own; exports.now = () => require("./plain.cjs").n; exports.asks = () => { try { return require("./asks.mjs").asked; } catch (e) { return "waits"; } };`, "plain.cjs": `exports.n = ${n};`,
});
const index = n => `import * as names from "./names.js"; import { Shape, first } from "./deep.js"; import * as old from "./old.cjs";
const G = (globalThis.G ??= { asked: 0, saves: 0, wrong: [], answers: 0, late: 0, crossed: 0 }); const version = ${n}, mine = import.meta; G.saves++;
if (!G.plugin) { G.plugin = true; Bun.plugin({ name: "slow", setup(build) { build.onLoad({ filter: /slow\\.js/ }, async () => { const i = ++G.asked; await new Promise(done => setTimeout(done, i % 3 ? i % 41 : 90)); return { contents: "export const slow = " + i + ", first = import.meta, meta = () => import.meta;", loader: "js" }; }); } }); }
const pause = ms => new Promise(done => setTimeout(done, ms));
async function answer(i) {
  const born = G.saves, before = [new Shape(i).of(), names.names, old.own()].join(), wrong = [], must = (what, ok) => { if (!ok) wrong.push(what); };
  const slow = import("./slow.js"); if (i % 5 === 0) old.asks();
  await pause(i % 53);
  const part = await import("./part.js"), garbage = Array.from({ length: 200 }, (_, j) => ({ j, f: () => j }));
  must("the imports of a copy change", [new Shape(i).of(), names.names, old.own()].join() === before); must("import.meta of the program", mine === import.meta); must("import.meta of a class", new Shape(i).where() === first);
  must("import.meta of a part", part.meta() === part.first); must("a part is of two copies", part.part().length === 2 && garbage[199].f() === 199);
  await pause(i % 29);
  must("a name read late", names.deep.back.deep.deep === names.deep.deep); must("node:path read late", names.path.join("a", "b") === "a/b"); must("node:process read late", names.proc.pid === process.pid && typeof names.deep.back.proc.on === "function");
  const s = await slow; must("import.meta of what a plugin gave", s.meta() === s.first && /slow\\.js/.test(s.first.path)); must("a require now", typeof old.now() === "number");
  G.answers++; if (G.saves > born) G.crossed++; if (G.saves > born + 1) G.late++;
  return Response.json({ i, version, wrong });
}
G.server = Bun.serve({ port: 0, hostname: "127.0.0.1", id: "attack-hot-load", idleTimeout: 60, async fetch(request) {
  const url = new URL(request.url);
  if (url.pathname === "/told") { for (let i = 0; i < 4; i++) { Bun.gc(true); await pause(5); } return Response.json({ version, saves: G.saves, answers: G.answers, crossed: G.crossed, late: G.late, asked: G.asked, objects: (await import("bun:jsc")).heapStats().objectCount, mb: Math.round(process.memoryUsage().rss / 2 ** 20) }); }
  try { return await answer(Number(url.searchParams.get("i"))); } catch (e) { return Response.json({ version, wrong: ["threw " + e?.name + ": " + e?.message + " " + String(e?.stack).split("\\n").slice(1, 3).join(" ")] }); }
} });
require("node:fs").writeFileSync(${JSON.stringify(join(folder, "port.txt"))}, String(G.server.port));
`;
const save = n => { for (const [name, text] of Object.entries(files(n))) if (n < 2 || (name !== "slow.js" && name !== "asks.mjs")) writeFileSync(join(folder, name), text); writeFileSync(file, index(n)); };
save(1);
const child = Bun.spawn([join(hub, "tools/limited"), "run", program, "--hot", file], { cwd: folder, stdin: "ignore", stdout: Bun.file(join(folder, "out.txt")), stderr: Bun.file(join(folder, "err.txt")), env: { ...process.env, LIMIT_SECONDS: "60", LIMIT_MEMORY: "600M" } });
const died = () => child.exitCode !== null || child.signalCode !== null;
let port = 0; for (let i = 0; i < 1000 && !port && !died(); i++) { await Bun.sleep(10); try { port = Number(readFileSync(join(folder, "port.txt"), "utf8")); } catch {} }
const wrong = new Map(), tell = what => wrong.set(what, (wrong.get(what) ?? 0) + 1), versions = new Set(); let next = 0, ends = false, refused = 0;
const told = async () => { try { return await (await fetch(`http://127.0.0.1:${readFileSync(join(folder, "port.txt"), "utf8")}/told`)).json(); } catch (e) { return { error: String(e) }; } };
const clients = Array.from({ length: Number(width) }, async () => { while (!ends && !died()) { try { const r = await (await fetch(`http://127.0.0.1:${port}/?i=${next++}`)).json(); versions.add(r.version); r.wrong.forEach(tell); } catch (e) { refused++; tell("no answer: " + (e.code ?? e.name)); await Bun.sleep(5); } } });
const seen = []; let last = 1;
for (let n = 2; n <= Number(saves) && !died(); n++) { await Bun.sleep(40 + (n * 37) % 160); save(n); last = n; try { port = Number(readFileSync(join(folder, "port.txt"), "utf8")) || port; } catch {} if (n % 10 === 0) seen.push(await told()); }
await Bun.sleep(400); ends = true; await Promise.race([Promise.all(clients), Bun.sleep(8000)]);
save(last + 1); await Bun.sleep(400); save(last + 2); await Bun.sleep(500); save(last + 3); await Bun.sleep(600); seen.push(await told());
for (const s of seen) console.log(JSON.stringify(s));
const crashed = died(), how = `${child.exitCode} ${child.signalCode}`; child.kill(); await child.exited;
for (const [what, count] of [...wrong].slice(0, 12)) console.log(`WRONG ${count} times: ${what}`);
const err = readFileSync(join(folder, "err.txt"), "utf8").replace(/\x1b\[[0-9;]*[A-Za-z]/g, "").trim(); if (err) console.log(err.split("\n").slice(-8).map(l => "  | " + l.slice(0, 220)).join("\n"));
rmSync(folder, { recursive: true, force: true });
console.log(`load done: ${last + 3} saves, ${next} requests, answers of ${versions.size} versions, ${[...wrong.values()].reduce((a, b) => a + b, 0)} wrong, ${refused} without an answer${crashed ? `, DIED (${how})` : ", alive at the end"}`);
