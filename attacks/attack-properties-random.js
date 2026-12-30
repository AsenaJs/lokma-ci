const print = globalThis.console ? console.log : globalThis.print;
const vm = globalThis.process?.getBuiltinModule?.("node:vm"), collect = () => globalThis.Bun?.gc(true);
let seed = +(globalThis.process?.argv?.[2] ?? 1) * 7919; const rnd = n => { seed = (Math.imul(seed, 1664525) + 1013904223) | 0; return (seed >>> 8) % n; }, pick = l => l[rnd(l.length)];
const names = ["a", "b", "c", "d", "e", "f", "g", "h", "'x y'", "1", "0", "'1.5'", "length", "constructor", "toString", "__proto__", "next", "then"];
const value = deep => pick([() => "i", () => "i % 3", () => "'s' + i", () => "[i, 2]", () => "null", () => "call(i)", () => "call(i)", () => "undefined", () => deep ? literal(deep - 1) : "1", () => deep ? literal(deep - 1) : "2", () => deep ? `(i % ${2 + rnd(3)} ? ${literal(deep - 1)} : ${literal(deep - 1)})` : "3", () => deep ? `{ ...${literal(deep - 1)} }` : "4", () => "self?.(i - 7)", () => deep ? `Object.assign(${literal(deep - 1)}, ${literal(0)})` : "5", () => "(t = i, t * 2)", () => pausing ? "(yield i)" : "6", () => `new K(${rnd(9)}, i)`])();
const part = deep => pick([() => `${pick(names)}: ${value(deep)}`, () => `${pick(names)}: ${value(deep)}`, () => `${pick(names)}: ${value(deep)}`, () => `${pick(names)}: ${value(deep)}`, () => `${pick(names)}: ${value(deep)}`, () => `${pick(names)}: ${value(deep)}`, () => pick(["i", "t"]), () => rnd(3) ? "k: 0" : `[pickName(i)]: ${value(deep)}`, () => rnd(3) ? "l: 1" : `...${deep ? literal(deep - 1) : "{ z: 1 }"}`, () => rnd(3) ? "m: 2" : `get ${pick("abcd")}() { return 1; }`, () => rnd(3) ? "n: 3" : `${pick("abcd")}() { return 2; }`])();
let pausing = false;
const literal = deep => { const parts = Array.from({ length: rnd(9) }, () => part(deep)); let seen = 0; return `{ ${parts.filter(p => !/^__proto__:/.test(p) || !seen++).join(", ")} }`; };
const tell = (v, deep = 0) => { if (typeof v === "function") return "f"; if (Object(v) !== v) return String(v); if (deep > 5) return "…"; const p = Object.getPrototypeOf(v); return `${Array.isArray(v) ? "[" : "{"}${Reflect.ownKeys(v).map(k => { const d = Object.getOwnPropertyDescriptor(v, k); return `${String(k)}${+!!d.writable}${+!!d.enumerable}${+!!d.configurable}:${d.get ? "get" : tell(d.value, deep + 1)}`; }).join()}}${p === null ? "N" : p === realmProto || p === Array.prototype || p === Object.prototype ? "" : "P" + Reflect.ownKeys(p).length}`; };
let realmProto = Object.prototype; let h = 0; const add = s => { for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0; };
const helpers = `let t = 0; const pickName = i => ["a", "b", "zz", "1", "q" + i % 3][i % 5]; class K { constructor(n, i) { this.own = i; for (let j = 0; j < n; j++) this["p" + j] = j; if (i % 2) this.late = 1; } }`;
let programs = 0; const failed = [], marks = [];
for (let n = 0; n < 260; n++) {
  pausing = n % 5 === 0;
  const text = literal(3), body = pausing ? `(function (call, depth) { ${helpers} let self = null; const g = function* (i) { return ${text}; }; return i => { const w = g(i); let r = w.next(0); while (!r.done) { if (i % 11 === 10) return w.return({ left: i }).value; r = w.next(i); } return r.value; }; })`
    : `(function (call) { ${helpers} let deep = 0; const self = i => { if (i < 0 || deep > 2) return i; deep++; try { return run(i); } finally { deep--; } }; const run = i => { try { return ${text}; } catch (e) { return { e: e.message }; } }; return run; })`;
  const boom = 5 + rnd(20); const call = i => { if (i % boom === boom - 1) throw new Error("at " + i); if (i === 33) collect(); return i & 3; };
  let f; try { let c; if (vm && n % 7 === 3) { c = vm.createContext({}); f = vm.runInContext(body, c)(call); realmProto = vm.runInContext("Object.prototype", c); } else { f = (0, eval)(body)(call); realmProto = Object.prototype; } } catch (e) { failed.push(e.message); continue; }
  programs++; const kept = [];
  for (let i = 0; i < 60; i++) { let r; try { r = f(i); } catch (e) { r = e.message; } kept.push(r); add(tell(r)); if (i % 9 === 0 && Object(r) === r) { try { delete r.b; r.a = 1; r.new = i; } catch (e) { add(e.name); } } if (i === 30 && n % 3 === 0) { const k = pick(["a", "c", "e", "k"]); Object.defineProperty(Object.prototype, k, { set() { h++; }, get() { return "above"; }, configurable: true }); try { for (let j = 0; j < 9; j++) add(tell(f(j * 3 + 1))); } catch (e) { add(e.message); } delete Object.prototype[k]; } }
  for (const r of kept) add(tell(r)); marks.push(h);
}
print(`${programs} programs, ${failed.length} not made, ${h}`); if (globalThis.process?.argv?.[3]) print(marks.join("\n"));
