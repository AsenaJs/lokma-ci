/** Random `map`, loops over iterators of lists and patterns, whose callbacks and steps change what runs. `<first> <how many> [alone]`. Each work runs twice from the same start: once as it is, and once in a form that never takes a short way: `map` of the general function through a species that is the same, iterators with a property of their own, patterns with default values that are never needed. Prints a number for each program. */
const [first, count, alone] = [Number(process.argv[2]) || 1, Number(process.argv[3]) || 50, process.argv[4] === "alone" || globalThis.attackAlone];
let seed = 1, hash = 0, wrong = 0; const random = n => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 11) % n; }, pick = l => l[random(l.length)];
const note = t => { for (let i = 0; i < t.length; i++) hash = (Math.imul(hash, 31) + t.charCodeAt(i)) | 0; };
class Sub extends Array {} const show = (v, d = 0) => (Array.isArray(v) ? `${v instanceof Sub ? "Sub" : ""}[${v.length}:${d > 2 ? "" : Object.keys(v).map(k => k + "=" + show(v[k], d + 1)).join()}]` : typeof v === "object" && v !== null ? "{" + (d > 2 ? "" : Object.keys(v).map(k => k + "=" + show(v[k], d + 1)).join()) + "}" : typeof v === "function" ? "f" : typeof v === "symbol" ? "symbol" : typeof v + v);
/** What a callback or the body of a loop does to the list, from a plan that both runs share. */
const deeds = { nothing() {}, push(l, i) { l.push("p" + i); }, pop(l) { l.pop(); }, cut(l, i) { l.length = Math.max(0, l.length - 1 - (i % 3)); }, grow(l) { l.length += 2; }, empty(l) { l.length = 0; }, delete(l, i) { delete l[i + 1]; }, write(l, i) { l[i + 1] = "w" + i; }, far(l, i) { l[i + 5] = "f"; }, shift(l) { l.shift(); }, unshift(l) { l.unshift("u"); }, reverse(l) { l.reverse(); }, getter(l, i) { Object.defineProperty(l, i + 1, { get: () => "g" + i, configurable: true, enumerable: true }); }, name(l) { l.x = 1; }, proto(l) { Object.setPrototypeOf(l, Sub.prototype); }, freeze(l) { Object.freeze(l); }, throw() { throw new Error("t"); }, splice(l, i) { l.splice(i, 1, 1, 2); } };
const lists = [() => [1, 2, 3, 4], () => [], () => ["a"], () => [1, , 3], () => new Array(4), () => [[1, 2], [3, 4], [5]], () => Array.from({ length: 40 }, (_, i) => i), () => Sub.from([1, 2, 3]), () => Object.assign([1, 2], { x: 1 }), () => [undefined, null, 0, "", NaN], () => [1.5, {}, [], () => 1], () => Object.freeze([1, 2]), () => { const l = [1, 2, 3]; l.length = 5; return l; }];
const works = {
  map(l, act, short) { const f = (x, i) => { act(l, i); return [x, i]; }; if (short) return l.map(f, 1); const len = l.length, r = new l.constructor[Symbol.species](len); for (let i = 0; i < len; i++) if (i in l) Object.defineProperty(r, i, { value: f.call(1, l[i], i, l), writable: true, enumerable: true, configurable: true }); return r; },
  loop(l, act, short, how) { const it = l[how](), r = []; if (!short) it.own = 1; let n = 0; for (const x of it) { r.push(x); act(l, n); if (++n > 60) break; } return r; },
  twice(l, act, short, how) { const it = l[how](), r = []; if (!short) it.own = 1; let n = 0; for (const x of it) { r.push(x); act(l, n++); if (n > 1) break; } for (const x of it) { r.push("then", x); if (++n > 60) break; } return r; },
  apart(l, act, short) { act(l, 0); if (short) { const [a, , b, c] = l; return [a, b, c]; } const [a = undefined, , b = undefined, c = undefined] = l; return [a, b, c]; },
  pairs(l, act, short) { const r = []; let n = 0; const it = l.entries(); if (!short) it.own = 1; if (short) for (const [i, x] of it) { r.push(i, x); act(l, n); if (++n > 60) break; } else for (const [i = undefined, x = undefined] of it) { r.push(i, x); act(l, n); if (++n > 60) break; } return r; },
  parameters(l, act, short) { const f = short ? ([a, b], i) => { act(l, i); return [a, b]; } : ([a = undefined, b = undefined], i) => { act(l, i); return [a, b]; }; return l.map(f); },
  swap(l, act, short) { let a = l[0], b = l[1]; act(l, 0); if (short) { [a, b] = [b, a]; [b, a] = [a, ...l]; } else { [a = undefined, b = undefined] = [b, a]; [b = undefined, a = undefined] = [a, ...l]; } return [a, b]; },
};
const once = (work, make, plan, short, how) => { const l = make(), act = (list, i) => { const deed = plan[i]; if (deed) deeds[deed](list, i); }; try { return show(works[work](l, act, short, how)) + show(l); } catch (e) { return "threw " + e.name + show(l); } };
for (let program = first; program < first + count; program++) {
  seed = program * 7919; hash = 0;
  for (let round = 0; round < 120; round++) {
    const work = pick(Object.keys(works)), make = pick(lists), how = pick(["entries", "keys", "values"]), plan = Array.from({ length: 6 }, () => (random(3) ? null : pick(Object.keys(deeds)))), x = once(work, make, plan, true, how);
    if (!alone) { const y = once(work, make, plan, false, how); if (x !== y && wrong++ < 6) console.log(`program ${program}, round ${round}, ${work} ${how} ${plan}: ${x.slice(0, 300)} instead of ${y.slice(0, 300)}`); }
    note(x);
  }
  console.log(program, hash);
}
console.log(wrong ? `WRONG ${wrong}` : "every list is right");
