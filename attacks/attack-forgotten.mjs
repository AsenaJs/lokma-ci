/** Can the room behind a collection of everything grow from one to the next (0361)? What is learned holds layouts, a layout holds its prototype, and that holds whatever hangs on it. `attack-forgotten.mjs <case> [KB that hang on each] [rounds] [MB that live]`, `list`. Prints the highest memory, on the way at eight places, and two seconds after the end. Beyond 1,500 MB it stops by itself and says BRAKED. */
import { readFileSync } from "node:fs";
const status = k => Math.round(+new RegExp(k + ":\\s+(\\d+)").exec(readFileSync("/proc/self/status", "utf8"))[1] / 1024), [name = "list", kb = "100", count = "4000", live = "0"] = process.argv.slice(2), size = +kb * 1024, rounds = +count;
const list = () => new Array(size >> 4).fill(0.5), text = i => (Buffer.alloc(size, 97).toString("latin1") + i).slice(1), read = o => o.user + o.route.length + o.n, use = [o => o.user, o => o.route, o => o.n, o => o.body];
const cases = {
  "a scope for each request": i => { const context = { user: i, route: "/r", n: 1, body: list() }, scope = Object.create(context); scope.local = i; return read(scope); },
  "a scope that asks at many places": i => { const context = { user: i, route: "/r", n: 1, body: list() }, scope = Object.create(context); let s = 0; for (const f of use) s += f(scope) === undefined ? 1 : 0; return s; },
  "the body is a text": i => { const context = { user: i, route: "/r", n: 1, body: text(i) }, scope = Object.create(context); scope.local = i; return read(scope); },
  "a class for each request": i => { class Model { constructor() { this.id = i; this.user = i; this.route = "/m"; this.n = 2; } } Model.prototype.table = list(); let s = 0; for (let k = 0; k < 3; k++) s += read(new Model()); return s; },
  "a class that closes over its data": i => { const data = list(); class Row { user = i; route = "r"; n = 1; first() { return data[0]; } } let s = 0; for (let k = 0; k < 3; k++) { const r = new Row(); s += r.first() + read(r); } return s; },
  "methods on an object made anew": i => { const data = list(), o = { user: i, route: "", n: 1, get() { return data[1]; } }, p = Object.setPrototypeOf({ own: 1 }, o); return p.get() + read(p); },
  "one large object with ever new names": i => { const o = {}; for (let k = 0; k < size >> 7; k++) o["k" + i + "_" + k] = k; return use[0](o) === undefined ? 1 : 0; },
  "ever new names, two objects each": i => { let s = 0; for (let t = 0; t < 2; t++) { const o = { user: t }; for (let k = 0; k < size >> 8; k++) o["k" + (i % 7) + "_" + k] = k; s += use[0](o); } return s; },
  "nothing hangs on them": i => { const scope = Object.create({ user: i, route: "/r", n: 1 }); scope.local = i; const body = list(); return read(scope) + body.length; },
};
if (name === "list") { console.log(Object.keys(cases).join("\n")); process.exit(0); }
const work = cases[name], kept = []; const begin = status("VmRSS"); while (status("VmRSS") - begin < +live) for (let i = 0; i < 2000; i++) kept.push({ id: i, name: "n" + i, l: [i] });
const lives = status("VmRSS"), from = performance.now(), at = []; let s = 0, braked = "", last = from, longest = 0;
for (let i = 0; i < rounds; i++) { s += work(i); if (i % 50 === 49) { const m = status("VmRSS"); if (m > 1500) { braked = " BRAKED after " + i; break; } await new Promise(r => setImmediate(r)); } if (i % Math.ceil(rounds / 8) === 0) at.push(status("VmRSS")); const t = performance.now(); longest = Math.max(longest, t - last); last = t; }
const took = performance.now() - from, high = status("VmHWM"); await new Promise(r => setTimeout(r, 2000)); console.log(`lives ${lives} highest ${high} MB, on the way ${at.join(" ")}, after ${status("VmRSS")}, ${Math.round(took)} ms, longest ${longest.toFixed(1)} ms${braked}${s === 0.1 ? kept.length : ""}`);
