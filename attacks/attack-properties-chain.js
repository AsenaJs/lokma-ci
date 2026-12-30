const print = globalThis.console ? console.log : globalThis.print;
const out = [];
const say = (what, f) => { let r; try { r = f(); } catch (e) { r = `${e.name}`; } out.push(`${what}: ${typeof r === "symbol" ? String(r) : typeof r === "function" ? "function" : typeof r === "object" ? JSON.stringify(r) : r}`); };
const make = (a, b) => new Function(...a.split(","), b);
const kinds = { "a text": "x", "a symbol": Symbol("x") };
const shapes = n => proto => { const o = Object.create(proto); for (let i = 0; i < n; i++) o["f" + i] = i; return o; };
for (const [kind, k] of Object.entries(kinds)) for (const deep of [0, 1, 3]) {
  const read = make("o,k", "return o[k]"), has = make("o,k", "return k in o"), write = make("o,k,v", "'use strict'; o[k] = v; return o[k]"), loose = make("o,k,v", "o[k] = v; return o[k]");
  const named = make("o", "return o.x"), namedSet = make("o,v", "'use strict'; o.x = v; return o.x"), hasNamed = make("o", "return 'x' in o"), optional = make("o", "return o?.x"), pattern = make("o", "const { x } = o; return x");
  const isText = kind === "a text";
  const top = {}; let low = top; const chain = [top];
  for (let i = 0; i < deep; i++) { low = Object.create(low); low["level" + i] = i; chain.push(low); }
  const kindsOf = [1, 2, 3, 4, 5, 6].map(shapes);
  const fresh = () => kindsOf.map(f => f(low));
  const olds = fresh();
  const warm = () => { for (let i = 0; i < 700; i++) for (const o of olds) { read(o, k); has(o, k); if (isText) { named(o); hasNamed(o); optional(o); pattern(o); } }
    for (let i = 0; i < 300; i++) for (const o of fresh()) { try { write(o, k, i); } catch {} try { loose(Object.preventExtensions(shapes(2)(low)), k, i); } catch {} } if (isText) for (let i = 0; i < 300; i++) for (const o of fresh()) { try { namedSet(o, i); } catch {} } };
  const look = label => {
    say(`${kind} ${deep} ${label} read`, () => olds.map(o => String(read(o, k))));
    say(`${kind} ${deep} ${label} in`, () => olds.map(o => has(o, k)));
    if (isText) say(`${kind} ${deep} ${label} named`, () => olds.map(o => [String(named(o)), hasNamed(o), String(optional(o)), String(pattern(o))]));
    say(`${kind} ${deep} ${label} write`, () => fresh().map(o => { let r; try { r = write(o, k, "w"); } catch (e) { r = e.name; } return [String(r), Reflect.ownKeys(o).length]; }));
    say(`${kind} ${deep} ${label} loose`, () => fresh().map(o => [String(loose(o, k, "w")), Reflect.ownKeys(o).length]));
    if (isText) say(`${kind} ${deep} ${label} set`, () => fresh().map(o => { let r; try { r = namedSet(o, "w"); } catch (e) { r = e.name; } return [String(r), Reflect.ownKeys(o).length]; }));
  };
  for (const [at, p] of chain.entries()) {
    warm(); look(`${at} absent`);
    const seen = [];
    const steps = {
      value: () => { p[k] = "v" + at; }, replaced: () => { p[k] = "again"; },
      getter: () => Object.defineProperty(p, k, { get() { seen.push("g"); return "got" + (this !== p); }, configurable: true }),
      otherGetter: () => Object.defineProperty(p, k, { get() { return "other"; }, configurable: true }),
      setter: () => Object.defineProperty(p, k, { get: undefined, set(v) { seen.push(v); }, configurable: true }),
      both: () => Object.defineProperty(p, k, { get() { return "both"; }, set(v) { seen.push(this === p, v); }, configurable: true }),
      fixed: () => Object.defineProperty(p, k, { value: "fixed", writable: false, configurable: true }),
      open: () => Object.defineProperty(p, k, { value: "open", writable: true, configurable: true }),
      gone: () => { delete p[k]; },
      assigned: () => { Object.assign(p, { [k]: "assigned" }); }, goneAgain: () => { Reflect.deleteProperty(p, k); },
      defined: () => { Object.defineProperties(p, { [k]: { get() { return "defined"; }, configurable: true } }); }, last: () => { delete p[k]; },
      frozenAbove: () => { const f = Object.freeze({ [k]: "ice" }); Object.setPrototypeOf(p, f); }, away: () => Object.setPrototypeOf(p, null),
      proxied: () => Object.setPrototypeOf(p, new Proxy({}, { get: (t, n) => "proxy" + String(n), has: () => true, set(t, n, v) { seen.push("ps" + v); return true; } })),
      typed: () => Object.setPrototypeOf(p, new Uint8Array(2)), string: () => Object.setPrototypeOf(p, new String("ab")), args: () => Object.setPrototypeOf(p, (function () { return arguments; })(1, 2)),
      list: () => Object.setPrototypeOf(p, Object.assign([1, 2], { [k]: "list" })), func: () => Object.setPrototypeOf(p, Object.assign(() => 1, { [k]: "func" })),
      back: () => Object.setPrototypeOf(p, at ? chain[at - 1] : Object.prototype),
    };
    for (const [name, step] of Object.entries(steps)) { say(`step ${name}`, () => { step(); return "ok"; }); look(`${at} ${name}`); say("seen", () => seen.splice(0).join()); warm(); look(`${at} ${name} warm`); say("seen", () => seen.splice(0).length); }
  }
}
let h = 0; for (const c of out.join("\n")) h = (h * 31 + c.charCodeAt(0)) | 0;
const from = +(globalThis.process?.argv?.[2] ?? -1);
print(from < 0 ? `${out.length} lines, ${h}` : out.slice(from, from + 40).join("\n"));
if (globalThis.process?.env?.ALL_LINES) print(out.join("\n"));
