#!/usr/bin/env bun
/** Rows with 150 and with 600 columns, asked again and again, while their layout is shared, kept by the statement and changed by the program; then the connection is closed. `attack-rows-wide.mjs [turns]`, the address in DATABASE_URL. Only reads, no table. The lines have to be the same in every program, the last one holds memory. */
import { SQL } from "bun";
const turns = Number(process.argv[2] ?? 200), rest = ms => new Promise(r => setTimeout(r, ms)), open = () => new SQL(process.env.DATABASE_URL, { max: 1 });
let hash = 0; const note = s => { for (let i = 0; i < s.length; i++) hash = Math.imul(hash ^ s.charCodeAt(i), 16777619) | 0; };
let gone = 0, made = 0; const watch = new FinalizationRegistry(() => { gone++; });
const text = (n, from = 0) => "select " + Array.from({ length: n }, (_, i) => `$1::int + ${i} + g as c${from + i}`).join(", ") + " from generate_series(1, 3) g";
const round = async n => {
  let sql = open(); const q = text(n), kept = [];
  for (let i = 0; i < turns; i++) {
    const r = await sql.unsafe(q, [i]), row = r[i % 3];
    if (r.length !== 3 || row.c0 !== i + 1 + i % 3 || row["c" + (n - 1)] !== i + n + i % 3) console.log("WRONG value", n, i, row.c0);
    if (Object.keys(row).length !== n || Object.keys(row)[n - 1] !== "c" + (n - 1) || r.statement.columns.length !== n) console.log("WRONG layout", n, i, Object.keys(row).length);
    if (i % 7 === 0) { row.extra = i; delete row.c5; r[(i + 1) % 3].c7 = "written"; if ("extra" in r[(i + 1) % 3] || !("c5" in r[(i + 1) % 3])) console.log("WRONG neighbour", n, i); }
    if (i % 11 === 0) kept.push(row); if (i % 50 === 49) Bun.gc(true);
    note(JSON.stringify(row).slice(0, 400));
  }
  const other = await sql.unsafe(text(n, 1), [5]); console.log(n, "columns", hash, "another statement", Object.keys(other[0]).slice(0, 2).join(), Object.keys(other[0]).length);
  const two = await Promise.all([sql.unsafe(q, [1]), sql.unsafe(text(n, 2), [2]), sql.unsafe(q, [3])]); console.log(n, "at once", two.map(r => `${Object.keys(r[2])[0]}=${Object.values(r[2])[0]}`).join());
  (() => { watch.register(other.statement, 0); watch.register(two[0].statement, 0); made += 2; })(); other.length = 0; two.length = 0;
  await sql.close(); sql = null; Bun.gc(true); await rest(10);
  console.log(n, "kept rows after the end", kept.length, kept.every((r, k) => k * 11 % 7 ? Object.keys(r).length === n : r.extra === k * 11 && !("c5" in r)));
  const again = open(), r = await again.unsafe(q, [9]); console.log(n, "on a new connection", r[0].c0, Object.keys(r[0]).length, r.statement.columns.length); await again.close();
};
for (const n of [150, 600]) await round(n);
for (let i = 0; i < 30 && gone < made; i++) { Bun.gc(true); await rest(10); }
console.log(`TIMES descriptions gone ${gone} of ${made}, ${(process.memoryUsage.rss() / 1e6).toFixed(0)} MB`); process.exit(0);
