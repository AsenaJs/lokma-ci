/** Objects that hold themselves through their own functions, for attack-unit/self.c (engine patch 0341). Six function texts take three values each; a class puts some of them into its fields, and what the values are changes while the program runs: the object itself, another object, a number, the last object of the class. Objects are let go at once, or one of their functions, a closure, an iterator, a proxy or a map keeps them for a while.
 *  Functions are added, taken off, replaced, bound and made getters behind the birth; finalizers take hold of others. Each line says how many objects that nobody reaches were still there behind the 1st, 2nd and 9th question and at the end, before and after a collection. `WRONG`: somebody was reached and was gone, or had lost what its functions hold. Every loop has an end of its own. */
globalThis.watchedIds ??= 1;
globalThis.next = (() => {
  let state = 1; const below = n => { state ^= state << 13; state >>>= 0; state ^= state >>> 17; state ^= state << 5; state >>>= 0; return state % n; }, pick = l => l[below(l.length)];
  const heads = ["(a, b, c) => () => [a, b, c]", "(a, b, c) => { const l = () => a; return () => [l(), b, c]; }", "(a, b, c) => function () { return [a, b, c]; }", "(a, b, c) => { let d = a; return { m() { return [d, b, c]; } }.m; }", "(a, b, c) => (...x) => x.length ? x : [a, b, c]", "(a, b, c) => { const n = c; return () => { const f = () => n; return [a, b, f()]; }; }", "(a, b, c) => { globalThis.side = () => a; return () => [a, b, c]; }", "(a, b, c) => { globalThis.side = () => c; return () => { b; return [a, b, c]; }; }", "(a, b, c) => { const g = function* () { yield 0; while (true) yield b; }; const it = g(); it.next(); globalThis.side = () => it.next().value; return () => [a, b, c]; }"];
  let program = FIRST - 1, step = 0, world, wrong = 0;
  const bad = text => { if (wrong++ < 6) say(`WRONG program ${program}, step ${step}: ${text}`); };
  const begin = () => {
    state = Math.imul(program, 2654435761) >>> 0 || 1; for (let i = 0; i < 4; i++) below(2);
    const texts = Array.from({ length: 3 + below(3) }, () => new Function(`return ${pick(heads)}`)()), styles = () => Array.from({ length: 3 }, () => Array.from({ length: 3 }, () => pick(["self", "self", "number", "other", "last"])));
    const classes = Array.from({ length: 1 + below(3) }, () => { const fields = Array.from({ length: 1 + below(3) }, (_, i) => [`f${i}`, below(texts.length)]); if (below(3) === 0) fields.push(["own", -1]);
      const body = fields.map(([n, t]) => (t < 0 ? `${n} = () => this;` : `${n} = put(${t}, ${n[1]}, this);`)), base = below(4) === 0 ? "extends class { base = () => this; }" : ""; return new Function("put", `return class ${base} { id = 0; ${body.join(" ")} }`); });
    world = { texts, classes, style: styles(), styles, last: null, other: { other: true }, kept: [], live: new Set(), born: 0 };
    world.make = classes.map(c => c((t, slot, self) => { const what = world.style[slot].map(w => (w === "self" ? self : w === "other" ? world.other : w === "last" ? world.last : 7)); const f = texts[t](...what); (self.told ??= []).push([slot, world.style[slot].map(w => (w === "last" ? "?" : w)).join()]); return f; }));
  };
  const birth = drops => {
    globalThis.side = undefined; const w = world, C = pick(w.make), q = new C(), id = watchedIds++; watch(id, q); q.id = id; w.born++;
    const after = below(14), t = pick(w.texts);
    if (after === 0) q.more = t(q, 1, 2); else if (after === 1) q.more = t(1, q, q); else if (after === 2) delete q.f0; else if (after === 3) q.f0 = t(q, 3, 4); else if (after === 4) Object.defineProperty(q, "seen", { get: t(5, 6, q), configurable: true, enumerable: true }); else if (after === 5) Object.freeze(q); else if (after === 6) for (let i = 0; i < 12; i++) q["n" + i] = i; else if (after === 7) q.b = t(1, 2, 3).bind(null, 1); else if (after === 8) q.more = [t(q, 0, 0)]; else if (after === 9 && w.kept.length) { const k = pick(w.kept); q.native = taker(below(256), k.get()); }
    if (after === 2 || after === 3) q.told = (q.told ?? []).filter(([s]) => s !== 0);
    const way = drops ? 99 : below(16), f = q.f1 ?? q.f0 ?? q.own, usual = typeof f === "function" && f.call(null).includes?.(q);
    const keep = get => w.kept.push({ id, get, until: w.born + 5 + below(60) });
    if (way === 0) keep(() => q); else if (way === 1 && usual) keep(() => f.call(null).find(x => x?.id === id)); else if (way === 2) { const m = new Map([[1, q]]); keep(() => m.get(1)); } else if (way === 3) { const p = Object.create(q); keep(() => Object.getPrototypeOf(p)); } else if (way === 4) { const it = (function* () { yield 1; while (true) yield q; })(); it.next(); keep(() => it.next().value); } else if (way === 5) { const l = [[q]]; keep(() => l[0][0]); } else if (way > 6 && globalThis.side) { const f = globalThis.side; if (f() === q && f() === q) keep(f); } else if (way === 6) { const h = Object.assign({}, { own: () => q }); keep(h.own); }
    w.last = below(3) ? null : q;
  };
  const look = () => {
    for (const k of world.kept) { if (!isThere(k.id)) { bad(`${k.id} is gone and was kept`); continue; } const q = k.get(); if (!q || q.id !== k.id) { bad(`${k.id} is not itself`); continue; }
      for (const [slot, told] of q.told ?? []) { const f = q["f" + slot]; if (typeof f !== "function") continue; const l = f.call(null); told.split(",").forEach((what, i) => { if (what === "self" ? l[i] !== q : what === "number" ? l[i] !== 7 : what === "other" && l[i] !== world.other) bad(`${k.id}.f${slot} holds ${typeof l[i]} for ${what} at ${i}`); }); } }
    const t = taken(); if (t && !isThere(t.id)) bad(`taken ${t.id} is gone`);
  };
  let ids, first, counts; const free = () => { let n = 0; const held = new Set(world.kept.map(k => k.id)); if (world.last) held.add(world.last.id); for (let id = first; id < watchedIds; id++) if (!held.has(id) && isThere(id)) n++; return n; };
  const phases = 6, births = 24, between = 9, whole = phases * (1 + between) + 3;
  return () => {
    if (step === 0) { if (++program >= FIRST + COUNT) { world = null; return -1; } begin(); first = watchedIds; counts = []; }
    if (watchedIds > 130000) throw new Error("too many objects");
    const at = step % (1 + between), phase = Math.floor(step / (1 + between));
    if (phase < phases) {
      if (at === 0) { if (phase % 2 === 0) world.style = world.styles(); for (let i = 0; i < births; i++) birth(below(3) > 0); world.kept = world.kept.filter(k => k.until > world.born); }
      else { look(); if (at === 2 || at === 3 || at === between) counts.push(free()); }
      step++; return 1;
    }
    const end = step - phases * (1 + between); step++;
    if (end === 0) { look(); counts.push("end", free()); return 3; }
    if (end === 1) { look(); counts.push("collected", free()); world.kept.length = 0; world.last = null; globalThis.side = undefined; taken(); return 3; }
    let left = 0; for (let id = first; id < watchedIds; id++) if (isThere(id)) left++;
    say(`${program}: ${counts.join(" ")} left ${left}`); step = 0; return 0;
  };
})();
