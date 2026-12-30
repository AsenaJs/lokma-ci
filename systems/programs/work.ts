import { spawn } from "node:child_process";
import { createHash, randomUUID, webcrypto } from "node:crypto";
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { brotliCompressSync, createGunzip, createGzip } from "node:zlib";
if (!isMainThread) {
  parentPort!.on("message", message => {
    parentPort!.postMessage({ message, workerData, hash: createHash("md5").update(String(message)).digest("hex") });
    parentPort!.close();
  });
} else {
  const worker = new Worker(new URL(import.meta.url), { workerData: { a: new Map([[1, 2]]) } });
  worker.postMessage("x");
  console.log(await new Promise(done => worker.once("message", done)));
  await new Promise(done => worker.once("exit", done));
  const out: string[] = [];
  const upper = new Transform({ transform: (chunk, _, done) => done(null, String(chunk).toUpperCase()) });
  await pipeline(Readable.from(["a", "b"]), upper, createGzip(), createGunzip(), async source => {
    for await (const chunk of source) out.push(String(chunk));
  });
  const digest = await webcrypto.subtle.digest("SHA-256", new Uint8Array(3));
  console.log(out.join(""), brotliCompressSync("aaaa").length > 0, randomUUID().length, digest.byteLength);
  const folder = mkdtempSync(join(tmpdir(), "work-"));
  writeFileSync(join(folder, "f"), "1");
  console.log(readdirSync(folder));
  rmSync(folder, { recursive: true });
  const child = spawn("cat");
  let said = "";
  child.stdout.on("data", chunk => (said += chunk));
  child.stdin.end("echo");
  console.log(await new Promise(done => child.on("close", code => done([code, said]))));
}
