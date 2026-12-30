/** Random work on weak maps against a model: `attack-weak-random.mjs [first] [programs] [steps]`. Objects, functions, weak maps and weak sets hold each other through properties, closures, strong maps and entries of weak maps; roots come and go; entries are deleted and written again; small and full collections run in
 *  between. The model knows only numbers: an object lives if a root, a living object or an entry whose map and key both live leads to it. After each full collection nothing that lives may be gone (`lost`) and nothing else may be there (`left`). After small ones only `lost` counts. The stock `bun` may leave some, its
 *  stack is read as it is. One line in the end. `PRINT=1` names each mistake. */
const [first = "1", programs = "200", steps = "120"] = process.argv.slice(2), PRINT = process.env.PRINT, full = () => globalThis.Bun ? Bun.gc(true) : globalThis.gc();
let state = 1; const below = n => { state ^= state << 13; state >>>= 0; state ^= state >>> 17; state ^= state << 5; state >>>= 0; return state % n; };
let lost = 0, left = 0, wrong = 0, checked = 0, collections = 0, entriesSeen = 0;
const tick = () => new Promise(done => setTimeout(done, 0));
for (let program = +first; program < +first + +programs; program++) {
  state = (program * 2654435761) >>> 0 || 1; for (let i = 0; i < 4; i++) below(2);
  const roots = new Map(), refs = new Map(), kinds = new Map(), edges = new Map(), entries = new Map(); let next = 0;
  const reach = () => {
    const alive = new Set(), todo = [...roots.keys()]; for (;;) {
      while (todo.length) { const id = todo.pop(); if (alive.has(id)) continue; alive.add(id); for (const to of edges.get(id).values()) todo.push(to); }
      for (const [map, all] of entries) if (alive.has(map)) for (const [key, value] of all) if (value !== null && alive.has(key) && !alive.has(value)) todo.push(value);
      if (!todo.length) return alive;
    }
  };
  const make = () => {
    const id = next++, kind = ["object", "object", "map", "map", "function", "set", "list", "strong"][below(8)]; let o;
    if (kind === "map") { o = new WeakMap(); entries.set(id, new Map()); } else if (kind === "set") { o = new WeakSet(); entries.set(id, new Map()); } else if (kind === "function") { const held = {}; o = () => held; o.held = held; } else if (kind === "list") o = []; else if (kind === "strong") o = new Map(); else o = {};
    kinds.set(id, kind); edges.set(id, new Map()); refs.set(id, new WeakRef(o)); roots.set(id, o); return id;
  };
  const any = () => { const all = [...roots.keys()]; return all[below(all.length)]; };
  const hold = (from, slot, to) => { const o = roots.get(from), v = to === null ? undefined : roots.get(to), kind = kinds.get(from); if (kind === "strong") o.set(slot, v); else if (kind === "list") o[slot] = v; else if (kind === "function") o.held["p" + slot] = v; else o["p" + slot] = v; if (to === null) edges.get(from).delete(slot); else edges.get(from).set(slot, to); };
  const check = (whole, when) => {
    const alive = reach(); for (const [id, ref] of refs) { const there = ref.deref() !== undefined; checked++;
      if (alive.has(id) && !there) { lost++; if (PRINT) console.log("lost", program, when, id, kinds.get(id)); } else if (whole && !alive.has(id) && there) { left++; if (PRINT) console.log("left", program, when, id, kinds.get(id)); }
      if (!there) { refs.delete(id); edges.delete(id); entries.delete(id); for (const all of entries.values()) all.delete(id); } }
    for (const [map, all] of entries) { const m = roots.get(map); if (!m) continue; for (const [key, value] of all) { const k = refs.get(key)?.deref(); if (!k) continue; entriesSeen++; if (value === null ? !m.has(k) : m.get(k) !== refs.get(value)?.deref()) { wrong++; if (PRINT) console.log("wrong", program, when, map, key, value); } } }
  };
  for (let i = 0; i < 6; i++) make();
  for (let step = 0; step < +steps; step++) {
    const way = below(20);
    if (way < 5 || roots.size < 4) make(); else if (way < 9) hold(any(), below(3), any()); else if (way < 10) hold(any(), below(3), null);
    else if (way < 15) { const maps = [...roots.keys()].filter(id => entries.has(id)); if (maps.length) { const map = maps[below(maps.length)], key = below(6) ? any() : map, value = below(5) ? any() : map; if (kinds.get(map) === "set") { roots.get(map).add(roots.get(key)); entries.get(map).set(key, null); } else { roots.get(map).set(roots.get(key), roots.get(value)); entries.get(map).set(key, value); } } }
    else if (way < 16) { const map = any(); if (entries.has(map)) { const key = any(); roots.get(map).delete(roots.get(key)); entries.get(map).delete(key); } }
    else if (way < 19) roots.delete(any());
    else { let waste = []; for (let i = 0; i < 3000 + below(9000); i++) waste.push({ i, a: [i] }); waste = null; }
    if (below(15) === 0) { await tick(); if (below(2)) { full(); collections++; await tick(); full(); check(true, step); } else check(false, step); await tick(); }
  }
  roots.clear(); await tick(); full(); full(); check(true, "end");
}
console.log(`weak maps: programs ${first} to ${+first + +programs - 1}, ${collections} collections, ${checked} looks, ${entriesSeen} entries read, lost ${lost}, wrong ${wrong}, left ${left}`);
