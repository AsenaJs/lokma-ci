#!/usr/bin/env bun
/**
 * What stays open when a program leaves it in a ring of its own, beside promises that keep their `resolve`? The promises are no garbage any more with
 * engine patch 0292, so they bring no collection that would have found the other rings as well.
 *
 *   attack-left-open.mjs count <kind> [how many] [promises]     how many are open at most, at the end, 1.5 seconds later, after a collection
 *   attack-left-open.mjs wait <kind> [turns] [promises]         one is left open with a lock: how long until somebody else gets it, tried each millisecond, at most MOST milliseconds (8000)
 *   attack-left-open.mjs --list
 *
 * No database is asked: `sql` talks to a stand-in in this process that knows as much of the protocol of Postgres as reserve() and BEGIN need.
 */
import { Database } from "bun:sqlite";
import { mkdirSync, readdirSync, rmSync } from "node:fs";
const [what, kind, many, beside] = process.argv.slice(2), folder = `/tmp/lokma-read/left-${process.pid}`, promises = beside === "promises";
mkdirSync(folder, { recursive: true });
process.on("exit", () => rmSync(folder, { recursive: true, force: true }));
const files = () => readdirSync("/proc/self/fd").length;
let living = 0;
const plain = Bun.listen({ hostname: "127.0.0.1", port: 0, socket: { open() { living++; }, close() { living--; }, data() {} } });
const message = (type, body) => { const b = Buffer.alloc(5 + body.length); b.write(type, 0, "latin1"); b.writeInt32BE(4 + body.length, 1); body.copy(b, 5); return b; };
const ready = state => message("Z", Buffer.from(state));
const standIn = Bun.listen({ hostname: "127.0.0.1", port: 0, socket: {
  open(s) { living++; s.data = { rest: Buffer.alloc(0), started: false, state: "I" }; },
  close() { living--; },
  data(s, chunk) {
    const d = s.data; d.rest = Buffer.concat([d.rest, chunk]);
    for (;;) {
      const head = d.started ? 1 : 0;
      if (d.rest.length < head + 4) return;
      const size = head + d.rest.readInt32BE(head);
      if (d.rest.length < size) return;
      const type = d.started ? String.fromCharCode(d.rest[0]) : "start", body = d.rest.subarray(head + 4, size);
      d.rest = Buffer.from(d.rest.subarray(size));
      if (type === "start") { d.started = true; s.write(Buffer.concat([message("R", Buffer.alloc(4)), ready("I")])); }
      else if (type === "Q") { const word = body.toString("latin1").split(/[\s\0;]/)[0].toUpperCase(); d.state = word === "BEGIN" ? "T" : word === "COMMIT" || word === "ROLLBACK" ? "I" : d.state; s.write(Buffer.concat([message("C", Buffer.from(word + "\0")), ready(d.state)])); }
      else if (type === "P") s.write(message("1", Buffer.alloc(0)));
      else if (type === "B") s.write(message("2", Buffer.alloc(0)));
      else if (type === "D") s.write(message("n", Buffer.alloc(0)));
      else if (type === "E") s.write(message("C", Buffer.from("BEGIN\0")));
      else if (type === "S") s.write(ready(d.state));
      else if (type === "X") s.end();
    }
  },
} });
const pool = max => new Bun.SQL({ adapter: "postgres", hostname: "127.0.0.1", port: standIn.port, username: "nobody", password: "none", database: "none", tls: false, max, idleTimeout: 0 });
const one = `${folder}/one.db`;
{ const d = new Database(one); d.run("create table t (a)"); d.close(); }
const kinds = {
  socket: async () => { const o = {}; o.s = await Bun.connect({ hostname: "127.0.0.1", port: plain.port, socket: { data() { return o; } } }); o.s.data = o; o.self = o; },
  "socket, ended": async () => { const o = {}; o.s = await Bun.connect({ hostname: "127.0.0.1", port: plain.port, socket: { data() { return o; } } }); o.s.data = o; o.self = o; o.s.end(); },
  "transaction, a file each": i => { const o = { d: new Database(`${folder}/${i}.db`) }; o.d.run("create table t (a)"); o.d.run("begin immediate"); o.d.run("insert into t values (1)"); o.self = o; },
  "database in a class": () => { class Store { constructor() { this.d = new Database(one); } read = () => this.d.query("select a from t").get(); } new Store().read(); },
  "sql, reserved, a pool each": async () => { const o = { sql: pool(1) }; o.r = await o.sql.reserve(); await o.r.unsafe("BEGIN").simple(); o.self = o; o.r.owner = o; },
};
let shared;
const locks = {
  transaction: {
    leave: () => { const o = { d: new Database(one) }; o.d.run("begin immediate"); o.d.run("insert into t values (1)"); o.self = o; },
    take: () => { const d = new Database(one); try { d.run("begin immediate"); d.run("rollback"); return true; } catch (e) { if (!/locked|busy/i.test(e.message)) throw e; return false; } finally { d.close(); } },
  },
  "transaction that has lived for four seconds": {
    leave: async () => { let o = { d: new Database(one) }; o.d.run("begin immediate"); o.d.run("insert into t values (1)"); o.self = o; await rest(4000); o = null; },
    take: () => locks.transaction.take(),
  },
  "transaction in a class": {
    leave: () => { class Work { constructor() { this.d = new Database(one); this.d.run("begin immediate"); } add = () => this.d.run("insert into t values (1)"); } new Work().add(); },
    take: () => locks.transaction.take(),
  },
  "sql, reserved, one pool of one": {
    leave: async () => { shared ??= pool(1); const o = {}; o.r = await shared.reserve(); await o.r.unsafe("BEGIN").simple(); o.self = o; },
    take: () => { let got = false; locks.asked ??= shared.reserve().then(r => { locks.got = r; }); if (locks.got) { got = true; locks.got.release(); locks.got = locks.asked = undefined; } return got; },
  },
};
if (what === "--list") { for (const k in kinds) console.log(`count\t${k}`); for (const k in locks) if (locks[k]?.leave) console.log(`wait\t${k}`); process.exit(0); }
const settled = async () => { let r; const p = new Promise(a => { r = a; }); p.r = r; r(1); await p; };
const turn = () => new Promise(r => setImmediate(r)), rest = ms => new Promise(r => setTimeout(r, ms));
if (what === "count") {
  const start = files(), n = +many || 1000; let most = 0, held = 0, made = 0, error = "";
  const look = () => { most = Math.max(most, files() - start); held = Math.max(held, living); };
  for (let i = 0; i < n; i++) {
    try { await kinds[kind](i); made++; } catch (e) { error = ` | ${e.code ?? e.name} ${e.message}`.slice(0, 90); break; }
    if (promises) for (let k = 0; k < 20; k++) await settled();
    if (i % 10 === 0) { await turn(); look(); }
  }
  look(); const end = files() - start; await rest(1500); const later = files() - start; Bun.gc(true); await rest(100);
  console.log(`${kind}${promises ? ", promises" : ""} | made ${made} | descriptors at most ${most}, at the end ${end}, after 1.5 s ${later}, after a collection ${files() - start} | connections at most ${held}, now ${living}${error}`);
} else {
  const times = [], order = [], turns = +many || 12, most = Number(process.env.MOST ?? 8000); let never = 0;
  for (let i = 0; i < turns && never < 2; i++) {
    await locks[kind].leave();
    const began = performance.now(); let got = false;
    while (!(got = await locks[kind].take()) && performance.now() - began < most) { if (promises) for (let k = 0; k < 20; k++) await settled(); await rest(1); }
    order.push(got ? (performance.now() - began).toFixed(0) : "never");
    if (got) times.push(performance.now() - began); else { never++; Bun.gc(true); for (let k = 0; k < 200 && !(await locks[kind].take()); k++) await rest(5); }
  }
  times.sort((a, b) => a - b);
  console.log(`${kind}${promises ? ", promises" : ""} | free after ${times.length ? `${times[times.length >> 1].toFixed(0)} ms in the middle, ${times.at(-1).toFixed(0)} ms at most` : "-"}, ${times.length} times | not within ${most / 1000} s: ${never} | one after the other: ${order.join(" ")}`);
}
process.exit(0);
