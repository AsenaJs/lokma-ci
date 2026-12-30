import { Worker, MessageChannel } from "node:worker_threads";
const { port1, port2 } = new MessageChannel();
const w = new Worker("./w.ts", { workerData: { n: 5, port: port2 }, transferList: [port2], env: { A: "1" }, argv: ["x", "y"] });
port1.on("message", m => { console.log("port", m); port1.close(); });
w.on("message", m => console.log("msg", m));
w.on("exit", c => console.log("exit", c));
