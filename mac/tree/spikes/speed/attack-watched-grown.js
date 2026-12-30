/** Where 0337 (an object counts for itself how often it had to copy a shared layout) meets 0410 (a layout that a remembered answer rests on belongs to one object): objects of 100 to 700 names that grow in turn, are asked about in the middle, are let go of by a thousand changes, are copied and share a layout again.
 *  `script.js <first> <count>`, one line for each program: number, a sum of all answers and states, questions, wrong ones against a twin that is always asked anew. The same in the stock `bun`. Engine alone and whole programs. */
const args = globalThis.process?.argv?.slice(2) ?? globalThis.scriptArgs?.slice(1) ?? [], [first = 1, count = 40] = args.map(Number), say = globalThis.console?.log ?? print, collect = () => globalThis.Bun?.gc?.(true); let state = 0, sum = 0, asked = 0, wrong = 0;
const below = n => { state = (Math.imul(state, 1103515245) + 12345) >>> 0; return (state >>> 8) % n; }, one = l => l[below(l.length)], note = v => { const s = typeof v + String(v); for (let i = 0; i < s.length; i++) sum = (Math.imul(sum, 31) + s.charCodeAt(i)) | 0; };
const walk = "let w = a; while (w) w = Object.getPrototypeOf(w); w = a; while (w) w = Object.getPrototypeOf(w); w = a; while (w) w = Object.getPrototypeOf(w);", bodies = ["return a.mark;", "return a.late;", "return 'late' in a;", "return a.constructor === t;", "return a instanceof t ? a.mark : a.n3;", "return Object.getPrototypeOf(a).last;", "return t.prototype.mark === 1;"];
const make = (body, extra) => new Function(`const o = { f(a, t) { ${extra} ${walk} ${body} } }; return (a, t) => o.f(a, t);`)(), names = Array.from({ length: 900 }, (_, i) => "n" + i), text = f => { try { const v = f(); return typeof v === "function" ? "f" : typeof v === "object" ? "o" : typeof v + String(v); } catch (e) { return e.name; } };
const program = number => {
  state = number * 7919; sum = asked = wrong = 0; collect(); const size = one([100, 126, 130, 200, 256, 300, 512, 700]), many = 2 + below(4), kind = below(4), shared = () => { const T = new Function("return function T() {}")(); if (kind === 0) T.prototype = { constructor: T, mark: 1 }; else if (kind === 1) T.prototype.mark = 1; else if (kind === 2) T.prototype = Object.assign(Object.create({ up: 1 }), { constructor: T, mark: 1 }); else T.prototype = { mark: 1 }; return T; };
  const Ts = Array.from({ length: many }, shared), Ps = Ts.map(T => T.prototype), as = Ts.map(T => new T()), quests = [0, 1, 2].map(() => one(bodies)).map(b => [make(b, ""), make(b, "arguments;")]), write = new Function("o", "k", "v", "o[k] = v;"), mark = new Function("o", "v", "o.mark = v;"), at = new Array(many).fill(0);
  const ask = times => { for (let q = 0; q < quests.length; q++) for (let i = 0; i < many; i++) { const right = text(() => quests[q][1](as[i], Ts[i])); note(right); for (let j = 0; j < times; j++) { asked++; if (text(() => quests[q][0](as[i], Ts[i])) !== right) wrong++; } } }, grow = (n, ahead) => { for (let s = 0; s < n; s++) for (let j = 0; j < many; j++) { const i = below(3) ? j : (j + s) % many; for (let e = 0; e < 1 + (i === 0 && s === 0 ? ahead : 0) && at[i] < size; e++) write(Ps[i], names[at[i]++], s); } };
  grow(size >> 1, below(3)); ask(12);
  for (let turn = 0; turn < 26; turn++) {
    const i = below(many), P = Ps[i];
    switch (below(13)) {
      case 0: case 1: case 2: grow(1 + below(40), below(3)); break; case 3: ask(20); break; case 4: for (let k = 0; k < 2300; k++) mark(P, k); break; case 5: { const c = { ...P }; write(c, "late", turn); mark(c, 9); note(Object.keys(c).length); break; } case 6: { const c = Object.assign(Object.create(Object.getPrototypeOf(P)), P), T = Ts[i]; T.prototype = Ps[i] = c; as[i] = new T(); break; } case 7: P.late = turn; break; case 8: delete P.late; break;
      case 9: { const { mark: m, ...rest } = P; write(rest, "late", m); for (let k = 0; k < 12; k++) write(rest, "r" + k, k); note(rest.late); break; } case 10: if (below(3) === 0) collect(); break; case 11: { const j = below(many), k = "both" + turn; write(Ps[i], k, 1); write(Ps[j], k, 2); write(Ps[(j + 1) % many], k, 3); break; } case 12: delete P[names[below(size)]]; break;
    }
    if (at.every(x => x >= size)) at.fill(size >> 1); ask(6);
  }
  for (let i = 0; i < many; i++) { note(Object.keys(Ps[i]).length); note(Object.keys(Ps[i]).slice(-3).join()); } say(`${number} ${sum} ${asked} ${wrong}`);
};
for (let n = first; n < first + count; n++) program(n);
say(`watched and grown done: ${count} from ${first}`);
