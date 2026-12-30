/** `map` and `reduce` with the callback written into the call (the loops of field D): `script.js <first> <count>`, one line for each program, a number made of all that it saw. Random functions in strict mode, one in eight in sloppy mode, each called often enough to be translated: plain, `async`, generators, constructors, methods, arrows.
 *  In them loops in loops, captured variables that change, callbacks that throw, that change the list, that call the function around them, `return` and `finally` around the loop, stacks with names, lists with holes, of another class, with a `map` of their own. With `Bun.gc` and `withMemory` of the frame collections and missing memory come in the middle. */
const [first = 0, count = 100] = process.argv.slice(2).map(Number);
let state = 0; const next = () => { state = (state + 0x6d2b79f5) | 0; let t = Math.imul(state ^ (state >>> 15), 1 | state); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const below = n => Math.floor(next() * n), one = l => l[below(l.length)];
let hash = 0; const note = s => { hash = Math.imul(hash ^ s.length, 16777619) | 0; for (let i = 0; i < s.length; i += s.length > 400 ? 7 : 1) hash = Math.imul(hash ^ s.charCodeAt(i), 16777619) | 0; };
let nodes = 0; const shown = (v, d = 0) => { if (!d) nodes = 0; if (d > 4 || ++nodes > 300) return "deep"; if (typeof v === "string") return `'${v}'`; if (typeof v === "function") return "f"; if (Array.isArray(v)) { let s = v.length + "["; for (let i = 0; i < Math.min(v.length, 12); i++) s += (i in v ? shown(v[i], d + 1) : "-") + ","; return s + "]"; } if (v && typeof v === "object") return "{" + Object.keys(v).slice(0, 9).map(k => k + ":" + shown(v[k], d + 1)).join() + "}"; return Object.is(v, -0) ? "-0" : String(v); };
globalThis.names = () => new Error("e").stack.split("\n").filter(l => /\b(cb|run|again)\b/.test(l)).slice(0, 4).map(l => /\b(cb|run|again)\b/.exec(l)[0]).join("<");
let number = 0, budget = 0, waits = false, yields = false;
globalThis.short = v => typeof v === "string" ? v.slice(0, 9) : typeof v === "object" || typeof v === "function" ? typeof v : v;
const name = () => "v" + number++;
const value = (d, names) => one([() => one(names), () => one(names), () => String(below(9)), () => `"${one(["", "a", "bc"])}"`, () => d ? `(short(${value(d - 1, names)}) ${one(["+", "+", "-", "<"])} short(${value(d - 1, names)}))` : "k", () => `(k ${one(["+", "*", "-"])} ${below(5)})`, () => d ? `(${value(d - 1, names)} ${one(["===", "??", "&&", "||"])} ${value(d - 1, names)})` : "k", () => d ? `[${value(d - 1, names)}, ${value(d - 1, names)}]` : "[]", () => d ? `{ p: ${value(d - 1, names)} }` : "null", () => d ? loop(d - 1, names) : one(names), () => d ? loop(d - 1, names) : "k", () => "keep(" + one(names) + ")", () => `${one(names)}?.p`])();
const list = (d, names) => one(["l", "l", "l", "l", "l", "m", "m", "holes", "[1, 2]", "[]", "own", "other", `[${value(0, names)}, ${value(0, names)}, k]`, d ? `${loop(d - 1, names)}` : "l"]);
const inside = (d, names, l) => one([() => `if (${one(names)} === ${below(4)}) throw new RangeError("r" + short(${one(names)}));`, () => `if (${l}.length < 7) ${l}.push?.(${value(0, names)});`, () => `if (${one(names)} === ${below(3)}) ${l}.length = ${below(3)};`, () => `delete ${l}[${below(4)}];`, () => `${l}[${below(4)}] = ${value(0, names)};`, () => `seen.push(names());`, () => `if (depth < 2) { depth++; try { seen.push(again(k)); } finally { depth--; } }`, () => `bump();`, () => `if (${one(names)} == null) null.p;`, () => `if (typeof Bun === "object" && Bun.gc && k === 1) Bun.gc(true);`, () => `for (let i = 0; i < 2; i++) { if (i === ${below(3)}) continue; seen.push(${value(0, names)}); }`, () => `try { ${one(names)}.p.q; } catch (e) { seen.push(e.name); }`])();
const loop = (d, names) => {
  const l = list(d, names), reduces = next() < 0.4, a = name(), b = name(), c = name(), e = name(), all = reduces ? [a, b, c, e] : [a, b, c], takes = all.slice(0, below(all.length + 1)), here = [...names, ...takes, ...takes, ...takes];
  const isWhole = next() < 0.55, local = name(), steps = isWhole ? Array.from({ length: below(3) }, () => inside(d, here, one(["l", "m", "l"]))).join(" ") : "", answer = value(d, here);
  const body = isWhole ? `{ ${next() < 0.4 ? `${one(["let", "var", "const"])} ${local} = ${value(0, here)}; seen.push(${local});` : ""} ${next() < 0.15 && takes.length ? `${takes[0]} = ${value(0, here)};` : ""} ${steps} ${next() < 0.1 ? "" : `return ${answer};`} }` : `(${answer})`;
  const f = next() < 0.3 ? `function ${one(["", "cb"])}(${takes.join()}) ${isWhole ? body : `{ return ${body}; }`}` : `(${takes.join()}) => ${body}`;
  return `${l}${next() < 0.05 ? "?." : "."}${reduces ? "reduce" : "map"}(${f}${reduces && next() < 0.93 ? `, ${one(["0", '""', "[]", "{}", "k", one(names)])}` : ""})`;
};
const step = names => one([() => `r = ${loop(2, names)};`, () => `r = ${loop(1, names)}; seen.push(r);`, () => `x = ${loop(1, names)};`, () => `seen.push(${loop(2, names)});`, () => `try { r = ${loop(1, names)}; } catch (e) { seen.push(e.name, e.message.startsWith("r") ? e.message : ""); }`, () => `try { ${loop(1, names)}; } finally { seen.push(x); }`, () => `for (const o of [l, m]) { if (o.length > 9) break; seen.push(o.length, ${loop(1, names)}); }`, () => waits ? `x = await ${loop(1, names)};` : yields ? `x = yield ${loop(1, names)};` : `x = ${value(1, names)};`, () => waits ? "await null;" : yields ? "yield x;" : "bump();"])();
const settle = async v => { try { return await v; } catch (e) { return e; } };
const text = v => v instanceof Error ? v.name + (v.message.startsWith("r") ? v.message : "") : shown(v);
class Other extends Array { }
const main = async () => {
  for (let program = first; program < first + count; program++) {
    state = program * 7919 + 13; hash = program; number = 0; nodes = 0;
    const kind = one(["plain", "plain", "plain", "async", "async", "generator", "constructor", "method", "arrow"]); waits = kind === "async"; yields = kind === "generator";
    const names = ["k", "x", "x", "r", "n"], body = `let x = k, r = 0, n = 0; const bump = () => { n++; }; ${Array.from({ length: 1 + below(4) }, () => step(names)).join("\n")}\n`, end = kind === "constructor" ? "this.a = [x, r, n];" : "return [x, r, n];", args = "k, l, m, holes, own, other, seen";
    const whole = { plain: `return function run(${args}) { ${body}${end} }`, async: `return async function run(${args}) { ${body}${end} }`, generator: `const f = function* run(${args}) { ${body}${end} }; return (...a) => { const all = []; for (const v of f(...a)) all.push(v); return all; }`, constructor: `class run { constructor(${args}) { ${body}${end} } } return (...a) => new run(...a)`, method: `return ({ run(${args}) { ${body}${end} } }).run`, arrow: `const run = (${args}) => { ${body}${end} }; return run` }[kind];
    let depth = 0;
    const again = k => depthOf.d > 2 || --budget < 0 ? "deep" : call(k, true), depthOf = { d: 0 }, keep = v => v;
    let f; const kept = [];
    const call = (k, isInner) => { if (!isInner) budget = 5; depthOf.d++; try { const all = [], seen = { push(...v) { if (all.length < 80) all.push(...v.map(o => shown(o, 2))); } }, l = [1, 2, 3], m = ["a", 0, null, { p: 1 }], v = f(k, l, m, [1, , 3], { length: 2, map: g => ["own", g(4, 0)], reduce: (g, s) => ["own", g(s, 5)] }, Other.from([2, 3]), seen); if (v instanceof Promise) { if (!isInner) kept.push(v.then(a => text(a) + text(all) + text(l) + text(m), e => text(e) + text(all) + text(l))); else v.catch(() => { }); return "promise"; } return isInner ? "again" : [v, all, l, m]; } catch (e) { return isInner ? e.name : e; } finally { depthOf.d--; } };
    const source = `${next() < 0.875 ? '"use strict"; ' : ""}let depth = 0; ${whole};`;
    if (globalThis.process?.env?.SHOW) console.log(source);
    try { f = new Function("again", "keep", source)(again, keep); } catch (e) { console.log(program, "does not compile: " + e.message); continue; }
    for (let i = 0; i < 20; i++) { note(text(call(i % 4))); if (i % 7 === 6) await null; }
    for (const v of await Promise.all(kept.splice(0))) note(v);
    if (typeof withMemory === "function") { for (let i = 0; i < 5; i++) withMemory(500 + i * 700 + program % 700, () => { call(i % 4); return 0; }); await Promise.all(kept.splice(0)); }
    for (let i = 0; i < 60; i++) await null;
    nodes = 0;
    for (let i = 0; i < 6; i++) note(text(call(i % 4)));
    for (const v of await Promise.all(kept.splice(0))) note(v);
    console.log(program, hash);
  }
};
main().catch(e => console.log("WRONG", e?.stack ?? e));
