import { MessageChannel, Worker as NodeWorker, receiveMessageOnPort } from "node:worker_threads";

const worker = new Worker("./child.ts", { name: "first", env: { GIVEN: "yes" } } as any);
const next = (from: Worker = worker) => new Promise<any>((done) => from.addEventListener("message", ({ data }) => done(data), { once: true }));
console.log(await next());
worker.postMessage({ map: new Map([["a", new Date(0)]]), set: new Set([1n]), bytes: new Uint8Array([1, 2]) });
console.log(await next());
const moved = new ArrayBuffer(8);
worker.postMessage({ moved }, [moved]);
console.log(await next(), moved.byteLength);
const shared = new Int32Array(new SharedArrayBuffer(8));
const stored = next();
worker.postMessage({ shared });
while (Atomics.load(shared, 0) === 0) await Bun.sleep(1);
console.log("shared", shared[0], await stored);
const failed = new Promise<string>((done) => worker.addEventListener("error", (event) => (event.preventDefault(), done((event as ErrorEvent).message)), { once: true }));
const closed = new Promise<number>((done) => worker.addEventListener("close", (event) => done((event as CloseEvent).code)));
worker.postMessage({ fail: true });
console.log("error", (await failed).includes("in the worker"), "end", typeof (await closed));

const node = new NodeWorker("const { parentPort, workerData } = require('worker_threads'); parentPort.on('message', (n) => { parentPort.postMessage(n * workerData); if (!n) process.exit(5); });", { eval: true, workerData: 3 });
const answers: number[] = [];
node.on("message", (n) => answers.push(n));
node.postMessage(2);
node.postMessage(5);
node.postMessage(0);
console.log("code", await new Promise((done) => node.on("exit", done)), answers);

const { port1, port2 } = new MessageChannel();
port1.postMessage({ now: true });
console.log(receiveMessageOnPort(port2), receiveMessageOnPort(port2));
port1.close();

const several = await Promise.all(Array.from({ length: 8 }, async (_, i) => {
  const one = new Worker("./sum.ts");
  one.postMessage(i);
  const answer = await next(one);
  one.terminate();
  return answer;
}));
console.log(several);
const endless = new NodeWorker("while (true) {}", { eval: true });
await new Promise((done) => endless.on("online", done));
console.log("stopped", await endless.terminate());
