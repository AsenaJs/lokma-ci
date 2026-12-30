#!/usr/bin/env bun
/**
 * A query with rows and what a statement keeps of it: `result.statement`, the description of the columns, is held by the statement itself since number 4 (`CachedStructure.rs`). `attack-rows.mjs [turns]`, the address in DATABASE_URL.
 * Only reads, and no table: every row comes from `generate_series` or from the parameters. The first lines hold the answers and have to be the same in every program, the last one holds times and memory.
 */
import { SQL } from "bun";
const turns = Number(process.argv[2] ?? 3000), url = process.env.DATABASE_URL, rest = ms => new Promise(r => setTimeout(r, ms)), say = (...a) => console.log(...a);
let hash = 0; const note = v => { const s = JSON.stringify(v, (_, x) => typeof x === "bigint" ? `${x}n` : x); for (let i = 0; i < s.length; i++) hash = Math.imul(hash ^ s.charCodeAt(i), 16777619) | 0; };
const columns = r => (r.statement?.columns ?? []).map(c => `${c.name}:${c.type}`).join();
const open = more => new SQL(url, { max: 2, idleTimeout: 0, ...more });
const first = open(), began = performance.now();
const rows = (sql, n, k) => sql`select g as id, ${"name " + k} || g as name, g * 1.5 as half, null as nothing, array[g, g + 1] as list, (g % 2 = 0) as even from generate_series(1, ${n}::int) g`;
for (let i = 0; i < turns; i++) { const r = await rows(first, i % 7, i % 5); note(r); if (r.length !== i % 7 || columns(r) !== columns(await rows(first, 0, 0))) say("WRONG", i, r.length, columns(r)); }
say("one statement many times", hash, columns(await rows(first, 2, 1)));
const asked = performance.now() - began;
{ const a = await rows(first, 1, 1), b = await rows(first, 2, 2); say("two results at once", columns(a) === columns(b), a.statement?.string === b.statement?.string, a.command, a.count, b.count); }
{ const kept = []; for (let i = 0; i < 50; i++) kept.push((await rows(first, i % 3, i)).statement); Bun.gc(true); await rest(5); say("kept descriptions after a collection", kept.every(s => s.columns.length === 6 && s.columns[1].name === "name")); }
{ const all = await Promise.all(Array.from({ length: 200 }, (_, i) => first.unsafe(`select ${i} as c${i}, $1::text as t`, ["x" + i]))); say("two hundred statements", all.every((r, i) => r[0]["c" + i] === i && r[0].t === "x" + i && columns(r).startsWith("c" + i + ":"))); }
{ const several = await first.unsafe("select 1 as a; select 2 as b, 3 as c; select 4 as d where false").simple(); say("several in one text", JSON.stringify(several), several.map(columns).join(" / ")); }
{ const twice = await first.unsafe("select 1 as a, 2 as a, 3 as \"0\", 4 as b"); say("a name that comes twice, one that is a number", JSON.stringify(twice[0]), columns(twice)); }
{ const values = await rows(first, 2, 3).values(); say("values", JSON.stringify(values), columns(values)); }
{ let got; try { await first.unsafe("select nothing_of_that_name"); } catch (e) { got = e.name; } const after = await rows(first, 1, 1); say("after an error", got, after.length, columns(after)); }
await first.begin(async t => { const r = await rows(t, 3, 1); say("in a transaction", r.length, columns(r)); });
await first.close();
let gone = 0; const watch = new FinalizationRegistry(() => { gone++; }); let made = 0;
for (let i = 0; i < 20; i++) { const sql = open({ max: 1 }); for (let k = 0; k < 10; k++) { const r = await sql.unsafe(`select ${k} as k${k}, $1::int as p`, [i]); if (r.statement) { watch.register(r.statement, 0); made++; } } await sql.close(); }
for (let i = 0; i < 40 && gone < made; i++) { Bun.gc(true); await rest(10); }
say("descriptions of closed connections that are gone:", gone >= made - 10 ? "all but ten at most" : `${gone} of ${made}`);
Bun.gc(true); await rest(20);
const before = process.memoryUsage.rss(), last = open({ max: 1, prepare: false }); for (let i = 0; i < turns; i++) await last.unsafe(`select ${i} as a${i % 97}`); Bun.gc(true); await rest(20);
say(`TIMES ${turns * 2} queries in ${asked.toFixed(0)} ms, ${turns} statements that nobody keeps: ${((process.memoryUsage.rss() - before) / 1e6).toFixed(1)} MB more, ${gone} of ${made} gone, ${(process.memoryUsage.rss() / 1e6).toFixed(0)} MB`);
await last.close(); process.exit(0);
