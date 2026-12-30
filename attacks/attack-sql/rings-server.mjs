/** A server that makes one small ring in each request, which only the collector can free, and which holds something: KIND says what. With DB=1 each request asks the database as well.
 *  A brake: beyond 700 MB or 900 open files it makes no ring any more and says so. PORT, URL_OF_DB. CACHE=MB keeps a cache of that size, and each request puts a new record of KEPT small objects (40) into it in place of an old one. `/told` says how many requests and rings there were. */
import { SQL } from "bun";
import zlib from "node:zlib"; import crypto from "node:crypto"; import fs from "node:fs"; import { Database } from "bun:sqlite";
const { KIND = "nothing", DB, URL_OF_DB, PORT } = process.env, sql = DB ? new SQL(URL_OF_DB, { max: 10, idleTimeout: 0 }) : undefined, K = 65536;
const kinds = {
  nothing: undefined, "1 KB of numbers": () => Array.from({ length: 128 }, (_, i) => i + 0.5), "a text of 1 KB": () => Buffer.alloc(1024, 97).toString("latin1"), "a closure": () => { const list = [1, 2, 3]; return () => list; }, "a map": () => new Map([[1, {}], [2, {}]]),
  "Uint8Array, 64 KB": () => new Uint8Array(K).fill(1), "Buffer, 64 KB": () => Buffer.allocUnsafe(K).fill(1), "Blob, 64 KB": () => new Blob([new Uint8Array(K).fill(1)]), "Response, 64 KB": () => new Response(new Uint8Array(K).fill(1)), "Request, 64 KB": () => new Request("http://x/", { method: "POST", body: "x".repeat(K) }),
  gzip: () => zlib.createGzip(), hash: () => crypto.createHash("sha256").update("x"), "Bun.CryptoHasher": () => new Bun.CryptoHasher("sha512"), TextDecoder: () => new TextDecoder("utf-16le"), "Headers, 40": () => new Headers(Array.from({ length: 40 }, (_, i) => ["x-" + i, "v".repeat(60)])), "URL, 4 KB": () => new URL("http://x/" + "p".repeat(4096)),
  "a database in memory": () => { const db = new Database(":memory:"); db.run("create table t (a)"); return db; }, Transpiler: () => new Bun.Transpiler({ loader: "ts" }), HTMLRewriter: () => new HTMLRewriter().on("a", { element() {} }), ReadableStream: () => new ReadableStream({ pull(c) { c.enqueue(new Uint8Array(K).fill(1)); } }), "a key": () => crypto.createSecretKey(Buffer.alloc(4096, 1)),
  "the request itself": r => r, "a list of 1,000 numbers": () => Array.from({ length: 1000 }, (_, i) => i + 0.5), "a text of 8 KB": () => Buffer.alloc(8192, 97).toString("latin1"),
  AbortController: () => { const c = new AbortController(); c.signal.addEventListener("abort", () => c); return c; }, "an open file": () => fs.promises.open("/dev/null"), "with resolvers": () => { const p = Promise.withResolvers(); p.promise.mine = p; p.resolve(p.promise.mine === p); return p; },
};
const record = i => ({ id: i, rows: Array.from({ length: Number(process.env.KEPT ?? 40) }, (_, k) => ({ id: k, name: "n" + (i + k), of: i })) }), cache = [], CACHE = Number(process.env.CACHE ?? 0) * 1048576, before = process.memoryUsage.rss(); while (process.memoryUsage.rss() - before < CACHE) for (let i = 0; i < 100; i++) cache.push(record(cache.length));
const make = kinds[KIND]; let requests = 0, rings = 0, braked = 0, stops = false;
if (KIND !== "nothing" && !make) { console.error("no such kind: " + KIND); process.exit(2); }
setInterval(() => { stops = process.memoryUsage.rss() > 700e6 || fs.statSync("/proc/self/fd").size > Number(process.env.FILES ?? 900); }, 20);
Bun.serve({ port: Number(PORT), hostname: "127.0.0.1", async fetch(request) {
  if (request.url.endsWith("/told")) return Response.json({ requests, rings, braked });
  requests++;
  if (sql) await sql`select n as id, 'name' as name from generate_series(${1}::int, 1) n`;
  if (cache.length) cache[(requests * 7919) % cache.length] = record(requests);
  if (make) { if (stops) braked++; else { rings++; const a = { held: make(request) }, b = {}; if (a.held instanceof Promise) a.held = await a.held; a.b = b; b.a = a; } }
  return new Response("ok");
} });
