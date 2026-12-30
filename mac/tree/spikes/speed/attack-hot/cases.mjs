/** `index` is the program, `files` what stands beside it, both for the version that is saved. `broken` is saved for a moment before a version. */
const late = `if (!G.plugin) { G.plugin = true; Bun.plugin({ name: "late", setup(build) { build.onLoad({ filter: /late\\d?\\.js/ }, async ({ path }) => { const n = (G.asked = (G.asked ?? 0) + 1); await G.gate("late" + n).promise; return { contents: "export const asked = " + n + ", first = import.meta, meta = () => import.meta, fail = () => { throw new Error('late'); };", loader: "js" }; }); } }); }`;
export const cases = {
  "names of namespaces": {
    rounds: 5,
    files: n => ({
      "a.js": `export * as b from "./b.js"; export * from "./c.js"; export const a = ${n};`,
      "b.js": `export * as a from "./a.js"; export * as c from "./c.js"; export let b = ${n}; export const more = () => ++b;`,
      "c.js": `export * as d from "./d.js"; export const c = ${n};`, "d.js": `export * as b2 from "./b.js"; export const d = ${n};`,
    }),
    index: n => `import * as ns from "./a.js"; import { d as named } from "./a.js";
      const work = async () => {
        G.kept[${n}] = { ns, named: () => named, dynamic: await import("./c.js") };
        G.stir();
        for (const from of [${n} - 2, ${n} - 1]) { const old = G.kept[from]; if (!old || old.read) continue; old.read = from === ${n} - 2 || ${n} % 2 === 0; if (!old.read) continue;
          G.attempt("a star name " + from, () => old.ns.b.b, from); G.attempt("through two files " + from, () => old.ns.d.b2.b, from); G.attempt("a circle " + from, () => old.ns.b.a.b.c.d.d, from);
          G.attempt("one object " + from, () => old.ns.d.b2 === old.ns.b, true); G.attempt("a live binding " + from, () => (old.ns.b.more(), old.ns.d.b2.b), from + 1);
          G.attempt("a named one " + from, () => old.named().b2.a.a, from); G.attempt("an import() " + from, () => old.dynamic.d.d, from); G.attempt("keys " + from, () => Object.keys(old.ns).join(), "a,b,c,d"); }
      };`,
  },
  "import.meta": {
    rounds: 6,
    files: n => ({ "same.js": `export const first = import.meta; export const later = () => import.meta; export class Same { static m() { return import.meta; } } export async function* g() { yield import.meta; }`, "changes.js": `export const first = import.meta, later = () => (() => import.meta)(), n = ${n};` }),
    index: n => `import * as same from "./same.js"; import * as changes from "./changes.js"; const mine = import.meta, own = () => import.meta;
      const work = async () => {
        G.kept[${n}] = { first: [mine, same.first, changes.first], later: [own, same.later, changes.later], more: [same.Same.m, same.g] }; G.stir();
        for (let from = 1; from <= ${n}; from++) { const old = G.kept[from]; for (let i = 0; i < 3; i++) { G.attempt("the same object " + from + " " + i, () => old.later[i]() === old.first[i], true); G.attempt("its path " + from + " " + i, () => old.later[i]().file, ["index.js", "same.js", "changes.js"][i]); }
          G.attempt("in a class " + from, () => old.more[0]() === old.first[1], true); G.check("in a generator " + from, (await old.more[1]().next()).value === old.first[1], true); }
      };`,
  },
  "a module that is on its way": {
    rounds: 5,
    files: () => ({ "late.js": "", "late2.js": "" }),
    index: n => `${late}
      const work = async () => {
        const coming = import("./late.js").then(m => (G.kept["m" + ${n}] = m), e => G.check("it loads " + ${n}, String(e), "loaded")); await G.sleep(20);
        if (${n} > 1) { G.gate("late" + ${n}).resolve(); await coming; } if (${n} === 2) { G.gate("late1").resolve(); await G.sleep(20); G.check("the one of the first version came", typeof G.kept.m1?.asked, "number"); G.note("the first version got the answer to question", G.kept.m1?.asked); }
        G.stir();
        for (let from = ${n}; from > 0; from--) { const m = G.kept["m" + from]; if (!m) continue; G.attempt("version " + ${n} + ": import.meta of copy " + from + " is its own", () => m.meta() === m.first, true); G.attempt("not that of another one " + from, () => Object.values(G.kept).filter(x => x !== m && x.first === m.meta()).length, 0);
          G.attempt("a stack without a mark " + from, () => { try { m.fail(); } catch (e) { return /late\\.js/.test(e.stack) && !/\\x01/.test(e.stack); } }, true); }
      };`,
  },
  "a plugin that answers late": {
    rounds: 6,
    files: () => ({ "late.js": "", "late2.js": "", "asks.mjs": `import { asked } from "./late.js"; export const got = asked;`, "asks2.mjs": `import { asked } from "./late2.js"; export const got = asked;` }),
    index: n => `${late}
      const ask = name => { try { import.meta.require(name); return "loaded"; } catch (e) { return "threw"; } };
      const work = async () => {
        if (${n} === 1) { G.check("a require of what waits", ask("./asks.mjs"), "threw"); G.check("asked", G.asked, 1); }
        if (${n} === 2) { const coming = import("./asks2.mjs"); await G.sleep(20); G.check("a require beside an import()", ask("./asks2.mjs"), "threw"); G.check("asked", G.asked, 3); G.gate("late3").resolve(); G.note("the import() got the answer to question", await Promise.race([coming.then(m => m.got, String), G.sleep(100).then(() => "none yet")])); }
        G.stir();
        if (${n} === 5) for (const i of [2, 1]) { G.gate("late" + i).resolve(); await G.sleep(10); G.stir(); }
        if (${n} === 6) G.check("still here", 1 + 1, 2);
      };`,
  },
  "a version that does not run": {
    rounds: 9,
    files: n => ({ "a.js": `import "./b.js"; import "./c.js"; import "./d.js"; export const a = () => ${n}; globalThis.G?.track(a);`, "b.js": `export const b = () => ${n}; globalThis.G?.track(b);`, "c.js": `export const c = ${n};`, "d.js": `export const d = () => ${n}; globalThis.G?.track(d);` }),
    broken: n => n % 3 === 0 ? { "c.js": "export const c = ;" } : n % 3 === 1 ? { "c.js": "throw new Error('broken');" } : { "a.js": `import { missing } from "./b.js"; import "./d.js"; export const a = missing;` },
    index: n => `import { a } from "./a.js"; G.track(() => a);
      const work = async () => { G.check("the new version", a(), ${n}); G.stir(); if (${n} === 9) await G.count("after eight versions that did not run"); };`,
  },
  "an await that ends late": {
    rounds: 6,
    files: n => ({ "waits.js": `export const v = await globalThis.G.gate("top" + ${n}).promise; export const n = ${n};`, "above.js": `export * as waits from "./waits.js"; import { v } from "./waits.js"; import "./thrower.js"; export const above = () => v + ${n};`, "thrower.js": n === 3 ? "throw new Error('beside');" : "" }),
    index: n => `const work = async () => {
        G.kept[${n}] = "waits"; import("./above.js").then(m => (G.kept[${n}] = m), e => (G.kept[${n}] = "threw " + e)); await G.sleep(20); G.stir();
        if (${n} >= 3) { const from = ${n} - 2; if (from === 2) G.gate("top2").reject(new Error("late")); else G.gate("top" + from).resolve(from * 10); await G.sleep(20); G.stir(); const old = G.kept[from];
          if (from === 2) G.check("a late error", String(old), "threw Error: late"); else if (from === 3) G.check("an error beside it", /beside/.test(String(old)), true); else { G.attempt("a late value " + from, () => old.above(), from * 11); G.attempt("a star name of it " + from, () => old.waits.n, from); } }
      };`,
  },
  "an import that is deferred": {
    rounds: 4,
    files: n => ({ "deferred.js": `globalThis.G.kept.ran = (globalThis.G.kept.ran ?? "") + ${n}; export * as leaf from "./leaf.js"; export const value = ${n};`, "leaf.js": `export const leaf = ${n};` }),
    index: n => `import defer * as ns from "./deferred.js";
      const work = async () => { G.kept[${n}] = () => ns; G.stir(); const old = G.kept[${n} - 2]; if (old) { G.attempt("runs when it is read", () => old().value, ${n} - 2); G.attempt("and what it imports", () => old().leaf.leaf, ${n} - 2); } if (${n} === 4) G.check("ran only then", G.kept.ran, "12"); };`,
  },
  "data and lazy exports": {
    rounds: 5,
    files: n => { const lazy = `Object.defineProperty(exports, "__esModule", { value: true }); let value = ${n}; Object.defineProperty(exports, "value", { enumerable: true, get: () => value }); Object.defineProperty(exports, "costly", { enumerable: true, get() { return { n: ${n} }; } });`; return { "x.json": `{"n":${n}}`, "x.txt": `text ${n}`, "getters.cjs": lazy, "only.cjs": lazy, "again.js": `export * as proc from "node:process"; export * as only from "./only.cjs"; export { default as data } from "./x.json";` }; },
    index: n => `import data from "./x.json"; import words from "./x.txt" with { type: "text" }; import * as getters from "./getters.cjs"; import * as os from "node:os"; import * as again from "./again.js";
      const work = async () => {
        G.kept[${n}] = { data, words, getters, os, again, util: await import("node:util") }; G.stir(); const old = G.kept[${n} - 2]; if (!old) return;
        const from = ${n} - 2; G.attempt("json " + from, () => old.data.n, from); G.attempt("text " + from, () => old.words, "text " + from); G.attempt("a getter of CommonJS " + from, () => old.getters.value, from); G.attempt("a costly one " + from, () => old.getters.costly.n, from);
        G.attempt("os, read late", () => typeof old.os.cpus + old.os.EOL.length, "function1"); G.attempt("util", () => old.util.inspect({ a: 1 }), "{ a: 1 }"); G.attempt("a copy", () => Object.keys({ ...old.getters }).includes("value"), true);
        G.attempt("CommonJS through a star name " + from, () => old.again.only.value + "," + old.again.only.costly.n, from + "," + from); G.attempt("process through a star name " + from, () => [typeof old.again.proc.pid, typeof old.again.proc.stdout, typeof old.again.proc.default].join(), "number,object,object"); G.attempt("json through one " + from, () => old.again.data.n, from);
      };`,
  },
  "CommonJS and modules": {
    rounds: 5,
    files: n => ({ "c.cjs": `const e = require("./e.mjs"); exports.n = ${n}; exports.e = () => e.n; exports.late = () => require("./x.cjs").n; exports.load = () => import("./e.mjs"); exports.module = module; exports.cached = () => Object.keys(require.cache).length > 0;`, "e.mjs": `import * as x from "./x.cjs"; export const n = ${n}; export const viaX = () => x.n; export { x };`, "x.cjs": `exports.n = ${n}; exports.main = require.main === module;` }),
    index: n => `import * as c from "./c.cjs"; import { viaX, x } from "./e.mjs";
      const work = async () => {
        G.kept[${n}] = { c, viaX, x, required: import.meta.require("./c.cjs") }; G.stir(); const from = ${n} - 2, old = G.kept[from]; if (!old) return;
        G.attempt("what it required " + from, () => old.c.e(), from); G.attempt("what that imported " + from, () => old.viaX() + old.x.n, 2 * from); G.attempt("one copy " + from, () => old.required.e === old.c.e, true); G.attempt("a require now " + from, () => old.c.late(), ${n}); G.check("an import() now " + from, (await old.c.load()).n, ${n});
        G.attempt("its module object " + from, () => [old.c.module.loaded, old.c.module.children.length > 0, old.c.module.exports.n].join(), "true,true," + from); G.attempt("the cache " + from, () => old.c.cached(), true);
        if (${n} === 5) { delete import.meta.require.cache[import.meta.require.resolve("./x.cjs")]; G.attempt("after a deletion", () => old.c.late(), ${n}); }
      };`,
  },
  "an answer of the old copy": {
    rounds: 5,
    files: n => ({ "x.js": `export const n = ${n};` }),
    index: n => `import { n } from "./x.js"; const meta = () => import.meta.file;
      const server = (G.server = Bun.serve({ port: 0, id: "attack-hot", async fetch(request) { if (request.url.endsWith("/slow")) { await G.gate("answer" + ${n}).promise; const now = await import("./x.js"); return new Response([n, now.n, meta()].join()); } return new Response(String(n)); } }));
      const ticks = setInterval(() => { G.kept["tick" + ${n}] = import("./x.js").then(m => m.n); }, 15);
      const work = async () => {
        const address = "http://127.0.0.1:" + server.port; G.kept[${n}] = fetch(address + "/slow").then(r => r.text(), e => "threw " + e.name); await G.sleep(20); G.stir();
        if (${n} > 1) { G.gate("answer" + (${n} - 1)).resolve(); const told = await G.kept[${n} - 1]; G.check("a request that began before the save " + ${n}, told, [${n} - 1, ${n}, "index.js"].join()); G.check("the next one", await (await fetch(address + "/")).text(), "${n}"); }
        await G.sleep(20); if (${n} > 2) G.check("a timer of an old copy imports " + ${n}, await G.kept["tick" + (${n} - 2)], ${n}); if (${n} === 5) G.gate("answer5").resolve();
      };`,
  },
  "an error of the old copy": {
    rounds: 4,
    files: n => ({ "x.ts": `${"\n".repeat(n)}export class Old { fail(this: Old): never { throw new RangeError("old " + ${n}); } } export const reject = async () => { await 1; throw new TypeError("late " + ${n}); };` }),
    index: n => `import { Old, reject } from "./x.ts"; import * as asked from "./x.ts?v=1";
      const work = async () => {
        G.kept[${n}] = [new Old(), reject, new asked.Old(), new Error("made early " + ${n})]; G.stir(); const from = ${n} - 1, old = G.kept[from]; if (!old) return;
        for (const i of [0, 2]) { let e; try { old[i].fail(); } catch (x) { e = x; } G.check("its message " + from + " " + i, e.message, "old " + from); G.check("its stack " + from + " " + i, /x\\.ts:\\d+:\\d+/.test(e.stack) && !/\\x01|\\?v/.test(e.stack), true); G.note("line " + from, /x\\.ts:(\\d+)/.exec(e.stack)?.[1]); }
        const late = await old[1]().catch(e => e); G.check("a late one " + from, late.message + /x\\.ts/.test(late.stack), "late " + from + "true"); G.check("a stack read late " + from, /index\\.js/.test(old[3].stack) && !/\\x01/.test(old[3].stack), true); G.check("shown", Bun.inspect(old[3]).includes("made early " + from), true);
      };`,
  },
  "node:vm": {
    rounds: 5,
    files: n => ({ "x.js": `export const n = ${n};` }),
    index: n => `import vm from "node:vm"; import { n } from "./x.js";
      const work = async () => {
        const context = vm.createContext({ n }), script = new vm.Script("() => import('./x.js')", { filename: import.meta.path, importModuleDynamically: s => import(s) }); let inner = null;
        if (vm.SourceTextModule) { inner = new vm.SourceTextModule("import { n as m } from '_given'; export const twice = () => m * 2; export const meta = import.meta; export default n;", { context, initializeImportMeta: m => { m.of = ${n}; } }); await inner.link(async () => { const s = new vm.SyntheticModule(["n"], function () { this.setExport("n", n); }, { context }); return s; }); }
        G.kept[${n}] = { inner, load: script.runInThisContext() }; G.stir(); const from = ${n} - 2, old = G.kept[from]; if (!old) return;
        if (old.inner) { await old.inner.evaluate(); G.attempt("a module that runs late " + from, () => [old.inner.namespace.twice(), old.inner.namespace.default, old.inner.namespace.meta.of].join(), [2 * from, from, from].join()); }
        G.check("a script that imports now " + from, await old.load().then(m => m.n, e => "threw " + e.name), ${n});
      };`,
  },
  "workers, graphs, macros and virtual modules": {
    rounds: 4,
    files: n => ({ "worker.js": `import { n } from "./x.js"; onmessage = async e => postMessage([n, (await import("./x.js")).n, import.meta.file, e.data].join());`, "x.js": `export const n = ${n};`, "macro.js": `export function made() { return "macro"; }`, "graph.js": `export * as x from "./x.js"; export const later = () => import("./x.js"), meta = () => import.meta.file;` }),
    index: n => `import { made } from "./macro.js" with { type: "macro" };
      Bun.plugin({ name: "virtual" + ${n}, setup(build) { build.module("_attack_virtual", () => ({ exports: { n: ${n}, get lazy() { return "lazy" + ${n}; } }, loader: "object" })); } });
      const work = async () => {
        const kept = (G.kept[${n}] = { macro: made(), virtual: await import("_attack_virtual") }); if (${n} === 1) { kept.worker = new Worker(new URL("./worker.js", import.meta.url).href); kept.ask = v => new Promise((done, failed) => { kept.worker.onmessage = e => done(e.data); kept.worker.onerror = e => failed(new Error(e.message)); kept.worker.postMessage(v); }); await kept.ask("first"); }
        if (Bun.ModuleGraph) { try { kept.graph = new Bun.ModuleGraph(); kept.inGraph = await kept.graph.import("./graph.js"); } catch (e) { G.note("a graph", e); } }
        G.stir(); const from = ${n} - 1, old = G.kept[from]; if (!old) return; G.check("a macro", old.macro, "macro"); G.attempt("a virtual module " + from, () => [old.virtual.n, old.virtual.lazy].join(), [from, "lazy" + from].join());
        G.check("a worker of the first copy", await G.kept[1].ask("v" + ${n}), "1,1,worker.js,v${n}"); if (old.inGraph) { G.attempt("a graph of the old copy " + from, () => [old.inGraph.x.n, old.inGraph.meta()].join(), [from, "graph.js"].join()); G.check("an import() in it", typeof (await old.inGraph.later()).n, "number"); }
        if (${n} === 4) G.kept[1].worker.terminate();
      };`,
  },
};
for (const [kind, extra] of Object.entries({ "a plain module": "", "import.meta": "const meta = () => import.meta; G.track(meta);", "a star import": "import * as l from './leaf.js'; const held = () => l; G.track(held);", "node:process as a star": "import * as p from 'node:process'; const held = () => p; G.track(held);", "a file of CommonJS": "import * as g from './g.cjs'; const held = () => g; G.track(held, g.f);", "import()": "const m = import('./leaf.js'); const held = () => m; G.track(held);", "a deferred import": "import defer * as d from './leaf.js'; const held = () => d; G.track(held);" }))
  cases["what stays of " + kind] = {
    rounds: 10, files: n => ({ "leaf.js": `export const leaf = ${n}; export function f() { return leaf; } globalThis.G?.track(f);`, "g.cjs": `let v = ${n}; exports.f = () => v; Object.defineProperty(exports, "v", { enumerable: true, get: () => v });` }),
    index: n => `${extra} const big = Array.from({ length: 200 }, (_, i) => ({ i })); const mine = () => big; G.track(mine); const work = async () => { if (${n} === 10) await G.count("after nine reloads"); };`,
  };
