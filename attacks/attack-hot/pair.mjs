/** usage: tools/limited run bun pair.mjs <program, or bun> [saves] [requests at a time] [milliseconds between two saves]. A program with some hundred functions is saved while its
 *  answers wait in the middle. Every function knows its copy and its number, every answer names its copy, and the client checks each value. A program with the counters of
 *  pair-counters.py also says how often new code was written where that of an old copy had been while an old function still waited. `FILES=1`: the program has three files, one of
 *  them CommonJS. `BROKEN=n`: the nth save does not compile. `FUNCTIONS=n`, `PAIR_MEMORY=700M`, `PAIR_SECONDS=100`. The last line begins with "pair done". */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const hub = join(import.meta.dir, "../../.."), [program, saves = "300", width = "48", between = "100"] = process.argv.slice(2);
if (!program) { console.error("usage: pair.mjs <program, or bun> [saves] [requests at a time] [milliseconds between two saves]"); process.exit(2); }
const folder = join(process.env.PAIR_FOLDER ?? "/tmp/speed/attack-hot", "pair-" + process.pid), file = join(folder, "pair-program.js"), counted = join(folder, "counts.txt");
mkdirSync(folder, { recursive: true });
const FUNCTIONS = Number(process.env.FUNCTIONS ?? 260), FILES = !!process.env.FILES, BROKEN = Number(process.env.BROKEN ?? 0), WAYS = 12, inA = i => FILES && i < FUNCTIONS * 0.4, inB = i => FILES && !inA(i) && i < FUNCTIONS * 0.7, C = i => (inA(i) ? "COPYA" : inB(i) ? "COPYB" : "COPY"), right = (copy, i) => copy * 1000 + i;
let state = 0;
const next = () => { state = (state + 0x6d2b79f5) | 0; let t = Math.imul(state ^ (state >>> 15), 1 | state); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const below = n => Math.floor(next() * n);
const line = () => ["t += o.a - 1;", "t += o.b.c - 2;", "t += { z: o.a, y: 2 }.z - 1;", `t += ${below(1000)}.5 - ${0}.5 - ${0};`, "for (let k = 0; k < 2; k++) t += o.l[k] - o.l[k];", "t += o.l.length - 2;", "t += `${o.a}`.length - 1;", "try { t += o.a; } finally { t -= 1; }", "t += (() => o.a)() - 1;"][below(9)].replace(/t \+= (\d+)\.5 - 0\.5 - 0;/, (_, n) => `t += ${n}.5 - ${n}.5;`);
const lines = n => Array.from({ length: n }, line).join(" ");
const others = { "pair-program-a.js": "", "pair-program-b.cjs": "" };
function source(copy) {
  state = copy * 7919 + 11;
  const f = i => `f${i}`, some = () => below(FUNCTIONS);
  let text = `const COPY = ${copy}, o = { a: 1, b: { c: 2 }, l: [3, 4] }, P = (globalThis.P ??= { saves: 0, held: [], server: null }); P.saves++;\nconst pause = ms => new Promise(done => setTimeout(done, ms));\n`;
  const names = where => Array.from({ length: FUNCTIONS }, (_, i) => i).filter(where).map(f).join();
  others["pair-program-a.js"] = `export const COPYA = ${copy};\n`; others["pair-program-b.cjs"] = `exports.COPYB = ${copy};\n`;
  if (FILES) text = `import { COPYA, ${names(inA)} } from "./pair-program-a.js"; import * as b from "./pair-program-b.cjs"; const { COPYB, ${names(inB)} } = b.default ?? b;\n` + text;
  for (let i = 0; i < FUNCTIONS; i++) {
    const made = `function f${i}(o) { let t = ${right(copy, i)}; ${lines(below(6) ? 1 + below(8) : 20 + below(25))} return t; }\n`;
    if (inA(i)) others["pair-program-a.js"] += "export " + made; else if (inB(i)) others["pair-program-b.cjs"] += made + `exports.f${i} = f${i};\n`; else text += made;
  }
  for (let k = 0; k < WAYS; k++) {
    const [a, b, c, d] = [some(), some(), some(), some()], seen = (...list) => list.map(i => `got.push([${i}, f${i}(o), ${C(i)}]);`).join(" ");
    text += [
      `async function w${k}(ms) { const got = []; ${seen(a)} await Bun.sleep(ms); ${seen(b)} ${lines(6).replaceAll("t +=", "got.x = 0 +").replaceAll("t -=", "got.x = 0 -")} await pause(ms >> 1); ${seen(a, c, d)} return got; }`,
      `async function w${k}(ms) { const got = []; try { ${seen(a, b)} await pause(ms); ${seen(c)} throw got; } catch (e) { await Bun.sleep(ms >> 2); ${seen(d, a)} } finally { await pause(1); ${seen(b)} } return got; }`,
      `async function* g${k}(ms) { for (let n = 0; n < 4; n++) { await pause(ms >> 2); yield [${a}, f${a}(o), ${C(a)}]; yield [${b}, f${b}(o), ${C(b)}]; } }\nasync function w${k}(ms) { const got = []; for await (const x of g${k}(ms)) { got.push(x); ${seen(c)} } ${seen(d)} return got; }`,
      `async function w${k}(ms) { const got = []; const inner = async n => { await Bun.sleep(ms >> 3); ${seen(a)} if (n) await inner(n - 1); ${seen(b)} }; await Promise.all([inner(2), inner(3), pause(ms).then(() => { ${seen(c)} })]); ${seen(d)} return got; }`,
    ][k % 4] + "\n";
  }
  const [a, b, c, d] = [some(), some(), some(), some()];
  text += `function* held() { let n = 0; for (;;) { yield [COPY, ${a}, f${a}(o), n, ${C(a)}]; n++; const kept = [f${b}(o)]; yield [COPY, ${b}, kept[0], n, ${C(b)}]; n++; try { yield [COPY, ${c}, f${c}(o), n, ${C(c)}]; } finally { n++; } } }
async function* parts(ms) { for (let n = 0; n < 5; n++) { yield JSON.stringify([COPY, ${d}, f${d}(o), ${C(d)}]) + "\\n"; await pause(ms / 5); yield JSON.stringify([COPY, ${a}, f${a}(o), ${C(a)}]) + "\\n"; } }
function streamed(ms) { const it = parts(ms); return new ReadableStream({ async pull(to) { const { done, value } = await it.next(); if (done) to.close(); else to.enqueue(new TextEncoder().encode(value)); } }); }
const all = [${Array.from({ length: FUNCTIONS }, (_, i) => f(i)).join()}], of = [${Array.from({ length: FUNCTIONS }, (_, i) => C(i)).join()}], ways = [${Array.from({ length: WAYS }, (_, k) => "w" + k).join()}];
for (let k = 0; k < 2; k++) for (const f of all) f(o);
P.held.push([COPY, held(), 0]); if (P.held.length > 7) P.held.splice(below7(), 1);
function below7() { return (COPY * 5) % 7; }
P.server = Bun.serve({ port: 0, hostname: "127.0.0.1", id: "attack-hot-pair", idleTimeout: 60, async fetch(request) {
  const url = new URL(request.url), i = Number(url.searchParams.get("i")), ms = Number(url.searchParams.get("ms")), born = P.saves;
  try {
    if (url.pathname === "/stream") return new Response(streamed(ms), { headers: { copy: String(COPY) } });
    if (url.pathname === "/all") return Response.json({ copy: COPY, saves: 0, got: all.map((f, i) => [i, f(o), of[i]]) });
    if (url.pathname === "/held") { const seen = []; for (const one of P.held) { const [copy, i, v, n, from] = one[1].next().value; seen.push([one[0] === copy && n === one[2]++, copy, i, v, from]); } return Response.json({ copy: COPY, saves: 0, held: seen }); }
    if (url.pathname === "/told") { for (let k = 0; k < 3; k++) { Bun.gc(true); await pause(5); } return Response.json({ copy: COPY, runs: P.saves, objects: (await import("bun:jsc")).heapStats().objectCount, mb: Math.round(process.memoryUsage().rss / 2 ** 20) }); }
    const got = await ways[i % ways.length](ms);
    return Response.json({ copy: COPY, saves: P.saves - born, got });
  } catch (e) { return Response.json({ copy: COPY, threw: e?.name + ": " + e?.message + " " + String(e?.stack).split("\\n").slice(1, 3).join(" ") }); }
} });
require("node:fs").writeFileSync(${JSON.stringify(join(folder, "port.txt"))}, String(P.server.port));
`;
  return text;
}
const save = copy => { const text = source(copy); if (FILES) for (const [name, other] of Object.entries(others)) writeFileSync(join(folder, name), other); writeFileSync(file, copy === BROKEN ? text + "\nfunction ( {" : text); };
save(1);
const child = Bun.spawn([join(hub, "tools/limited"), "run", program, "--hot", file], { cwd: folder, stdin: "ignore", stdout: Bun.file(join(folder, "out.txt")), stderr: Bun.file(join(folder, "err.txt")), env: { ...process.env, LIMIT_SECONDS: process.env.PAIR_SECONDS ?? "100", LIMIT_MEMORY: process.env.PAIR_MEMORY ?? "700M", PAIR_FILE: counted } });
const died = () => child.exitCode !== null || child.signalCode !== null;
let port = 0;
for (let i = 0; i < 1000 && !port && !died(); i++) { await Bun.sleep(10); try { port = Number(readFileSync(join(folder, "port.txt"), "utf8")); } catch {} }
const wrong = [], counts = { asked: 0, values: 0, crossed: 0, crossed3: 0, streams: 0, streams_crossed: 0, held: 0, held_old: 0, failed: 0 };
let saved = 1, over = !port, asked = 0;
const bad = what => { if (wrong.push(what) <= 8) console.log("WRONG " + what); };
const one = (copy, i, v) => { counts.values++; if (v !== right(copy, i)) bad(`copy ${copy}, function ${i}: ${String(v).slice(0, 60)} in place of ${right(copy, i)}`); };
/** An answer is made by one copy of each file, however long it waited. */
const whole = (what, seen) => { const from = {}; for (const [i, copy] of seen) if ((from[C(i)] ??= copy) !== copy) bad(`${what}: ${C(i)} is ${from[C(i)]} and ${copy} in one answer`); };
async function client(who) {
  while (!over) {
    const n = asked++, ms = [5, 40, 130, 260, 420, 700][n % 6], path = n % 16 === 0 ? "all" : n % 8 === 1 ? "held" : n % 4 === 2 ? "stream" : "way", began = saved;
    try {
      const answer = await fetch(`http://127.0.0.1:${port}/${path}?i=${n >> 1}&ms=${ms}`);
      if (path === "stream") {
        const copy = Number(answer.headers.get("copy")), rows = (await answer.text()).trim().split("\n").map(x => JSON.parse(x));
        if (rows.length !== 10) bad(`a stream of copy ${copy} has ${rows.length} parts`);
        for (const [from, i, v, made] of rows) { if (from !== copy) bad(`a stream of copy ${copy} goes on with copy ${from}`); one(made, i, v); } whole("a stream", rows.map(([, i, , made]) => [i, made]));
        counts.streams++; if (saved > began) counts.streams_crossed++;
      } else {
        const { copy, threw, got = [], held = [], saves } = await answer.json();
        if (threw) bad(`copy ${copy} threw ${threw}`);
        if (path === "all" && got.length !== FUNCTIONS) bad("not all functions");
        for (const [i, v, made] of got) one(made, i, v); whole(path, got.map(([i, , made]) => [i, made]));
        for (const [ordered, from, i, v, made] of held) { if (!ordered) bad(`the generator of copy ${from} is out of order`); one(made, i, v); counts.held++; if (from < copy) counts.held_old++; }
        if (saves > 0) counts.crossed++; if (saves > 2) counts.crossed3++;
      }
      counts.asked++;
    } catch (e) { if (over || died()) return; counts.failed++; if (counts.failed < 4) console.log("no answer: " + String(e).slice(0, 160)); await Bun.sleep(5); }
  }
}
const clients = Array.from({ length: Number(width) }, (_, i) => client(i));
for (let n = 2; n <= Number(saves) + 1 && !died() && wrong.length < 50; n++) { await Bun.sleep(Number(between)); save(n); saved = n; }
await Bun.sleep(300);
const told = died() ? {} : await fetch(`http://127.0.0.1:${port}/told`).then(a => a.json(), () => ({}));
over = true; await Promise.race([Promise.all(clients), Bun.sleep(3000)]);
const dead = died(), how = `${child.exitCode} ${child.signalCode}`; child.kill(); await child.exited;
console.log(JSON.stringify(counts)); console.log(`at the end: ${JSON.stringify(told)}`);
if (existsSync(counted)) { const rows = readFileSync(counted, "utf8").trim().split("\n"); console.log(rows.at(-1)); }
const errors = readFileSync(join(folder, "err.txt"), "utf8").replace(/\x1b\[[0-9;]*[A-Za-z]/g, "").trim();
if (BROKEN) console.log(`the broken save was seen: ${(errors.match(/Expected|Unexpected|SyntaxError/g) ?? []).length} errors`);
if (errors) console.log(errors.split("\n").filter(l => !/^DEBUG: Reloading/.test(l)).slice(-6).map(l => "  | " + l.slice(0, 200)).join("\n"));
rmSync(folder, { recursive: true, force: true });
console.log(`pair done: ${saved - 1} saves, ${told.runs ?? "?"} runs of the program, ${counts.asked} answers, ${counts.values} values, ${wrong.length} wrong, ${counts.failed} without an answer${dead ? `, DIED (${how})` : ""}`);
