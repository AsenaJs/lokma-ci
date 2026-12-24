import { Worker } from "node:worker_threads";
import { work } from "./work.mjs";

const answers = Array.from({ length: 4 }, (_, n) => new Promise((done, failed) => {
  const worker = new Worker(new URL("./worker.mjs", import.meta.url), { workerData: n + 2 });
  worker.once("message", done);
  worker.once("error", failed);
}));
console.log("beside the threads:", work(9));
(await Promise.all(answers)).forEach((answer, i) => console.log(`thread ${i + 1}:`, answer));
console.log("the end");
