/** usage: tools/limited run bun run.mjs <program, or bun> [words of the names of cases]. The last line begins with "attack-hot done". */
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { cases } from "./cases.mjs";
const hub = join(import.meta.dir, "../../.."), [program, ...words] = process.argv.slice(2);
if (!program) { console.error("usage: run.mjs <program, or bun> [words of the names of cases]"); process.exit(2); }
const base = join("/tmp/speed/attack-hot", String(process.pid)), ends = 9000;
const chosen = Object.entries(cases).filter(([name]) => !words.length || words.some(w => name.includes(w)));
let checks = 0, wrong = 0, crashes = 0, finished = 0;
async function attack(name, { rounds, files, index, broken }, cache) {
  const folder = join(base, name.replace(/\W+/g, "-") + (cache ? "-cache" : "")), told = join(folder, "told.txt"), file = join(folder, "index.js");
  mkdirSync(folder, { recursive: true }); writeFileSync(told, ""); copyFileSync(join(import.meta.dir, "harness.cjs"), join(folder, "harness.cjs"));
  const save = all => { for (const [n, text] of Object.entries(all)) writeFileSync(join(folder, n), text); };
  const source = n => `import "./start.js"; const G = globalThis.G;\n${index(n)}\nG.run(${n}, work);\n`;
  const first = { "start.js": `globalThis.G ??= import.meta.require("./harness.cjs");` };
  save({ ...first, ...files(1) }); writeFileSync(file, source(1));
  const child = Bun.spawn([join(hub, "tools/limited"), "run", program, "--hot", file], { cwd: folder, stdin: "ignore", stdout: Bun.file(join(folder, "out.txt")), stderr: Bun.file(join(folder, "err.txt")), env: { ...process.env, LIMIT_SECONDS: "20", LIMIT_MEMORY: "400M", ...(cache ? { NODE_COMPILE_CACHE: join(folder, "cache") } : {}) } });
  const lines = () => readFileSync(told, "utf8").split("\n").filter(Boolean);
  const wait = async line => { const until = performance.now() + ends; while (performance.now() < until && child.exitCode === null && child.signalCode === null) { if (lines().includes(line)) return true; await Bun.sleep(10); } return lines().includes(line); };
  let reached = 0;
  for (let n = 1; n <= rounds; n++) {
    if (n > 1) { if (broken) { save(broken(n)); writeFileSync(file, source(n - 1) + `\nglobalThis.broken = ${n};\n`); await Bun.sleep(120); } save(files(n)); writeFileSync(file, source(n)); }
    if (!(await wait(`ready\t${n}`))) break;
    reached = n;
  }
  await Bun.sleep(60); const died = child.exitCode !== null || child.signalCode !== null, how = `${child.exitCode} ${child.signalCode}`; child.kill(); await child.exited;
  const results = lines().map(l => l.split("\t")), bad = results.filter(([kind]) => kind === "WRONG"), all = results.filter(([kind]) => kind === "right" || kind === "WRONG").length;
  checks += all; wrong += bad.length; if (reached === rounds) finished++; if (died) crashes++;
  console.log(`${reached === rounds && !bad.length && !died ? "right" : "LOOK "} ${name}${cache ? ", compile cache" : ""}: version ${reached} of ${rounds}, ${all} checks, ${bad.length} wrong${died ? `, DIED (${how})` : ""}`);
  for (const [, what, got, want] of bad.slice(0, 5)) console.log(`      ${what}: ${got} in place of ${want}`);
  for (const [kind, what, value] of results) if (kind === "note") console.log(`      ${what}: ${value}`);
  if (reached !== rounds || died) console.log(readFileSync(join(folder, "err.txt"), "utf8").replace(/\x1b\[[0-9;]*[A-Za-z]/g, "").trim().split("\n").slice(-8).map(l => "      | " + l.slice(0, 200)).join("\n"));
}
for (const [name, it] of chosen) { await attack(name, it, false); if (name === "import.meta") await attack(name, it, true); }
rmSync(base, { recursive: true, force: true });
const runs = chosen.length + (chosen.some(([name]) => name === "import.meta") ? 1 : 0);
console.log(`attack-hot done: ${finished} of ${runs} cases came to their end, ${checks} checks, ${wrong} wrong, ${crashes} programs died`);
