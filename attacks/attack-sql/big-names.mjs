/** Columns whose name is an index beyond 2^31 - 1: `script.mjs <url>`. The engine keeps such a property among the names, the statement does not count it. Prints every row. */
import { SQL } from "bun";
const sql = new SQL(process.argv[2], { max: 1 });
const show = row => { try { return "{" + Object.keys(row).map(k => { const v = row[k]; return `${k}: ${typeof v} ${typeof v === "object" && v !== null ? Object.prototype.toString.call(v) : String(v).slice(0, 40)}`; }).join(", ") + "}"; } catch (e) { return "threw " + e?.name; } };
const texts = {
  "one name, one large index": `SELECT i AS a, i * 10 AS "3000000000" FROM generate_series(1, 6) i`,
  "the index first": `SELECT i * 10 AS "2147483648", i AS a, i + 1 AS b FROM generate_series(1, 6) i`,
  "only a large index": `SELECT i * 10 AS "4294967294" FROM generate_series(1, 6) i`,
  "the last small one": `SELECT i AS a, i * 10 AS "2147483647" FROM generate_series(1, 6) i`,
  "no index any more": `SELECT i AS a, i * 10 AS "4294967295" FROM generate_series(1, 6) i`,
};
for (const [what, text] of Object.entries(texts)) for (let k = 0; k < 2; k++) {
  try { console.log(`${what}, ${k}:`); const rows = await sql.unsafe(text, []); for (const row of rows) console.log("  " + show(row)); Bun.gc(true); } catch (e) { console.log("  failed: " + e?.message); }
}
await sql.close();
console.log("the last line");
