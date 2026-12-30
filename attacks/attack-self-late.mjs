/** When objects die that only their own functions hold, if the text of a function changes its habit (engine patch 0341): `attack-self-late.mjs [births per turn, one of 0,1,5,40]`. 60 objects of a kind are made and let go at once; then a turn of the event loop every 5 ms, each with so many births of a usual kind, and nobody asks for a collection.
 *  Printed: how many of the 60 still live after 50, 250, 1,000 and 2,500 ms, and after a collection. The stock `bun` waits for its collector, so compare the program with the patch and the one without. Every loop has an end of its own. */
const load = Number(process.argv[2] ?? 5), other = { other: true }, wait = ms => new Promise(done => setTimeout(done, ms));
class Usual { f = () => this; } const text = () => new Function("return (a, b, c) => () => [a, b, c]")();
const kinds = {
  "as from the first object on": () => { const t = text(); return () => new (class { f = t(1, this, 2); })(); },
  "held nothing 40 times before": () => { const t = text(), C = class { f = t(1, this.who, 2); }; for (let i = 0; i < 40; i++) new (class { who = other; f = t(1, other, 2); })(); return () => new (class { f = t(1, this, 2); })(); },
  "the same beside one that holds": () => { const t = text(); for (let i = 0; i < 40; i++) new (class { f = t(1, other, 2); })(); return () => new (class { g = () => this; f = t(1, this, 2); })(); },
  "one place, then two": () => { const t = text(); for (let i = 0; i < 40; i++) new (class { f = t(this, 1, 2); })(); return () => new (class { f = t(this, 1, this); })(); },
  "one place, then another": () => { const t = text(); for (let i = 0; i < 40; i++) new (class { f = t(this, 1, 2); })(); return () => new (class { f = t(1, this, 2); })(); },
  "every third holds": () => { const t = text(); let n = 0; for (let i = 0; i < 40; i++) new (class { f = t(1, other, 2); })(); return () => new (class { f = n++ % 3 ? t(1, other, 2) : t(1, this, 2); })(); },
  "one more, added later": () => { const t = text(); return () => { const q = new Usual(); q.more = t(q, 1, 2); return q; }; },
  "one more of a text that held nothing": () => { const t = text(); for (let i = 0; i < 40; i++) new (class { f = t(1, other, 2); })(); return () => { const q = new Usual(); q.more = t(q, 1, 2); return q; }; },
};
for (const [name, begin] of Object.entries(kinds)) {
  const make = begin(), refs = []; for (let i = 0; i < 40; i++) { new Usual(); if (i % 10 === 9) await wait(1); }
  (() => { for (let i = 0; i < 60; i++) refs.push(new WeakRef(make())); })();
  const from = performance.now(), said = [], living = () => refs.filter(r => r.deref()).length; let turns = 0;
  for (const until of [50, 250, 1000, 2500]) { while (performance.now() - from < until && turns < 2000) { turns++; for (let i = 0; i < load; i++) new Usual(); await wait(5); } said.push(living()); await wait(1); }
  Bun.gc(true); await wait(1); Bun.gc(true); await wait(1); console.log(`${name.padEnd(38)} ${said.map(n => String(n).padStart(3)).join(" ")}   collected ${living()}`);
}
