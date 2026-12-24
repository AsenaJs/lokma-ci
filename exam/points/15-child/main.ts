import { $ } from "bun";
import { exec, execFileSync, fork, spawn, spawnSync } from "node:child_process";
import { promisify } from "node:util";

const child = Bun.spawn(["sh", "-c", "cat; echo to stderr >&2; exit 3"], { stdin: "pipe", stdout: "pipe", stderr: "pipe", env: {} });
child.stdin.write("through ");
child.stdin.write("the pipe");
child.stdin.end();
console.log(await child.stdout.text(), (await child.stderr.text()).trim(), await child.exited);
const sync = Bun.spawnSync({ cmd: ["sh", "-c", "echo $GIVEN; pwd | grep -c /$"], env: { GIVEN: "a value" }, cwd: "/" });
console.log(sync.success, sync.stdout.toString().split("\n"));
const stopped = Bun.spawn(["sleep", "30"]);
stopped.kill("SIGTERM");
await stopped.exited;
console.log(stopped.exitCode, stopped.signalCode, stopped.killed);
try {
  Bun.spawn(["_nowhere"]);
} catch (error) {
  console.log((error as any).code);
}
const large = Bun.spawn([process.execPath, "-e", "process.stdout.write('y'.repeat(2_000_000))"], { stdout: "pipe" });
console.log((await large.stdout.text()).length);

console.log((await promisify(exec)("echo from exec && echo error >&2")).stdout.trim(), execFileSync("printf", ["%s-%s", "a", "b"]).toString());
const old = spawn("sh", ["-c", "read line; echo \"got $line\"; kill -9 $$"]);
old.stdin.end("a line\n");
let text = "";
old.stdout.on("data", (part) => (text += part));
console.log(await new Promise((done) => old.on("close", (code, signal) => done([code, signal]))), text.trim());
console.log(spawnSync("sleep", ["30"], { timeout: 50 }).signal, spawnSync("_nowhere").error!.message);
const other = fork("./forked.ts", ["argument"], { stdio: ["ignore", "inherit", "inherit", "ipc"] });
other.send({ question: [1, 2] });
console.log(await new Promise((done) => other.on("message", done)), await new Promise((done) => other.on("exit", done)));

const name = "with space; echo no";
console.log((await $`echo ${name} | tr a-z A-Z`.text()).trim(), (await $`exit 4`.nothrow().quiet()).exitCode);
await $`mkdir -p x/y && echo one > x/y/1.txt && echo two >> x/y/1.txt && touch x/2.txt`;
console.log(await $`cat < x/y/1.txt`.lines().next().then(({ value }) => value), (await $`ls x`.text()).split("\n").sort().join(" "));
console.log((await $`echo $(echo inner) $HOLD ${["a", "b"]} x/*.txt`.env({ ...process.env, HOLD: "held" } as any).text()).trim());
console.log(await $`cat _nowhere`.quiet().then(() => "no error", (error) => [error.exitCode, error.stderr.toString().includes("_nowhere")]));
await $`rm -r x`;
