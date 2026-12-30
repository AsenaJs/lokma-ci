import { spawn } from "node:child_process";
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { parseArgs } from "node:util";

/**
 * Runs Bun's own tests on a binary and keeps how many cases of each file pass.
 *
 *   bun tools/run-tests.ts <binary> [prefix...]
 *
 *   --out <file>       where the result goes, default inventory/passing.tsv (what tools/checkpoint.py reads)
 *   --engine jsc       the binary has JavaScriptCore: Node scripts get their usual preloads
 *   --driver <kind>    only script, bun:test or child-process
 *   --width <n>        how many at a time, default 6
 *   --stock-drives     the stock Bun runs the tests of the kind child-process and starts the binary through LOKMA_EXE
 *   --skip <text>      leaves files out whose path contains the text, may be given more than once
 *   --resume           goes on where a run with the same --out stopped
 *   --only <file>      runs only the files that are named in it, one in each line
 *   --show             prints what each failing file printed, up to 12,000 characters
 *   --missing <file>   which functions without a counterpart the tests called, and in how many files
 *
 * A test of our own is not in inventory/test-cases.tsv. It runs when its whole name is given, as a prefix or in --only,
 * and its cases are counted from what it prints. A name that does not exist stops the run.
 *
 * Only inside a machine of its own, marked with /etc/lokma-test-machine: some of the tests take a whole computer down.
 * The workflow "Bun's test suite" starts it in a container without a network, on a machine that GitHub throws away.
 *
 * Every test gets 30 seconds (Bun's own runner gives 90, `bun test` alone 5), and every file a time of its own:
 * --seconds, default 240, and 0.4 seconds more for each of its cases, at most 900 in
 * all. What passed before the time was over counts. A file that was not run keeps its line. Lokma and the stock Bun get
 * the same environment, so the "Flags:" line of a Node script counts for both. A release build has the module
 * bun:internal-for-testing only when BUN_GARBAGE_COLLECTOR_LEVEL is set besides its own flag. The binary drives its own
 * tests, those of the kind child-process too: many of them look for the version of the program that drives them.
 */
const hub = resolve(import.meta.dir, "..");
const checkout = join(hub, "bun");
const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    out: { type: "string", default: join(hub, "inventory", "passing.tsv") },
    engine: { type: "string", default: "quickjs" },
    driver: { type: "string" },
    width: { type: "string", default: process.env.WIDTH ?? "6" },
    "stock-drives": { type: "boolean", default: false },
    seconds: { type: "string", default: "240" },
    skip: { type: "string", multiple: true, default: [] },
    resume: { type: "boolean", default: false },
    only: { type: "string" },
    failures: { type: "string", default: join(hub, ".cache", "tmp", "failures.tsv") },
    missing: { type: "string" },
    show: { type: "boolean", default: false },
  },
});
const [given, ...prefixes] = positionals;
if (!given) throw new Error("usage: bun tools/run-tests.ts <binary> [prefix...]");
if (!existsSync("/etc/lokma-test-machine")) throw new Error("Bun's tests run only inside the test machine, see docs/TESTS.md");
const binary = given.includes("/") ? resolve(given) : (Bun.which(given) ?? given);
const onLokma = values.engine === "quickjs";
const stock = Bun.which("bun")!;

type Row = { file: string; driver: string; cases: number };
function table(path: string): Record<string, string>[] {
  if (!existsSync(path)) return [];
  const [head, ...lines] = readFileSync(path, "utf8").trimEnd().split("\n");
  const names = head.split("\t");
  return lines.map(line => Object.fromEntries(line.split("\t").map((cell, i) => [names[i], cell])));
}
const doneList = `${values.out}.done`;
const finishedBefore = new Set(values.resume && existsSync(doneList) ? readFileSync(doneList, "utf8").split("\n") : []);
const only = values.only ? new Set(readFileSync(values.only, "utf8").split("\n")) : null;
const rows: Row[] = table(join(hub, "inventory", "test-cases.tsv"))
  .map(row => ({ file: row.file, driver: row.driver, cases: Number(row.cases) }))
  .filter(row => !values.driver || row.driver === values.driver)
  .filter(row => !prefixes.length || prefixes.some(prefix => row.file.startsWith(prefix)))
  .filter(row => !values.skip!.some(text => row.file.includes(text)))
  .filter(row => !only || only.has(row.file))
  .filter(row => !finishedBefore.has(row.file));
