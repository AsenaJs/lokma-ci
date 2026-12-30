/** Random rows of a Postgres: `script.mjs <url> <first> <count>`. Names that are numbers, large numbers, names of the prototype or come twice, 0 to 70 columns, all kinds of values, the
 *  same statement several times, rows that a program changes in between. One line for each program. `SHOW=1` prints the rows. Only reads. */
import { SQL } from "bun";
const [url, first = 0, count = 40] = [process.argv[2], ...process.argv.slice(3).map(Number)], SHOW = process.env.SHOW, sql = new SQL(url, { max: 1 });
let state = 0;
const next = () => { state = (state + 0x6d2b79f5) | 0; let t = Math.imul(state ^ (state >>> 15), 1 | state); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const below = n => Math.floor(next() * n), one = list => list[below(list.length)], maybe = p => next() < p;
const numbers = ["0", "1", "2", "10", "2147483646", "2147483647", ...(process.env.LARGE ? ["2147483648", "3000000000", "4294967293", "4294967294"] : [])], odd = ["__proto__", "constructor", "toString", "valueOf", "hasOwnProperty", "length", "then", "toJSON", "01", "-0", "-1", "1.5", "1e3", "4294967295", "4294967296", "9007199254740993", " ", "a b", "ğ", "日本", "\u{1F600}", "undefined", "null", "NaN"], plain = ["a", "b", "c", "id", "name", "A", "ID"];
const values = ["n", "n * 10", "'t' || n", "null::int", "case when n % 2 = 0 then n end", "n % 2 = 0", "n / 4.0::float8", "n::bigint * 9007199254740993", "n::numeric / 7", "json_build_object('k', n, '__proto__', 1)", "jsonb_build_array(n, null, 'x')", "array[n, n + 1]", "array['a', null, 'b' || n]", "date '2020-01-01' + n", "timestamptz '2020-01-01 00:00:00Z' + n * interval '1 hour'", "decode(lpad(n::text, 2, '0'), 'hex')", "repeat('z', n * 90)", "''", "'infinity'::float8", "interval '1 day' * n", "'00000000-0000-0000-0000-00000000000' || n", "point(n, 1)", "int4range(n, n + 3)"];
const show = v => { switch (typeof v) { case "object": if (v === null) return "null"; if (v instanceof Date) return "D" + v.getTime(); if (ArrayBuffer.isView(v)) return v.constructor.name + "[" + Array.from(v).slice(0, 9) + "]"; if (Array.isArray(v)) return "[" + v.map(show) + "]"; return "{" + Reflect.ownKeys(v).map(k => `${String(k)}:${show(Object.getOwnPropertyDescriptor(v, k)?.value)}`) + "}"; case "string": return JSON.stringify(v.length > 40 ? v.slice(0, 40) + ".." + v.length : v); case "bigint": return v + "n"; case "number": return Object.is(v, -0) ? "-0" : String(v); case "boolean": case "undefined": return String(v); default: return `<${typeof v}>`; } };
const whole = row => { if (Array.isArray(row)) return show(row); const d = Object.getOwnPropertyDescriptors(row); return show(row) + (Object.getPrototypeOf(row) === Object.prototype ? "" : "!proto") + (Reflect.ownKeys(d).every(k => d[k].writable && d[k].enumerable && d[k].configurable) ? "" : "!flags") + (Object.isExtensible(row) ? "" : "!closed"); };
const change = row => { if (typeof row !== "object" || row === null) return; const keys = Object.keys(row), key = one(keys.length ? keys : ["none"]); switch (below(9)) { case 0: row.more = 1; break; case 1: delete row[key]; break; case 2: Object.freeze(row); break; case 3: Object.defineProperty(row, key, { get: () => "got", configurable: true }); break; case 4: Object.setPrototypeOf(row, { mine: 1 }); break; case 5: Object.create(row); row[key] = "written"; break; case 6: Object.preventExtensions(row); break; case 7: for (let i = 0; i < 70; i++) row["m" + i] = i; break; case 8: for (const k of keys) delete row[k]; break; } };
const quoted = name => `"${name.replaceAll('"', '""')}"`;
for (let seed = first; seed < first + count; seed++) {
  state = seed * 7919 + 5;
  const size = one([0, 1, 1, 2, 3, 4, 5, 8, 15, 16, 17, 31, 63, 64, 65, 70]), kind = below(4), names = Array.from({ length: size }, (_, i) => (maybe(0.15) ? one(numbers) : maybe(0.15) ? one(odd) : kind === 0 ? one(plain) : kind === 1 ? "c" + i : maybe(0.5) ? one(plain) + i : one(numbers)));
  const rows = one([1, 2, 3, 4, 7]), body = `select ${names.map(name => `${one(values)} as ${quoted(name)}`).join(", ")} from generate_series`, text = `${body}(1, ${rows}) n`, shared = `${body}($1::int, ${rows}) n`, wish = maybe(0.2) && names.length ? one(names) : undefined, setter = /^\d+$/.test(wish) ? undefined : wish, seen = []; let ran = 0;
  if (SHOW) console.log(text);
  if (setter !== undefined && setter !== "__proto__" && !(setter in Object.prototype)) Object.defineProperty(Object.prototype, setter, { set() { ran++; }, get() { return "of the prototype"; }, configurable: true });
  try {
    for (let run = 0; run < 4; run++) {
      const way = below(6), query = way === 0 ? sql.unsafe(text) : way === 1 ? sql.unsafe(shared, [1]).values() : way === 2 ? sql.unsafe(`${text}; ${text}`) : way === 3 ? sql.unsafe(text, []) : sql.unsafe(shared, [1]);
      const got = await query, sets = way === 2 && Array.isArray(got[0]) ? got : [got];
      for (const set of sets) { seen.push(set.length + ":" + Array.from(set, whole).join()); if (way > 2 && set.statement) seen.push(show(set.statement.columns.map(c => c.name))); for (let k = below(3); k-- && set.length; ) change(set[below(set.length)]); }
      if (maybe(0.4)) Bun.gc(true);
    }
  } catch (e) { seen.push("threw " + e?.name + " " + e?.code + " " + String(e?.message).slice(0, 80)); }
  if (setter !== undefined && setter !== "__proto__" && Object.getOwnPropertyDescriptor(Object.prototype, setter)?.set) delete Object.prototype[setter];
  if (SHOW) console.log(seen.join("\n"));
  if (ran) seen.push("a setter ran"); let hash = 0; for (const c of seen.join()) hash = (Math.imul(hash, 31) + c.codePointAt(0)) | 0;
  console.log(`${seed}: ${size} columns, ${rows} rows, ${names.filter(n => numbers.slice(6).includes(n)).length} large numbers, ${hash >>> 0}${/<|a setter ran/.test(seen.join()) ? " ODD" : ""}`);
}
await sql.close();
console.log("the last line");
