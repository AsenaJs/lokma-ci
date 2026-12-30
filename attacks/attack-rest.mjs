/** Small collections that rest (0360), attacked by their memory and their pauses: `attack-rest.mjs <case> [MB that live] [requests] [objects kept in each request]`.
 *  A cache of a fixed size lives. Each request puts a new record of so many small objects into it, in place of an old one, and leaves something behind that only the collector can free. So what lives stays the same.
 *  Prints what lives, the highest memory, the memory two seconds after the end, the longest request, the 99.9th of a hundred, and the time. Beyond 1,100 MB it stops by itself and says BRAKED. `list` prints the cases. */
import { readFileSync } from "node:fs";
import zlib from "node:zlib";
const status = k => Math.round(+new RegExp(k + ":\\s+(\\d+)").exec(readFileSync("/proc/self/status", "utf8"))[1] / 1024), now = () => performance.now();
const [name = "list", live = "60", count = "20000", kept = "40"] = process.argv.slice(2), size = +live, requests = +count, objects = +kept;
const pair = held => { const request = { held, response: null }, response = { request, status: 200 }; request.response = response; };
const text = n => Buffer.alloc(n, 97).toString("latin1"), numbers = n => Array.from({ length: n }, (_, i) => i + 0.5);
let queue = [], at = 0;
const cases = {
  "no ring": () => {},
  "body, a text of 8 KB": () => pair(text(8192)), "body, a text of 64 KB": () => pair(text(65536)), "list of 1,000 numbers": () => pair(numbers(1000)),
  "Uint8Array, 64 KB": () => pair(new Uint8Array(65536).fill(1)), "Buffer, 64 KB": () => pair(Buffer.allocUnsafeSlow(65536).fill(1)),
  "Response, 64 KB": () => pair(new Response(new Uint8Array(65536).fill(1))), "Blob, 64 KB": () => pair(new Blob([new Uint8Array(65536).fill(1)])), "Request, 64 KB": () => pair(new Request("http://x/", { method: "POST", body: text(65536) })),
  "Headers, 40": () => pair(new Headers(Array.from({ length: 40 }, (_, i) => ["x-" + i, "v".repeat(60)]))), gzip: () => pair(zlib.createGzip()), "form of 64 KB": () => { const f = new FormData(); f.append("file", new Blob([new Uint8Array(65536).fill(1)]), "a.txt"); pair(f); },
  "small ring": () => pair(null),
  "many small rings": () => { for (let i = 0; i < 40; i++) pair({ i, list: [i, i] }); },
  "one of 2 MB, each 100": i => { if (i % 100 === 0) pair(numbers(131072)); }, "one of 8 MB, each 400": i => { if (i % 400 === 0) pair(new Uint8Array(8 << 20).fill(1)); },
  "bursts of rings": i => { if (i % 2000 < 200) for (let k = 0; k < 40; k++) pair(text(1024)); },
  "dies a little later": i => { const a = { body: text(8192), other: null }, b = { a }; a.other = b; queue[at++ % 64] = a; },
};
if (name === "list") { console.log(Object.keys(cases).join("\n")); process.exit(0); }
const work = cases[name]; if (!work) { console.error("no such case: " + name); process.exit(2); }
const record = i => ({ id: i, rows: Array.from({ length: objects }, (_, k) => ({ id: k, name: "n" + (i + k), of: i })) });
const begin = status("VmRSS"), cache = []; while (status("VmRSS") - begin < size) for (let i = 0; i < 100; i++) cache.push(record(cache.length));
await new Promise(r => setTimeout(r, 300));
const lives = status("VmRSS"), times = new Float64Array(requests), from = now(); let last = from, done = 0, braked = "";
for (let i = 0; i < requests; i++) {
  cache[(i * 7919) % cache.length] = record(i); work(i); done++;
  const t = now(); times[i] = t - last; last = t;
  if (i % 200 === 199) { if (status("VmRSS") > 1100) { braked = "  BRAKED after " + done; break; } await new Promise(r => setImmediate(r)); last = now(); }
}
const took = now() - from, high = status("VmHWM"), sorted = times.slice(0, done).sort(); await new Promise(r => setTimeout(r, 2000));
console.log(`lives ${lives} highest ${high} after ${status("VmRSS")} longest ${sorted[done - 1].toFixed(1)} p999 ${sorted[Math.floor(done * 0.999)].toFixed(2)} ms ${Math.round(took)} records ${cache.length}${braked}`);
