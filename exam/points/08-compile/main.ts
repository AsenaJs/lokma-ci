import { Database } from "bun:sqlite";
import { readFileSync } from "node:fs";
import note from "./note.txt" with { type: "file" };
import { Kind } from "./part";

console.log("compiled", Kind.Main, process.argv.slice(2), Bun.main !== undefined);
console.log(readFileSync(note, "utf8").trim());
console.log(new Database(":memory:").query("select 20 + 22 as n").get());
using server = Bun.serve({ port: 0, fetch: () => new Response("served") });
console.log(await (await fetch(server.url)).text());
const worker = new Worker(new URL("./worker.ts", import.meta.url));
console.log(await new Promise((done) => (worker.onmessage = (event) => done(event.data))));
worker.terminate();
console.log(new Intl.NumberFormat("de-DE").format(1234.5), new Intl.DateTimeFormat("tr-TR", { month: "long", timeZone: "UTC" }).format(0));
process.exitCode = 4;
