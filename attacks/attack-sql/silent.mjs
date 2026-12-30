/**
 * What a native object holds outside of the engine's memory, for the classes that report nothing, and how much waits when a program makes rings of them.
 *   silent.mjs <kind> held     n of them are kept: growth of the memory of the process and of the engine's own, for each
 *   silent.mjs <kind> rings    rings of them, one after another, 4 turns of the loop for each 100: the highest memory above the start
 *   silent.mjs <kind> sync     the same in one plain loop that never goes back to the event loop, 50,000 of them, 15 seconds at most
 *   silent.mjs list
 */
import fs from "node:fs"; import zlib from "node:zlib"; import crypto from "node:crypto"; import tls from "node:tls"; import { StringDecoder } from "node:string_decoder"; import { DatabaseSync } from "node:sqlite"; import { Database } from "bun:sqlite"; import { MIMEType } from "node:util";
const K64 = "x".repeat(65536), db = new Database(":memory:"), pages = "create table t (a)";
const kinds = {
  "control: 1,000 numbers": [2000, () => Array.from({ length: 1000 }, (_, i) => i + 0.5)], "control: an object": [20000, i => ({ i, a: i, b: i })],
  Transpiler: [400, () => new Bun.Transpiler({ loader: "ts" })], "bun:sqlite, with a table": [400, () => { const d = new Database(":memory:"); d.run(pages); return d; }], "bun:sqlite, 100 KB of rows": [200, () => { const d = new Database(":memory:"); d.run(pages); d.run("insert into t values (zeroblob(100000))"); return d; }],
  "node:sqlite, with a table": [400, () => { const d = new DatabaseSync(":memory:"); d.exec(pages); return d; }], "bun:sqlite statement": [2000, i => db.prepare("select " + i)],
  SecureContext: [200, () => tls.createSecureContext({})], HTMLRewriter: [2000, () => new HTMLRewriter().on("a", { element() {} })], Glob: [2000, () => new Bun.Glob("**/*.{ts,js}")], "FormData, 64 KB of text": [1000, i => { const f = new FormData(); f.append("a", K64 + i); return f; }],
  "URLSearchParams, 4 KB": [2000, i => new URLSearchParams("a=" + "x".repeat(4096) + i)], "Cookie": [2000, () => new Bun.Cookie("a", "b".repeat(200))], "CookieMap": [2000, () => new Bun.CookieMap("a=" + "b".repeat(200))], "Bun.CryptoHasher": [2000, () => new Bun.CryptoHasher("sha512")],
  TextDecoder: [2000, () => new TextDecoder("utf-16le")], StringDecoder: [2000, () => new StringDecoder("utf8")], URLPattern: [500, () => new URLPattern({ pathname: "/a/:b" })], MIMEType: [2000, () => new MIMEType("text/plain; charset=utf-8")], AbortController: [2000, () => new AbortController()],
  MessageChannel: [500, () => new MessageChannel()], S3Client: [1000, () => new Bun.S3Client({ accessKeyId: "a", secretAccessKey: "b", bucket: "c" })], ArrayBufferSink: [1000, () => { const s = new Bun.ArrayBufferSink(); s.start({ highWaterMark: 65536 }); return s; }], DiffieHellman: [200, () => crypto.getDiffieHellman("modp14")], Timeout: [2000, () => { const t = setTimeout(() => {}, 1e8); clearTimeout(t); return t; }],
  "reports: URL, 4 KB": [2000, i => new URL("http://x/" + "p".repeat(4096) + i)], "reports: Headers, 40": [1000, () => new Headers(Array.from({ length: 40 }, (_, i) => ["x-" + i, "v".repeat(60)]))], "reports: a key, 4 KB": [2000, () => crypto.createSecretKey(Buffer.alloc(4096, 1))], "reports: gzip": [100, () => zlib.createGzip()], "reports: hash": [2000, () => crypto.createHash("sha256")],
};
const [kind, way] = process.argv.slice(2);
if (kind === "list") { console.log(Object.keys(kinds).join("\n")); process.exit(0); }
const [n, make] = kinds[kind], rss = () => Number(/Rss:\s+(\d+)/.exec(fs.readFileSync("/proc/self/smaps_rollup", "utf8"))[1]) * 1024, kb = b => (b / 1024).toFixed(1);
for (let i = 0; i < 20; i++) make(i);
Bun.gc(true); await Bun.sleep(50); const inside = Bun.gc(true), first = rss();
if (way === "held") {
  const list = []; for (let i = 0; i < n; i++) list.push(make(i));
  const all = rss();
  console.log(`${kind.padEnd(28)} ${n} held: ${kb((all - first) / n).padStart(8)} KB of the process, ${kb((Bun.gc(true) - inside) / n).padStart(7)} KB of the engine, for each; ${list.length}`);
} else if (way === "sync") {
  let most = 0, i = 0; const until = performance.now() + 15000;
  for (; i < 50000 && performance.now() < until && most < 600e6; i++) { const a = { held: make(i) }; const b = { a }; a.b = b; if (i % 50 === 0) most = Math.max(most, rss() - first); }
  console.log(`${kind.padEnd(28)} ${String(i).padStart(6)} rings in one plain loop: ${(most / 1048576).toFixed(1).padStart(6)} MB at most${most >= 600e6 ? ", STOPPED BY ITSELF" : ""}`);
} else {
  let most = 0, i = 0; const until = performance.now() + 4000;
  for (; i < 40000 && performance.now() < until && most < 600e6; i++) { const a = { held: make(i) }; const b = { a }; a.b = b; if (i % 50 === 0) { most = Math.max(most, rss() - first); await 0; } if (i % 100 === 0) await new Promise(setImmediate); }
  console.log(`${kind.padEnd(28)} ${String(i).padStart(6)} rings: ${(most / 1048576).toFixed(1).padStart(6)} MB at most${most >= 600e6 ? ", STOPPED BY ITSELF" : ""}`);
}
process.exit(0);
