/** Calls where 0098 was taken out and the rest was joined by hand: `script.js <first> <count>`. One line for each program: a number computed from all answers.
 *  Places that stay call functions of all kinds in turn: small and large ones, those that keep variables, those that only look (their answers are remembered) while what they look at changes, functions of the engine with an answer of their own, texts, bound ones,
 *  proxies, classes, generators, functions of another realm and of `mock`. The function is replaced between two calls, by its own argument or by a getter, with too few and too many arguments, at the end of the stack, with collections.
 *  Each call is made a second time by `Reflect.apply`, which has no short way, on a world that is set back; `wrong` in the last line has to be 0. `SHOW=1` prints the answers. */
import vm from "node:vm"; import { mock } from "node:test";
const [first = 0, count = 100] = process.argv.slice(2).map(Number), SHOW = process.env.SHOW, realm = vm.createContext({});
let state = 0; const next = () => { state = (state + 0x6d2b79f5) | 0; let t = Math.imul(state ^ (state >>> 15), 1 | state); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const below = n => Math.floor(next() * n), one = l => l[below(l.length)], maybe = p => next() < p, wrong = [], tally = { calls: 0, thrown: 0, looks: 0, collections: 0 };
let hash = 0, world = {}, log = [], keep = [];
const text = (v, d = 0) => { if (v === undefined || v === null || typeof v === "boolean") return String(v); if (typeof v === "string") return "'" + v; if (typeof v === "number") return Object.is(v, -0) ? "-0" : String(v); if (typeof v === "function") return "f"; if (typeof v === "symbol") return "s"; if (typeof v === "bigint") return v + "n"; if (d > 2) return "..."; if (Array.isArray(v)) return "[" + v.map(x => text(x, d + 1)) + "]"; if (typeof v.next === "function") return "g" + text(v.next(), d + 1); if (typeof v.then === "function") return "p"; return "{" + Object.keys(v).map(k => k + ":" + text(v[k], d + 1)) + "}"; };
const names = "abcdefgh".split(""), LONG = Array.from({ length: 70 }, (_, i) => "v" + i);
const source = () => { const n = below(7), args = names.slice(0, n), locals = one([0, 0, 2, 9, 30, 70]), held = maybe(0.3); return `return function f(${args}) { ${maybe(0.5) ? '"use strict"; ' : ""}let ${["s = 1", ...LONG.slice(0, locals).map((v, i) => `${v} = ${i}`)].join()}; ${held ? "const hold = () => s; " : ""}${n && maybe(0.4) ? `if (typeof a === "function") a = "called " + a.length; ` : ""}${n > 1 && maybe(0.3) ? "world().x = b; " : ""}${n && maybe(0.15) ? "if (a === 3) throw new RangeError('three'); " : ""}log(typeof this === "object" && this !== null ? "o" : typeof this); ${locals ? `s = v0 + v${locals - 1}; ` : ""}return [${[...args, "s", ...(held ? ["hold()"] : []), ...(maybe(0.3) ? ["arguments.length"] : [])]}]; }`; };
const made = () => new Function("log", "world", source());
const looking = () => { tally.looks++; const body = one(["return W.x === a", "return typeof W.x === 'number' && W.x > 3", "return a && W.y ? W.x : b", "return W.o.k + (a | 0)", "let i = 0, s = 0; while (i < 9) { s += i * (W.x | 0); i++ } return s", "return a === undefined ? W.list.length : W.list[a]", "return W.o === a || W.o.k === b", "if (W.y) return W.o; return a", "return W.name + a", "for (let i = 0; i < 4; i++) if (W.list[i] === a) return i; return -1"]);
  return new Function(`return W => { return function look(a, b) { ${body} } }`)(); };
const ofEngine = [() => Array.isArray, () => Object.getPrototypeOf, () => Array.prototype.push, () => Object.prototype.hasOwnProperty, () => Function.prototype.call, () => String.prototype.indexOf, () => String.prototype.includes, () => String.prototype.startsWith, () => String.prototype.endsWith, () => String.prototype.charCodeAt, () => String.prototype.charAt, () => String.prototype.at, () => String.prototype.slice, () => Math.max, () => String, () => parseInt, () => Array.prototype.slice, () => String.prototype.lastIndexOf, () => vm.runInContext("Array.isArray", realm), () => vm.runInContext("Array.prototype.push", realm), () => vm.runInContext("String.prototype.slice", realm), () => Boolean];
const others = [() => class { constructor() { this.a = 1; } }, () => function* (a) { yield a; }, () => async a => a, () => (a, b) => [a, b], () => new Proxy(function (a) { return [a, "in proxy"]; }, {}), () => new Proxy(() => 0, { apply: (f, t, l) => "trap " + l.length }), () => Function.prototype.bind.call(function (a, b) { return [this?.k, a, b]; }, { k: "bound" }, 1), () => vm.runInContext("(function (a, b) { return [a, b, typeof this]; })", realm), () => null, () => 5, () => undefined, () => mock.fn((a, b) => [b, a]), () => function self(n) { return typeof n === "number" && n > 0 && n < 40 ? self(n - 1) + 1 : 0; }];
const FORMS = ["f()", "f(a)", "f(a, b)", "f(a, b, c)", "f(a, b, c, a, b, c, a, b)", "o.m()", "o.m(a)", "o.m(a, b)", "o.m(a, b, c, a)", "o[k](a, b)", "f?.(a)", "o.m?.(a, b)", "f.call(o, a, b)", "f.apply(o, [a, b])", "f(...[a, b])", "o.m.call(a, b)", "o.m.call(b, a, c)", "(0, o.m)(a)"];
const given = { "f()": [0, 0], "f(a)": [0, 1], "f(a, b)": [0, 2], "f(a, b, c)": [0, 3], "f(a, b, c, a, b, c, a, b)": [0, 8], "o.m()": [1, 0], "o.m(a)": [1, 1], "o.m(a, b)": [1, 2], "o.m(a, b, c, a)": [1, 4], "o[k](a, b)": [1, 2], "f?.(a)": [0, 1], "o.m?.(a, b)": [1, 2], "f.call(o, a, b)": [1, 2], "f.apply(o, [a, b])": [1, 2], "f(...[a, b])": [0, 2], "o.m.call(a, b)": [2, 1], "o.m.call(b, a, c)": [3, 2], "(0, o.m)(a)": [0, 1] };
const RECEIVERS = [() => ({ k: 1 }), () => [1, 2, 3], () => "a text of some words", () => "ünï — wide ☃", () => "", () => 7, () => Object.freeze([1]), () => ({ length: 2 })], VALUES = [() => 0, () => 1, () => 3, () => -1, () => 2 ** 31 - 1, () => -(2 ** 31), () => 1.5, () => NaN, () => "e", () => "text", () => "", () => "☃", () => undefined, () => null, () => true, () => ({ q: 1 }), () => [4], () => () => 1, () => Symbol("s"), () => "k", () => 5n];
const worlds = () => ({ x: one([1, 2, 3, 4, 5]), y: maybe(0.5), o: { k: below(5) }, list: [3, 1, "e"], name: "n" });
const note = v => { const s = text(v); if (SHOW) console.log("  " + s); for (let i = 0; i < s.length; i++) hash = (Math.imul(hash, 31) + s.charCodeAt(i)) | 0; };
const attempt = f => { log = []; let r; try { r = text(f()); } catch (e) { tally.thrown++; r = "threw " + e?.name; } return r + "/" + log + "/" + text(world); };
const program = number => {
  state = number * 7919 + 3; hash = 0; world = worlds(); keep = [];
  const shared = world, pool = [];
  for (let i = 4 + below(4); i > 0; i--) pool.push(made()(x => log.push(x), () => shared)); for (let i = 3 + below(3); i > 0; i--) pool.push(looking()(shared)); for (let i = 4; i > 0; i--) pool.push(one(ofEngine)()); for (let i = 2; i > 0; i--) pool.push(one(others)());
  const sites = Array.from({ length: 6 }, () => { const form = one(FORMS); return { form, run: new Function(`const k = "m"; return function (f, o, a, b, c) { ${maybe(0.5) ? `return ${form};` : `const r = ${form}; return r;`} }`)() }; });
  for (let round = 0; round < 260; round++) {
    const site = one(sites), f = one(pool), [how, many] = given[site.form], make = [one(VALUES), one(VALUES), one(VALUES)], born = one(RECEIVERS), receiver = born(), before = structuredClone(shared), turns = maybe(0.2) ? 12 : 1;
    const back = () => { shared.x = before.x; shared.y = before.y; shared.o.k = before.o.k; shared.list.length = 0; shared.list.push(...before.list); shared.name = before.name; };
    for (let turn = 0; turn < turns; turn++) {
      const args = make.map(f => f()), mine = make.map((f, i) => (typeof args[i] === 'function' || typeof args[i] === 'symbol' ? args[i] : f())), list = [0, 1, 2, 0, 1, 2, 0, 1].slice(0, many).map(i => mine[i]), o1 = Object(born()), o2 = Object(born()), isText = typeof receiver === "string";
      const through = isText && how === 1 && !/k\]|call|apply|\?\./.test(site.form);
      const holder = o1; if (!Object.isFrozen(holder)) Object.defineProperty(holder, "m", { value: f, configurable: true, writable: true }); else if (how || site.form.includes("o.")) { continue; }
      if (!Object.isFrozen(o2)) Object.defineProperty(o2, "m", { value: f, configurable: true, writable: true });
      let got, right;
      if (through && typeof f === "function") { Object.defineProperty(String.prototype, "m", { value: f, configurable: true }); got = attempt(() => site.run(f, receiver, ...args)); delete String.prototype.m; back(); right = attempt(() => Reflect.apply(f, receiver, list)); }
      else { got = attempt(() => site.run(f, holder, ...args)); back(); right = attempt(() => Reflect.apply(f, how === 0 ? undefined : how === 1 ? o2 : how === 2 ? mine[0] : mine[1], how === 2 ? [mine[1]] : how === 3 ? [mine[0], mine[2]] : list)); }
      back(); tally.calls++;
      const isOther = f === null || f === undefined || typeof f !== "function";
      if (!isOther && got !== right) { wrong.push(number); if (wrong.length < 12) console.log(`WRONG ${number} ${round} ${turn}: ${site.form} of ${String(f).slice(0, 110).replace(/\s+/g, " ")} on ${text(receiver)} with ${text(list)}: ${got} for ${right}`); }
      note(got);
    }
    if (maybe(0.3)) { shared.x = one([1, 2, 3, "e", 9]); shared.o.k = below(6); shared.y = maybe(0.5); if (maybe(0.3)) shared.list[below(3)] = below(4); }
    if (maybe(0.15)) pool[below(pool.length)] = one([() => made()(x => log.push(x), () => shared), () => looking()(shared), one(ofEngine), one(others)])();
    if (maybe(0.03)) { tally.collections++; globalThis.Bun?.gc(true); }
  }
  return `${number} ${hash >>> 0}`;
};
/** A function that replaces itself, dies while it runs, or is replaced by a getter or by its own argument between the question and the call. */
const fixed = () => {
  const out = [], o = { n: 0, get m() { this.n++; return this.n % 3 ? a => "get " + a : (a, b, c, d) => [a, b, c, d].join(); } }, call = x => x.m(x.n);
  for (let i = 0; i < 60; i++) out.push(call(o));
  let g = function (a) { g = a > 1 ? null : g; return "g" + a; }; const callG = v => g(v); for (let i = 0; i < 3; i++) try { out.push(callG(i)); } catch (e) { out.push(e.name); }
  const q = { f: a => "old " + a }, ask = () => q.f((q.f = a => "new " + a, 5)); for (let i = 0; i < 40; i++) { q.f = a => "old " + a; out.push(ask(), q.f(1)); }
  const r = { f() { delete r.f; globalThis.Bun?.gc(true); return [typeof r.f, typeof this]; } }, callR = () => r.f(); for (let i = 0; i < 6; i++) { r.f ??= new Function("r", "return function () { delete r.f; globalThis.Bun?.gc(true); return [typeof r.f, typeof this]; }")(r); out.push(callR().join()); }
  const box = { m: () => 1 }, m = mock.method(box, "m", () => 2), callB = () => box.m(); for (let i = 0; i < 30; i++) out.push(callB()); m.mock.restore(); for (let i = 0; i < 30; i++) out.push(callB()); out.push(m.mock.callCount());
  const push = Array.prototype.push, list = [], add = v => list.push(v); for (let i = 0; i < 30; i++) add(i); Array.prototype.push = function (v) { return push.call(this, "own " + v); }; add(1); Array.prototype.push = push; add(2); out.push(list.slice(-3).join());
  const at = String.prototype.at, letter = i => "abc".at(i); for (let i = 0; i < 30; i++) letter(i % 3); String.prototype.at = () => "mine"; out.push(letter(1)); String.prototype.at = at; out.push(letter(1));
  let depth = 0; const deep = a => { if (++depth > 200000) throw new RangeError("no end"); return deep(a) + "abc".slice(a); }; try { deep(1); } catch (e) { out.push(e.name, depth > 500); } const deeper = l => { depth++; l.push(1); if (l.length > 200000) throw new RangeError("no end"); return [Array.isArray(l) && deeper(l)]; }; try { deeper([]); } catch (e) { out.push(e.name); }
  return out.join(";");
};
console.log("fixed " + fixed()); for (let number = first; number < first + count; number++) { let line; try { line = program(number); } catch (e) { line = `${number} escaped ${e?.stack}`; } console.log(line); if (process.memoryUsage().rss > 700e6) { console.log("stopped by itself, too much memory"); break; } }
console.log("the last line " + JSON.stringify({ wrong: wrong.length, ...tally }));
