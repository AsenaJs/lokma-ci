/** A server that disappears or does not keep its word: `script.mjs <url> <part>`. A proxy lies between the client and Postgres. Part "cut": the connection ends after a certain number of bytes of
 *  the server, in one call. Part "lies": rows with fewer or more columns than announced, a description that changes for a statement that is prepared already, an answer in small pieces. */
import { SQL } from "bun";
import net from "node:net";
const target = new URL(process.argv[2]), part = process.argv[3] ?? "cut", wait = ms => new Promise(r => setTimeout(r, ms));
const show = v => JSON.stringify(v, (_, x) => (typeof x === "bigint" ? x + "n" : x === undefined ? "undefined" : typeof x === "symbol" || typeof x === "function" ? "ODD " + typeof x : x));
const what = e => `${e?.name}:${e?.code}`;
async function proxy(change) {
  const sockets = new Set(), server = net.createServer(client => {
    const up = net.connect(Number(target.port || 5432), target.hostname), state = { sent: 0, rest: Buffer.alloc(0) }; sockets.add(client).add(up);
    client.on("data", d => up.write(d)); up.on("data", d => change(d, client, state, up)); for (const s of [client, up]) { s.on("error", () => {}); s.on("close", () => { client.destroy(); up.destroy(); }); }
  });
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const url = new URL(target); url.hostname = "127.0.0.1"; url.port = String(server.address().port);
  return { url: String(url), end() { for (const s of sockets) s.destroy(); server.close(); } };
}
/** Whole messages of the server after the login: a letter, a length, a body. */
const messages = each => (d, client, state) => { state.rest = Buffer.concat([state.rest, d]); const out = []; while (state.rest.length >= 5) { const length = state.rest.readInt32BE(1) + 1; if (state.rest.length < length) break; out.push(each(state.rest.subarray(0, length), state, client)); state.rest = state.rest.subarray(length); } if (out.length) client.write(Buffer.concat(out)); };
if (part === "cut") {
  const text = "select n as a, 'text ' || n as b, array[n] as c from generate_series(1, 40) n where $1::int > 0", seen = {};
  for (let at = 300; at < 6200; at += 118) {
    const p = await proxy((d, client, state, up) => { if (state.sent + d.length >= at) { client.write(d.subarray(0, Math.max(0, at - state.sent))); setTimeout(() => { client.destroy(); up.destroy(); }, 0); } else client.write(d); state.sent += d.length; });
    const sql = new SQL(p.url, { max: 1, connectionTimeout: 2, idleTimeout: 0 }); let out = "";
    for (let k = 0; k < 4; k++) { try { const r = await Promise.race([sql.unsafe(text, [1]), wait(3000).then(() => { throw Object.assign(new Error(), { code: "TOO LATE" }); })]); out += r.length === 40 && r[39].b === "text 40" && r[39].c[0] === 40 && r.statement.columns.length === 3 ? "R" : "WRONG"; } catch (e) { out += e.code === "TOO LATE" ? "TOO LATE" : "f"; } if (k === 1) Bun.gc(true); }
    await sql.close({ timeout: 0 }).catch(() => {}); p.end(); seen[at] = out; if (/WRONG|LATE/.test(out)) console.log(`cut at ${at}: ${out}`);
  }
  console.log("cuts: " + Object.keys(seen).length + ", some answered: " + Object.values(seen).some(s => s.includes("R")) + ", some failed: " + Object.values(seen).some(s => s.includes("f")));
} else {
  const fields = m => { const list = [], n = m.readInt16BE(5); let at = 7; for (let i = 0; i < n; i++) { const l = m.readInt32BE(at), e = at + 4 + Math.max(0, l); list.push(m.subarray(at, e)); at = e; } return list; };
  const row = list => { const body = Buffer.concat(list), head = Buffer.alloc(7); head[0] = 68; head.writeInt32BE(6 + body.length, 1); head.writeInt16BE(list.length, 5); return Buffer.concat([head, body]); };
  let rows = 0; const nth = f => messages(m => (m[0] === 68 ? row(f(fields(m), rows++)) : m));
  const lies = { "one column less from the third row on": nth((l, i) => (i % 6 > 1 ? l.slice(0, -1) : l)), "no column at all": nth((l, i) => (i % 6 > 2 ? [] : l)), "one column more": nth((l, i) => (i % 6 > 2 ? [...l, l[0]] : l)), "one column less in the first two": nth((l, i) => (i % 6 < 2 ? l.slice(0, 1) : l)), "columns turned round": nth((l, i) => (i % 2 ? [...l].reverse() : l)),
    "byte by byte": (d, client) => { for (const b of d) client.write(Buffer.from([b])); }, "each row for itself, with time between": (d, client) => { client.write(d.subarray(0, 7)); setTimeout(() => client.write(d.subarray(7)), 1); } };
  for (const [name, change] of Object.entries(lies)) {
    rows = 0; const p = await proxy(change), sql = new SQL(p.url, { max: 1, connectionTimeout: 3, idleTimeout: 0 });
    for (let k = 0; k < 3; k++) { let r; try { r = await Promise.race([sql.unsafe("select 't' || n as a, 'u' || n as b, 'v' || n as c from generate_series(1, 6) n where $1::int > 0", [1]), wait(3000).then(() => { throw Object.assign(new Error(), { code: "TOO LATE" }); })]); console.log(`${name}, ${k}: ${show([...r])} ${r.statement?.columns.length}`); } catch (e) { console.log(`${name}, ${k}: threw ${what(e)}`); } Bun.gc(true); }
    await sql.close({ timeout: 0 }).catch(() => {}); p.end();
  }
}
console.log("the last line"); process.exit(0);
