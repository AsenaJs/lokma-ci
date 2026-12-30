/** Who asks for a module while the asynchronous factory of its mock still waits? One line for each way to ask, `waits` after 300 ms without an answer. `script.mjs <case>`: `known` has loaded the module before the mock, `new` has not. */
import { mkdirSync, rmSync, writeFileSync } from "node:fs"; import { join } from "node:path";
const which = process.argv[2] ?? "known", folder = join("/tmp/speed/attack-hot-mocks", "waits" + process.pid); mkdirSync(folder, { recursive: true });
const file = n => { writeFileSync(join(folder, n + ".mjs"), `export const mark = "real ${n}";`); writeFileSync(join(folder, "user-" + n + ".mjs"), `export { mark } from "./${n}.mjs";`); return join(folder, n + ".mjs"); };
const { mock } = Bun.jest(import.meta.path), soon = (p, ms = 300) => Promise.race([p.then(v => v, e => "threw " + e.name), new Promise(d => setTimeout(() => d("waits"), ms))]);
const ways = { "import()": n => import(join(folder, n + ".mjs")).then(m => m.mark), "import() with a question": n => import(join(folder, n + ".mjs?again")).then(m => m.mark), "an import of a new file": n => import(join(folder, "user-" + n + ".mjs")).then(m => m.mark), "require()": async n => require(join(folder, n + ".mjs")).mark };
let i = 0; for (const [name, ask] of Object.entries(ways)) {
  const n = "m" + i++, path = file(n), gate = Promise.withResolvers(); if (which === "known") await import(path);
  const done = mock.module(path, async () => { await gate.promise; return { mark: "mocked " + n }; }), first = ask(n), early = await soon(first); gate.resolve(); await soon(Promise.resolve(done));
  console.log(`${which}, ${name}: ${early}, the same question afterwards: ${await soon(first)}, a new one: ${await soon(ask(n))}`);
}
rmSync(folder, { recursive: true, force: true }); console.log("the last line"); process.exit(0);
