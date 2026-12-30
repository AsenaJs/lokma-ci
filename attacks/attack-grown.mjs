/** usage: tools/limited run <program> attack-grown.mjs <kind>. Bytes that outlive the object that reported them, and processes that grow for another reason. Prints the memory of the process in MB
 *  at ten marks, the longest step and the time. One kind for each process. */
import { readFileSync } from "node:fs";
import { Worker, isMainThread, workerData } from "node:worker_threads";
const rss = () => Math.round(+/VmRSS:\s+(\d+)/.exec(readFileSync("/proc/self/status", "utf8"))[1] / 1024), KB = 1024, MB = KB * KB;
if (!isMainThread) { const kept = []; for (let i = 0; i < 500; i++) { kept.push(new Uint8Array(MB).fill(1)); if (i % 10 === 9) await Bun.sleep(1); } postMessage("grown"); setInterval(() => kept.length, 1000); await new Promise(() => {}); }
const body = new Uint8Array(256 * KB).fill(97), big = new Uint8Array(4 * MB).fill(97), ring = v => { v.self = v; return v; };
const living = n => { const l = new Array(n); for (let i = 0; i < n; i++) l[i] = { i, next: null, name: "n" + (i & 63) }; return l; };
let held, queue = [], at = 0, worker;
const outlives = async i => { ring(await new Response(body).bytes()); };
const kinds = {
  "one in five of bytes() in a ring, 16 GB": [64000, async i => { const b = await new Response(body).bytes(); if (i % 5 === 0) ring(b); }],
  "one in fifty of bytes() in a ring, 16 GB": [64000, async i => { const b = await new Response(body).bytes(); if (i % 50 === 0) ring(b); }],
  "800 MB kept and given back, then bytes() in rings": [600, async i => { ring(await new Response(big).bytes()); }, () => { let all = []; for (let i = 0; i < 200; i++) all.push(new Uint8Array(4 * MB).fill(1)); held = all.length; all = null; }],
  "bytes() in rings that grow old in a queue of 100": [16000, async i => { queue[at++ % 100] = ring(await new Response(body).bytes()); }],
  "bytes() in rings that grow old in a queue of 100, one in ten": [32000, async i => { const b = await new Response(body).bytes(); if (i % 10 === 0) queue[at++ % 100] = ring(b); }],
  "a million objects, all by count": [20000, i => { new Response(body); }, () => (held = living(1e6))],
  "a million objects, bytes() in rings": [8000, outlives, () => (held = living(1e6))],
  "a million objects, all bytes() are kept": [3000, async i => { queue.push(await new Response(body).bytes()); }, () => (held = living(1e6))],
  "a million objects, every second of bytes() is kept": [4000, async i => { const b = await new Response(body).bytes(); if (i & 1) queue.push(b); else ring(b); }, () => (held = living(1e6))],
  "a million objects, 40 GB by count": [160000, i => { new Response(body); }, () => (held = living(1e6))],
  "a cache of bytes() grows to 1.2 GB beside a million objects": [4800, async i => { queue.push(await new Response(body).bytes()); }, () => (held = living(1e6))],
  "Response of a Blob that grows old beside rings that die young": [6000, i => { queue[at++ % 100] = ring(new Response(new Blob([body]))); ring(new Response(body)); }],
  "body streams dropped beside a million objects": [6000, i => { new Response(body).body; }, () => (held = living(1e6))],
  "the heap itself grows, answers by count": [20000, i => { new Response(body); for (let k = 0; k < 60; k++) queue.push({ i, k, next: null }); }],
  "a worker keeps 500 MB, a million objects, all by count": [40000, async i => { new Response(body); if (i % 100 === 0) await new Promise(d => setImmediate(d)); }, () => { held = living(1e6); worker = new Worker(new URL(import.meta.url)); }],
};
const [kind] = process.argv.slice(2);
if (kind === "--list") { console.log(Object.keys(kinds).join("\n")); process.exit(0); }
if (!kinds[kind]) { console.error("no such kind"); process.exit(2); }
const [times, step, before] = kinds[kind];
await before?.();
Bun.gc(true);
const start = rss(), marks = [], begin = performance.now();
let last = begin, longest = 0, long = 0, stopped = "";
for (let i = 0; i < times; i++) {
  const v = step(i); if (v instanceof Promise) await v;
  const now = performance.now(), took = now - last; last = now; if (took > longest) longest = took; if (took > 20) long++;
  if (i % 250 === 249 && rss() > 1500) { stopped = ` | STOPPED at ${i} of ${times}`; break; }
  if (i % (times / 10) === times / 10 - 1) marks.push(rss() - start);
}
console.log(`${kind} | ${marks.join(" ")} MB more than ${start} | longest ${longest.toFixed(1)} ms, above 20 ms ${long} | ${(performance.now() - begin).toFixed(0)} ms${stopped}`);
if (held === queue) console.log(queue.length);
process.exit(0);
