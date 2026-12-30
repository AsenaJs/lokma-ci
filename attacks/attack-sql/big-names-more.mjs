/** Which rows with a very large number for a name get garbage: `script.mjs <url>`. Several such columns, beside duplicates, beside names, values that are texts and objects, many rows, and what
 *  happens when such rows are kept and die. */
import { SQL } from "bun";
const sql = new SQL(process.argv[2], { max: 1 }), kind = v => (v === null ? "null" : typeof v), big = ["4294967294", "4294967293", "3000000000", "2147483648", "2147483649", "2147483700"];
const texts = {};
for (let k = 1; k <= 6; k++) texts[`${k} large ones`] = big.slice(0, k).map((b, i) => `n * ${i + 1} as "${b}"`).join(", ");
Object.assign(texts, { "the same one twice": `n as "3000000000", n * 2 as "3000000000"`, "a small one beside it": `n as "1", n * 2 as "3000000000"`, "texts": big.map(b => `'text ' || n as "${b}"`).join(", "), "objects": big.map(b => `json_build_object('n', n) as "${b}"`).join(", "), "one name": `n as a, n * 2 as "3000000000"`, "two names around": `n as a, n * 2 as "3000000000", n * 3 as b`, "forty of them": Array.from({ length: 40 }, (_, i) => `n + ${i} as "${2147483648 + i * 7}"`).join(", ") });
for (const [what, columns] of Object.entries(texts)) {
  const seen = {}; let wrong = 0, rows = 0;
  for (let run = 0; run < 3; run++) { const got = await sql.unsafe(`select ${columns} from generate_series(1, 200) n`, []); for (const row of got) { rows++; let bad = false; for (const key in row) { const k = kind(row[key]); seen[k] = (seen[k] ?? 0) + 1; if (k !== (what === "texts" ? "string" : what === "objects" ? "object" : "number")) bad = true; } if (Object.keys(row).length !== new Set([...columns.matchAll(/as "?(\w+)"?/g)].map(m => m[1])).size) bad = true; if (bad) wrong++; } }
  console.log(`${what}: ${wrong} of ${rows} rows wrong, ${JSON.stringify(seen)}`); Bun.gc(true);
}
await sql.close(); console.log("the last line");
