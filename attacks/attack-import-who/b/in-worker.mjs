import { parentPort } from "node:worker_threads"; import events from "node:events";
const told = async f => { try { return (await f()).default; } catch (e) { return "! " + e.name; } }, code = 'import("./beside.mjs")'; globalThis.got = undefined;
const list = [await told(() => eval(code)), await told(() => Function("return " + code)()), await told(() => { const e = new events(); e.on("x", eval); e.emit("x", "globalThis.got = " + code); return globalThis.got; }), await told(() => new (class extends Function {})("return " + code)()), await told(() => Promise.resolve(code).then(eval))];
parentPort.postMessage(list.join(", "));
