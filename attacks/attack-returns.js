/** Random functions full of `return` inside of `try`, `catch`, `finally`, `switch` and loops over iterators, in plain functions, constructors, generators and
 *  async functions, which are also ended from outside in the middle of an expression: `script.js <first> <count>`. One line for each program: a number computed
 *  from the order of all that it did. `SHOW=1` prints the programs and what they did, `CALLS=n` how often each runs, `LEAKS=1` counts at the end what has not died
 *  (only for engines that count references). It loads no module, so the engine alone can run it, which is told when `return()` of an iterator begins and ends (`closing`) and can be stopped there. Every loop has an end of its own. */
const [first = 0, count = 200] = process.argv.slice(2).map(Number), { SHOW, LEAKS } = process.env, CALLS = +(process.env.CALLS ?? 9);
let state = 0;
const next = () => { state = (state + 0x6d2b79f5) | 0; let t = Math.imul(state ^ (state >>> 15), 1 | state); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const below = n => Math.floor(next() * n), one = list => list[below(list.length)], maybe = p => next() < p, many = (n, f, between = " ") => Array.from({ length: n }, f).join(between);

let kind = "", names = [], scope = 0, depth = 0, loops = 0, switches = 0, suspends = false, hasThis = false, budget = 0, ids = 0, seen = [], births = 0, deaths = 0;
const registry = new FinalizationRegistry(() => { deaths++; });
const text = (v, level = 0) => { if (v === null || typeof v !== "object") return typeof v === "function" ? "f" : typeof v === "string" ? `'${v.slice(0, 40)}'` : Object.is(v, -0) ? "-0" : String(v); if (v === globalThis) return "world"; if (v instanceof Error) return v.name; if (level > 3) return ".."; if (Array.isArray(v)) return "[" + v.slice(0, 30).map(x => text(x, level + 1)) + "]"; return typeof v.id === "number" ? "o" + v.id : "{" + Object.keys(v).slice(0, 6).map(k => k + ":" + text(v[k], level + 1)) + "}"; };
const say = (...values) => { if (--budget < 0) throw new RangeError("enough"); if (seen.length < 4000) seen.push(values.map(v => text(v)).join()); return values[0]; };
const churn = () => { const list = []; for (let i = 0; i < 8; i++) list.push({ id: -7, a: i }, [i, i]); return list.length; };
class Thing { constructor(id) { this.id = id; } get own() { return mk(); } get bad() { say("bad"); throw new TypeError("bad"); } get list() { return [mk(), this.id, "l"]; } call(...given) { say("call", given.length); return mk(); } fail() { say("fail"); throw new EvalError("fail"); } valueOf() { return this.id; } }
const mk = () => { const thing = new Thing(++ids); if (LEAKS) { births++; registry.register(thing, 0); } return thing; };
const take = (...given) => given, fail = () => { throw new URIError("called"); };
class Box { constructor(...given) { this.a = given[0]; this.n = given.length; } }

const ENDS = 6;
let endings = 0;
const ending = (how, tag) => { globalThis.closing?.(1 + endings++ % 14); try { say(tag); churn(); return end(how); } finally { globalThis.closing?.(0); } };
const end = how => { switch (how) { case 1: throw new SyntaxError("closing"); case 2: return 1; case 3: return undefined; default: return mk(); } };
const iterate = (how, size = 3) => { let i = 0; const it = { next() { if (how === 5 && i === 1) throw new EvalError("next"); return i++ < size ? { done: false, value: mk() } : { done: true, value: undefined }; }, [Symbol.iterator]() { return this; } }; if (how !== 4) it.return = () => ending(how, "closed" + how); return it; };
const iterateLater = (how, size = 3) => { let i = 0; const it = { async next() { if (how === 5 && i === 1) throw new EvalError("next"); return i++ < size ? { done: false, value: mk() } : { done: true, value: undefined }; }, [Symbol.asyncIterator]() { return this; } }; if (how !== 4) it.return = async () => { await 0; return ending(how, "late" + how); }; return it; };
function* inner(v) { let mine = mk(); try { const got = yield mine; say("inner", got); mine = v; yield v; return mine; } finally { say("inner ends", mine); mine = null; } }
async function* innerLater(v) { let mine = mk(); try { const got = yield mine; say("inner", got); mine = v; yield v; return mine; } finally { await 0; say("inner ends", mine); mine = null; } }

const name = () => one(names), captured = () => one(["c0", "c1"]);
const small = () => one(["0", "1", "7", "-1", "'t'", "'id'", "null", "undefined", "true", "1.5"]);
const some = () => one([name, name, captured, small, () => "mk()", () => `${name()}?.id`])();
const wait = () => {
  const v = one([some, some, () => "mk()", () => "o.own"])(), ways = [];
  if (kind.includes("*")) ways.push(`(yield ${v})`, `(yield ${v})`, `(yield ${v})`, "(yield)", kind.startsWith("async") ? `(yield* innerLater(${v}))` : `(yield* inner(${v}))`, `(yield* iterate(${below(ENDS)}, 2))`);
  if (kind.startsWith("async")) ways.push(`(await ${v})`, `(await ${v})`, `(await Promise.reject(${v}))`, "(await { then(done) { done(mk()); } })");
  return one(ways);
};
const busy = () => {
  if (!suspends) return one([() => `take(mk(), ${some()}, o.own)`, () => `[${some()}, o.list[0], ${captured()}]`, () => `(${name()} = o.own)`, () => `(${captured()} = mk())`, () => `new Box(mk(), ${some()})`, () => `o.call(${some()})`])();
  const w = wait;
  return one([() => `[mk(), ${w()}, mk()]`, () => `take(mk(), ${some()}, ${w()}, ${some()})`, () => `(mk().id + ${w()})`, () => `\`${"$"}{mk().id}-${"$"}{${w()}}\``, () => `({ a: mk(), b: ${w()}, c: ${some()} })`, () => `({ [mk().id]: ${w()}, ...o.own })`, () => `o.list[${w()}]`, () => `(${captured()} === ${w()})`, () => `(${name()} === ${w()})`, () => `[${many(12, (_, i) => (i & 1 ? some() : "mk()"), ", ")}, ${w()}, ${many(9, some, ", ")}]`, () => `new Box(mk(), ${w()})`, () => `mk().call(mk(), ${w()})`, () => `[...iterate(0, 2), ${w()}]`, () => `(${name()} = ${w()})`, () => `(${w()} ?? ${some()})`, () => `take(${w()}, [mk(), ${w()}])`, () => `(${some()}, ${w()})`, w, w, () => `(o.own.id < ${w()})`, () => `typeof ${w()}`, () => `(mk()[${w()}] = mk())`])();
};
/** What a `return` can give: first the operations that store their result themselves, then those that do not, then those that throw. */
const value = () => {
  const n = name, c = captured;
  return one([n, n, n, c, c, small, small, () => "", () => "o.own", () => "o.id", () => `${n()}?.own`, () => `${c()}.own`, () => "o.list.length", () => "o.list[0]", () => `o.list[${one(["1", "2", "9", n()])}]`, () => `"id" in ${one(["o", "o.own"])}`, () => "o instanceof Thing", () => `o.own instanceof Box`, () => `${n()} === ${n()}`, () => `${n()} !== ${c()}`, () => `${n()} == ${small()}`, () => `${n()} < ${small()}`, () => `o.id >= ${small()}`, () => `o.id + ${one(["1", "o.id", "'t'", c()])}`, () => `o.id - ${one(["1", "0.5", "o.own"])}`, () => "o.id * 3", () => "o.id / 2", () => `!${n()}`, () => `!!${n()}`, () => `!(${n()} in o)`, () => `typeof ${n()} === "object"`, () => `${n()} == null`, () => (hasThis ? "this" : "o"), () => "globalThis", () => "Thing", () => "({})", () => `({ a: o.own, b: ${n()} })`, () => `[o.own, ${n()}]`, () => "NaN",
    () => "mk()", () => "o.call()", () => `take(${n()}, mk())`, () => `new Box(${n()})`, () => `\`${"$"}{o.id}x\``, () => `() => ${n()}`, () => `(${n()} = o.own)`, () => `(${n()} = ${n()})`, () => `(${c()} = o.own)`, () => `(${n()}, ${c()})`, () => `(${n()} ? o.own : ${c()})`, () => `(${n()} ? ${small()} : ${n()})`, () => `(${n()} || o.own)`, () => `(${n()} && ${c()})`, () => `(${n()} ?? o.own)`, () => `o.id % 3`, () => `-o.id`, () => `(o.count = 1)`, () => "[...o.list]", busy, busy, busy,
    () => "o.bad", () => "o.own.bad", () => "o.none.x", () => "o.none.length", () => "o.none[0]", () => `"id" in ${small()}`, () => "o instanceof o", () => "early", () => "fail()", () => "o.fail()", () => "[o.own, o.bad]", () => "take(mk(), o.none.x)", () => "`${o.own}${o.bad}`", () => "o.id + Symbol.iterator"])();
};
const returning = () => { const v = value(); return maybe(0.12) ? `throw ${v || "mk()"};` : `return ${v};`; };
const iterable = () => one([() => `iterate(${below(ENDS)})`, () => `iterate(${below(ENDS)}, ${1 + below(3)})`, () => "o.list", () => `[mk(), ${some()}, mk()]`, () => "new Set([mk(), 2])", () => "new Map([[1, mk()], [mk(), 2]])", () => "'xyz'", () => "inner(mk())", () => "o.list.entries()", () => (suspends ? `iterate(${below(ENDS)}, 2, ${wait()})` : "o.list.values()")])();
const inside = f => { const saved = names; names = [...names]; const s = f(); names = saved; return s; };
const block = (size = 1 + below(3)) => inside(() => `{ ${many(size, statement)} }`);
const loop = f => { loops++; const s = inside(f); loops--; return s; };
const leaving = () => { const ways = [returning, returning, returning]; if (loops) ways.push(() => "break;", () => "continue;"); if (switches) ways.push(() => "break;"); return one(ways)(); };
const maybeLeaving = () => (maybe(0.5) ? leaving() : `if (${one([`way & ${1 << below(3)}`, "way > 3", `${name()}`, "say(way)"])}) ${leaving()}`);
const changes = () => one([() => `${name()} = null;`, () => `${name()} = mk();`, () => `${captured()} = null;`, () => `${captured()} = mk();`, () => "churn();", () => `say("change", ${name()});`, () => `${name()} = ${name()};`])();
const last = () => one([changes, changes, () => `say("finally", ${some()});`, () => `if (way & ${1 << below(3)}) ${leaving()}`, () => `${changes()} say(${name()});`, () => (suspends ? `say(${busy()});` : changes()), () => { const s = block(1); return s; }, () => `for (const v of ${iterable()}) { ${changes()} break; }`, () => `try { ${leaving()} } finally { ${changes()} }`])();
function statement() {
  if (++depth > 6) { depth--; return maybeLeaving(); }
  const n = `v${++scope}`; const s = one([
    () => { const v = value() || "0"; names.push(n); return `let ${n} = ${v};`; }, () => { names.push(n); return `var ${n}; ${maybe(0.5) ? `${n} = o.own;` : ""}`; }, changes, changes, () => `say(${busy()});`, () => `say(${busy()});`, maybeLeaving, maybeLeaving, maybeLeaving,
    ...Array(5).fill(() => `try ${block()} catch (e) { say("caught", e); ${maybe(0.5) ? maybeLeaving() : changes()} }`), ...Array(5).fill(() => `try ${block()} finally { ${last()} }`), ...Array(3).fill(() => `try ${block()} catch ${block(1)} finally { ${last()} }`),
    ...Array(4).fill(() => loop(() => { const list = iterable(); names.push(n); return `for (const ${n} of ${list}) ${block()}`; })), ...Array(2).fill(() => loop(() => { const list = iterable(), more = iterable(); names.push(n); const m = n + "_"; names.push(m); return `for (const ${n} of ${list}) for (const ${m} of ${more}) ${block()}`; })),
    () => loop(() => { names.push(n); return `for (const ${n} in ${one(["o", "o.list", "'ab'", "{ a: 1, b: 2 }"])}) ${block()}`; }), () => loop(() => `for (let i${n} = 0; i${n} < ${1 + below(4)}; i${n}++) ${block()}`), () => loop(() => `{ let i${n} = ${1 + below(3)}; while (i${n}-- > 0) ${block()} }`),
    () => { switches++; const t = inside(() => `switch (${one([name, () => "o.own.id", () => "way", busy])()}) { ${many(1 + below(3), () => `case ${one(["0", "1", "o.id", "way", name()])}: ${statement()}${maybe(0.4) ? " break;" : ""}`)} default: ${statement()} }`); switches--; return t; },
    () => `out${n}: { ${statement()} if (way & ${1 << below(3)}) break out${n}; ${statement()} }`, () => `out${n}: try { if (way & ${1 << below(3)}) break out${n}; ${statement()} } finally { ${last()} }`,
    () => { names.push(n); return suspends ? `let [${n} = ${wait()}, ${n}_ = ${some()}] = ${iterable()};` : `let [${n}, ${n}_ = ${some()}] = ${iterable()};`; }, () => (suspends ? `[${name()}, o.x = ${wait()}] = ${iterable()};` : `[${name()}, ${name()}] = ${iterable()};`), () => `{ const get = () => ${name()}; keep(get); }`,
    () => (kind.startsWith("async") ? loop(() => { const list = one([`iterateLater(${below(ENDS)})`, `iterateLater(${below(ENDS)}, 2)`, iterable(), "innerLater(mk())"]); names.push(n); return `for await (const ${n} of ${list}) ${block()}`; }) : maybeLeaving()),
  ])();
  depth--; return s;
}

const run = async (call, make) => {
  const give = v => { if (v !== null && (typeof v === "object" || typeof v === "function")) churn(); return text(v); }, settle = async p => { let end; p.then(v => { end = "=" + give(v); }, e => { end = "!" + give(e); }); for (let i = 0; i < 90 && end === undefined; i++) await 0; return end ?? "waits"; };
  if (!kind) return "=" + give(make(mk(), mk(), call));
  if (kind === "async function") return settle(make(mk(), mk(), call));
  const it = make(mk(), mk(), call), stop = call % 5, how = (call / 5 | 0) + call; let all = "";
  for (let i = 0; i < 9; i++) {
    const send = i === stop ? ["return", "throw", "next"][how % 3] : i === stop + 1 && call & 1 ? "return" : "next"; say(send);
    if (kind.startsWith("async")) { let done = false; const p = it[send](mk()); all += await settle(p.then(r => { done = r.done; return [r.value, r.done]; }, e => { done = true; throw e; })); if (done) break; }
    else { let r; try { r = it[send](mk()); } catch (e) { all += "!" + give(e); if (i > stop + 2) break; continue; } all += "," + give(r.value) + r.done; if (r.done && i > stop) break; }
    churn();
  }
  return all;
};

for (let program = first; program < first + count; program++) {
  state = program * 7919 + 23; for (let i = 0; i < 5; i++) next(); scope = depth = loops = switches = ids = endings = 0; seen = [];
  kind = one(["", "", "", "function*", "function*", "async function", "async function*"]); suspends = kind !== ""; const shape = kind ? "function" : one(["function", "arrow", "method", "constructor", "derived", "function"]); hasThis = shape === "method" || shape === "constructor"; names = ["p", "q", "n", "m"];
  const start = one(["let n = o.own, m;", "var n, m;", "let n, m = p;", "var n = p, m = 5;", "let n = q.id, m = o.own;"]), room = maybe(0.08) ? many(66, (_, i) => `let z${i} = ${i % 9 ? i : "o.own"};`) : "", body = `${room} ${start} ${many(2 + below(4), () => statement(), "\n    ")}\n    ${maybe(0.7) ? `say("end", ${name()});` : ""} ${maybe(0.6) ? returning() : ""} let early = 1;`;
  const wrapped = { function: `const run = ${kind || "function"} (p, q, way) { ${body} };`, arrow: `const run = (p, q, way) => { ${body} };`, method: `const run = (p, q, way) => ({ id: 1000, m(p, q, way) { ${body} } }).m(p, q, way);`, constructor: `class Made { constructor(p, q, way) { this.id = 2000; ${body} } } const run = (p, q, way) => new Made(p, q, way);`, derived: `class Low { constructor(v) { this.id = 3000; if (v?.id % 3 === 0) return v; } } class Made extends Low { constructor(p, q, way) { ${maybe(0.3) ? "if (way === 7) return p;" : ""} super(p); ${body} } } const run = (p, q, way) => new Made(p, q, way);` }[shape];
  const source = `${maybe(0.5) ? '"use strict"; ' : ""}let c0, c1, kept = []; const o = new Thing(500), keep = f => { if (kept.length > 3) kept = []; kept.push(f); };\n  ${wrapped}\n  return { run, set(a, b) { c0 = a; c1 = b; kept = []; }, look() { return [c0, c1, ...kept.map(f => { try { return f(); } catch (e) { return e; } })]; } };`;
  if (SHOW) console.log(source); let made;
  try { made = new Function("say", "mk", "churn", "take", "fail", "Thing", "Box", "iterate", "iterateLater", "inner", "innerLater", source)(say, mk, churn, take, fail, Thing, Box, iterate, iterateLater, inner, innerLater); } catch (e) { console.log(program, "no program", SHOW ? e.message : e.name); continue; }
  for (let call = 0; call < CALLS; call++) { budget = 400; made.set(mk(), mk()); let result; try { result = await run(call, made.run); } catch (e) { budget = 9; result = "!" + text(e); } budget = 99; seen.push(result); say(...made.look()); }
  if (process.memoryUsage.rss() > 200e6) { console.log("too much memory at", program); break; }
  made = null; const all = seen.join(" "); if (SHOW) console.log(seen.join("\n")); let hash = 0; for (let i = 0; i < all.length; i++) hash = (Math.imul(hash, 31) + all.charCodeAt(i)) | 0; console.log(program, seen.length, hash >>> 0);
}
if (LEAKS) { seen = []; for (let i = 0; i < 6; i++) { Bun.gc(true); await new Promise(done => setTimeout(done, 1)); } console.log("left", births - deaths, "of", births); }
process.exit(0);
