/** What the table keeps alive: things made in a loop, each asked about and thrown away. How many are still there when only their own counts let them go, and how many after a full collection. */
const count = Number(process.argv[2]) || 2000, only = process.argv[3], walk = "let w = a; while (w) { if ('nothing' in w) return 1; w = Object.getPrototypeOf(w); } ";
const kinds = {
  object: () => ({ v: 1 }), "closure": i => () => i, "function that made an object": () => { const F = function () {}; new F(); return F; }, "function": () => function () {}, "method": () => ({ m() {} }).m, "bound function": () => (() => 1).bind(1), "class": i => class { static v = i; }, "class with an instance": () => { const C = class {}; new C(); return C; }, "prototype of a class": () => (class {}).prototype, "prototype by create": () => { const o = { v: 1 }; Object.create(o); return o; }, "class that owns a request": () => { const request = { body: 1 }; return [class { static owner = request; }, request]; }, "prototype that owns a request": () => { const request = { body: 1 }, o = { request }; Object.create(o); return [o, request]; }, "proxy": () => new Proxy({}, {}), "list": () => [1],
};
const uses = {
  "as an argument": () => { const o = new Function(`return { f(a) { ${walk} return a === 0 ? 1 : a.v; } };`)(); return x => o.f(x); },
  "as another argument": () => { const o = new Function(`return { f(a, b) { ${walk} return a === b; } };`)(), a = {}; return x => o.f(a, x); },
  "as a value": () => { const o = new Function(`return { f(a) { ${walk} return a.held === 1; } };`)(), a = class { static held = 0; }; return x => { a.held = x; const r = o.f(a); return r; }; },
  "as a captured variable": () => { const o = new Function(`let held; return { f(a) { ${walk} return a === held; }, set(v) { held = v; } };`)(), a = class {}; return x => { o.set(x); return o.f(a); }; },
  "as the answer": () => { const o = new Function(`return { f(a) { ${walk} return a.held; } };`)(), a = class { static held = 0; }; return x => { a.held = x; return o.f(a); }; },
};
const pause = () => new Promise(d => setTimeout(d, 1)), out = [];
for (const [use, make] of Object.entries(uses)) for (const [kind, born] of Object.entries(kinds)) {
  if (only && only !== kind) continue;
  const ask = make(); let died = 0, watched = 0; const watch = new FinalizationRegistry(() => { died++; });
  (() => { for (let i = 0; i < 400; i++) { let x = born(i); if (kind.includes("owns")) x = x[0]; for (let q = 0; q < 6; q++) ask(x); } })();
  (() => { for (let i = 0; i < count; i++) { let x = born(i), y = x; if (kind.includes("owns")) [x, y] = x; watch.register(y); watched++; for (let q = 0; q < 6; q++) ask(x); } })();
  ask(0); await pause(); await pause(); const alive = watched - died; globalThis.Bun.gc(true); await pause(); globalThis.Bun.gc(true); await pause(); out.push(`${use}, ${kind}: ${alive} ${watched - died}`);
}
console.log(out.join("\n"));
