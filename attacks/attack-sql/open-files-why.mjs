/** Which part keeps an unclosed `FileHandle`: the handle itself, the registry with a token, or who opens it. */
import fs from "node:fs"; import { EventEmitter } from "node:events";
const told = {}, note = k => () => { told[k] = (told[k] ?? 0) + 1; }, registries = {}, refs = {};
process.on("uncaughtException", note("error thrown"));
const watch = (k, object, token) => { const r = (registries[k] ??= new FinalizationRegistry(note(k))); if (token) r.register(object, { fd: 1 }, token === "itself" ? object : token); else r.register(object, { fd: 1 }); (refs[k] ??= []).push(new WeakRef(object)); };
class Mine extends EventEmitter { constructor(k, token) { super(); watch(k, this, token); } }
const make = async () => {
  for (let i = 0; i < 100; i++) {
    watch("plain object, no token", {}); watch("plain object, itself as token", {}, "itself"); watch("plain object, another token", {}, {});
    new Mine("emitter, no token"); new Mine("emitter, itself as token", "itself");
    watch("FileHandle, promise", await fs.promises.open("/dev/null"));
  }
};
await make();
for (let i = 0; i < 6; i++) { Bun.gc(true); await Bun.sleep(100); }
for (const k in registries) console.log(k.padEnd(32), "called", told[k] ?? 0, " still alive", refs[k].filter(r => r.deref()).length);
console.log("error thrown", told["error thrown"] ?? 0, "the last line");
process.exit(0);
