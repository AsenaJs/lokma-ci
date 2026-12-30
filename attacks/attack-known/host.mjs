/** What only the whole program can do to a place that remembers the function it called last: other realms, one script in two contexts, modules, threads, functions of the host. Prints one number for each part. */
import vm from "node:vm"; import { Worker, isMainThread, parentPort } from "node:worker_threads";
const wrong = []; let hash = 0; const is = (what, x, y) => { if (!Object.is(x, y) && wrong.length < 30) wrong.push(`${what}: ${String(x)} instead of ${String(y)}`); for (const c of typeof x + (typeof x === "object" || typeof x === "function" ? "" : String(x))) hash = (Math.imul(hash, 31) + c.charCodeAt(0)) | 0; };
const parts = {
  "functions of many realms at one place"() {
    const at = f => f(), text = "(function () { return [Array, this, globalThis.name, [] instanceof Array]; })", all = [globalThis, ...Array.from({ length: 5 }, (_, i) => vm.createContext({ name: "c" + i }))];
    const made = all.map((c, i) => (i ? vm.runInContext(text, c) : (0, eval)(text))), arrays = all.map((c, i) => (i ? vm.runInContext("Array", c) : Array)), selves = all.map((c, i) => (i ? vm.runInContext("globalThis", c) : globalThis)); globalThis.name = "main";
    for (let i = 0; i < 300; i++) for (const k of [i % 6, i % 6, 0]) { const [A, self, name, plain] = at(made[k]); is("the realm of a function", A, arrays[k]); is("its global object", self, selves[k]); is("a variable of its realm", name, k ? "c" + (k - 1) : "main"); is("a list of its realm", plain, true); }
  },
  "functions of many realms called by the engine"() {
    const text = "(function () { return [Array, this, globalThis.name]; })", all = [globalThis, ...Array.from({ length: 5 }, (_, i) => vm.createContext({ name: "e" + i }))];
    const made = all.map((c, i) => (i ? vm.runInContext(text, c) : (0, eval)(text))), arrays = all.map((c, i) => (i ? vm.runInContext("Array", c) : Array)), selves = all.map((c, i) => (i ? vm.runInContext("this", c) : globalThis));
    const ways = [f => [0].map(f)[0], f => { let r; [0].forEach(() => { r = Reflect.apply(f, undefined, []); }); return r; }, f => { let r; "a".replace("a", () => { r = f.call(); return ""; }); return r; }, f => Array.from([0], f)[0], f => { const o = {}; Object.defineProperty(o, "x", { get: f }); return [o.x[0], selves[made.indexOf(f)], o.x[2]]; }];
    for (let i = 0; i < 200; i++) for (const k of [i % 6, i % 6, 0]) for (const [w, way] of ways.entries()) { const [A, self, name] = way(made[k]); is("way " + w + ", the realm of a function", A, arrays[k]); is("way " + w + ", its global object", self, selves[k]); is("way " + w + ", a global variable", name, k ? "e" + (k - 1) : globalThis.name); }
  },
  "one script in two contexts"() {
    const s = new vm.Script("(function () { count = (globalThis.count ?? 0) + 1; return [Object, count]; })"), one = vm.createContext({}), two = vm.createContext({}), at = f => f(), f = s.runInContext(one), g = s.runInContext(two), O = vm.runInContext("Object", one), P = vm.runInContext("Object", two);
    for (let i = 1; i < 200; i++) { const x = at(f), y = at(g); is("the first context", x[0], O); is("the second context", y[0], P); is("its own variable", x[1], i); is("its own variable", y[1], i); }
  },
  "a context that dies"() {
    const at = f => f(1); for (let i = 0; i < 60; i++) { let c = vm.createContext({ k: i }), f = vm.runInContext(`(function (a) { let ${Array.from({ length: i }, (_, k) => "v" + k + " = " + k).concat("z").join()}; return k + a; })`, c); for (let n = 0; n < 60; n++) is("a function of a context that dies", at(f), i + 1); c = f = null; if (i % 10 === 9) globalThis.Bun.gc(true); }
  },
  "functions of the host"() {
    const at = (f, a) => f(a), url = new URL("http://a.b/c?x=1"), l = [[a => a + 1, 1, 2], [structuredClone, 5, 5], [encodeURIComponent, "a b", "a%20b"], [v => url.searchParams.get(v), "x", "1"], [url.searchParams.get.bind(url.searchParams), "x", "1"], [Bun.escapeHTML, "<", "&lt;"], [atob, "YQ==", "a"], [Number, "3", 3]];
    for (let i = 0; i < 200; i++) for (const [f, a, w] of l) is("host and script in turns", at(f, a), w);
  },
  async "pauses in between"() {
    const at = f => f(), f = n => () => n, l = Array.from({ length: 12 }, (_, i) => f(i)); await Promise.all(l.map(async (g, i) => { for (let n = 0; n < 60; n++) { is("async functions share a place", at(g), i); await 0; } }));
  },
};
if (isMainThread) {
  for (const [name, run] of Object.entries(parts)) { try { await run(); } catch (e) { wrong.push(`${name}: ${e.name} ${e.message}`); } console.log(name, hash); }
  const l = await Promise.all([1, 2, 3].map(() => new Promise((done, fail) => { const w = new Worker(new URL(import.meta.url)); w.on("message", done); w.on("error", fail); }))); console.log("three threads", new Set(l).size, l[0]);
  console.log(wrong.length ? wrong.join("\n") : "every call reached its function");
} else { for (const n of ["functions of many realms at one place", "one script in two contexts", "a context that dies", "pauses in between"]) { try { await parts[n](); } catch (e) { wrong.push(`${n}: ${e.name} ${e.message}`); } } parentPort.postMessage(`${hash} ${wrong.slice(0, 4).join("; ")}`); }
