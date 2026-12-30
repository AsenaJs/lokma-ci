/**
 * Attacks the patch that speaks for native objects which report nothing (`FormData`, `Transpiler`, databases).
 *   attack-silent.mjs rings <kind>                 the highest memory above the start, rings one after another, 20,000 or 6 seconds
 *   attack-silent.mjs keep <kind> <n> <0|1>        n of them live, with 1 beside a million objects: whole time, longest step, memory
 *   attack-silent.mjs random <seed> <steps>        births, changes, copies, rings, subclasses, collections in between; every content is compared
 *   attack-silent.mjs end <state> <how>            the process or a worker ends while some are waiting to be asked
 *   attack-silent.mjs window <kind> <n> <0|1>      n of them, 100 live at a time as in a server, with 1 beside a million objects
 *   attack-silent.mjs list
 */
import fs from "node:fs"; import { DatabaseSync } from "node:sqlite"; import { Database } from "bun:sqlite"; import { Worker, isMainThread, workerData, parentPort } from "node:worker_threads";
const rss = () => Number(/Rss:\s+(\d+)/.exec(fs.readFileSync("/proc/self/smaps_rollup", "utf8"))[1]) / 1024, T64 = "x".repeat(65536), bytes64 = new Uint8Array(65536).fill(120);
const multipart = (content, file) => `--b\r\ncontent-disposition: form-data; name="a"${file ? '; filename="f.bin"\r\ncontent-type: application/octet-stream' : ""}\r\n\r\n${content}\r\n--b--\r\n`, type = { "content-type": "multipart/form-data; boundary=b" };
const upload = multipart(T64, true), field = multipart(T64, false), urlencoded = "a=" + T64, shared = new Blob([new Uint8Array(10 << 20).fill(1)]), late = [];
const kinds = {
  "text, appended": i => { const f = new FormData(); f.append("a", T64 + i); return f; },
  "text, from a response": () => new Response(field, { headers: type }).formData(),
  "an uploaded file, from a request": () => new Request("http://x/", { method: "POST", body: upload, headers: type }).formData(),
  "an uploaded file, taken out once": async () => { const f = await new Response(upload, { headers: type }).formData(); f.get("a"); return f; },
  "urlencoded, from a response": () => new Response(urlencoded, { headers: { "content-type": "application/x-www-form-urlencoded" } }).formData(),
  "a Blob of its own, appended": () => { const f = new FormData(); f.append("a", new Blob([bytes64])); return f; },
  "a File of its own, appended": () => { const f = new FormData(); f.append("a", new File([bytes64], "f")); return f; },
  "one Blob of 10 MB, shared by all": () => { const f = new FormData(); f.append("a", shared); return f; },
  "filled when eight more are born": i => { const f = new FormData(); late.push(f); if (late.length > 8) late.shift().append("a", T64 + i); return f; },
  "a body with a form": i => { const f = new FormData(); f.append("a", T64 + i); return new Response(f); },
  "a Response of the shared Blob": () => new Response(shared), "a Request with a form": i => { const f = new FormData(); f.append("a", T64 + i); return new Request("http://x/", { method: "POST", body: f }); },
  "Transpiler": () => new Bun.Transpiler({ loader: "ts" }), "bun:sqlite": () => { const d = new Database(":memory:"); d.run("create table t (a)"); return d; }, "node:sqlite": () => { const d = new DatabaseSync(":memory:"); d.exec("create table t (a)"); return d; },
  "bun:sqlite, closed at once": () => { const d = new Database(":memory:"); d.close(); return d; }, "a small form": () => { const f = new FormData(); f.append("a", "b"); return f; }, "an empty form": () => new FormData(), "control: an object": i => ({ i }),
};
const [mode, a1, a2, a3] = isMainThread ? process.argv.slice(2) : workerData;
if (mode === "list") console.log(Object.keys(kinds).join("\n"));
if (mode === "rings") {
  const make = kinds[a1]; for (let i = 0; i < 20; i++) await make(i);
  Bun.gc(true); await Bun.sleep(20); const first = rss(), begun = performance.now(); let most = 0, i = 0;
  for (; i < 20000 && performance.now() - begun < 6000 && most < 600; i++) { const o = { held: await make(i) }, p = { o }; o.p = p; if (i % 50 === 0) most = Math.max(most, rss() - first); if (i % 100 === 0) await new Promise(setImmediate); }
  console.log(`${a1.padEnd(36)} ${String(i).padStart(6)} rings ${most.toFixed(0).padStart(5)} MB at most ${((performance.now() - begun) / i * 1000).toFixed(1).padStart(8)} us each${most >= 600 ? "  STOPPED BY ITSELF" : ""}`);
}
if (mode === "keep") {
  const make = kinds[a1], n = Number(a2), heap = a3 === "1" ? Array.from({ length: 1000000 }, (_, i) => ({ i, next: null })) : [], list = []; Bun.gc(true); await Bun.sleep(20);
  const first = rss(), begun = performance.now(); let longest = 0, last = begun;
  for (let i = 0; i < n; i++) { list.push(await make(i)); const now = performance.now(); longest = Math.max(longest, now - last); last = now; }
  console.log(`${a1.padEnd(36)} ${n} live, ${heap.length} objects beside: ${(last - begun).toFixed(0).padStart(6)} ms, longest step ${longest.toFixed(1).padStart(6)} ms, ${(rss() - first).toFixed(0)} MB`);
}
if (mode === "window") {
  const make = kinds[a1], n = Number(a2), heap = a3 === "1" ? Array.from({ length: 1000000 }, (_, i) => ({ i, next: null })) : [], list = Array(100); Bun.gc(true); await Bun.sleep(20);
  const begun = performance.now(); let longest = 0, last = begun, most = 0; const first = rss();
  for (let i = 0; i < n; i++) { list[i % 100] = await make(i); if (i % 500 === 0) most = Math.max(most, rss() - first); const now = performance.now(); longest = Math.max(longest, now - last); last = now; }
  console.log(`${a1.padEnd(36)} ${n}, 100 live, ${heap.length} objects beside: ${(last - begun).toFixed(0).padStart(6)} ms, longest step ${longest.toFixed(1).padStart(6)} ms, ${most.toFixed(0)} MB`);
}
if (mode === "random") {
  let s = Number(a1) || 1, wrong = 0, checked = 0, born = 0; const r = n => { s = (s * 1103515245 + 12345) & 0x7fffffff; return (s >>> 8) % n; }, live = [];
  class Mine extends FormData { constructor() { super(); this.mine = new FormData(); this.mine.append("m", "1"); } }
  const text = () => String.fromCharCode(97 + r(26)).repeat(r(3) === 0 ? r(30000) : r(40)) + (r(4) ? "" : "é"), add = async (f, model) => { const k = "k" + r(4), v = text(), file = r(3) === 0, value = file ? new File([v], "n" + r(9)) : v; const entry = [k, file ? "F" + v : v]; if (r(4) === 0) { f.set(k, value); const at = model.findIndex(e => e[0] === k); if (at < 0) model.push(entry); else { model[at] = entry; for (let i = model.length - 1; i > at; i--) if (model[i][0] === k) model.splice(i, 1); } } else { f.append(k, value); model.push(entry); } };
  const check = async ([f, model]) => { checked++; const got = []; for (const [k, v] of f) got.push([k, typeof v === "string" ? v : "F" + (await v.text())]); if (JSON.stringify(got) !== JSON.stringify(model)) wrong++; };
  const sneaky = { toString() { for (let i = 0; i < 6; i++) new FormData().append("s", "s"); return "sneaky"; } };
  for (let step = 0; step < Number(a2); step++) {
    const what = r(12), one = live[r(live.length || 1)];
    if (what < 3 || !one) { const f = r(5) ? new FormData() : new Mine(), model = []; born++; for (let i = r(4); i > 0; i--) await add(f, model); live.push([f, model]); if (r(2)) f.self = f; }
    else if (what === 3) await add(one[0], one[1]);
    else if (what === 4) { const k = "k" + r(4); one[0].delete(k); one[1].splice(0, Infinity, ...one[1].filter(e => e[0] !== k)); }
    else if (what === 5) await check(one);
    else if (what === 6 && one[1].length) { const res = new Response(one[0]), again = res.clone(), f = await (r(2) ? res : again).formData(); born++; live.push([f, one[1].map(e => [e[0], e[1]])]); }
    else if (what === 7) { for (let i = 0; i < r(9); i++) { const f = new FormData(), o = { f }; o.o = o; f.o = o; f.append("w", text()); born++; } }
    else if (what === 8) { one[0].append("k0", sneaky); one[1].push(["k0", "sneaky"]); }
    else if (what === 9) { one[0].forEach((v, k, f) => { new FormData(); if (f !== one[0]) wrong++; }); one[0].toJSON(); }
    else if (what === 10 && r(6) === 0) { Bun.gc(true); }
    else if (what === 11) { new Bun.Transpiler(); const d = new Database(":memory:"); d.d = d; if (r(2)) d.close(); }
    while (live.length > 60) live.splice(r(live.length), 1);
  }
  for (const one of live) await check(one);
  console.log(`random ${a1}: ${a2} steps, ${born} born, ${checked} compared, ${wrong} wrong, the last line`);
}
if (mode === "end") {
  const work = how => { const keep = []; for (let i = 0; i < 6; i++) { const f = new FormData(); f.append("a", T64); f.f = f; keep.push(f); new Bun.Transpiler(); keep.push(new Database(":memory:"), new DatabaseSync(":memory:")); } globalThis.keep = keep;
    const deep = n => n ? [1].map(() => deep(n - 1)) : (() => { const f = new FormData(), g = new FormData(); if (how === "exit") process.exit(0); if (how === "throw") throw new Error("on purpose"); if (how === "drop") globalThis.keep = null; return [f, g]; })(); return deep(5); };
  if (!isMainThread) { process.on("exit", () => { for (let i = 0; i < 9; i++) new FormData().append("a", "b"); }); work(a2); if (a2 === "wait") { parentPort.postMessage("up"); setInterval(() => work("drop"), 1); } }
  else if (a1 === "worker") { let ended = 0; for (let i = 0; i < 12; i++) { const w = new Worker(new URL(import.meta.url), { workerData: ["end", "main", a2] }); const over = new Promise(f => { w.on("error", () => {}); w.on("exit", f); }); if (a2 === "wait") { await new Promise(f => w.on("message", f)); await Bun.sleep(i); await w.terminate(); } await over; ended++; } console.log(`end worker ${a2}: ${ended} ended, the last line`); }
  else { process.on("exit", () => { for (let i = 0; i < 9; i++) { const f = new FormData(); f.append("a", "b"); f.f = f; } Bun.gc(true); console.log(`end main ${a2}: the last line`); }); if (a2 === "throw") process.on("uncaughtException", () => {}); work(a2); }
}
