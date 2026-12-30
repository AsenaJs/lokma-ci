/** Mocks in a program that is loaded again and again: `tools/limited run bun attack-hot-mocks.mjs <program, or bun>`. Prints what each version saw, to be compared between two programs; every line is made by the program itself.
 *  Each version imports a module that has been saved anew, mocks it (`mock.module` of `Bun.jest`), spies on an object that outlives all versions, puts it back, and asks through functions of this version, of earlier ones, and at places that stay and have called the others many times. Ends by itself. */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"; import { join } from "node:path";
const program = process.argv[2], hub = join(import.meta.dir, "../.."), rounds = 9;
if (!program) { console.error("usage: attack-hot-mocks.mjs <program, or bun>"); process.exit(2); }
const folder = join("/tmp/speed/attack-hot-mocks", String(process.pid)), told = join(folder, "told.txt"); mkdirSync(folder, { recursive: true }); writeFileSync(told, "");
const save = (n, text) => writeFileSync(join(folder, n), text);
save("keep.js", `import { appendFileSync } from "node:fs"; globalThis.G ??= { seen: new Set, old: [], object: { m(a) { return "own " + a; }, get g() { return "own getter"; } }, tell: (...x) => appendFileSync(${JSON.stringify(told)}, x.join(" ") + "\\n"),
  place: f => { let r; for (let i = 0; i < 60; i++) r = f(i); return r; }, through: o => { let r; for (let i = 0; i < 60; i++) r = o.m(i); return r; }, stir() { const l = []; for (let i = 0; i < 4000; i++) l.push({ ["s" + (i % 90)]: i, f: () => i }); Bun.gc(true); return l.length; }, alive: setInterval(() => {}, 1e5) };`);
const index = n => `import "./keep.js"; import * as x from "./x.js"; import { f, n, Kind } from "./x.js"; import { later } from "./uses.js"; const { mock, spyOn } = Bun.jest(import.meta.path);
const said = g => { try { const v = g(); return typeof v === "function" ? "function" : String(v); } catch (e) { return "threw " + e.name; } };
const look = () => [said(() => x.n), said(() => n), said(() => G.place(f)), said(() => G.place(x.f)), said(() => later()), said(() => new Kind().name), said(() => new x.Kind() instanceof Kind)].join();
if (!G.seen.has(${n})) { G.seen.add(${n}); (async () => { try {
  G.tell(${n}, "fresh", look()); for (const o of G.old) G.tell(${n}, "old", o.n, o.look()); G.stir();
  ${n % 3 !== 0 ? `mock.module("./x.js", () => ({ n: "mock ${n}", f: a => "mocked ${n} " + a, Kind: class { name = "mock kind ${n}"; } }));` : `mock.restore();`}
  G.tell(${n}, "${n % 3 ? "mocked" : "restored"}", look(), (await import("./x.js")).n); for (const o of G.old) G.tell(${n}, "old then", o.n, o.look()); G.stir();
  G.tell(${n}, "object", G.through(G.object)); const s = spyOn(G.object, "m").mockImplementation(a => "spy ${n} " + a); G.tell(${n}, "spied", G.through(G.object), s.mock.calls.length); ${n % 2 ? "s.mockRestore();" : ""} G.tell(${n}, "after the spy", G.through(G.object));
  const own = mock(a => "fn ${n} " + a); G.fns = [...(G.fns ?? []), own]; for (const g of G.fns) G.tell(${n}, "a function of mock", G.place(g), g.mock.calls.length); own.mockImplementationOnce(() => "once"); G.tell(${n}, "once", own(1), own(2));
  G.old.push({ n: ${n}, look }); G.stir(); G.tell(${n}, "stirred", look());
} catch (e) { G.tell(${n}, "ESCAPED", e?.name, e?.message); } G.tell("ready", ${n}); })(); }
`;
const version = n => { save("x.js", `export const n = "n${n}"; export function f(a) { return "f${n} " + a; } export class Kind { name = "kind ${n}"; }`); save("uses.js", `import { f, n } from "./x.js"; export const later = () => { let r; for (let i = 0; i < 40; i++) r = f(i) + n; return r; };`); save("index.js", index(n)); };
version(1);
const child = Bun.spawn([join(hub, "tools/limited"), "run", program, "--hot", join(folder, "index.js")], { cwd: folder, stdin: "ignore", stdout: Bun.file(join(folder, "out.txt")), stderr: Bun.file(join(folder, "err.txt")), env: { ...process.env, LIMIT_SECONDS: "45", LIMIT_MEMORY: "600M" } });
const lines = () => readFileSync(told, "utf8").split("\n").filter(Boolean); let reached = 0;
for (let n = 1; n <= rounds; n++) { if (n > 1) version(n); const until = performance.now() + 6000; while (performance.now() < until && child.exitCode === null && child.signalCode === null && !lines().includes("ready " + n)) await Bun.sleep(15); if (!lines().includes("ready " + n)) break; reached = n; await Bun.sleep(40); }
const died = child.exitCode !== null || child.signalCode !== null, how = `${child.exitCode} ${child.signalCode}`; child.kill(); await child.exited;
console.log(lines().join("\n")); console.log(`the last line: version ${reached} of ${rounds}, ${lines().length} lines${died ? ", DIED " + how : ""}`);
if (reached < rounds || died) console.log(readFileSync(join(folder, "err.txt"), "utf8").replace(/\x1b\[[0-9;]*[A-Za-z]/g, "").trim().split("\n").slice(-12).join("\n"));
rmSync(folder, { recursive: true, force: true });
