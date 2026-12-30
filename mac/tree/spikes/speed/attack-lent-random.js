/** Random functions that look at captured variables while something else changes them, first writes into variables on every way, and conditions of several
 *  parts: `script.js <first> <count>`. One line for each program: a number computed from all that it saw. `SHOW=1` prints the programs and what they saw,
 *  `LEAKS=1` counts at the end what has not died (only for engines that count references), `CALLS=n` how often each function runs, `TURNS=n` puts its body into a loop of its own,
 *  `LEAVES=1` adds what machine code leaves to the interpreter: `import()`, writes to globals, `super` and constants. */
const [first, count] = process.argv.slice(2).map(Number), SHOW = process.env.SHOW, LEAKS = process.env.LEAKS, CALLS = +(process.env.CALLS ?? 6), TURNS = +(process.env.TURNS ?? 0), LEAVES = process.env.LEAVES;
let state = 0;
const next = () => { state = (state + 0x6d2b79f5) | 0; let t = Math.imul(state ^ (state >>> 15), 1 | state); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const below = n => Math.floor(next() * n), one = list => list[below(list.length)], maybe = p => next() < p, many = (n, f, between = "") => Array.from({ length: n }, f).join(between);
const NAMES = ["id", "x", "length", "next", "k", "y"], LENT = ["g0", "g1", "g2", "g3"], OWN = ["a", "b", "c", "d"], PARAMS = ["p", "q"];
let born = new WeakMap(); let births = 0, deaths = 0; const registry = new FinalizationRegistry(() => deaths++);

let shape = "", reach = 0, depth = 0, inLoop = 0, scope = 0, kind = "", names = [], tdz = [];
const lent = () => one(LENT), own = () => one(names), any = () => (maybe(0.55) ? lent() : own());
const KINDS = 22, flags = Object.getOwnPropertyDescriptor(RegExp.prototype, "flags").get, fits = s => (/[+*`]|h\d\(|ask|other/.test(s) ? `fit(${s})` : s);
const make = () => `mk(${below(KINDS)})`;
const small = () => one(["0", "1", "2", "-1", "2147483647", "-2147483648", "NaN", "-0", "0.5", "null", "undefined", "true", "false", "''", "'k'", "'x'", "'id'", "3n", "'length'", "'1'"]);
function condition(level) {
  const c = () => condition(level + 1);
  if (level > 2 || maybe(0.3)) return one([() => any(), () => `!${any()}`, () => `!!${any()}`, () => `${any()} == null`, () => `${any()} != null`, () => `${any()} === undefined`, () => `typeof ${maybe(0.2) ? "nowhere" : any()} ${one(["===", "!==", "==", "!="])} "${one(["object", "function", "undefined", "string", "number", "bigint"])}"`, () => `${any()} ${one(["<", ">", "<=", ">=", "==", "!=", "===", "!=="])} ${maybe(0.5) ? small() : any()}`, () => `${any()} in ${any()}`, () => `"${one(NAMES)}" in ${any()}`, () => `${any()} instanceof ${maybe(0.5) ? any() : "K"}`, () => expression(level + 1), () => one(["!0", "!1", "!!0", "!null", "!undefined", "!''", "!NaN"])])();
  return one([() => `(${c()} && ${c()})`, () => `(${c()} || ${c()})`, () => `(${c()} || ${c()})`, () => `!(${c()})`, () => `(${c()} ?? ${c()})`, () => `(${c()} ? ${c()} : ${c()})`, () => `(${c()}, ${c()})`])();
}
function expression(level = 0) {
  const e = () => expression(level + 1); if (LEAVES && maybe(0.16)) return one([() => `import("node:path")`, () => `import("_" + typeof ${any()})`, () => `(fixed = ${any()})`, () => `(GV = ${fits(e())})`, () => `(GV ??= ${any()})`, () => `([GV] = [${any()}])`, () => (shape === "constructor" ? `(super.x = ${any()})` : `(GV = ${any()})`), () => `${any()} ? (${own()} = ${any()}, 1) : import("node:path")`, () => `(${condition(level + 1)} ? (${own()} = ${any()}, ${own()}) : (GV = ${any()}))`])();
  if (level > 2 || maybe(0.2)) return one([any, any, any, lent, small, make, () => `see(${any()})`]) ();
  return one([
    () => `${any()}.${one(NAMES)}`, () => `${any()}.${one(NAMES)}`, () => `${any()}.length`, () => `${any()}?.${one(NAMES)}`, () => `${any()}.next?.${one(NAMES)}`, () => `${any()}[${any()}]`, () => `${any()}[${any()}]`, () => `${any()}[${e()}]`, () => `${any()}[${small()}]`,
    () => `(${any()} ${one(["+", "-", "*", "<", ">", "<=", ">=", "==", "!=", "===", "!==", "&", "|", "%", "%", "/", ">>>"])} ${e()})`, () => `(${e()} ${one(["+", "-", "==", "===", "<", ">="])} ${any()})`,
    () => `(${any()} in ${any()})`, () => `(${any()} instanceof ${one([any(), "K", "Object"])})`, () => `(${condition(level + 1)})`, () => `(${condition(level + 1)} ? ${e()} : ${e()})`,
    () => `(${any()} = ${fits(e())})`, () => `(${any()} = ${fits(e())})`, () => { const v = any(); return maybe(0.4) ? `(${v} += ${one([small(), "'t'", "1"])})` : `(${v} ${one(["-=", "||=", "&&=", "??=", "|="])} ${fits(e())})`; }, () => `(${any()}${one(["++", "--"])})`, () => `(${one(["++", "--"])}${any()})`, () => `(${any()}.${one(NAMES)} ${one(["=", "??="])} ${fits(e())})`, () => `(${any()}.x += ${small()})`, () => `(${any()}[${e()}] = ${fits(e())})`,
    () => `wipe(${below(5)})`, () => (reach ? `h${below(reach)}(${any()}, ${e()})` : e()), () => `see(${any()}, ${e()}, ${any()})`, () => `${any()}.run(${e()})`, () => `${any()}?.run?.(${any()})`, () => `[${any()}, ${e()}, ${any()}]`, () => `({ x: ${any()}, y: ${e()}, id: ${any()} })`, () => `({ ...${any()}, [${any()}]: ${e()} })`, () => `[...(it(${any()}))].length`,
    () => `tag\`${"$"}{${any()}}-${"$"}{${e()}}\``, () => `\`${"$"}{${any()}}${"$"}{${e()}}\``, () => `typeof ${any()}`, () => `(-${any()})`, () => `(~${any()})`, () => `(delete ${any()}.${one(NAMES)})`, () => `(delete ${any()}?.[${any()}])`, () => `(void ${e()}, ${any()})`, () => `(() => ${any()})()`, () => `((m, n = ${any()}) => (${any()} = m, n))(${e()})`, () => `new K(${any()}, ${e()})`, () => `Math.max(${any()}, ${e()})`, () => `Object.is(${any()}, ${e()})`,
    () => (kind === "function*" ? `(yield ${e()})` : kind === "async function" ? `(await ${e()})` : e()), () => (kind ? `[${any()}, ${kind === "function*" ? "yield" : "await"} ${e()}, ${any()}]` : e()), () => (kind ? `(${any()} === ${kind === "function*" ? "(yield 1, " : "(await 1, "}${any()}))` : e()),
  ])();
}
function block(size = 1 + below(3)) {
  const saved = names; names = [...names];
  const text = `{ ${many(size, statement, " ")} }`; names = saved; return text;
}
function statement() {
  if (++depth > 5) { depth--; return `see(${expression(2)});`; } if (LEAVES && maybe(0.12)) { depth--; const n = `v${++scope}`; const s = one([() => `var ${n}; see(${any()} ? (${n} = ${any()}, 1) : import("node:path")); ${n} = ${any()}; see(${n});`, () => `var ${n}; ${any()} ? (${n} = mk(1)) : (GV = mk(0)); ${n} = ${any()};`, () => `var ${n}; for (let i${n} = 0; i${n} < 3; i${n}++) { i${n} & 1 ? (${n} = mk(0), 1) : import("node:path"); ${n} = ${any()}; }`, () => `for (const x${n} of it(${any()})) { if (${any()}) return x${n}; ${own()} = x${n}; }`])(); names.push(n); return s; }
  const e = () => expression(), n = `v${++scope}`, loop = f => { inLoop++; const s = f(); inLoop--; return s; };
  const declare = (how, value) => { const s = `${how} ${n}${value === undefined ? "" : " = " + fits(value)};`; names.push(n); return s; };
  const text = one([
    () => declare("let", e()), () => declare("let", e()), () => declare("let"), () => declare("var", e()), () => declare(maybe(0.5) ? "var" : "let", `${any()}.${one(NAMES)}`), () => { const s = `see((() => { try { return ${n}; } catch (e) { return e; } })()); let ${n} = ${e()};`; names.push(n); return s; }, () => { const s = `let ${n} = ${fits(e())}; keep(() => ${n}, m => { ${n} = m; });`; names.push(n); return s; },
    () => { names.push(n, n + "_"); return `let { ${one(NAMES)}: ${n} = ${expression(1)}, ...${n}_ } = ${any()} ?? {};`; }, () => { names.push(n, n + "_"); return `let [${n} = ${expression(1)}, ${n}_] = it(${any()});`; }, () => `[${any()}, ${any()}] = [${any()}, ${any()}];`, () => `({ ${one(NAMES)}: ${any()}, ${one(NAMES)}: ${any()}.${one(NAMES)} } = ${any()} ?? {});`,
    () => `${any()} = ${fits(e())};`, () => `${any()} = ${fits(e())};`, () => `${any()} = ${any()};`, () => `${own()} += ${one([small(), "'t'", "1", `${any()}.id`])};`, () => `${own()}${one(["++", "--"])};`, () => { const s = `let ${n}; try { ${n} = ${fits(e())}; ${statement().replace(/^(let|const|var) .*$/, "see(1);")} ${one(["throw " + any() + ";", "wipe(4).x.y;", ""])} } catch (z) { ${n} = ${any()}; } see(${n}); ${n} = ${any()};`; names.push(n); return s; }, () => `see(${lent()}.marks, ${lent()}.length);`, () => `${lent()} = mk(20);`, () => `${own()} = ${own()} ${one(["||", "&&", "??"])} ${fits(e())};`, () => `see(${e()});`, () => `see(${e()});`, () => `see(${e()});`, () => `wipe(${below(5)});`, () => `${own()} = other(); see(${own()});`,
    () => `if (${condition(0)}) ${block()}${maybe(0.5) ? ` else ${block()}` : ""}`, () => `if (${condition(0)}) ${block()}`, () => `if (${condition(0)}) ${statement().replace(/^(let|const|var) .*$/, "see(1);")}`,
    () => loop(() => `for (let i${n} = 0; i${n} < ${2 + below(4)}; i${n}++) ${block(2 + below(3))}`), () => loop(() => `for (let i${n} = 0; i${n} < ${2 + below(4)} && ${condition(1)}; i${n}++) ${block()}`), () => loop(() => `{ let i${n} = 0; do ${block()} while (++i${n} < ${2 + below(3)} && (${condition(0)})); }`), () => loop(() => `{ let i${n} = ${2 + below(3)}; while (i${n}-- > 0 && (${condition(1)} || i${n} & 1)) ${block()}`) + " }",
    () => loop(() => `for (const e${n} of it(${any()})) { names: { see(e${n}); ${any()} = e${n}; ${statement().replace(/^(let|const|var) .*$/, "see(1);")} } }`), () => loop(() => `for (const [k${n}, w${n}] of new Map([[1, ${any()}], [${any()}, 2], [mk(0), mk(1)]])) { see(k${n}, w${n}); ${any()} = w${n}; ${maybe(0.4) ? one(["break;", "continue;"]) : ""} }`), () => loop(() => `for (const k${n} in ${any()}) { see(k${n}); ${own()} = ${any()}[k${n}]; }`),
    () => `try ${block()} catch (e${n}) { see(e${n}); ${maybe(0.5) ? own() + " = " + fits(e()) + ";" : ""} }`, () => `try ${block()} catch { ${own()} = ${fits(e())}; } finally ${block()}`, () => `try ${block()} finally { ${own()} = ${fits(e())}; ${maybe(0.2) ? `if (${any()}) return ${any()};` : ""} }`, () => `out${n}: { ${statement()} if (${condition(1)}) break out${n}; ${statement()} }`, () => `out${n}: try { ${statement()} if (${condition(1)}) break out${n}; ${statement()} } finally { see(${any()}); }`,
    () => { const saved = names; names = [...names]; const s = `switch (${one([any(), e()])}) { ${many(1 + below(3), () => `case ${one([small(), any()])}: ${statement()}${maybe(0.5) ? " break;" : ""}`, " ")} default: ${statement()} }`; names = saved; return s; },
    () => (inLoop ? `if (${condition(1)}) ${one(["break", "continue"])};` : `see(${any()});`), () => (inLoop ? one(["break;", "continue;"]) : `see(${any()});`), () => (maybe(0.3) ? `return ${e()};` : `see(${any()});`), () => (maybe(0.3) ? `throw ${any()};` : `see(${any()});`), () => (maybe(0.5) ? `if (${condition(1)}) throw ${any()};` : `if (${condition(1)}) return ${any()};`),
    () => `${own()} = () => ${any()};`, () => `keep(() => ${any()}, m => { ${any()} = m; });`, () => `see(ask());`, () => `give(${any()});`,
  ])();
  depth--; return text;
}

