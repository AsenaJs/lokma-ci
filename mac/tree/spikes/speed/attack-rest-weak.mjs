/** What a program can see of small collections that rest (0360): how many of 2,000 rings that died are gone, by `WeakRef` and by `FinalizationRegistry`. A stretch that only keeps comes first, so that the collector rests, then
 *  the rings among more that is kept, then the ways a program waits or asks. `attack-rest-weak.mjs [MB kept first]`. */
const first = Number(process.argv[2] ?? 20), kept = [], sleep = n => new Promise(r => setTimeout(r, n));
const keep = n => { for (let i = 0; i < n; i++) kept.push({ i, name: "n" + i, list: [i] }); };
let told = 0; const registry = new FinalizationRegistry(() => { told++; }), refs = [];
const ring = i => { const a = { i, other: null }, b = { a }; a.other = b; refs.push(new WeakRef(a)); registry.register(a, i); };
const gone = () => refs.filter(r => r.deref() === undefined).length;
const say = what => console.log(what.padEnd(46), "refs gone", String(gone()).padStart(5), " told", String(told).padStart(5));
keep(first * 5000); await sleep(10);
for (let i = 0; i < 2000; i++) { ring(i); keep(30); }
await sleep(10); say("after the rings");
keep(20000); await sleep(10); say("20,000 more objects");
await sleep(1500); say("1.5 s of quiet");
Bun.gc(false); await sleep(50); say("Bun.gc(false)");
Bun.gc(true); await sleep(50); say("Bun.gc(true)");
await sleep(50); say("the end");
if (kept.length === 0) console.log(refs);
