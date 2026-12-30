/** Random async functions: `script.js <first> <count>` prints one line for each program, the order of all that ran. `SHOW=1` prints the source and the whole order.
 *  A function waits at many places in turn: values, settled, pending and rejected promises, thenables, inside of loops, `try`, `finally`, `for await`, `await using`, `yield*`, more than once in one expression.
 *  Some are dropped while they wait, some queues are drained from inside of a job. */
import { drainMicrotasks } from "bun:jsc";
import { AsyncLocalStorage } from "node:async_hooks";
const first = +process.argv[2] || 1, count = +process.argv[3] || 200, show = process.env.SHOW;
const storage = new AsyncLocalStorage();
let told; let seed; const random = n => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 8) % n; };
const pick = (...list) => list[random(list.length)];
let names, depth;
const name = p => p + names++;
function awaited() {
  return pick(
    () => `${random(9)}`, () => `undefined`, () => `"t${random(9)}"`, () => `{ v: ${random(9)}, toString() { return "o" + this.v } }`,
    () => `settled`, () => `gate(${random(4)})`, () => `gate(${random(4)})`, () => `later(${random(5)}, ${random(9)})`, () => `bad(${random(9)})`,
    () => `thenable(${random(9)})`, () => `getterThen(${random(9)})`, () => `strangeThen(${random(4)})`, () => `call(f${random(3)}, n - 1)`, () => `call(f${random(3)}, n - 1).then(x => { say("then"); return x })`,
    () => `call(f${random(3)}, n - 1).finally(() => say("fin"))`, () => `Promise.all([gate(${random(4)}), ${random(9)}, call(f${random(3)}, n - 1)])`, () => `Promise.race([later(${random(4)}, 1), gate(${random(4)})])`,
    () => `Promise.allSettled([bad(1), gate(${random(4)})]).then(l => l.map(x => x.status).join())`, () => `sub(${random(9)})`, () => `Array.fromAsync([1, later(1, 2), 3])`,
  )();
}
const wait = () => random(9) === 0 ? `(yes(${awaited()}))` : `(await ${awaited()})`;
function expression() {
  return pick(() => wait(), () => `"" + ${wait()} + ${wait()}`, () => `[${wait()}, ${random(9)}, ${wait()}].join()`, () => `(${wait()}, ${wait()})`, () => `say("a", ${wait()}) || ${random(9)}`, () => `(x => x)(${wait()})`, () => `${wait()} ?? ${wait()}`, () => `\`<\${${wait()}}>\``)();
}
function statement() {
  if (++depth > 6) { depth--; return `say("deep", ${expression()});`; }
  const v = name("v"), text = pick(
    () => `const ${v} = ${expression()}; say("${v}", ${v});`,
    () => `say("${v}", ${expression()});`,
    () => `try { ${block()} } catch (e) { say("c${v}", e); ${random(2) ? block() : ""} }`,
    () => `try { ${block()} } finally { say("f${v}"); ${random(2) ? `await ${awaited()};` : ""} }`,
    () => `try { ${block()} ${pick("throw 'x'", "return 'r'", "say('n')")} } catch (e) { say("k", e) } finally { ${block()} }`,
    () => `for (let i = 0; i < ${1 + random(4)}; i++) { ${block()} ${random(3) ? "" : "if (i === 1) continue; "}say("i", i) }`,
    () => `for (let i = 0; i < ${1 + random(3)}; i++) { ${block()} ${random(3) ? "" : "if (i === 1) break;"} kept.push(() => i) }`,
    () => `for await (const ${v} of [${awaited()}, ${random(9)}, ${awaited()}]) { say("fa", ${v}); ${block()} }`,
    () => `for await (const ${v} of g${random(2)}(n - 1)) { say("fg", ${v}); ${random(3) ? block() : "break;"} }`,
    () => `{ await using ${v} = { async [Symbol.asyncDispose]() { say("d"); await ${awaited()}; say("e") } }; ${block()} }`,
    () => `{ using ${v} = { [Symbol.dispose]() { say("u") } }; ${block()} }`,
    () => `drain();`, () => `open(${random(4)}, ${random(9)});`, () => `queueMicrotask(() => { say("m"); ${random(3) ? "" : "drain();"} });`,
    () => `storage.run("s${random(9)}", () => call(f${random(3)}, n - 1)); say("st", storage.getStore());`,
    () => `if (n > 0) call(f${random(3)}, n - 1);`, () => `if (${wait()}) { ${block()} } else { ${block()} }`, () => `while (${wait()} && --n > 0) { ${block()} }`,
    () => `switch (${wait()}) { case 1: ${block()} case "t2": say("s2"); break; default: ${block()} }`,
    () => `await new Promise(() => {}); say("NEVER");`,
  )();
  depth--;
  return text;
}
const block = () => Array.from({ length: 1 + random(2) }, statement).join(" ");
const generated = () => Array.from({ length: 1 + random(3) }, () => pick(() => `yield ${awaited()};`, () => `say("y", yield ${random(9)});`, () => `yield* g${random(2)}(n - 1);`, () => `yield* [${random(9)}, later(1, ${random(9)})];`, statement)()).join(" ");
function program() {
  names = 0; depth = 0;
  return `const kept = [];
async function f0(n) { if (n < 0) return "end"; ${block()} ${block()} return ${pick(expression, awaited, () => "n")()}; }
const f1 = async n => { if (n < 0) throw "low"; ${block()} return ${pick(expression, awaited, () => "this === undefined")()}; };
class C { static async f2(n, a = ${random(2) ? "yes(3)" : "n"}, ...rest) { if (n < 0) return a; ${block()} return [a, rest.length, arguments.length, ${wait()}].join(); } }
const f2 = C.f2;
async function* g0(n) { if (n < 0) return; try { ${generated()} } finally { say("g0f"); ${random(2) ? `await ${awaited()};` : ""} } }
async function* g1(n) { if (n < 0) return; ${generated()} return ${awaited()}; }
for (const [i, f] of [f0, f1, f2].entries()) Promise.resolve(storage.run("top" + i, () => call(f, 2))).then(x => say("ok" + i, x), e => say("no" + i, e));
storage.run("gen", async () => { const it = g0(2); say("n", (await it.next(1)).value); say("t", await it.throw("T").catch(e => "caught " + e)); say("r", JSON.stringify(await it.return("R").catch(e => "caught " + e))) }).catch(e => say("gen", e));
return kept;`;
}
const text = x => { try { return typeof x === "function" ? "fn" : Array.isArray(x) ? "[" + x.map(text).join() + "]" : x instanceof Error ? x.name : typeof x === "object" && x !== null && !Object.hasOwn(x, "toString") ? "{}" : String(x); } catch (e) { return "?"; } };
const settled = Promise.resolve("S");
class Sub extends Promise {}
async function run(at) {
  seed = at * 2654435761 >>> 0;
  const source = program(), log = [], gates = Array.from({ length: 4 }, () => Promise.withResolvers());
  let steps = 0, calls = 0;
  const say = (...x) => { if (log.length < 400) log.push(x.map(text).join(" ") + (storage.getStore() ? "@" + storage.getStore() : "")); };
  const call = (f, n) => { if (++calls > 60) return "many"; const p = f(n, "z"); if (calls % 3) p.catch(() => {}); return p; };
  told = say;
  const later = (turns, v) => new Promise(go => { const step = () => turns-- > 0 ? queueMicrotask(step) : go(v); step(); });
  const open = (i, v) => v === 7 ? gates[i].reject("gate" + i) : gates[i].resolve(v);
  gates.forEach((g, i) => i === 2 || g.promise.catch(() => {}));
  const world = { say, call, later, open, settled, storage, yes: x => (typeof x === "object" && x !== null && x.catch?.(() => {}), 1),
    gate: i => gates[i].promise, bad: v => Promise.reject("bad" + v), sub: v => Sub.resolve(v),
    drain: () => { if (++steps < 6) { say("("); drainMicrotasks(); say(")"); } },
    thenable: v => ({ then(go) { say("T"); go(v); go("twice"); } }), getterThen: v => ({ get then() { say("G"); return v % 3 ? go => go(v) : undefined; }, toString() { return "g"; } }),
    strangeThen: k => ({ then: [(a, b) => { b("no"); a(1); }, () => { throw "thrown"; }, 5, (a) => a(Promise.resolve("in"))][k], toString() { return "q"; } }) };
  let failed = "";
  try { new Function(...Object.keys(world), source)(...Object.values(world)); } catch (e) { failed = e.name; }
  for (let turn = 0; turn < 8; turn++) {
    say("--" + turn);
    if (turn === 3) Bun.gc(true);
    if (turn > 1 && turn < 6) open(turn - 2, turn === 4 ? 7 : turn);
    await new Promise(go => setTimeout(go, 0));
  }
  if (show) console.log(source + "\n" + failed + "\n" + log.join("\n"));
  return `${at} ${log.length} ${failed} ${Bun.hash(log.join("\n")).toString(36)}`;
}
process.on("unhandledRejection", e => told?.("unhandled", e));
process.on("rejectionHandled", () => told?.("handled"));
for (let at = first; at < first + count; at++) console.log(await run(at));
