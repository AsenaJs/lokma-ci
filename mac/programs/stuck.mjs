import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";

/** usage: stuck.mjs <seconds> <lanes of requests> <lanes of workers> <none|all|some: which workers are stopped in a loop>. Each lane says what it waits for, and a watch ends the program when nothing moves after the time is over. */
const work = n => { let sum = 0; for (let i = 0; i < 20000; i++) sum = (sum * 31 + i + n) % 1000003; return sum; };
if (!isMainThread) {
  for (let i = 0; i < 40; i++) work(i);
  parentPort.postMessage(work(workerData.seed));
  if (workerData.stays) while (true) work(1);
} else {
  const [seconds, asks, threads, stops] = [Number(process.argv[2]), Number(process.argv[3]), Number(process.argv[4]), process.argv[5]];
  const began = performance.now(), over = () => performance.now() - began > seconds * 1000, states = {}, counts = { requests: 0, workers: 0, stopped: 0, early: 0, wrong: 0 };
  using server = Bun.serve({ port: 0, fetch: request => new Response(String(work(Number(new URL(request.url).searchParams.get("seed"))))) });
  const ask = async lane => {
    const name = `request ${lane}`;
    for (let i = lane; !over(); i++) {
      states[name] = "fetch";
      const response = await fetch(`${server.url}?seed=${i % 64}`);
      states[name] = "text";
      if ((await response.text()) !== String(work(i % 64))) counts.wrong++;
      counts.requests++;
    }
    states[name] = "done";
  };
  const thread = async lane => {
    const name = `worker ${lane}`;
    for (let i = lane; !over(); i++) {
      const stays = stops === "all" || (stops === "some" && i % 2 === 0), seed = i % 64;
      const worker = new Worker(new URL(import.meta.url), { workerData: { seed, stays } });
      let exited = false;
      const exit = new Promise(done => worker.once("exit", code => { exited = true; done(code); }));
      states[name] = `message of ${i}`;
      const said = await new Promise((done, failed) => { worker.once("message", done); worker.once("error", failed); });
      if (said !== work(seed)) counts.wrong++;
      if (exited) counts.early++;
      if (stays) {
        states[name] = `sleep before the stop of ${i}`;
        await Bun.sleep(i % 7);
        states[name] = `terminate of ${i}`;
        await worker.terminate();
        states[name] = `exit after terminate of ${i}`;
        counts.stopped++;
      } else states[name] = `exit of ${i}`;
      await exit;
      counts.workers++;
    }
    states[name] = "done";
  };
  const all = Promise.all([...Array.from({ length: asks }, (_, i) => ask(i)), ...Array.from({ length: threads }, (_, i) => thread(i))]);
  setTimeout(() => {
    const waits = {};
    for (const [name, state] of Object.entries(states)) if (state !== "done") (waits[`${name.split(" ")[0]}: ${state.replace(/ of \d+/, "")}`] ??= []).push(state);
    console.log("STUCK", JSON.stringify(counts), JSON.stringify(waits).slice(0, 900));
    if (process.env.SAMPLE) Bun.spawnSync(["sample", String(process.pid), "1", "-file", process.env.SAMPLE]);
    process.exit(3);
  }, seconds * 1000 + 8000);
  await all;
  console.log("ends", JSON.stringify(counts));
  process.exit(0);
}