const known = new Set(table(join(hub, "inventory", "test-cases.tsv")).map(row => row.file));
for (const file of [...prefixes, ...(only ?? [])].filter(name => /\.test\.[jt]sx?$/.test(name) && !known.has(name))) {
  if (!existsSync(join(checkout, file))) throw new Error(`there is no test ${file}`);
  if (!finishedBefore.has(file)) rows.push({ file, driver: "bun:test", cases: 0 });
}
if (!rows.length && !finishedBefore.size) throw new Error("not one test file fits what was asked for");
const before = new Map(table(values.out!).map(row => [row.file, Number(row.cases)]));

/** Where the scripts of Node keep their files: in the machine's memory, because the checkout is shared by all machines. */
const nodeTests = "/tmp/node-tests";
mkdirSync(nodeTests, { recursive: true });

function run(program: string, args: string[], env: Record<string, string | undefined>, cases = 1) {
  return new Promise<{ ok: boolean; text: string; seen: number; missing: Set<string> }>(done => {
    const seconds = Math.max(Number(values.seconds), Math.min(900, Math.ceil(Number(values.seconds) + cases * 0.4)));
    const child = spawn("timeout", ["-k", "5", String(seconds), program, ...args], {
      cwd: checkout,
      detached: true,
      env: { ...process.env, PATH: `${join(hub, "tools", "no-symbols")}:${process.env.PATH}`, TMPDIR: "/tmp", NODE_TEST_DIR: nodeTests, FORCE_COLOR: "0", NO_COLOR: "1", BUN_DEBUG_QUIET_LOGS: "1", BUN_FEATURE_FLAG_INTERNAL_FOR_TESTING: "1", BUN_GARBAGE_COLLECTOR_LEVEL: "0", ...env },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let text = "";
    let seen = 0;
    const missing = new Set<string>();
    const read = (stream: NodeJS.ReadableStream) => {
      let line = "";
      stream.on("data", chunk => {
        text = (text + chunk).slice(-60000);
        const lines = (line + chunk).split("\n");
        line = lines.pop()!;
        for (const each of lines) {
          if (each.startsWith("(pass) ")) seen++;
          const name = /no counterpart on quickjs-ng yet: (\S+)/.exec(each)?.[1];
          if (name) missing.add(name);
        }
      });
    };
    read(child.stdout);
    read(child.stderr);
    child.on("error", error => done({ ok: false, text: String(error), seen, missing }));
    child.on("exit", code => {
      try {
        process.kill(-child.pid!, "SIGKILL");
      } catch {}
      setTimeout(() => {
        child.stdout.destroy();
        child.stderr.destroy();
        done({ ok: code === 0, text, seen, missing });
      }, 20);
    });
  });
}

const counted = (text: string, pattern: RegExp) => Number([...text.matchAll(pattern)].at(-1)?.[1] ?? 0);
const passed = (text: string) => counted(text, /^\s*(\d+) pass\b/gm);

const callers = new Map<string, string[]>();
function note(file: string, names: Set<string>) {
  for (const name of names) callers.set(name, [...(callers.get(name) ?? []), file]);
}

async function check(row: Row, index: number): Promise<{ good: number; text: string; missing: Set<string> }> {
  const path = join(checkout, row.file);
  if (row.driver === "script") {
    const source = readFileSync(path, "utf8");
    const withRunner = source.includes("node:test") || basename(row.file).includes("needs-test");
    const config = onLokma ? join(hub, "tools", "bunfig.node.toml") : join(checkout, "bunfig.node-test.toml");
    const { ok, text, missing } = await run(binary, [withRunner ? "test" : "run", `--config=${config}`, path], {
      TEST_SERIAL_ID: String(index),
      BUN_TEST_DRAIN_EVENT_LOOP: "1",
    });
    note(row.file, missing);
    return { good: ok ? 1 : 0, text, missing };
  }
  const driver = row.driver === "child-process" && onLokma && values["stock-drives"] ? stock : binary;
  const { text, seen, missing } = await run(driver, ["test", "--timeout=90000", `./${row.file}`], { TEST_SERIAL_ID: String(index), ...(onLokma ? { LOKMA_EXE: binary } : {}) }, row.cases);
  note(row.file, missing);
  row.cases ||= Math.max(1, counted(text, /^Ran (\d+) tests?\b/gm) - counted(text, /^\s*(\d+) (?:skip|todo)\b/gm));
  return { good: Math.min(passed(text) || seen, row.cases), text, missing };
}

const now = new Map(before);
const worse: string[] = [];
const kept = (path: string) => (values.resume && existsSync(path) ? readFileSync(path, "utf8").split("\n").filter(Boolean) : []);
const failures: string[] = kept(values.failures!);
const times: string[] = kept(`${values.out}.times`);
let next = 0;
let finished = 0;
const done: string[] = [];
function save() {
  const lines = [...now].filter(([, cases]) => cases > 0).map(([file, cases]) => `${file}\t${cases}`);
  writeFileSync(values.out!, ["file\tcases", ...lines.sort()].join("\n") + "\n");
  writeFileSync(doneList, [...finishedBefore, ...done].join("\n") + "\n");
  writeFileSync(`${values.out}.times`, times.join("\n") + "\n");
  writeFileSync(values.failures!, [...failures].sort().join("\n") + "\n");
  if (values.missing) {
    const names = [...callers].sort((a, b) => b[1].length - a[1].length || (a[0] < b[0] ? -1 : 1));
    writeFileSync(values.missing, ["function\tfiles\texample", ...names.map(([name, files]) => `${name}\t${files.length}\t${files[0]}`)].join("\n") + "\n");
  }
}
/** The last lines of a file, and the names and times of the tests that failed, so that a whole run says which. */
function lastWords(text: string) {
  const lines = text.trim().split("\n");
  const names = new Set(lines.filter(line => line.startsWith("(fail) ")));
  return [lines.slice(-3).join(" | ").slice(0, 300), ...[...names].slice(0, 20).map(name => name.slice(0, 200))].join(" | ");
}

async function worker() {
  while (next < rows.length) {
    const index = next++;
    const row = rows[index];
    const started = Date.now();
    const { good, text, missing } = await check(row, index);
    times.push(`${row.file}\t${Math.ceil((Date.now() - started) / 1000)}`);
    if (good < (before.get(row.file) ?? 0)) worse.push(`${row.file}: ${before.get(row.file)} -> ${good}`);
    if (good < row.cases) failures.push(`${row.file}\t${good} of ${row.cases}\t${[...missing].join(",")}\t${lastWords(text)}`);
    if (values.show && good < row.cases) console.log(`\n=== ${row.file}: ${good} of ${row.cases}\n${text.trim().slice(-12000)}`);
    now.set(row.file, good);
    done.push(row.file);
    save();
    if (++finished % 25 === 0) console.log(`${finished} of ${rows.length}`);
  }
}
await Promise.all(Array.from({ length: Number(values.width) }, worker));
save();
const good = rows.reduce((sum, row) => sum + (now.get(row.file) ?? 0), 0);
const all = rows.reduce((sum, row) => sum + row.cases, 0);
console.log(`${good} of ${all} cases pass in ${rows.length} files. What does not: ${values.failures}`);
if (worse.length) {
  console.log(`worse than before:\n${worse.join("\n")}`);
  process.exit(1);
}
