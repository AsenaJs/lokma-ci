/// A worker that calls `process.exit()` while the main thread calls `terminate()` on it: its "exit" event has to come. Argument `both`: of six workers 0 and 3 end themselves, 1, 3 and 5 are ended from
/// outside, so only 3 has both. Ends with 3 and names the open ones after three seconds. By chance, about 4 of 100 runs, also with LOKMA_JIT=0; `exit` and `terminate` alone never. The stock bun says "done".
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
if (isMainThread) {
  const kind = process.argv[2], open = new Set(), t = setTimeout(() => { console.log("still open:", [...open].join()); process.exit(3); }, 3000);
  await Promise.all(Array.from({ length: 6 }, (_, i) => new Promise(done => { open.add(i); const w = new Worker(new URL(import.meta.url), { workerData: { kind, i } }); w.on("message", () => { if (kind === "terminate" || kind === "both" && i % 2) w.terminate(); }); w.on("exit", () => { open.delete(i); done(); }); })));
  clearTimeout(t); console.log("done");
} else {
  const { kind, i } = workerData, all = []; for (let k = 0; k < 20000; k++) all.push({ k });
  parentPort.postMessage("here");
  if (kind === "exit" || kind === "both" && i % 3 === 0) process.exit(0);
  if (kind === "terminate" || kind === "both" && i % 2) for (let k = 0; k < 1e9; k++) all[k % 20000] = { k };
}
