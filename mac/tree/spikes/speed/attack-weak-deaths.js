/** Random work on weak maps against a model, with finalizers that change living maps while a collection runs (engine patch 0362). For attack-unit/weak.c, which gives it `FIRST`, `COUNT` and its functions.
 *  The model knows numbers only: an object lives if a root, the pool, a living object or an entry whose map and key both live leads to it. What a finalizer did is told by `said()` and done in the model as well. After full collections nothing dead may be there (`left`) and never anything living be gone (`lost`).
 *  `SELF` lets a value that is replaced delete its own entry in the middle of `set`. Memory runs out in some `set`s. Every loop has an end of its own. */
(() => {
  let state = 1; const below = n => { state ^= state << 13; state >>>= 0; state ^= state >>> 17; state ^= state << 5; state >>>= 0; return state % n; };
  let lost = 0, left = 0, wrong = 0, looks = 0, done = 0, refused = 0; globalThis.nextId ??= 1;
  const bad = (what, program, step, more) => { if (lost + left + wrong < 6) say(`WRONG ${what}: program ${program}, step ${step}, ${more}`); };
  const all = (program, ends) => {
    state = Math.imul(program, 2654435761) >>> 0 || 1; for (let i = 0; i < 4; i++) below(2);
    const roots = new Map(), kinds = new Map(), edges = new Map(), entries = new Map(), poolIds = [[], [], []];
    const add = (kind, object) => { const id = nextId++; if (id >= 131000) throw new Error("too many"); watch(id, object); kinds.set(id, kind); edges.set(id, new Map()); if (kind === "map") entries.set(id, new Map()); roots.set(id, object); return id; };
    const reach = () => { const alive = new Set(), todo = [...roots.keys(), ...poolIds.flat()]; for (;;) {
      while (todo.length) { const id = todo.pop(); if (alive.has(id)) continue; alive.add(id); for (const to of edges.get(id).values()) todo.push(to); }
      for (const [map, all] of entries) if (alive.has(map)) for (const [key, value] of all) if (value > 0 && alive.has(key) && !alive.has(value)) todo.push(value);
      if (!todo.length) return alive; } };
    const hear = () => { for (const work of said()) { const op = (work & 7) - 1, map = entries.get(poolIds[0][work >> 3 & 7]), key = poolIds[1][work >> 6 & 7], value = work >> 9 & 7; done++; if (op === 0 || op === 4) map.delete(key); if (op === 1 || op === 4) map.set(key, poolIds[2][value]); if (op === 2) map.set(key, -1 - value); } };
    const check = (whole, step) => { hear(); const alive = reach(); for (const id of [...kinds.keys()]) { const there = isThere(id); looks++; if (alive.has(id) && !there) { lost++; bad("lost", program, step, `${id} ${kinds.get(id)}`); } else if (whole && !alive.has(id) && there) { left++; bad("left", program, step, `${id} ${kinds.get(id)}`); }
        if (!there) { kinds.delete(id); edges.delete(id); entries.delete(id); for (const all of entries.values()) all.delete(id); } }
      for (const [map, all] of entries) { const m = roots.get(map); if (m) for (const [key, value] of all) { const k = roots.get(key); if (!k) continue; const v = m.get(k); if (value < 0 ? v?.number !== -1 - value : value === 0 ? v !== 7 : !v || (roots.has(value) && roots.get(value) !== v)) { wrong++; bad("wrong", program, step, `${map} ${key} ${value}`); } } } };
    const fresh = () => { const w = below(12); return w < 4 ? add("object", {}) : w < 7 ? add("map", new WeakMap()) : w < 8 ? add("function", (h => { const f = () => h; f.held = h; return f; })({})) : w === 8 && below(12) === 0 ? add("map", mapOfGoneRealm()) : w < 11 ? add("mortal", ring(mortal(below(5), below(8), below(8), below(8)))) : add("list", []); };
    const ring = o => { if (below(4)) o.me = o; return o; };
    const any = () => { const all = [...roots.keys()]; return all[below(all.length)]; }, anyMap = () => { const all = [...roots.keys()].filter(id => entries.has(id)); return all[below(all.length)]; };
    const begin = i => { const m = new WeakMap(), k = {}, v = { number: i }; poolIds[0].push(add("map", m)); poolIds[1].push(add("object", k)); poolIds[2].push(add("object", v)); pool(0, i, m); pool(1, i, k); pool(2, i, v); if (below(2)) young(); };
    for (let i = 0; i < 8; i++) begin(i);
    const turn = step => {
      const way = below(24);
      if (way < 7) { fresh(); fresh(); }
      else if (way < 10) { const from = any(), slot = below(3), to = any(), o = roots.get(from); if (kinds.get(from) === "function") o.held[slot] = roots.get(to); else o["p" + slot] = roots.get(to); edges.get(from).set(slot, to); }
      else if (way < 17) {
        const map = anyMap(), key = below(6) ? any() : below(2) ? map : poolIds[1][below(8)], value = below(7) ? (below(5) ? any() : below(2) ? key : map) : 0, m = roots.get(map), k = roots.get(key), v = value ? roots.get(value) : 7, all = entries.get(map); hear();
        const old = all.get(key), quiet = old > 0 && kinds.get(old) === "mortal" && !SELF; if (quiet) roots.set(old, m.get(k));
        if (below(8) === 0) { const answer = withMemory(below(400), () => { m.set(k, v); return "set"; }); if (answer === "refused") { refused++; const now = m.get(k); if (now === v && v !== undefined) all.set(key, value); } else all.set(key, value); } else { m.set(k, v); all.set(key, value); }
      } else if (way < 18) { const map = anyMap(), key = any(); roots.get(map).delete(roots.get(key)); entries.get(map).delete(key); }
      else if (way < 22) { for (let n = below(5); n >= 0; n--) { const id = any(); if (!poolIds.some(l => l.includes(id))) roots.delete(id); } }
      else if (way < 23) { young(); check(false, step); } else { full(); hear(); full(); full(); check(true, step); }
      hear();
    };
    for (let step = 0; step < 90; step++) turn(step);
    roots.clear(); for (const kind of poolIds) kind.length = 0; ends.push(...kinds);
  };
  for (let program = FIRST; program < FIRST + COUNT; program++) {
    const ends = []; all(program, ends); for (let k = 0; k < 3; k++) for (let i = 0; i < 8; i++) pool(k, i, undefined);
    said(); full(); full(); full(); said(); for (const [id, kind] of ends) { looks++; if (isThere(id)) { left++; bad("left", program, "end", `${id} ${kind}`); } }
  }
  say(`programs ${FIRST} to ${FIRST + COUNT - 1}: ${looks} looks, ${done} finalizers, ${refused} without memory, lost ${lost}, wrong ${wrong}, left ${left}`);
})();
