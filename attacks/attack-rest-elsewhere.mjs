/** What a rest of the small collections (0360) must not make slower: `attack-rest-elsewhere.mjs <case> <turns>`. Prints DONE, the turns and the milliseconds; the instructions are counted from outside. */
const [name = "list", count = "20000"] = process.argv.slice(2), turns = Number(count);
const ring = i => { const a = { i, other: null, text: "r" + i }, b = { a, list: [i, i] }; a.other = b; return a; };
const old = []; let queue = [], sum = 0;
const build = n => { for (let i = 0; i < n; i++) old.push({ i, list: [i], next: old.at(-1) ?? null }); };
const cases = {
  "rings, nothing alive": [0, i => { for (let k = 0; k < 10; k++) sum += ring(i).i; }],
  "rings, 100,000 alive": [100000, i => { for (let k = 0; k < 10; k++) sum += ring(i).i; }],
  "rings, 400,000 alive": [400000, i => { for (let k = 0; k < 10; k++) sum += ring(i).i; }],
  "a ring among 30 kept": [100000, i => { ring(i); for (let k = 0; k < 30; k++) old[(i * 31 + k) % old.length] = { i, list: [k], next: null }; }],
  "a ring among 30 kept, 400,000 alive": [400000, i => { ring(i); for (let k = 0; k < 30; k++) old[(i * 31 + k) % old.length] = { i, list: [k], next: null }; }],
  "kept, then rings, in turns of 1,000": [100000, i => { if (i % 2000 < 1000) for (let k = 0; k < 10; k++) old[(i * 11 + k) % old.length] = { i, list: [k], next: null }; else for (let k = 0; k < 10; k++) sum += ring(i).i; }],
  "rings that live for 5,000 others": [100000, i => { for (let k = 0; k < 10; k++) queue[(i * 10 + k) % 5000] = ring(i); }],
  "rings that live for 60,000 others": [100000, i => { for (let k = 0; k < 10; k++) queue[(i * 10 + k) % 60000] = ring(i); }],
  "closures that hold themselves": [100000, i => { for (let k = 0; k < 10; k++) { let n = i; const f = () => (n++ < 0 ? f : n); sum += f(); } }],
  "promises with their own": [100000, i => { for (let k = 0; k < 10; k++) { const p = Promise.withResolvers(); p.promise.mine = p; p.resolve(k); } }],
  "only kept": [100000, i => { for (let k = 0; k < 10; k++) old[(i * 11 + k) % old.length] = { i, list: [k], next: null }; }],
  "nothing for the collector": [100000, i => { for (let k = 0; k < 10; k++) sum += { i, list: [k] }.list.length; }],
};
if (name === "list") { console.log(Object.keys(cases).join("\n")); process.exit(0); }
const [alive, work] = cases[name]; build(alive); const from = performance.now(); let longest = 0, last = from;
for (let i = 0; i < turns; i++) { work(i); if (i % 100 === 99) { const t = performance.now(); longest = Math.max(longest, t - last); last = t; } if (i % 1000 === 999) await new Promise(r => setImmediate(r)); }
console.log(`DONE ${turns} ${(performance.now() - from).toFixed(1)} longest ${longest.toFixed(1)} ${sum > -1 && queue.length >= 0}`);
