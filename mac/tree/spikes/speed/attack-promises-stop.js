import vm from "node:vm";
const loops = {
  await: "(async () => { for (;;) await 0 })()",
  await_settled: "const p = Promise.resolve(1); (async () => { for (;;) await p })()",
  then: "const go = () => { Promise.resolve().then(go) }; go()",
  return_promise: "const p = Promise.resolve(1); const go = () => { (async () => p)().then(go) }; go()",
  return_nested: "const some = async () => { await null; return Promise.resolve() }; (async () => { for (;;) await some() })()",
  native_thenable: "const o = {}; o.then = Array.prototype.forEach.bind([o]); Promise.resolve(o)",
  native_follow: "const o = {}; o.then = Array.prototype.forEach.bind([o]); Promise.resolve(Promise.resolve(o))",
  thenable: "const o = { then(r) { r(o) } }; Promise.resolve(o)",
  generator: "(async () => { for await (const x of (async function* () { for (;;) yield Promise.resolve(1) })()); })()",
  micro: "const go = () => queueMicrotask(go); go()",
};
const wait = ms => new Promise(done => setTimeout(done, ms));
for (const [name, text] of Object.entries(loops)) {
  if (name === "micro") continue;
  const context = vm.createContext({}, { microtaskMode: "afterEvaluate" });
  const start = performance.now();
  let end = "returned";
  try { vm.runInContext(text, context, { timeout: 40 }); } catch (e) { end = e.code; }
  let next = "";
  try { next = vm.runInContext("1 + 1", vm.createContext({}, { microtaskMode: "afterEvaluate" }), { timeout: 200 }); } catch (e) { next = e.code; }
  console.log("vm", name, end, performance.now() - start < 1500 ? "in time" : "LATE", next);
}
await wait(1); console.log("main goes on");
for (const [name, text] of Object.entries(loops)) {
  const url = URL.createObjectURL(new Blob(["postMessage('runs'); setTimeout(() => { " + text + " }, 1);"]));
  const worker = new Worker(url);
  await new Promise(done => (worker.onmessage = done));
  await wait(20);
  const start = performance.now();
  const closed = new Promise(done => worker.addEventListener("close", () => done("closed")));
  worker.terminate();
  console.log("worker", name, await Promise.race([closed, wait(1500).then(() => "NOT CLOSED")]), performance.now() - start < 1000 ? "in time" : "LATE");
}
process.exit(0);
