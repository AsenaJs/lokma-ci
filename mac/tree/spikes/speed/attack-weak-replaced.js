/** What happens to an entry while its old value dies (attack-unit/weak.c): `FIRST` says which case. The finalizer of the old value deletes the same entry, writes it, reads it or starts a collection, in `set`, `delete` and at the end of the key. */
(() => {
  const ops = { "deletes the entry": 0, "writes the entry": 1, "writes something new": 2, "reads it": 3, "deletes and writes": 4, collects: 5 }, ways = { set: (m, k) => { m.set(k, 5); return m.get(k); }, delete: (m, k) => { m.delete(k); return m.has(k); }, "the last key": m => { pool(1, 0, {}); return "gone"; } };
  const cases = Object.keys(ways).flatMap(w => Object.keys(ops).map(o => [w, o])), [way, op] = cases[FIRST % cases.length], m = new WeakMap(), k = {}, v = { number: 0 };
  pool(0, 0, m); pool(1, 0, k); pool(2, 0, v); const put = () => { m.set(k, mortal(ops[op], 0, 0, 0)); }; put(); say(`${way}, the old value ${op}`); const answer = ways[way](m, k); full(); young(); full(); said(); say(`  ended with ${typeof answer} ${String(answer)}`);
})();
