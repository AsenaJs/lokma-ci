/** 0205: the account of a function that only looks counts its answers in 32 bits, and what it has missed never fades. So after 2^32 answers it looks as if there had been none, and a miss before there are four for each old miss switches the function off for good. Nanoseconds for a question: at the start, after so many answers that the count has
 *  just begun anew, and after 200 new kinds more. MISSES=25000 first, each behind 40 answers, which any account allows: with fewer the window is over before the new kinds come. Some 74 seconds. A program that halves both sides stays as fast (measured by the adversary for the properties, 25 December: 9.0 -> 55.6 ns before 0257, none with it).
 *  attack-asked-run-over.mjs [answers in millions, 4292] */
const millions = Number(process.argv[2] ?? 4292), misses = Number(process.env.MISSES ?? 25000), kind = Symbol("kind"), klass = name => { const K = class {}; K[kind] = name; return K; }, T = klass(1);
const asks = new Function("T", "key", `const is = function (a, t) { if (!a || typeof a !== "object") return false; if (a instanceof t) return true; if (!Object.prototype.hasOwnProperty.call(t, key)) return false; let c = Object.getPrototypeOf(a).constructor; while (c) { if (key in c && c[key] === t[key]) return true; c = Object.getPrototypeOf(c); } return false; };
  return (v, n) => { let sum = 0; for (let i = 0; i < n; i++) sum += is(v, T) ? 1 : 0; return sum; };`)(T, kind);
const known = new (klass(2))(), fresh = Array.from({ length: misses + 200 }, (_, i) => new (klass(i + 3))());
let sink = 0; const time = what => { let best = Infinity; for (let r = 0; r < 5; r++) { const t = performance.now(); sink += asks(known, 200000); best = Math.min(best, (performance.now() - t) * 5); } console.log(`${what}: ${best.toFixed(1)} ns`); };
for (let i = 0; i < 100; i++) sink += asks(known, 100);
for (let i = 0; i < misses; i++) sink += asks(known, 40) + asks(fresh[i], 1);
time(`after ${misses} new kinds`);
const t = performance.now(); for (let i = 0; i < millions; i++) sink += asks(known, 1e6);
console.log(`${millions} million answers in ${((performance.now() - t) / 1000).toFixed(0)} s`);
time("then"); for (let i = 0; i < 200; i++) sink += asks(fresh[misses + i], 1);
time("and after 200 new kinds more"); console.log(`run over done ${sink === 0}`);
