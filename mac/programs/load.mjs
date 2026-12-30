import { Worker, isMainThread, workerData, parentPort } from "node:worker_threads";

/** A server under load beside workers that come and go. Each answer and each result of a worker is compared with what the first call said, which the interpreter makes. */
function work(seed) {
  let state = seed | 0, sum = 0;
  const rows = [], names = new Map();
  for (let i = 0; i < 60; i++) {
    state = (Math.imul(state, 1103515245) + 12345) | 0;
    rows.push({ id: i, key: `k${state & 31}`, value: state >>> 7, next: i % 3 ? { deep: [state & 255, i / 4] } : null });
  }
  for (const { key, value, next } of rows) {
    names.set(key, (names.get(key) ?? 0) + (value % 1009));
    try {
      if (value % 13 === 0) throw new RangeError(key);
      sum += next?.deep.reduce((a, b) => a + b, 0) ?? 1;
    } catch (error) {
      sum -= error.message.length;
    } finally {
      sum = sum * 31 % 1000003;
    }
  }
  rows.sort((a, b) => a.value - b.value || a.id - b.id);
  return JSON.stringify({ sum, first: rows[0].id, names: [...names].filter(([, n]) => n % 2).map(([k, n]) => k + n).join() });
}

if (!isMainThread) {
  let said = "";
  for (let i = 0; i < workerData.rounds; i++) said = work(workerData.seed);
  parentPort.postMessage(said);
  if (workerData.stays) while (true) work(workerData.seed);
} else {
  const seconds = Number(process.argv[2] ?? 20), width = 32, started = performance.now();
  const expected = Array.from({ length: 64 }, (_, i) => work(i));
  let wrong = 0, requests = 0, workers = 0, stopped = 0, most = 0;
  using server = Bun.serve({ port: 0, fetch: async request => new Response(work(Number(new URL(request.url).searchParams.get("seed"))), { headers: { "x-from": "lokma" } }) });
  const over = () => performance.now() - started > seconds * 1000;
  const ask = async lane => {
    for (let i = lane; !over(); i++) {
      const text = await (await fetch(`${server.url}?seed=${i % 64}`)).text();
      if (text !== expected[i % 64]) wrong++ || console.log("WRONG answer", i % 64, text.slice(0, 200));
      requests++;
    }
  };
  const threads = async lane => {
    for (let i = lane; !over(); i++) {
      const stays = i % 2 === 0, seed = i % 64;
      const worker = new Worker(new URL(import.meta.url), { workerData: { seed, stays, rounds: 200 } });
      const ended = new Promise(done => worker.once("exit", done));
      const said = await new Promise((done, failed) => (worker.once("message", done), worker.once("error", failed)));
      if (said !== expected[seed]) wrong++ || console.log("WRONG worker", seed, said.slice(0, 200));
      if (stays) (await Bun.sleep(i % 7), await worker.terminate(), stopped++);
      else await ended;
      workers++;
    }
  };
  const early = [], watch = setInterval(() => (early.push(Math.round(process.memoryUsage().rss / 1048576)), (most = Math.max(most, early.at(-1)))), 1000);
  await Promise.all([...Array.from({ length: width }, (_, i) => ask(i)), ...Array.from({ length: 3 }, (_, i) => threads(i))]);
  clearInterval(watch);
  console.error(`jit ${process.versions.jit}: ${requests} requests, ${workers} workers, ${stopped} of them stopped in a loop, memory each second ${early.join(" ")} MiB`);
  console.log(wrong ? `${wrong} wrong` : "every answer is right");
  process.exit(wrong ? 1 : 0);
}
