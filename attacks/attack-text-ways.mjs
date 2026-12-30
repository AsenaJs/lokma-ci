/** Rings that go through the text of a function: `attack-text-ways.mjs [each]`. For whoever takes texts off the collector's list (trial 53, `leaves`): what can hang on a text after its birth? 50 of each, after six full collections, how many are still alive. Everything has to go. */
import vm from "node:vm";
const each = +(process.argv[2] ?? 50), full = () => globalThis.Bun ? Bun.gc(true) : globalThis.gc(), tick = () => new Promise(done => setTimeout(done, 1));
const forms = {
  "vm.Script, its importer holds its function": i => { const o = { i }; const s = new vm.Script(`(() => ${i})`, { importModuleDynamically: () => o }); o.f = s.runInThisContext(); return o; },
  "the same, a function in a function": i => { const o = { i }; const s = new vm.Script(`(() => { return () => ${i}; })()`, { importModuleDynamically: () => o }); o.f = s.runInThisContext(); return o; },
  "vm.Script, no importer": i => { const o = { i }; o.f = new vm.Script(`((o) => () => o)`).runInThisContext()(o); return o; },
  "vm.compileFunction, its importer holds it": i => { const o = { i }; o.f = vm.compileFunction(`return ${i}`, [], { importModuleDynamically: () => o }); return o; },
  "vm.Script in a context of its own": i => { const o = { i }; const c = vm.createContext({ o }); o.f = new vm.Script(`(() => o)`, { importModuleDynamically: () => o }).runInContext(c); return o; },
  "vm.Script from cached data": i => { const o = { i }, text = `(() => ${i % 3})`, cachedData = new vm.Script(text).createCachedData(); o.f = new vm.Script(text, { cachedData, importModuleDynamically: () => o }).runInThisContext(); return o; },
  "direct eval": i => { const o = { i }; o.f = eval(`(() => o)`); return o; },
  "new Function with a tagged template": i => { const o = { i }; const tag = t => t; o.f = new Function("tag", "return () => tag`a${1}b`")(tag); o.f().raw.length; o.g = () => o; return o; },
  "a tagged template that holds its function": i => { const o = { i }; let strings; const f = new Function("tag", "return tag`x`"), seen = new WeakMap(); f(t => { strings = t; }); seen.set(strings, o); o.f = f; o.seen = seen; return o; },
  "a generator that sleeps": i => { const o = { i }; const g = function* () { yield o; yield () => o; }; o.g = g(); o.g.next(); o.f = o.g.next().value; return o; },
  "an async function that sleeps": i => { const o = { i }; const f = async () => { await new Promise(done => { o.done = done; }); return o; }; o.p = f(); return o; },
  "a class with a private method and a static block": i => { const o = { i }; o.C = class { static #a = () => o; static { this.f = () => this.#a(); } m() { return super.toString; } }; o.f = o.C.f; return o; },
  "the function of a call site": i => { const o = { i }, old = Error.prepareStackTrace; Error.prepareStackTrace = (_, sites) => sites; const f = new Function("o", "return () => { const e = {}; Error.captureStackTrace(e); return [e.stack, o]; }")(o); o.sites = f()[0]; o.f = f; Error.prepareStackTrace = old; return o; },
};
if (vm.SourceTextModule) forms["a module of node:vm that links itself"] = i => { const o = { i }; const m = new vm.SourceTextModule(`export default () => ${i}`, { importModuleDynamically: () => o, initializeImportMeta: meta => { meta.o = o; } }); o.m = m; return o; };
let bad = 0;
for (const [name, make] of Object.entries(forms)) {
  let refs = [], failure = "";
  try { (() => { for (let i = 0; i < each; i++) refs.push(new WeakRef(make(i))); })(); } catch (e) { failure = String(e).slice(0, 80); }
  for (let i = 0; i < 6; i++) { await tick(); full(); }
  const alive = refs.filter(r => r.deref()).length; bad += alive > 2;
  console.log(`${name.padEnd(52)} alive ${alive} of ${refs.length} ${failure}`);
}
console.log(`the last line: ${bad} forms stay`);