const join = Array.prototype.join;
Object.defineProperty(Array.prototype, "join", { value: function (...between) { if (this.length > 1e5) throw new RangeError("too long"); return join.apply(this, between); }, writable: true, configurable: true });
let seen = [], ids = 0, budget = 0;
const text = (v, level = 0) => {
  switch (typeof v) { case "function": return "f" + (born.get(v) ?? ""); case "symbol": return "s"; case "bigint": return v + "n"; case "string": return JSON.stringify(v.length > 50 ? v.slice(0, 50) + v.length : v); case "object": break; default: return Object.is(v, -0) ? "-0" : String(v); }
  if (v === null) return "null"; if (v instanceof Error) return v.name; if (born.has(v)) return "o" + born.get(v); if (level > 1) return "..";
  if (Array.isArray(v)) return "[" + v.slice(0, 6).map(x => text(x, level + 1)) + (v.length > 6 ? v.length : "") + "]"; let keys; try { keys = Object.keys(v).slice(0, 6); } catch { return "?"; } return "{" + keys.map(k => { const d = Object.getOwnPropertyDescriptor(v, k); return k + ":" + (d && "value" in d ? text(d.value, level + 1) : "g"); }) + "}";
};
const see = (...values) => { if (--budget < 0) throw new RangeError("enough"); if (seen.length < 3000) seen.push(values.map(v => text(v)).join()); return values[values.length - 1]; };
class K { constructor(x, y) { this.x = x; this.y = y; } get id() { return this.x; } }
const churn = () => { const l = []; for (let i = 0; i < 12; i++) l.push({ id: -7, x: i, next: null }, [i, i], "churn" + i); return l.length; };
const it = v => (Array.isArray(v) ? v.slice(0, 5) : typeof v === "string" ? v.slice(0, 4) : v instanceof K ? new Set([v.x, v.y, 1]) : [v, 1]);
const fit = v => (typeof v === "string" && v.length > 300 ? v.slice(0, 300) : typeof v === "bigint" && (v > 1n << 300n || v < -(1n << 300n)) ? 5n : v);
const tag = (parts, ...values) => values[0];

