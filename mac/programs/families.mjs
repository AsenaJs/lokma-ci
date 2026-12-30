import { fork } from "node:child_process";
import vm from "node:vm";
import { Worker, isMainThread, parentPort } from "node:worker_threads";

/** Processes that start others while machine code is made and runs, code that is stopped by a clock, and stacks that run over. */
const hot = n => {
  let sum = 0;
  for (let i = 0; i < n; i++) sum = (sum * 31 + (i % 7 ? i : -i)) % 1000003;
  return sum;
};
const deep = n => (n ? deep(n - 1) + 1 : 0);
const over = () => {
  const down = n => [n].map(x => down(x + 1) + 1)[0];
  const plain = n => plain(n + 1) + 1;
  let caught = 0;
  for (let i = 0; i < 20; i++) for (const f of [plain, down]) try { f(0); } catch (error) { caught += error instanceof RangeError; }
  return caught;
};
if (!isMainThread) {
  for (let i = 0; i < 100; i++) deep(500);
  parentPort.postMessage(`${over()} ${hot(200000)} ${deep(900)}`);
} else if (process.argv[2] === "child") {
  process.on("message", n => (n < 0 ? process.disconnect() : process.send([n, hot(n), over(), process.versions.jit])));
} else if (process.argv[2] === "one") {
  console.log(hot(Number(process.argv[3])));
} else {
  const say = console.log;
  say("over", over(), deep(5000), hot(300000));
  say("workers", await Promise.all(Array.from({ length: 8 }, () => new Promise((done, failed) => { const w = new Worker(new URL(import.meta.url)); w.once("message", done); w.once("error", failed); }))));
  let right = 0;
  await Promise.all(Array.from({ length: 6 }, (_, lane) => new Promise((done, failed) => {
    const child = fork(new URL(import.meta.url).pathname, ["child"]);
    let left = 40;
    child.on("message", ([n, sum, caught]) => { right += sum === hot(n) && caught === 40; child.send(--left ? 1000 + left * lane : -1); });
    child.on("exit", code => (code ? failed(new Error(`a fork ended with ${code} ${child.signalCode}`)) : done()));
    child.send(5000 + lane);
  })));
  say("forks", right);
  let same = 0;
  for (let round = 0; round < 10; round++) {
    const all = Array.from({ length: 6 }, (_, i) => Bun.spawn([process.execPath, new URL(import.meta.url).pathname, "one", String(20000 + i)], { stdout: "pipe", stderr: "pipe" }));
    const wanted = all.map((_, i) => hot(20000 + i));
    for (const [i, child] of all.entries()) same += (await child.stdout.text()).trim() === String(wanted[i]) && (await child.exited) === 0;
  }
  say("spawned", same);
  let shells = 0;
  for (let i = 0; i < 60; i++) shells += Bun.spawnSync(["/bin/echo", String(hot(3000 + i))]).stdout.toString().trim() === String(hot(3000 + i));
  say("spawned and waited for", shells);
  let stopped = 0;
  for (const code of ["for (;;);", "let i = 0; while (true) i++;", "const f = n => n ? f(n - 1) : 0; for (;;) f(50);", "do { [1, 2, 3].map(x => x * 2) } while (true)", "let o = {}; for (let i = 0; ; i++) o[i & 7] = i;"])
    for (let i = 0; i < 6; i++) try { vm.runInNewContext(code, {}, { timeout: 40 }); } catch (error) { stopped += error.code === "ERR_SCRIPT_EXECUTION_TIMEOUT"; }
  say("stopped by the clock", stopped);
  let ended = 0;
  for (let i = 0; i < 30; i++) ended += vm.runInNewContext("let s = 0; for (let i = 0; i < 3e4; i++) s += i % 3; s", {}, { timeout: 5000 }) === 30000;
  say("ended before the clock", ended);
  const made = [];
  for (let i = 0; i < 4000; i++) { const f = new Function("a", `let s = ${i}; for (let i = 0; i < 9; i++) s += a * i; return s`); for (let k = 0; k < 45; k++) f(k); if (f(1) !== i + 36) throw new Error("wrong"); if (i % 50 === 0) made.push(f); }
  say("made", made.reduce((sum, f) => sum + f(2), 0));
  const signal = Bun.spawn([process.execPath, "-e", "let i = 0; process.stdout.write('x'); for (;;) i++"], { stdout: "pipe" });
  await signal.stdout.getReader().read();
  signal.kill("SIGINT");
  await signal.exited;
  say("a loop that is interrupted from outside", signal.signalCode);
}
