/** Who is kept alive by what JSON remembers (patches 0120 and 0122)? A layout holds its prototype. `node attack-json-held.js <case>`: prints how many payloads are still there and the private memory. Nothing here calls a collection before the numbers are taken. */
const vm = require("node:vm"), fs = require("node:fs");
const mb = () => (/Private_Dirty:\s+(\d+)/.exec(fs.readFileSync("/proc/self/smaps_rollup", "utf8"))[1] / 1024).toFixed(1);
const COUNT = 90, SIZE = 1 << 20, refs = [], which = process.argv[2] || "proto";
const cases = {
  proto(i) { const payload = new Uint8Array(SIZE).fill(1); refs.push(new WeakRef(payload)); const o = Object.create({ payload }); o.a = i; JSON.stringify(o); JSON.stringify(o); },
  class(i) { const payload = new Uint8Array(SIZE).fill(1); refs.push(new WeakRef(payload)); class Row { a = i; size() { return payload.length; } } JSON.stringify(new Row); JSON.stringify(new Row); },
  once(i) { const payload = new Uint8Array(SIZE).fill(1); refs.push(new WeakRef(payload)); const o = Object.create({ payload }); o.a = i; JSON.stringify(o); },
  never(i) { const payload = new Uint8Array(SIZE).fill(1); refs.push(new WeakRef(payload)); const o = Object.create({ payload }); o.a = i; },
  realmparse(i) { const c = vm.runInNewContext(`globalThis.payload = new Uint8Array(${SIZE >> 2}).fill(1); const r = JSON.parse('{"n${i}":{"m${i}":{"a":1}}}'); payload`); refs.push(new WeakRef(c)); },
  realmwrite(i) { const c = vm.runInNewContext(`globalThis.payload = new Uint8Array(${SIZE >> 2}).fill(1); const o = { a: 1 }; JSON.stringify(o); JSON.stringify(o); payload`); refs.push(new WeakRef(c)); },
  realm(i) { const c = vm.runInNewContext(`globalThis.payload = new Uint8Array(${SIZE >> 2}).fill(1); payload`); refs.push(new WeakRef(c)); },
};
const alive = () => refs.filter(r => r.deref()).length, start = mb();
(async () => {
  for (let i = 0; i < COUNT; i++) { cases[which](i); if (i % 10 === 9) await new Promise(r => setTimeout(r, 1)); }
  await new Promise(r => setTimeout(r, 20));
  const line = [which, "of", COUNT, "still there", alive(), "private MB", start, "to", mb()];
  await new Promise(r => setTimeout(r, 1500));
  line.push("| after 1.5 s of rest", alive(), mb());
  await 0; let junk = 0; for (let i = 0; i < 300000; i++) junk += [i, { i }].length;
  await new Promise(r => setTimeout(r, 5)); line.push("| after 300,000 short objects", alive(), mb());
  Bun.gc(true); await new Promise(r => setTimeout(r, 5)); line.push("| after a full collection", alive(), mb());
  console.log(line.join(" "));
})();
