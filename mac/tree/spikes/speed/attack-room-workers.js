/** Workers that start, make functions, let them die and end, some by themselves and some by `terminate()` in the middle, while the first thread and the others do the
 *  same: `script.js <rounds> <workers at a time>`. Every thread has a region of its own, the first one the large one. One line for each round, the last line says how many. */
const [rounds = 8, width = 3] = process.argv.slice(2).map(Number);
const body = `
let state = 0;
const next = () => { state = (state + 0x6d2b79f5) | 0; let t = Math.imul(state ^ (state >>> 15), 1 | state); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const below = n => Math.floor(next() * n), many = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
const thing = { a: 1, b: { c: 2 }, l: [3, 4] };
const make = n => { const size = 1 + below(12), kind = below(5), code = [many(size, () => "t += o.a; "), many(size, () => "t += o.b.c - 1; "), many(size, i => "t += { k" + i + ": 1.5 }.k" + i + " - 0.5; "), many(size, () => "t += (() => o.a)(); "), many(size, () => "try { t += o.a; } finally { t += 0; } ")][kind];
  return { f: new Function("return function (o) { let t = " + n + "; " + code + "return t; }")(), g: new Function("return function* (o) { let t = " + n + "; yield; " + code + "yield t; }")(), right: n + size }; };
const work = (seed, steps) => { state = seed; let wrong = 0, sum = 0, living = [], waiting = [];
  for (let i = 0; i < steps; i++) { const one = make(i); living[below(6)] = one; const it = one.g(thing); it.next(); waiting.push([it, one.right]); one.g = undefined;
    for (const x of living) if (x) for (let k = 0; k < 3; k++) { const v = x.f(thing); sum = (sum * 31 + v) | 0; if (v !== x.right) wrong++; }
    if (waiting.length > 5) { const [old, right] = waiting.shift(), { value } = old.next(); sum = (sum * 31 + value) | 0; if (value !== right) wrong++; } }
  return [sum, wrong]; };
`;
const url = URL.createObjectURL(new Blob([body + `onmessage = ({ data: [seed, steps] }) => { postMessage(["begun"]); postMessage(["done", ...work(seed, steps)]); if (seed % 2) process.exit(0); };`]));
const work = new Function(body + "return work;")();
let ended = 0, stopped = 0, wrong = 0;
for (let round = 0; round < rounds; round++) {
  const all = Array.from({ length: width }, (_, i) => new Promise(done => {
    const worker = new Worker(url), stops = (round + i) % 3 === 0, seed = round * 10 + i;
    let answer = "none";
    worker.onmessage = ({ data }) => { if (data[0] === "begun") { if (stops) setTimeout(() => worker.terminate(), (seed * 7) % 60); return; } answer = data.slice(1).join(); if (data[2]) wrong++; if (!stops && seed % 2 === 0) worker.terminate(); };
    worker.onerror = e => { answer = "error " + e.message; wrong++; };
    worker.addEventListener("close", () => { stops ? stopped++ : ended++; done(stops ? "stopped" : answer); });
    worker.postMessage([seed, stops ? 100000 : 60]);
  }));
  const mine = [];
  for (let k = 0; k < 6; k++) { const [sum, bad] = work(round * 100 + k, 15); mine.push(sum); wrong += bad; await new Promise(done => setTimeout(done, 3)); }
  console.log(`round ${round}: ${mine.join()} | ${(await Promise.all(all)).join(" ")}`);
}
console.log(`workers done: ${ended} ended, ${stopped} stopped, ${wrong} wrong`);
process.exit(0);
