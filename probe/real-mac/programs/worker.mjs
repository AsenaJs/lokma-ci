import { parentPort, workerData } from "node:worker_threads";
import { work } from "./work.mjs";

parentPort.postMessage(work(workerData));
