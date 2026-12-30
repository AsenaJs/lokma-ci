/** Attacks the repair of 0256: plain objects are watched only with a `constructor` of their own, and a layout that nobody else counts is marked where it stands. `answers [seed]`: random objects that get and lose their `constructor`, are replaced, copied, written by code that is
 *  already translated, let go of and watched again, while remembered answers rest on them; what is right is read with Reflect. `vm [seed]`: the same with objects, functions and global objects of three contexts. `waits`: let go of by a thousand changes, a second later watched again.
 *  Runs in the engine alone (globalThis.PART, globalThis.WORD) and in a whole program. */
const args = globalThis.process?.argv?.slice(2) ?? [], say = globalThis.console?.log ?? globalThis.print, clock = typeof nanoseconds === "function" ? () => nanoseconds() / 1e6 : () => performance.now(), collect = () => (globalThis.Bun?.gc?.(true) ?? globalThis.gc?.());
const part = globalThis.PART ?? args[0] ?? "answers", word = globalThis.WORD ?? args[1] ?? "1";
let state = (Number(part === "waits" ? 1 : word) * 2654435761) >>> 0 || 1, wrong = 0, asked = 0, sum = 0, changes = 0;
const below = n => { state ^= state << 13; state >>>= 0; state ^= state >>> 17; state ^= state << 5; state >>>= 0; return state % n; }, pick = l => l[below(l.length)];
const realms = [globalThis]; if (part === "vm") { const vm = await import("node:vm"); for (let i = 0; i < 2; i++) realms.push(vm.runInContext("globalThis", vm.createContext({}))); }
const code = (...text) => new (pick(realms).Function)(...text), walk = "let w = a; while (w) w = Object.getPrototypeOf(w); w = a; while (w) w = Object.getPrototypeOf(w); w = t; while (w) w = Object.getPrototypeOf(w);" + " w = a; while (w) w = Object.getPrototypeOf(w);";
const text = v => typeof v === "function" ? "f" : typeof v === "object" && v ? "o" : typeof v + String(v), get = (o, k) => o == null ? undefined : Reflect.get(Object(o), k);
const isMade = (a, t) => { const p = get(t, "prototype"); for (let w = a === null || typeof a !== "object" && typeof a !== "function" ? null : Reflect.getPrototypeOf(a); w; w = Reflect.getPrototypeOf(w)) if (w === p) return true; return false; };
const questions = [["return a.mark;", a => get(a, "mark")], ["return a.n3;", a => get(a, "n3")], ["return a.late;", a => get(a, "late")], ["return 'late' in a;", a => Reflect.has(a, "late")], ["return a.constructor === t;", (a, t) => get(a, "constructor") === t], ["return a.constructor.mark;", a => get(get(a, "constructor") ?? {}, "mark")], ["return a instanceof t;", isMade], ["return a instanceof t ? t.mark : a.mark;", (a, t) => isMade(a, t) ? get(t, "mark") : get(a, "mark")], ["return t.prototype.mark;", (a, t) => get(get(t, "prototype"), "mark")], ["return Object.hasOwn(Object.getPrototypeOf(a), 'constructor');", a => Reflect.getOwnPropertyDescriptor(Reflect.getPrototypeOf(a), "constructor") !== undefined], ["return Object.getPrototypeOf(a).mark;", a => get(Reflect.getPrototypeOf(a), "mark")]];
const check = (what, a, b) => { asked++; const x = text(a), y = text(b); for (let i = 0; i < y.length; i++) sum = (Math.imul(sum, 31) + y.charCodeAt(i)) | 0; if (x !== y && wrong++ < 15) say(`WRONG ${what}: ${x} instead of ${y}`); };
const filled = (o, n) => { for (let i = 0; i < n; i++) o["n" + i] = i; o.mark = 1; return o; };
const world = () => {
  const n = pick([2, 5, 20, 63, 64, 66, 150, 600]), kind = below(7), above = filled({}, pick([1, 5, 70])); let T = code("return class T {}")(), P;
  if (kind === 0) P = filled(T.prototype, n); else if (kind === 1) { T = code("return function T() {}")(); P = T.prototype = filled({}, n); } else if (kind === 2) { T = code("return function T() {}")(); P = T.prototype = filled({ constructor: T }, n); } else if (kind === 3) { P = filled(T.prototype, n); for (let i = 0; i < 4; i++) delete P["n" + i]; } else if (kind === 4) { T = code("return function T() {}")(); P = T.prototype = filled(Object.create(above), n); } else if (kind === 5) { T = code("return function T() {}")(); P = T.prototype = Object.assign(Object.create(null), filled({}, n)); } else { const U = code("return class U {}")(); filled(U.prototype, 3); T = code("U", "return class T extends U {}")(U); P = filled(T.prototype, n); }
  T.mark = 1; const others = Array.from({ length: 2 }, () => { const O = code("return class O {}")(); filled(O.prototype, 5); O.mark = 2; return O; }), make = () => Reflect.construct(T, []);
  return { T, P, above, others, values: [make(), Object.create(make()), filled(make(), 3)], make };
};
const writers = () => ({ mark: code("o", "v", "o.mark = v;"), n3: code("o", "v", "o.n3 = v;"), late: code("o", "v", "o.late = v;"), key: code("o", "k", "v", "o[k] = v;"), drop: code("o", "k", "return delete o[k];"), maker: code("o", "v", "o.constructor = v;"), sum: code("o", "v", "o.mark += v; return o.n3;") });
const round = (turns, often, shared) => {
  const w = world(), W = shared ?? writers(), asks = Array.from({ length: 4 }, () => pick(questions)).map(([body, right]) => ({ body, right, is: code(`const o = { f(a, t) { ${walk} ${body} } }; return (a, t) => o.f(a, t);`)() })), objects = () => pick([w.P, w.P, w.P, w.T, w.above, w.others[0].prototype, w.others[1], pick(w.values)]);
  if (below(2)) for (let i = 0; i < 300; i++) W[pick(["mark", "n3"])](w.P, i);
  const ask = times => { for (let i = 0; i < times; i++) { const q = pick(asks), a = pick(w.values), t = below(5) ? w.T : w.others[0]; if (Reflect.getPrototypeOf(a) === null) continue; let got; try { got = q.is(a, t); } catch (e) { got = "threw"; } let right; try { right = q.right(a, t); } catch { right = "threw"; } if (q.body.includes("instanceof") && (typeof get(t, "prototype") !== "object" || !get(t, "prototype"))) continue; if (q.body.includes("constructor.mark") && get(a, "constructor") == null) continue; if (q.body.includes("t.prototype.mark") && get(t, "prototype") == null) continue; check(q.body, got, right); } };
  collect(); ask(300);
  for (let turn = 0; turn < turns; turn++) {
    const o = objects(), v = below(1000); changes++;
    try {
      switch (below(24)) {
        case 0: W.mark(o, v); break; case 1: W.n3(o, v); break; case 2: W.late(o, v); break; case 3: W.drop(o, "late"); break; case 4: W.maker(o === w.T ? w.P : o, pick([w.T, w.others[0], w.others[1]])); break; case 5: delete w.P.constructor; break;
        case 6: Object.defineProperty(w.P, "constructor", { value: pick([w.T, w.others[1]]), writable: true, enumerable: !!below(2), configurable: true }); break; case 7: { const c = pick([w.T, w.others[0]]); Object.defineProperty(w.P, "constructor", { get() { return c; }, enumerable: false, configurable: true }); break; }
        case 8: { const c = { ...o }; check("copy", c.mark, Object.hasOwn(o, "mark") ? o.mark : c.mark); W.mark(c, v); W.late(c, v); break; } case 9: { const c = Object.assign(Object.create(w.above), o); w.values[below(3)] = c; W.mark(c, v); break; } case 10: Object.assign(o, { mark: v, late: v + 1 }); break; case 11: Object.assign(o, { constructor: w.others[0], n3: v }); break;
        case 12: { const old = w.P; w.P = filled(below(2) ? {} : { constructor: w.T }, below(80)); Reflect.set(w.T, "prototype", w.P); w.values[below(3)] = w.make(); W.mark(old, v); break; } case 13: { const c = { ...w.P }; if (below(2)) c.constructor = w.T; Reflect.setPrototypeOf(pick(w.values), c); break; }
        case 14: Reflect.setPrototypeOf(w.P, pick([w.above, w.others[0].prototype, Object.prototype])); break; case 15: for (let i = 0; i < 60; i++) W.mark(o, i); break; case 16: for (let i = 0; i < 40; i++) W.key(o, "k" + i, i); break; case 17: for (let i = 0; i < 40; i++) W.drop(o, "k" + i); break;
        case 18: for (let i = 0; i < 60; i++) W.sum(o, 1); break; case 19: w.values[below(3)] = w.make(); break; case 20: { const c = structuredClone(Object.fromEntries(Object.entries(o).filter(e => typeof e[1] === "number"))); W.mark(c, v); W.late(c, v); break; } case 21: { const g = pick(realms); g.mark = v; break; }
        case 22: if (below(6) === 0) collect(); else for (const k in o) if (k === "mark") o[k] = v; break; case 23: { const { mark, ...rest } = o; W.n3(rest, v); W.late(rest, v); if (below(2)) Object.freeze(rest); break; }
      }
    } catch (e) { if (!(e instanceof TypeError) && e?.name !== "TypeError") throw e; }
    ask(often);
  }
};
const structuredClone = globalThis.structuredClone ?? (o => JSON.parse(JSON.stringify(o)));
if (part === "waits") for (let i = 0; i < 6; i++) {
  const shared = writers(), T = class {}, P = filled(T.prototype, [3, 70, 300][i % 3]), a = new T(), ask = code(`const o = { f(a, t) { ${walk} return a.mark; } }; return (a, t) => o.f(a, t);`)(), many = (n, from) => { for (let k = 0; k < n; k++) { changes++; shared.mark(P, from + k); if (k % 40 === 0) { for (let j = 0; j < 30; j++) check("waits", ask(a, T), from + k); still(); if (k % 80 === 0) { slow(P, from + k); still(); } } } };
  const quiet = code(`const o = { f(a, t) { ${walk} return a.n2; } }; return (a, t) => o.f(a, t);`)(), slow = code("o", "v", "o.n2 = v;"), still = () => { for (let j = 0; j < 30; j++) check("quiet", quiet(a, T), P.n2); };
  for (let j = 0; j < 400; j++) { check("before", ask(a, T), 1); check("quiet before", quiet(a, T), 2); }
  for (let again = 0; again < 3; again++) { many(3000, again * 10000); if (i > 2) { P["late" + again] = 1; delete P["late" + again]; } const until = clock() + 1050; let k = 0; while (clock() < until) k++; many(1200, 5000 + again * 10000); for (let j = 0; j < 400; j++) check("after", ask(a, T), again * 10000 + 6199); }
} else { const shared = writers(); for (let r = 0; r < 160; r++) round(120, r % 4 === 3 ? 1 : 12, r % 2 ? shared : null); }
say(`in place done: ${changes} changes, ${asked} questions, ${wrong} wrong, sum ${sum}`);
