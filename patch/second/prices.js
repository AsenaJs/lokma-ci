/// The price of single operations in ns: each loop runs for about 60 ms, three times after a warm-up, the best counts. `empty` is the loop itself.
/// Results go into `sink`, so that no compiler can leave the work out.
let sink = 0;
globalThis.performance ??= { now: () => os.now() / 1000 }; globalThis.keep = x => { sink = x; };
class Point { constructor(x, y) { this.x = x; this.y = y; } sum() { return this.x + this.y; } get both() { return this.x; } }
class Deep extends Point { constructor(x, y) { super(x, y); this.z = 1; } }
const shapes = Array.from({ length: 16 }, (_, i) => { const o = {}; for (let k = 0; k < i; k++) o["f" + k] = k; o.value = i; return o; });
const add = (a, b) => a + b;
const big = Object.fromEntries(Array.from({ length: 30 }, (_, i) => ["key" + i, i]));
const row = { id: 1, name: "a", city: "b", total: 2.5, note: "c" };
const list = Array.from({ length: 64 }, (_, i) => i), points = list.map(i => new Point(i, i)), names = Object.keys(big), map = new Map(names.map(n => [n, 1]));
const functions = Array.from({ length: 8 }, (_, i) => new Function("a", `return a + ${i}`));
const text = "The quick brown fox jumps over the lazy dog & <b>".repeat(4);
const recursion = n => (n < 2 ? n : recursion(n - 1) + recursion(n - 2));
const loops = {
  empty: n => { let s = 0; for (let i = 0; i < n; i++) s ^= i; return s; },
  "add numbers": n => { let s = 0.5; for (let i = 0; i < n; i++) s = s * 0.99 + i; return s; },
  "read a property": n => { let s = 0; const p = points[3]; for (let i = 0; i < n; i++) s += p.x; return s; },
  "read, 16 shapes": n => { let s = 0; for (let i = 0; i < n; i++) s += shapes[i & 15].value; return s; },
  "write a property": n => { const p = points[3]; for (let i = 0; i < n; i++) p.x = i; return p.x; },
  "read an element": n => { let s = 0; for (let i = 0; i < n; i++) s += list[i & 63]; return s; },
  "call a function": n => { let s = 0; for (let i = 0; i < n; i++) s = add(s, i); return s; },
  "call one of 8": n => { let s = 0; for (let i = 0; i < n; i++) s = functions[i & 7](i); return s; },
  "call a method": n => { let s = 0; for (let i = 0; i < n; i++) s += points[i & 63].sum(); return s; },
  "recursion": n => { let s = 0; for (let i = 0; i < n; i += 1973) s += recursion(15); return s; },
  "new {x, y}": n => { let s; for (let i = 0; i < n; i++) keep(s = { x: i, y: i }); return s; },
  "new Point": n => { let s; for (let i = 0; i < n; i++) keep(s = new Point(i, i)); return s; },
  "new Deep": n => { let s; for (let i = 0; i < n; i++) keep(s = new Deep(i, i)); return s; },
  "new [a, b]": n => { let s; for (let i = 0; i < n; i++) keep(s = [i, i]); return s; },
  "new closure": n => { let s; for (let i = 0; i < n; i++) keep(s = () => i); return s; },
  "spread object": n => { let s; for (let i = 0; i < n; i++) keep(s = { ...row, id: i }); return s; },
  "push, 64 long": n => { let a = []; for (let i = 0; i < n; i++) { a.push(i); if (a.length === 64) a = []; } return a; },
  "map(x => x + 1), each": n => { let a = list; for (let i = 0; i < n; i += 64) keep(a = list.map(x => x + 1)); return a; },
  "for of, each": n => { let s = 0; for (let i = 0; i < n; i += 64) for (const x of list) s += x; return s; },
  "Map.get": n => { let s = 0; for (let i = 0; i < n; i++) s += map.get(names[i % 30]); return s; },
  "object[name]": n => { let s = 0; for (let i = 0; i < n; i++) s += big[names[i % 30]]; return s; },
  "for in, each": n => { let s = 0; for (let i = 0; i < n; i += 5) for (const k in row) if (Object.prototype.hasOwnProperty.call(row, k)) s++; return s; },
  "concat texts": n => { let s = ""; for (let i = 0; i < n; i++) { s += "abc"; if (s.length > 3000) { keep(s.charCodeAt(5)); s = ""; } } return s; },
  "charCodeAt": n => { let s = 0; for (let i = 0; i < n; i++) s += text.charCodeAt(i % 196); return s; },
  "compare texts": n => { let s = 0; for (let i = 0; i < n; i++) if (names[i % 30] === "key17") s++; return s; },
  "/x/.test": n => { let s = 0; const r = /["'&<>]/; for (let i = 0; i < n; i++) if (r.test(names[i % 30])) s++; return s; },
  "switch, 30 texts": n => { let s = 0; for (let i = 0; i < n; i++) switch (names[i % 30]) { case "key1": s += 1; break; case "key5": s += 2; break; case "key9": s += 3; break; case "key14": s += 4; break; case "key19": s += 5; break; case "key25": s += 6; break; case "key29": s += 7; } return s; },
  "try, no throw": n => { let s = 0; for (let i = 0; i < n; i++) { try { s = add(s, i); } catch { s = 0; } } return s; },
};
const wanted = undefined;
let empty = 0;
const result = {};
for (const [name, loop] of Object.entries(loops)) {
  if (wanted && !name.includes(wanted) && name !== "empty") continue;
  let n = 1000, best = Infinity;
  for (;;) { const t = performance.now(); keep(loop(n)); if (performance.now() - t > 8) break; n *= 2; }
  for (let i = 0; i < 3; i++) { const t = performance.now(); keep(loop(n)); best = Math.min(best, (performance.now() - t) * 1e6 / n); }
  result[name] = best;
}
print(JSON.stringify(result));
