/** Random programs of promises: `script.js <first> <count> [deaths]` prints one line for each program, the order of everything that ran. With `deaths`
 *  also when handlers and promises die, which only two engines that count references can agree about. `SHOW=1` prints the whole order, `PLAIN=1` errors without text and stack, `ONE_REALM=1` leaves out `node:vm`. */
import vm from "node:vm";
import { drainMicrotasks } from "bun:jsc";
import { AsyncLocalStorage } from "node:async_hooks";
const first = +process.argv[2] || 0, count = +process.argv[3] || 300, deaths = process.argv[4] === "deaths";
const als = new AsyncLocalStorage();
const own = { then: Object.getOwnPropertyDescriptor(Promise.prototype, "then"), ctor: Object.getOwnPropertyDescriptor(Promise.prototype, "constructor"), species: Object.getOwnPropertyDescriptor(Promise, Symbol.species), resolve: Object.getOwnPropertyDescriptor(Promise, "resolve") };
const restore = () => { Object.defineProperty(Promise.prototype, "then", own.then); Object.defineProperty(Promise.prototype, "constructor", own.ctor); Object.defineProperty(Promise, Symbol.species, own.species); };
let log = []; const names = new WeakMap();
const say = x => { if (log.length < 4000) log.push(x); };
process.on("unhandledRejection", (e, p) => say("U" + (names.get(p) ?? "?") + ":" + text(e))); process.on("rejectionHandled", p => say("H" + (names.get(p) ?? "?")));
const registry = new FinalizationRegistry(n => { if (deaths) say("x" + n); });
const text = v => (process.env.PLAIN && v instanceof Error ? (/^\w\d+$/.test(v.message) ? v.message : v.name) : v instanceof Error || v?.stack ? v.message + "/" + String(v.stack).split("\n").slice(1).map(l => (/at (async )?(\w+)/.exec(l) ?? [])[0]).filter(l => l && !/processTicks|anonymous/.test(l)).slice(0, 3).join(",") : typeof v === "object" && v ? (Array.isArray(v) ? "[" + v.map(text) + "]" : "o" + (v.id ?? "")) : typeof v === "function" ? "f" : String(v));
class Sub extends Promise {}
class Loud extends Promise { static get [Symbol.species]() { say("sp"); return Promise; } then(a, b) { say("lt"); return super.then(a, b); } }
const settle = () => new Promise(done => setTimeout(done, 0));
const contexts = [vm.createContext({ say }), vm.createContext({ say })].map(c => vm.runInContext("({ P: Promise, follow: async p => p, wait: async (p, n) => { try { const v = await p; say('cw' + n); return v } catch (e) { say('cc' + n); throw e } }, then: Promise.prototype.then })", c));
async function program(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  const rnd = n => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s % n; };
  const pool = [], open = []; let id = 0, budget = 260, depth = 0;
  const add = p => { const n = ++id; if (p && typeof p === "object") { if (!names.has(p)) names.set(p, n); if (deaths) registry.register(p, "p" + n); } pool.push(p); if (pool.length > 14) pool.splice(rnd(6), 1); return p; };
  const pick = () => (pool.length ? pool[rnd(pool.length)] : add(Promise.resolve(0)));
  const value = () => { const n = ++id; switch (rnd(9)) { case 0: return pick(); case 1: return { id: n }; case 2: return { id: n, then(a, b) { say("T" + n); if (n % 3) a(n); else b("t" + n); if (n % 5 === 0) throw new Error("late" + n); } }; case 3: return { get then() { say("G" + n); if (n % 4 === 0) throw new Error("g" + n); return undefined; }, id: n }; case 4: return new Error("v" + n); default: return n; } };
  const handler = () => { const n = ++id, kind = rnd(9), v = value(); const h = x => { say("h" + n + "=" + text(x) + (als.getStore() ?? "")); if (depth < 3 && budget > 0) { depth++; act(); depth--; } if (kind === 0) throw new Error("e" + n); if (kind === 1) return pick(); if (kind === 2) return Promise.reject(n); if (kind === 3) return Promise.resolve(v); return kind < 6 ? v : x; }; if (deaths) registry.register(h, "h" + n); switch (rnd(14)) { case 0: return undefined; case 1: return null; case 2: return h.bind(null); case 3: return new Proxy(h, {}); case 4: return 5; case 5: return async x => h(x); default: return h; } };
  const act = () => {
    if (budget-- <= 0) return; const n = ++id;
    try { switch (rnd(40)) {
      case 0: case 1: add(new Promise((a, b) => open.push(a, b))); break;
      case 2: { const w = (rnd(3) ? Promise : Sub).withResolvers(); add(w.promise); open.push(w.resolve, w.reject); break; }
      case 3: case 4: case 5: case 6: add(pick().then(handler(), handler())); break;
      case 7: add(pick().catch(handler())); break; case 8: add(pick().finally(handler())); break;
      case 9: case 10: case 11: case 12: if (open.length) open.splice(rnd(open.length), 1)[0](value()); break;
      case 13: case 14: { const p = pick(); add((async function waits() { try { const v = await p; say("w" + n + "=" + text(v)); if (n % 3 === 0) act(); return v; } catch (e) { say("c" + n + "=" + text(e)); if (n % 2) throw e; } })()); break; }
      case 15: case 16: case 17: { const p = pick(); add((async function returns() { return p; })()); break; }
      case 18: { const p = pick(); add(new Promise(r => r(p))); break; }
      case 19: { const p = value(); add((async function throwing() { await null; throw p; })()); break; }
      case 20: add(Promise[["all", "allSettled", "any", "race"][rnd(4)]]([pick(), value(), pick()])); break;
      case 21: add((rnd(2) ? Sub : Loud).resolve(value())); break; case 22: add(Promise.resolve(value())); break; case 23: add(Promise.reject(value())); break;
      case 24: process.nextTick(() => { say("n" + n); act(); }); break; case 25: queueMicrotask(() => { say("m" + n); act(); }); break;
      case 26: Bun.gc(rnd(2) === 0); break;
      case 27: { const p = pick(), q = pick(); add((async function loops() { for await (const v of (async function* gen() { yield p; say("y" + n); const g = yield n; return q; })()) say("f" + n + "=" + text(v)); })()); break; }
      case 28: { const p = pick(); const k = rnd(6); if (Object.isFrozen(p)) break; if (k === 0) p.then = (a, b) => { say("P" + n); return own.then.value.call(p, a, b); }; if (k === 1) p.constructor = Sub; if (k === 2) p.x = 1; if (k === 3) Object.setPrototypeOf(p, Sub.prototype); if (k === 4) Object.freeze(p); if (k === 5) { p.y = 1; delete p.y; } break; }
      case 29: { const k = rnd(6); if (k === 0) Object.defineProperty(Promise.prototype, "constructor", { configurable: true, get() { say("K"); return Promise; } }); if (k === 1) Object.defineProperty(Promise.prototype, "constructor", { configurable: true, writable: true, value: Sub }); if (k === 2) Object.defineProperty(Promise, Symbol.species, { configurable: true, get() { say("S"); return n % 2 ? Sub : undefined; } }); if (k === 3) Object.defineProperty(Promise.prototype, "then", { configurable: true, writable: true, value: function (a, b) { say("TT"); return own.then.value.call(this, a, b); } }); if (k > 3) restore(); break; }
      case 30: restore(); break;
      case 31: if (process.env.ONE_REALM) break; { const c = contexts[rnd(2)], k = rnd(6), p = pick(); if (k === 0) add(c.follow(p)); if (k === 1) add(c.wait(p, n)); if (k === 2) add(c.P.resolve(p)); if (k === 3) add(c.then.call(p, handler())); if (k === 4) add(new Promise(r => r(c.P.resolve(n)))); if (k === 5) add((async function foreign() { return c.P.reject(n); })()); break; }
      case 32: als.run("@" + n, () => { act(); act(); act(); }); break;
      case 33: { const it = (async function* gen() { try { say("i" + n + "=" + text(yield pick())); yield* [pick(), n]; } finally { say("z" + n); } })(); add(it.next(1)); add(it.next(pick())); if (rnd(2)) add(it.return(pick())); else add(it.throw(value())); add(it.next()); break; }
      case 34: { const p = pick(), h = handler(); for (let i = 0; i < 6; i++) p.then(h, i % 2 ? h : undefined).catch(() => {}); break; }
      case 35: { let p = pick(); for (let i = 0; i < 5; i++) { const q = p; p = rnd(2) ? (async () => q)() : new Promise(r => r(q)); } add(p); break; }
      case 36: if (rnd(2)) drainMicrotasks(); else queueMicrotask(() => { say("d" + n); act(); drainMicrotasks(); say("D" + n); }); break;
      default: { let r; const p = add(new Promise(x => (r = x))); if (rnd(2)) r(p.then(() => 1)); else r(p); } } }
    catch (e) { say("!" + text(e)); }
  };
  for (let i = 0; i < 12; i++) act();
  for (let round = 0; round < 6; round++) { await settle(); say("."); depth = 0; for (let i = 0; i < 4; i++) act(); restore(); }
  while (open.length) open.pop()(1); await settle(); await settle(); restore(); pool.length = 0; if (deaths) { Bun.gc(true); await settle(); Bun.gc(true); await settle(); }
}
for (let seed = first; seed < first + count; seed++) { log = []; await program(seed + 1); const all = log.join(" "); console.log(seed, log.length, process.env.SHOW ? all : Bun.hash(all).toString(36)); }
