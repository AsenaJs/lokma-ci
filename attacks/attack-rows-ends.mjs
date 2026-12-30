#!/usr/bin/env bun
/**
 * How a connection ends while its statements still hold their descriptions (number 4, `CachedStructure.rs`). `attack-rows-ends.mjs <end> [workers]`, the address in DATABASE_URL. Only reads, no table.
 *   own, exit, terminate   workers that use 50 statements on an open connection and end by themselves, by `process.exit()`, or from outside while a query with rows runs
 *   program                this program ends without `close()`
 *   cut                    the other side cuts the connection while a query with rows runs and older results are held
 */
import { SQL } from "bun";
import { Worker, isMainThread, workerData, parentPort } from "node:worker_threads";
const url = process.env.DATABASE_URL, rest = ms => new Promise(r => setTimeout(r, ms));
const use = async sql => { const kept = []; for (let i = 0; i < 50; i++) { const r = await sql.unsafe(`select g as id, 'name ' || g as n${i}, $1::int as p from generate_series(1, 3) g`, [i]); if (r.length !== 3 || r[2]["n" + i] !== "name 3") throw new Error("WRONG rows " + i); kept.push(r.statement); } return kept; };
const RUNNING = "select g as id, repeat('x', 200) as t from generate_series(1, 400000) g";
if (!isMainThread) {
  const sql = new SQL(url, { max: 1 }), kept = await use(sql);
  globalThis.kept = kept;
  if (workerData === "terminate") sql.unsafe(RUNNING).then(() => parentPort.postMessage("too early"), () => {});
  parentPort.postMessage(kept.length);
  if (workerData === "exit") process.exit(0);
} else {
  const [end = "own", count = "20"] = process.argv.slice(2);
  if (end === "program") {
    const sql = new SQL(url, { max: 2 }); globalThis.kept = await use(sql); sql.unsafe(RUNNING).catch(() => {}); console.log("program", globalThis.kept.length, globalThis.kept[49].columns.map(c => c.name).join()); setTimeout(() => process.exit(7), 20);
  } else if (end === "cut") {
    const to = new URL(url), pairs = new Set();
    const proxy = Bun.listen({ hostname: "127.0.0.1", port: 0, socket: {
      open(s) { s.data = { wait: [], bytes: 0 }; pairs.add(s); Bun.connect({ hostname: to.hostname, port: Number(to.port || 5432), socket: { open(o) { s.data.other = o; for (const b of s.data.wait.splice(0)) o.write(b); }, data(o, b) { s.data.bytes += b.length; if (s.data.limit && s.data.bytes > s.data.limit) { s.terminate(); o.terminate(); return; } s.data.out = Buffer.concat([s.data.out ?? Buffer.alloc(0), b]); flush(s); }, close() { s.end(); }, error() {} } }); },
      data(s, b) { const copy = Buffer.from(b); if (s.data.other) s.data.other.write(copy); else s.data.wait.push(copy); }, drain(s) { flush(s); }, close(s) { pairs.delete(s); s.data.other?.end(); }, error() {} } });
    const flush = s => { if (s.data.out?.length) s.data.out = s.data.out.subarray(Math.max(0, s.write(s.data.out))); };
    const through = new URL(url); through.hostname = "127.0.0.1"; through.port = String(proxy.port);
    const sql = new SQL(through.href, { max: 1 });
    for (let turn = 0; turn < 5; turn++) {
      const kept = await use(sql); for (const s of pairs) { s.data.bytes = 0; s.data.limit = 60000 + turn * 50000; }
      let got; try { const r = await sql.unsafe(RUNNING); got = "all " + r.length; } catch (e) { got = `${e.name} ${e.code}`; }
      Bun.gc(true); await rest(5);
      const readable = kept.every((s, i) => s.columns.map(c => c.name).join() === `id,n${i},p`);
      const again = await use(sql); console.log("cut", turn, got, "held descriptions", readable, "next connection", again.length);
    }
    await sql.close(); proxy.stop(true); process.exit(0);
  } else {
    let done = 0, codes = new Set(), early = 0; const memory = [];
    for (let i = 0; i < Number(count); i++) {
      const w = new Worker(new URL(import.meta.url), { workerData: end });
      let failed; const ended = new Promise(r => w.on("exit", r)); w.on("error", e => { failed = e; });
      await new Promise(r => { w.on("message", m => { if (m === "too early") early++; else { done += m; r(); } }); w.on("exit", r); });
      if (end === "terminate") { await rest(i % 5 * 4); await w.terminate(); }
      codes.add(await ended); if (failed) console.log("WRONG", i, failed.message);
      Bun.gc(true); await rest(10); memory.push(process.memoryUsage.rss() / 1e6);
    }
    const check = new SQL(url, { max: 1 }); const last = await use(check); await check.close();
    console.log(end, "statements", done, "codes", [...codes].join(), "ended too early", early, "afterwards", last.length);
    const middle = memory.slice(4, 8).reduce((a, x) => a + x, 0) / 4, late = memory.slice(-4).reduce((a, x) => a + x, 0) / 4; console.log(`TIMES ${end}: ${middle.toFixed(0)} MB after the 5th to 8th worker, ${late.toFixed(0)} MB after the last four, ${((late - middle) / (memory.length - 6) * 1000).toFixed(0)} KB for each worker`);
    process.exit(0);
  }
}
