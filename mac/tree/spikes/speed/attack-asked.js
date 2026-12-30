/**
 * Random worlds for questions with a jump behind them: `if (is(value, Class))`, where `is`, `Class` and what `is` reads are captured variables. Between the questions anything changes that an answer can rest on.
 * Each program is text of its own, so each is translated anew. Prints one line for each program; the interpreter, machine code and the stock bun have to print the same.
 *   SEED=1 COUNT=300 <program> spikes/speed/attack-asked.js        ONLY=<number> SHOW=1 prints one program and each of its steps        in attack-unit FIRST and COUNT
 * A whole program keeps only answers that are worth it, so few places answer there. attack-asked-alone.sh runs this in the engine alone, which keeps all of them.
 */
const env = globalThis.process?.env ?? {}, args = globalThis.process?.argv ?? [], first = Number(env.SEED ?? args[2] ?? 1) || 1, count = Number(env.COUNT ?? args[3] ?? 300) || 300, only = env.ONLY, shows = Boolean(env.SHOW);
/// Names that the engine keeps: a text made at run time is no answer that lives long.
const words = ["k0", "k1", "k2", "k3"];
let state = 0;
const random = n => { state = (state + 0x6d2b79f5) | 0; let t = Math.imul(state ^ (state >>> 15), 1 | state); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) % n; };
const pick = list => list[random(list.length)];
const key = Symbol("key"), other = Symbol("other");
let read = key, second = "flag";
const functions = {
  instance: (v, t) => v instanceof t,
  named: (v, t) => { if (!v || typeof v !== "object") return false; if (v instanceof t) return true; if (!Object.prototype.hasOwnProperty.call(t, read)) throw new Error("no kind"); let c = Object.getPrototypeOf(v).constructor; while (c) { if (read in c && c[read] === t[read]) return true; c = Object.getPrototypeOf(c); } return false; },
  has: (v, t) => read in t,
  flagged: (v, t) => t[second] === true && v instanceof t,
  two: (v, t) => { if (v === undefined) return read in t; return second in t; },
  own: (v, t) => v !== null && v !== undefined && Object.prototype.hasOwnProperty.call(t, read),
  above: (v, t) => { if (v === null || v === undefined) return false; return Object.getPrototypeOf(v) === t.prototype; },
  text: (v, t) => { if (v instanceof t) return "yes"; return ""; },
  value: (v, t) => { if (t[read]) return v instanceof t; return t[read]; },
};
const forms = [
  "(v, w) => { if (is(v, T)) return 1; return 2; }",
  "(v, w) => { if (!is(v, T)) return 1; return 2; }",
  "(v, w) => is(v, T) && is(w, U) ? 1 : 2",
  "(v, w) => { if (is(v, T) || is(v, U)) return 1; return 2; }",
  "(v, w) => { let n = 0; while (is(v, T) && n < 5) n++; return n; }",
  "(v, w) => { let n = 0; do n++; while (n < 4 && is(v, U)); return n; }",
  "(v, w) => { let n = 0; do n++; while (n > 9 || is(n < 3 ? v : w, T) && n < 7); return n; }",
  "(v, w) => [is(v, T) ? 'a' : 'b', { w }.w === w, is(w, T) ? 'c' : 'd', `${is(v, U) ? 1 : 0}`].join()",
  "(v, w) => { try { if (is(v, T)) return 'x'; } catch (e) { return e.name; } finally { if (is(w, U)) n++; } return 'y'; }",
  "(v, w) => { let sum = 0; for (const each of [v, w, v, undefined, null]) if (is(each, T)) sum += 1; else sum += 10; return sum; }",
  "function (v, w) { v = w; if (is(v, T)) return 1; return () => v; }",
  "(v, w) => { const later = () => v; if (is(v, T)) return typeof later; return 'z'; }",
  "(v, w) => [...(function* () { if (is(v, T)) yield 1; yield 2; if (is(w, T)) yield 3; })()].join()",
  "() => { if (is(T, T)) return 1; return 2; }",
  "() => { if (is(kept, T)) return 1; return 2; }",
  "(v, w) => (is(v, T) ? is(w, U) ? 1 : 2 : is(w, T) ? 3 : 4)",
  "(v, w) => { const said = is(v, T); return said ? 1 : 2; }",
  "(v, w) => { switch (true) { case w === 1: return 0; default: if (is(v, U)) return 1; } return 2; }",
  "(v, w) => { let x = { w }; if (is(v, T) || (x = [v], is(w, U))) return x === w ? 3 : Array.isArray(x) ? 1 : 4; x = 5; return x; }",
  "(v, w) => { let x = [w]; if (!is(v, T) && (x = { v }, is(w, T))) return x.v === v ? 3 : 1; return Array.isArray(x) ? 5 : 6; }",
  "(v, w) => { let n = 0; for (const each of [v, w, w, v]) { if (!is(each, T)) continue; n++; } return n; }",
  "(v, w) => { if (is(v, T)) { let a = w; return is(a, U) ? a === w : 2; } return 0; }",
  "(v, w) => { const f = (a, b, c) => [a, b, c].join(); return f(w === v, `${1}x`, is(v, T) && is(w, T) ? f(1, 2, is(w, U) ? 3 : 4) : null); }",
];
const describe = r => (typeof r === "function" ? "function" : String(r));
const outcome = work => { try { return describe(work()); } catch (e) { return e instanceof Error ? e.name : String(e); } };
function program(number) {
  state = number * 7919;
  read = key; second = "flag";
  const names = Object.keys(functions), chosen = Array.from({ length: 2 + random(4) }, () => pick(forms)), seen = [];
  const make = i => { const above = i && random(2) ? classes[random(i)] : null; const C = above ? class extends above {} : class {}; if (random(4)) C[key] = words[random(4)]; if (!random(3)) C[other] = 1; if (random(2)) C.flag = Boolean(random(3)); return C; };
  const classes = []; for (let i = 0; i < 5; i++) classes.push(make(i));
  const values = classes.map(C => new C()).concat([undefined, null, {}, 5, "text", [], Object.create(null), () => 1]);
  const text = `let n = 0, kept = start.kept; let is = start.is, T = start.T, U = start.U;
    const first = v => is(v, T), firstOther = v => is(v, U), callers = [${chosen.join(", ")}];
    return { callers, first, firstOther, set is(f) { is = f; }, set T(c) { T = c; }, set U(c) { U = c; }, set kept(v) { kept = v; } };`;
  let is = pick(names);
  const w = new Function("start", text)({ is: functions[is], T: classes[0], U: classes[random(5)], kept: values[0] });
  if (shows) console.log(is, chosen.join("\n  "));
  for (let i = 0; i < 60; i++) for (const v of values.slice(0, 2 + random(6))) { outcome(() => w.first(v)); outcome(() => w.firstOther(v)); }
  const changes = [
    () => Object.setPrototypeOf(pick(classes).prototype, random(4) ? pick(classes).prototype : random(2) ? Object.prototype : null),
    () => Object.setPrototypeOf(values[random(5)], pick(classes).prototype),
    () => { pick(classes)[key] = words[random(4)]; },
    () => delete pick(classes)[random(2) ? key : other],
    () => { pick(classes).flag = random(3) === 0 ? "text" : Boolean(random(2)); },
    () => { const C = pick(classes); if (random(2)) Object.defineProperty(C, Symbol.hasInstance, { value: v => v === 5 || (v?.x ?? false), configurable: true }); else delete C[Symbol.hasInstance]; },
    () => { is = pick(names); w.is = functions[is]; },
    () => { w.is = pick([(v, t) => v === 5, () => "", 5, functions.instance.bind(null), new Proxy(functions.instance, {}), functions[is]]); },
    () => { w.T = pick(classes); },
    () => { w.U = pick(classes); },
    () => { w.T = random(3) ? classes[0] : pick([5, {}, null, classes[0].bind(null)]); },
    () => { read = pick([key, other, key, Symbol("new")]); },
    () => { second = pick(["flag", "name", "nothing"]); },
    () => { pick(classes).prototype.constructor = random(5) ? pick(classes) : undefined; },
    () => { const i = random(5); values[i] = new classes[random(5)](); },
    () => { const i = random(5); classes[i] = make(i); values[random(5)] = new classes[i](); if (random(2)) w.T = classes[i]; },
    () => { for (let i = 0; i < 40; i++) { class More {} functions.instance(new More(), More); outcome(() => functions.named({}, classes[random(5)])); } },
    () => { if (globalThis.Bun?.gc) Bun.gc(true); },
    () => { const C = pick(classes); Object.defineProperty(C, key, random(2) ? { get() { return "k1"; }, configurable: true } : { value: "k2", writable: true, configurable: true }); },
    () => { if (random(2)) Object.prototype[read] = 1; else for (const each of [key, other]) delete Object.prototype[each]; },
    () => { w.kept = pick(values); },
    () => { values[random(5)].x = random(2) === 0; },
    () => { if (!random(4)) Object.freeze(pick(classes)); },
  ];
  for (let round = 0; round < 50; round++) {
    if (random(3) === 0) { const i = random(changes.length), said = outcome(() => { changes[i](); return ""; }); if (shows) console.log(`round ${round}: change ${i} ${said}`); if (said) seen.push(said); }
    for (let i = 0; i < w.callers.length; i++) {
      const v = pick(values), u = pick(values), times = random(3) ? 1 + random(3) : 12;
      let last; for (let k = 0; k < times; k++) { const said = outcome(() => w.callers[i](v, u)); if (said !== last) seen.push(last = said); }
      if (shows) console.log(`round ${round}: caller ${i} with ${values.indexOf(v)}, ${values.indexOf(u)}: ${last}`);
    }
  }
  for (const each of [key, other, read]) delete Object.prototype[each];
  let hash = 0; for (const each of seen) for (let i = 0; i < each.length; i++) hash = (Math.imul(hash, 31) + each.charCodeAt(i)) | 0;
  return `${number} ${seen.length} ${hash >>> 0}`;
}
if (only !== undefined) console.log(program(Number(only)));
else for (let i = first; i < first + count; i++) console.log(program(i));