globalThis.GV = 0; globalThis.process?.on?.("unhandledRejection", () => {});
for (let program = first; program < first + count; program++) {
  state = program * 7919 + 31; for (let i = 0; i < 5; i++) next(); depth = 0; inLoop = 0; scope = 0; ids = 0; seen = []; born = new WeakMap();
  const hooks = many(3, (_, i) => { names = PARAMS; kind = ""; reach = i; return `const h${i} = (p, q) => ${expression(1).replace(/^\{/, "({")}; `; });
  kind = one(["", "", "", "", "function*", "async function"]); shape = kind ? "" : one(["", "", "constructor", "patterns", "arrow", "method"]); names = [...PARAMS, ...OWN]; reach = 3;
  const strict = maybe(0.6), locals = one(["let a, b, c, d;", "var a = 1, b, c = p, d;", "let a = p.next, b = a, c, d = 'd';", "var a, b, c, d;"]), lots = maybe(0.08) ? many(70, (_, i) => `var z${i} = ${i % 3 ? "p" : i}; `) : "", deep = maybe(0.06);
  const guarded = () => { const s = statement(); return /^(let|const|see\(\(\(\) => \{ try)/.test(s) || maybe(0.25) ? s : `try { ${s} } catch (z) { see(z); }`; };
  let body = many(5 + below(7), guarded, "\n    "); if (deep) body = `see([${many(24, () => any(), ", ")}, ${expression()}, ${expression()}].length);\n ${body}`;
  const wrapped = inside => { switch (shape) {
    case "constructor": return `const D = class extends K { made = ${any()}; constructor(p, q) { ${inside.replace(/\n    return ([^\n]*)$/, (_, e) => `\n    super(${any()}, ${any()}); const me = this; see(me.made); try { this.z = ${e} } catch (z) { see(z); } ${own()} = me; see(${own()} === this);`)} } }; const run = (p, q) => new D(p, q);`;
    case "patterns": return `const run = function ({ x: p = g0, ...r } = g1 ?? {}, [q = g2, w = g3] = [p, g0]) { ${inside} };`;
    case "arrow": return `const run = (p, q) => { ${inside} };`;
    case "method": return `const run = (p, q) => ({ id: g0, m(p, q) { ${inside} } }).m(p, q);`;
    default: return `const run = ${kind || "function"} (p, q) { ${inside} };`; } };
  if (TURNS) body = `for (let turn = 0; turn < ${TURNS}; turn++) { if (turn % 16 === 0) more();\n    ${body}\n }`;
  const source = `${strict ? '"use strict"; ' : ""}${maybe(0.5) ? "let g0, g1, g2, g3;" : "var g0, g1, g2, g3;"} const set = [m => { g0 = m; }, m => { g1 = m; }, m => { g2 = m; }, m => { g3 = m; }];
  const fixed = 0, get = () => [g0, g1, g2, g3]; ${hooks}
  ${wrapped(`${lots}${locals}\n    ${body}\n    return ${expression(1)};`)}
  return { run, set, get };`;
  if (SHOW) console.log(source);
  let made, box = null, kept = []; const track = (v, id = ++ids) => { born.set(v, id); if (LEAKS) { births++; registry.register(v, 0); } return v; };
  const wipe = k => { if (box) { if (k < 4) box.set[k](null); else box.set.forEach(s => s(undefined)); } return churn(); };
  const act = i => { switch (i % 7) { case 0: return wipe(4); case 1: return wipe(i & 3); case 2: return box?.set[i & 3](mk(0)); case 3: wipe(4); throw new Error("hook"); case 4: return wipe((i >> 1) & 3); case 5: return wipe((i >> 2) & 3); default: return see(ids); } };
  const mk = k => {
    const id = ids + 1, i = id * 5 + k; if (--budget < 0) throw new RangeError("enough");
    switch (k) {
      case 0: return track({ id, x: i, next: { id: -id, x: "n" + id }, k: "k" }); case 1: return track([id, "e" + id, { id }]); case 2: return track({ get x() { act(i); return "gx" + id; }, id, next: { x: 1 } });
      case 3: return track({ get length() { act(i); return id; }, get id() { act(i + 1); return id; }, x: 1 }); case 4: return track({ valueOf() { act(i); return id; }, toString() { act(i); return "x"; }, id }); case 5: return track({ [Symbol.toPrimitive](h) { act(i); return h === "number" ? id : "id"; }, id, k: 1 });
      case 6: return track(new Proxy({ id, x: "px", k: 1 }, { get(t, n, r) { if (typeof n === "string") act(i); return Reflect.get(t, n, r); }, has(t, n) { act(i); return n in t; }, getPrototypeOf() { act(i); return K.prototype; } })); case 7: { const f = track(function () { act(i); return this === undefined ? undefined : id; }); f.run = f; f.x = id; return f; }
      case 8: return track({ get [Symbol.hasInstance]() { act(i); return v => { act(i + 1); return id % 2 === 0; }; }, id }); case 9: { const o = track(class { static x = id; static get id() { act(i); return "cls"; } static get [Symbol.hasInstance]() { act(i); return undefined; } }); return o; } case 10: return "text" + id; case 11: return ("rope" + id + "abcdefghijklmnop").repeat(3) + "x" + id;
      case 12: return track(new K("kx" + id, mk(0))); case 13: return track({ get [Symbol.toPrimitive]() { act(i); return undefined; }, get toString() { act(i + 2); return () => "k"; }, k: "vk", valueOf: null, id }); case 14: return track(Object.create({ get x() { act(i); return this.id; }, get y() { act(i + 1); return this; }, run(v) { act(i); return v ?? this; } }, { id: { value: id, writable: true, configurable: true }, k: { value: id, writable: true } }));
      case 15: return track({ run(v) { act(i); see(this, v); return v; }, id, x: { x: { x: id } }, next: null }); case 16: return BigInt(id) << 70n; case 17: return Symbol("s" + id); case 18: return track(new Map([[id, "m" + id], ["k", mk(0)]])); case 20: return track(Object.defineProperties({}, { id: { value: id }, hasIndices: { get() { act(i); return false; } }, global: { get() { act(i + 1); return true; } }, sticky: { value: 1 }, marks: { get: flags }, length: { get: flags }, x: { get: flags } })); case 21: { const h = Object.create(null); for (const n of ["get", "has", "getPrototypeOf", "set", "deleteProperty"]) Object.defineProperty(h, n, { get() { act(i); return undefined; } }); return track(new Proxy({ id, x: "hx", k: { id } }, h)); }
      default: return track(Object.defineProperty({ id }, "x", { get: Function.prototype.call.bind(() => { act(i); return id; }), configurable: true })); } };
  const keep = (g, s) => { if (kept.length < 8) kept.push([g, s]); }, ask = () => (kept.length ? kept[kept.length - 1][0]() : 0), give = v => { if (kept.length) kept[0][1](v); }, other = () => box?.get()[0], more = () => { budget = 600; if (kept.length > 5) kept = []; };
  try { made = new Function("see", "mk", "wipe", "K", "it", "tag", "fit", "more", "keep", "ask", "give", "other", source); } catch (error) { console.log(program, "no program", SHOW ? error.message : ""); continue; }
  for (let call = 0; call < CALLS; call++) {
    budget = 600; if (call % 3 === 0) { try { box = null; box = made(see, mk, wipe, K, it, tag, fit, more, keep, ask, give, other); } catch (error) { see(error); break; } }
    budget = 600;
    try {
      const k = program + call * 5; for (let i = 0; i < 4; i++) box.set[i](mk((k + i * 3) % KINDS)); const values = [mk((k + 7) % 10), call & 1 ? mk((k + 2) % KINDS) : call];
      let result = box.run(...values.splice(0)); budget = 600;
      if (kind === "function*") { const all = []; let step = result.next(); for (let i = 0; i < 12 && !step.done; i++) { all.push(step.value); step = i === 9 ? result.throw(mk(0)) : i === 7 && call & 1 ? result.return(mk(0)) : result.next(i & 1 ? mk((i * 3) % KINDS) : i); } see(all, step.value); if (call === 4) result.return?.(); }
      else if (kind) { let ended = "waits"; await Promise.race([result.then(v => see(v), e => see(e)).catch(() => {}), new Promise(r => setTimeout(r, 1)).then(() => ended)]); } else see(result);
      see(...box.get());
    } catch (error) { budget = 9; try { see(error); } catch {} }
    if (kept.length > 5) kept = [];
  }
  box = made = null; kept = []; globalThis.GV = 0; 
  if (SHOW) console.log(seen.join("\n"));
  let hash = 0; for (const s of seen) for (let i = 0; i < s.length; i++) hash = (Math.imul(hash, 31) + s.charCodeAt(i)) | 0;
  console.log(program, seen.length, hash >>> 0); if (process.memoryUsage.rss() > 220e6) { console.log("too much memory", program); process.exit(3); }
}
if (LEAKS) { born = new WeakMap(); seen = []; for (let i = 0; i < 6; i++) { Bun.gc(true); await new Promise(r => setTimeout(r, 1)); } console.log("left", births - deaths, "of", births); }
process.exit(0);
