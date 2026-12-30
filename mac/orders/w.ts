import { parentPort, workerData, isMainThread, threadId } from "node:worker_threads";
workerData.port.postMessage(workerData.n * 2);
parentPort!.postMessage([isMainThread, threadId > 0, process.env.A, process.argv.slice(2), require("node:path").sep]);
