/** Objects full of options, given to many places of Bun that read them. Each program makes one object of a random kind (a proxy somewhere in the chain, getters, a list,
 *  a boxed text, private fields, another realm, a polluted `Object.prototype`, …), whose getters may change what is read later, and prints a number computed from the order
 *  of all questions a script can notice and from what came out.  attack-options.mjs [first] [count]   SHOW=1 prints the words, ONLY=<place> uses one place, ONLY=list names them */
import vm from "node:vm"; import fs from "node:fs"; import * as self from "./attack-options.mjs";
export let status = 207, statusText = "from a module", type = "text/module", method = "PATCH", headers = { "x-from": "module" }, depth = 1, level = 3, bubbles = true, fatal = true, path = "/module";
const [first = 0, count = 200] = process.argv.slice(2).map(Number), { SHOW, ONLY } = process.env;
let state = 0, log = [], undo = [];
const next = () => { state = (state + 0x6d2b79f5) | 0; let t = Math.imul(state ^ (state >>> 15), 1 | state); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const below = n => Math.floor(next() * n), one = l => l[below(l.length)], maybe = p => next() < p, OP = Object.prototype;
const text = (v, d = 0) => { if (typeof v === "function") return "f"; if (typeof v === "string") return JSON.stringify(v.slice(0, 60)); if (typeof v === "symbol") return "s"; if (v === null || typeof v !== "object") return Object.is(v, -0) ? "-0" : String(v); if (v instanceof Error) return "E" + v.name; if (d > 1) return ".."; if (Array.isArray(v)) return "[" + v.map(x => text(x, d + 1)) + "]"; return "{}"; };
const asks = v => (log.push("v"), v), base = `http://127.0.0.1:`;
const numbers = [0, 1, 3, 9, -1, 1.5, "2", undefined, null, NaN, { valueOf() { return asks(4); } }, {}, true], flags = [true, false, undefined, null, 0, 1, "", "no", {}], texts = ["a", "", "text/x", undefined, null, 5, { toString() { return asks("told"); } }, "é"];
const lists = [{ "x-a": "1" }, [["x-b", "2"]], undefined, null, 5, { get "x-c"() { log.push("h"); return "3"; } }, { "bad name": "1" }];
const read = r => [r.status, r.statusText, r.method, r.type, r.redirect, r.cache, r.mode, ...[...(r.headers ?? [])].map(h => h.join("="))].map(v => text(v)).join(" ");
const server = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: async r => new Response(r.method + " " + (r.headers.get("x-a") ?? r.headers.get("x-b") ?? "-") + " " + (await r.text())) });
const places = {
  Response: [{ status: [200, 404, 201.7, 999, 0, "202", undefined, null, { valueOf() { return asks(203); } }], statusText: texts, headers: lists, method: texts, url: texts }, o => read(new Response("x", o))],
  "Response.json": [{ status: [200, 404, 999, undefined], statusText: texts, headers: lists }, o => read(Response.json([1], o))],
  Request: [{ method: ["POST", "get", "", undefined, 5, "bad method"], headers: lists, body: ["b", undefined, null], redirect: ["error", "manual", "bad", undefined], cache: ["no-store", "bad", undefined], mode: ["cors", "bad", undefined], signal: [undefined, null, 5, AbortSignal.abort()], credentials: ["omit", undefined], keepalive: flags }, o => read(new Request("http://a.b/c", o))],
  "Request of one": [{ url: ["http://a.b/", "bad", undefined, 5], method: ["PUT", undefined], headers: lists, body: ["b", undefined] }, o => { const r = new Request(o); return r.url + read(r); }],
  Blob: [{ type: texts, endings: ["native", "transparent", "bad", undefined] }, o => { const b = new Blob(["a\n"], o); return b.size + text(b.type); }],
  File: [{ type: texts, lastModified: numbers }, o => { const b = new File(["a"], "n", o); return text(b.type) + (typeof b.lastModified === "number" && b.lastModified > 1e9 ? "now" : b.lastModified); }],
  "Bun.file": [{ type: texts }, o => text(Bun.file("/_nowhere", o).type)],
  TextDecoder: [{ fatal: flags, ignoreBOM: flags }, o => { const d = new TextDecoder("utf-8", o); return [d.fatal, d.ignoreBOM].join(); }],
  Event: [{ bubbles: flags, cancelable: flags, composed: flags }, o => { const e = new Event("x", o); return [e.bubbles, e.cancelable, e.composed].join(); }],
  CustomEvent: [{ detail: texts, bubbles: flags, cancelable: flags }, o => { const e = new CustomEvent("x", o); return [e.bubbles, text(e.detail)].join(); }],
  MessageEvent: [{ data: texts, origin: texts, lastEventId: texts, source: [undefined, null, 5], ports: [undefined, [], 5], bubbles: flags }, o => { const e = new MessageEvent("x", o); return [e.bubbles, text(e.data), text(e.origin), text(e.lastEventId), e.ports?.length].join(); }],
  CloseEvent: [{ code: numbers, reason: texts, wasClean: flags }, o => { const e = new CloseEvent("x", o); return [e.code, text(e.reason), e.wasClean].join(); }],
  ErrorEvent: [{ message: texts, filename: texts, lineno: numbers, colno: numbers, error: texts }, o => { const e = new ErrorEvent("x", o); return [text(e.message), text(e.filename), e.lineno, e.colno, text(e.error)].join(); }],
  addEventListener: [{ once: flags, capture: flags, passive: flags, signal: [undefined, 5, null, AbortSignal.abort()] }, o => { const t = new EventTarget(); let n = 0; t.addEventListener("x", () => { n++; }, o); t.dispatchEvent(new Event("x")); t.dispatchEvent(new Event("x")); return n; }],
  "performance.mark": [{ detail: texts, startTime: numbers }, o => { const m = performance.mark("_m", o); return text(m.detail) + (o && "startTime" in Object(o) ? 1 : 0); }],
  "Bun.inspect": [{ depth: numbers, colors: flags, sorted: flags, compact: flags }, o => text(Bun.inspect({ b: { c: { d: { e: 1 } } }, a: 1 }, o))],
  "Bun.gzipSync": [{ level: numbers, windowBits: [15, 31, 9, undefined, 99], memLevel: [8, 1, undefined, 99], strategy: [0, 2, undefined], library: ["zlib", "libdeflate", "bad", undefined] }, o => Bun.gzipSync(Buffer.from("aaaaaaaaaabbbbb".repeat(9)), o).length],
  "Bun.Cookie": [{ name: texts, value: texts, domain: ["a.b", undefined, 5], path: ["/", undefined, 5], expires: numbers, secure: flags, httpOnly: flags, partitioned: flags, sameSite: ["lax", "strict", "bad", undefined], maxAge: numbers }, o => text(new Bun.Cookie("n", "v", o).toString())],
  "Bun.Cookie of one": [{ name: ["n", undefined, 5], value: ["v", undefined, 5], path: ["/", undefined], secure: flags, sameSite: ["lax", undefined] }, o => text(new Bun.Cookie(o).toString())],
  "Bun.Glob": [{ cwd: ["/etc/_nowhere", "/usr/lib/os-release", undefined, 5], dot: flags, absolute: flags, onlyFiles: flags, followSymlinks: flags, throwErrorOnBrokenSymlink: flags }, o => [...new Bun.Glob("_nothing_*").scanSync(o)].length],
  structuredClone: [{ transfer: [undefined, [], 5, null, [{}]] }, o => text(structuredClone([1, { a: 2 }], o))],
  "ReadableStream": [{ type: ["bytes", "direct", "bad", undefined], autoAllocateChunkSize: numbers, start: [undefined, 5, () => { log.push("start"); }], pull: [undefined, 5, () => { log.push("pull"); }], cancel: [undefined, () => {}] }, o => typeof new ReadableStream(o)],
  strategy: [{ highWaterMark: numbers, size: [undefined, 5, () => 1] }, o => typeof new ReadableStream({}, o)],
  URLPattern: [{ protocol: ["http", undefined], hostname: ["a.b", undefined, 5], pathname: ["/x/:id", undefined, 5], search: [undefined, "a"], baseURL: [undefined, "http://q.r/"] }, o => { const p = new URLPattern(o); return [p.protocol, p.hostname, p.pathname, p.search].join("|"); }],
  "fs.statSync": [{ bigint: flags, throwIfNoEntry: flags }, o => typeof fs.statSync("/_nowhere", o)],
  "fs.readdirSync": [{ withFileTypes: flags, recursive: [undefined, false], encoding: ["utf8", "buffer", undefined, "bad"] }, o => typeof fs.readdirSync("/usr/lib/sysctl.d", o)[0]],
  "Bun.Transpiler": [{ loader: ["ts", "js", "bad", undefined], target: ["bun", "browser", undefined, "bad"], minifyWhitespace: flags, inline: flags, deadCodeElimination: flags, define: [undefined, { A: "1" }, 5], trimUnusedImports: flags, minify: [undefined, true, { whitespace: true }] }, o => text(new Bun.Transpiler(o).transformSync("let a = A;  a;"))],
  fetch: [{ method: ["POST", "PUT", undefined, "", 5], headers: lists, body: ["b", undefined, 5], redirect: ["error", "manual", undefined, "bad"], signal: [undefined, null, 5, AbortSignal.abort()], keepalive: flags, decompress: flags, verbose: [false, undefined], timeout: [undefined, false], proxy: [undefined, null], tls: [undefined, {}] }, async o => { const r = await fetch(base + server.port + "/x", o); return r.status + (await r.text()); }],
  "Bun.serve": [{ port: [0, undefined, "bad", -1], hostname: ["127.0.0.1"], fetch: [() => new Response("served"), undefined, 5], error: [undefined, 5, () => new Response("e")], development: flags, idleTimeout: [undefined, 5, -1, 300], maxRequestBodySize: [undefined, 5, -1], reusePort: [undefined, false], websocket: [undefined, 5, {}], id: [undefined, "", null] }, async o => { const s = Bun.serve(o); try { return await (await fetch(base + s.port + "/")).text(); } finally { s.stop(true); } }, { hostname: "127.0.0.1", port: 0 }],
  "Bun.spawnSync": [{ cwd: ["/", undefined, "/_nowhere", 5], env: [{}, undefined, { A: "1" }, 5], stdin: [null, undefined, "ignore", "bad"], stdout: ["pipe", undefined, "ignore"], stderr: ["pipe", "ignore"], timeout: [undefined, 5000, -1], maxBuffer: [undefined, 5000], argv0: [undefined, "x"], windowsHide: flags }, o => { const r = Bun.spawnSync(["/usr/bin/true"], o); return r.exitCode + text(r.stdout); }],
};
const seldom = new Set(["fetch", "Bun.serve", "Bun.spawnSync"]), realms = [0, 1].map(() => vm.createContext({})), foreign = realms.map(r => vm.runInContext("[Object, Object.prototype]", r));
const traps = target => ({ get(t, n, r) { log.push(`get ${String(n)}`); return Reflect.get(t, n, r); }, has(t, n) { log.push(`has ${String(n)}`); return Reflect.has(t, n); }, getOwnPropertyDescriptor(t, n) { log.push(`own ${String(n)}`); return Reflect.getOwnPropertyDescriptor(t, n); }, getPrototypeOf(t) { log.push("proto"); return Reflect.getPrototypeOf(t); }, ownKeys(t) { log.push("keys"); return Reflect.ownKeys(t); } });
const born = {
  plain: () => ({}), plainer: () => ({}), bare: () => Object.create(null), list: () => ["l"], text: () => Object("boxed"), number: () => Object(5), function: () => function () {}, class: () => class {}, arguments: () => (function () { return arguments; })(1, 2), bytes: () => new Uint8Array(3), map: () => new Map(), date: () => new Date(5), error: () => new Error("e"), promise: () => Promise.resolve(1), regexp: () => /x/g,
  "of another realm": () => vm.runInContext("({})", realms[0]), "of a polluted realm": () => { foreign[1][1].status = 299; foreign[1][1].type = "text/polluted"; return vm.runInContext("({})", realms[1]); }, large: () => { const o = {}; for (let i = 0; i < 40; i++) o["k" + i] = i; for (let i = 0; i < 40; i += 1 + below(3)) delete o["k" + i]; return o; },
  "private fields": () => { class P { #v = 5; get level() { log.push("p"); return this.#v; } get status() { log.push("p"); return 200 + this.#v; } get type() { log.push("p"); return "text/" + this.#v; } } return new P(); }, "a response": () => new Response("y", { status: 208, headers: { "x-r": "1" } }), "a request": () => new Request("http://r.s/", { method: "DELETE" }), "a module": () => self, "the environment": () => { process.env.type = "text/env"; undo.push(() => { delete process.env.type; }); return process.env; },
};
const make = names => {
  const kind = one(Object.keys(born)); log.push(kind); let o = born[kind](); const keys = Object.keys(names), all = [o];
  const put = (t, n) => { const v = one(names[n]), how = below(16), later = one(keys), at = one(all); try { if (how < 7) t[n] = v; else if (how === 7) Object.defineProperty(t, n, { value: v, enumerable: false, configurable: true, writable: maybe(0.5) }); else if (how === 8) Object.defineProperty(t, n, { set() {}, configurable: true, enumerable: true });
    else { const what = below(9), other = one(names[later]); Object.defineProperty(t, n, { configurable: true, enumerable: true, get() { log.push(`${n} of ${this === o ? "it" : typeof this}`); switch (what) { case 0: delete at[later]; break; case 1: at[later] = other; break; case 2: Object.defineProperty(at, later, { get() { log.push("new " + later); return other; }, configurable: true }); break; case 3: Object.setPrototypeOf(o, { [later]: other }); break; case 4: for (let i = 0; i < 12; i++) at["g" + i] = i; break; case 5: Object.freeze(at); break; case 6: if (maybe(0.2)) Bun.gc(true); break; case 7: if (maybe(0.3)) throw new RangeError("got " + n); break; } return v; } }); } } catch (e) { log.push("not put: " + e.name); } };
  const fill = (t, p) => { for (const n of keys) if (maybe(p)) put(t, n); };
  if (kind !== "a module") fill(o, 0.55);
  for (let i = below(4); i > 0 && kind !== "a module" && kind !== "the environment"; i--) { const p = one([{}, {}, Object.create(null), [], new (class A { get status() { log.push("A"); return 206; } })()]); all.push(p); fill(p, 0.4); let below_ = o; while (all.includes(Object.getPrototypeOf(below_)) && Object.getPrototypeOf(below_) !== null) below_ = Object.getPrototypeOf(below_); const above = Object.getPrototypeOf(below_); try { if (above !== null && maybe(0.7)) Object.setPrototypeOf(p, above === OP || !Array.isArray(p) ? above : AP); Object.setPrototypeOf(below_, maybe(0.15) ? new Proxy(p, traps(p)) : p); } catch (e) { log.push("no chain " + e.name); break; } }
  if (maybe(0.2)) { const n = one(keys), v = one(names[n]), old = Object.getOwnPropertyDescriptor(OP, n); if (!old) { Object.defineProperty(OP, n, maybe(0.5) ? { value: v, configurable: true, writable: true } : { get() { log.push("polluted " + n); return v; }, configurable: true }); undo.push(() => { delete OP[n]; }); log.push("pollutes " + n); } }
  if (maybe(0.1)) Object.freeze(o);
  if (maybe(0.15)) { log.push("proxy"); const inner = o; o = new Proxy(inner, traps(inner)); }
  return o;
};
const AP = Array.prototype, chosen = ONLY ? [ONLY] : Object.keys(places);
if (ONLY === "list") { console.log(Object.keys(places).join("\n")); process.exit(0); }
if (process.argv[1]?.includes("attack-options")) {
  for (let program = first; program < first + count; program++) {
    state = program * 7919 + 11; for (let i = 0; i < 4; i++) next(); log = []; undo = [];
    let name = one(chosen); if (!ONLY && seldom.has(name) && maybe(0.8)) name = "Response"; const [names, use, needed] = places[name]; let end;
    try { const o = make(names); if (needed) for (const n of Object.keys(needed)) if (maybe(0.9) || n === "hostname") try { Object.defineProperty(o, n, { value: needed[n], configurable: true, writable: true, enumerable: true }); } catch {} log.push("|"); if (needed && Object(o).hostname !== "127.0.0.1") end = "not tried"; else end = await use(o); } catch (e) { end = `${e?.name} ${String(e?.message).slice(0, 90)}`; }
    for (const f of undo.reverse()) f(); const words = `${name}: ${log.join(", ")} => ${String(end)}`; let hash = 0; for (let i = 0; i < words.length; i++) hash = (Math.imul(hash, 31) + words.charCodeAt(i)) | 0;
    console.log(program, name.replaceAll(" ", "_"), hash >>> 0, SHOW ? words : "");
  }
  console.log("every object was read", count); process.exit(0);
}
