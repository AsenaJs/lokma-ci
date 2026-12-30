/** Random functions that only look, in a random world that changes. `<first> <how many> [show]`. Each function has a twin that mentions `arguments` and is never remembered. Prints a number for all answers of each program, which every engine must agree on, and every question where the twins differ. */
const [first, count, alone] = [Number(process.argv[2]) || 1, Number(process.argv[3]) || 20, process.argv[4] === "alone" || globalThis.attackAlone];
const { getPrototypeOf, setPrototypeOf, defineProperty, defineProperties, getOwnPropertyDescriptor, freeze, seal, preventExtensions, assign, create, keys } = Object, { set: reflectSet, ownKeys } = Reflect;
const own = Function.prototype.call.bind(Object.prototype.hasOwnProperty), call = Function.prototype.call, has = Object.prototype.hasOwnProperty, isArray = Array.isArray, hasInstance = Symbol.hasInstance, O = Object, A = Array, instance = Function.prototype[Symbol.hasInstance];
const collect = globalThis.Bun?.gc ?? (() => {});
let seed = 1;
const random = n => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 11) % n; };
const choose = list => list[random(list.length)], pick = list => (list === names && used.length && random(4) ? choose(used) : choose(list));
let used = [];
const symbols = [Symbol("one"), Symbol.for("two"), Symbol("")];
const names = ["mark", "kind", "own", "constructor", "prototype", "name", "length", "toString", "1.5", "0", "", ...symbols, Symbol.toStringTag, Symbol.iterator];
const simple = [0, 1, -1, 1.5, NaN, "", "mark", "kind", "text", true, false, null, undefined, 5n, symbols[0], symbols[1]];
let ids, next, pool, classes, hash, wrong = 0;
const isObject = v => (typeof v === "object" && v !== null) || typeof v === "function";
const text = v => { if (!isObject(v)) return typeof v === "symbol" ? v.toString() : typeof v + String(v); if (!ids.has(v)) ids.set(v, ++next); return "#" + ids.get(v); };
const note = t => { for (let i = 0; i < t.length; i++) hash = (Math.imul(hash, 31) + t.charCodeAt(i)) | 0; };

function value(depth, x) {
  switch (random(depth > 0 ? 13 : 7)) {
    case 0: case 1: return pick(["a", "b", "c"]);
    case 2: return x;
    case 3: return pick(["K", "T", "L"]);
    case 4: return pick(["(0)", "(1)", "null", "undefined", "true", "false", '"mark"', '""']);
    case 5: return pick(["Object", "Array", "Map", "G1", "G2", "Object.prototype", "Function.prototype"]);
    case 6: return "a";
    case 7: case 8: return `${value(depth - 1, x)}.${pick(["mark", "kind", "own", "constructor", "prototype", "name"])}`;
    case 9: case 10: return `${value(depth - 1, x)}[${pick(["K", "K", "b", "c", "L", '"mark"'])}]`;
    default: return `Object.getPrototypeOf(${value(depth - 1, x)})`;
  }
}
function test(depth, x) {
  switch (random(depth > 0 ? 14 : 9)) {
    case 0: return `K in ${value(1, x)}`;
    case 1: return `"${pick(["mark", "kind", "own"])}" in ${value(1, x)}`;
    case 2: return `${value(1, x)} instanceof ${pick(["T", "T", "b", "G1", "Object", "Array", "Map"])}`;
    case 3: case 4: return `${value(1, x)} ${pick(["===", "!==", "==", "!="])} ${value(1, x)}`;
    case 5: return `${value(1, x)} ${pick(["==", "!=", "===", "!=="])} ${pick(["null", "undefined"])}`;
    case 6: return `typeof ${value(1, x)} ${pick(["===", "!=="])} ${pick(['"object"', '"function"', '"string"', '"undefined"', '"symbol"', '"number"'])}`;
    case 7: return `Array.isArray(${value(1, x)})`;
    case 8: return `Object.prototype.hasOwnProperty.call(${value(1, x)}, ${pick(["K", "b", "c", "L", '"mark"', '"constructor"'])})`;
    case 9: return `!(${test(depth - 1, x)})`;
    case 10: case 11: return `(${test(depth - 1, x)} && ${test(depth - 1, x)})`;
    case 12: return `(${test(depth - 1, x)} || ${test(depth - 1, x)})`;
    default: return value(1, x);
  }
}
function body() {
  if (random(2)) {
    const walk = random(3) ? 'let w = a; while (w && typeof w === "object") w = Object.getPrototypeOf(w); ' : "", at = pick(["a", "a", "a", "Object.getPrototypeOf(a)", "a.constructor"]), name = pick(["K", "K", '"mark"', "L"]);
    return walk + pick([`return ${name} in ${at};`, `return ${at}[${name}];`, `return Object.prototype.hasOwnProperty.call(${at}, ${name});`, `return ${at} instanceof ${pick(["b", "T", "G1"])};`, `return typeof ${at};`, `return Array.isArray(${at});`, `return b ? ${name} in ${at} : typeof b;`, `if (${name} in ${at}) return ${at}[${name}]; return b ? 1 : 2;`, `return b === ${name};`, `return b == null ? typeof ${at} : ${name} in ${at};`, `return typeof G2 === "undefined" ? 0 : G1.mark;`, `return ${at} === b;`]);
  }
  const lines = ["let x = a, y = b;"];
  if (random(4)) lines.push(`let w = a; while (w && typeof w === "object") { ${random(2) ? `if (${test(0, "w")}) return ${value(1, "w")};` : ""} w = Object.getPrototypeOf(w); }`);
  for (let i = 1 + random(4); i--;) switch (random(6)) {
    case 0: lines.push(`x = ${value(2, "x")};`); break;
    case 1: lines.push(`y = ${test(1, "y")};`); break;
    case 2: case 3: lines.push(`if (${test(2, pick(["x", "y"]))}) return ${pick([value(1, "x"), test(0, "x"), "x", "y", "typeof x"])};`); break;
    case 4: lines.push(`{ let z = ${value(1, "x")}; while (z) { if (${test(1, "z")}) return ${value(1, "z")}; z = Object.getPrototypeOf(z); } }`); break;
    default: lines.push(`if (${test(1, "x")}) { a = ${value(1, "x")}; b = ${value(0, "x")}; }`);
  }
  lines.push(`return ${pick([value(1, "x"), test(1, "x"), "x", "y", "a", ""])};`);
  return lines.join(" ");
}
const proxies = new WeakSet(), proxy = (o, traps) => { const p = new Proxy(o, traps); proxies.add(p); return p; };
const above = v => { for (let t = v, i = 0; isObject(t); t = getPrototypeOf(t)) if (proxies.has(t) || i++ > 100) return null; return v; };
function born() {
  class P { static [symbols[0]] = "P"; static mark = 1; mark = 1; }
  class Q extends P { static [symbols[0]] = "Q"; own = 2; }
  class R extends Q { static kind = "R"; }
  class S { static [symbols[1]] = 0; get mark() { return this.own; } kind = P; }
  function F() { this.kind = "f"; }
  F.prototype.mark = "F";
  classes = [P, Q, R, S, F];
  pool = [new P(), new P(), new Q(), new R(), new R(), new S(), new F(), new F(), {}, { mark: 1 }, { mark: 2 }, { mark: P, kind: Q }, { mark: 0 }, { kind: 1 }, class { static mark = 1; }, class { static mark = 2; }, function () {}, function () {}, [], [1, 2], Object.create(null), create(new Q()), create(P), new Map(), new String("mark"), new Uint8Array(3), (function () { return arguments; })(1, 2), new Error("e"), () => 1, async () => 1, function* () {}, F.bind(null), new Date(0), /x/, proxy(new P(), {}), proxy(P, { has: () => true, getPrototypeOf: () => null }), P, Q, R, S, F, P.prototype, Q.prototype, R.prototype];
}
const changes = [
  t => { t[pick(names)] = something(); },
  t => { t[pick(names)] = something(); },
  t => { delete t[pick(names)]; },
  t => { const n = pick(names), d = getOwnPropertyDescriptor(t, n); if (d) { delete t[n]; defineProperty(t, n, d); } },
  t => { const n = pick(names), d = getOwnPropertyDescriptor(t, n); if (d && "value" in d) defineProperty(t, n, { get: () => d.value, configurable: true }); },
  t => { const v = something(); defineProperty(t, pick(names), { get: () => v, set() {}, configurable: true, enumerable: true }); },
  t => { defineProperty(t, pick(names), { value: something(), writable: !!random(2), configurable: !!random(5), enumerable: !!random(2) }); },
  t => { setPrototypeOf(t, pick([null, above(something()), pick(classes).prototype, pick(classes), O.prototype])); },
  t => { setPrototypeOf(t, getPrototypeOf(getPrototypeOf(t))); },
  t => { t.__proto__ = above(something()); },
  t => { assign(t, { mark: something(), kind: something(), [pick(names)]: something() }); },
  t => { defineProperties(t, { mark: { value: something(), configurable: true, writable: true }, [pick(names)]: { value: something(), configurable: true } }); },
  t => { pick([freeze, seal, preventExtensions])(t); },
  t => { reflectSet(pick(pool.filter(isObject)), pick(names), something(), t); },
  t => { for (let i = 0; i < 40; i++) t["p" + i] = i; for (let i = 0; i < 40; i += 1 + random(3)) delete t["p" + i]; },
  t => { for (let i = 0, n = 200 + random(900); i < n; i++) t["q" + i] = i; },
  t => { pool[random(pool.length)] = { ...t }; },
  t => { pool[random(pool.length)] = create(t); },
  t => { pool[random(pool.length)] = create(getPrototypeOf(t), Object.getOwnPropertyDescriptors(t)); },
  t => { JSON.parse('{"a":1,"b":[1,2]}', () => { t[pick(names)] = 3; return 1; }); },
  t => { [3, 1, 2].sort(() => { t.mark = something(); return 0; }); },
  t => { if (isArray(t)) { t.length = random(3); t.push(1, 2); } else t.push = 1; },
  () => { const c = pick(classes); c.prototype = above(something()); },
  () => { const f = classes[4], p = f.prototype; f.prototype = pick([above(pool[random(pool.length)]), { mark: 3 }, p]); },
  () => { const c = pick([...classes, ...classes, O, A, Map]); defineProperty(c, hasInstance, { value: pick([() => true, () => false, instance, undefined]), configurable: true, writable: true }); },
  () => { delete pick([...classes, O, A, Map])[hasInstance]; },
  () => { O.getPrototypeOf = pick([getPrototypeOf, getPrototypeOf, () => null, v => { const p = getPrototypeOf(v); return p && getPrototypeOf(p); }, isArray]); },
  () => { O.prototype.hasOwnProperty = pick([has, has, () => true, function (n) { return !own(this, n); }]); },
  () => { A.isArray = pick([isArray, isArray, () => false, getPrototypeOf]); },
  () => { Function.prototype.call = pick([call, call, () => 1]); },
  () => { O.prototype.mark = something(); },
  () => { delete O.prototype.mark; },
  () => { Function.prototype.kind = something(); },
  () => { delete Function.prototype.kind; },
  () => { delete globalThis.G1; globalThis.G1 = pick([...classes, something()]); },
  () => { globalThis.G2 = something(); },
  () => { delete globalThis.G2; },
  () => { const v = something(); defineProperty(globalThis, "G2", { get: () => v, configurable: true }); },
  () => { globalThis.Map = pick([MapThen, classes[0], MapThen]); },
  () => { for (const o of owners) o.set(pick(names), pick([...classes, something()]), something()); },
  () => { for (const o of owners) o.set(pick(names), pick([...classes, something()]), something()); },
  () => { pool[random(pool.length)] = new (pick(classes))(); },
  () => { pool[random(pool.length)] = new (pick(classes))(); },
  () => { class N extends pick(classes) { static [symbols[0]] = something(); } classes[random(4)] = N; pool[random(pool.length)] = new N(); },
  () => { pool.push(pool.shift()); },
  () => { collect(true); },
];
const something = () => (random(3) ? pick(pool) : pick([...simple, ...classes]));
const near = questions => { let t = pick(questions)[random(5) ? 0 : 1]; for (let i = random(6); i-- && isObject(t);) { const n = pick([getPrototypeOf(t), getPrototypeOf(t), t.constructor]); if (isObject(n) && safe(n)) t = n; } return t; };
const target = () => { let t = pick([...pool, ...classes]); for (let i = random(3); i-- && isObject(t);) t = attempt(() => pick([getPrototypeOf(t), t.constructor, t])) ?? t; return isObject(t) && t !== globalThis ? t : pool[0]; };
const attempt = work => { try { return work(); } catch {} };
const MapThen = Map;
let owners;
function repair() {
  O.getPrototypeOf = getPrototypeOf; O.prototype.hasOwnProperty = has; A.isArray = isArray; Function.prototype.call = call; globalThis.Map = MapThen;
  for (const o of [O.prototype, Function.prototype, O, A, Map, A.prototype, MapThen.prototype, Error.prototype, Date.prototype, String.prototype, RegExp.prototype, Uint8Array.prototype]) { for (const n of ["mark", "kind", "own", "push2", ...symbols]) attempt(() => delete o[n]); }
  for (const c of [O, A, MapThen]) attempt(() => delete c[hasInstance]);
}
function said(ask, a, b, c) { try { return ask(a, b, c); } catch (error) { return error instanceof RangeError ? "deep" : "threw " + (typeof error === "object" ? error.name : 0); } }
const safe = t => ![O.prototype, Function.prototype, O, A, MapThen, A.prototype, Function].includes(t);
for (let program = first; program < first + count; program++) {
  seed = program * 7919; ids = new WeakMap(); next = 0; hash = 0;
  repair(); delete globalThis.G1; delete globalThis.G2; globalThis.G1 = class {}; globalThis.G2 = 0; born();
  used = ["mark", symbols[0]]; const keep = n => { used.push(n); return n; }, sources = Array.from({ length: 6 }, body);
  owners = sources.map(source => new Function("K", "T", "L", `const o = { f(a, b, c) { ${source} }, p(a, b, c) { arguments; ${source} } };
    return { looks: ${pick(["(a, b, c) => o.f(a, b, c)", "(a, b, c) => { const f = o.f; return f(a, b, c); }", "(a, b) => o.f(a, b)", "(a) => o.f(a)"])}, plain: null, o, set(k, t, l) { K = k; T = t; L = l; } };`)(keep(pick(names)), pick(classes), something()));
  for (const o of owners) { const n = o.looks.length; o.plain = new Function("o", `return (a, b, c) => o.p(${["a", "b", "c"].slice(0, n)});`)(o.o); }
  const question = () => [random(6) ? pick(random(3) ? pool : classes) : something(), [() => pick(classes), something, () => pick(["", "mark", "kind", "a", 0, 1, true, false, null])][random(3)](), pick(names)];
  let questions = Array.from({ length: 6 }, question);
  const askAll = round => { for (let w = 0; w < owners.length; w++) for (const [a, b, c] of questions) {
    let x, y;
    if (alone) { for (let turn = 0; turn < 4; turn++) note(text(said(owners[w].looks, a, b, c))); continue; }
    for (let turn = 0; turn < 5; turn++) { x = said(owners[w].looks, a, b, c); if (!turn) y = said(owners[w].plain, a, b, c); if (!Object.is(x, y)) { if (wrong++ < 8) console.log(`program ${program}, round ${round}, turn ${turn}: ${text(x)} instead of ${text(y)} for ${text(a)}, ${text(b)}, ${text(c)} in ${sources[w]}`); break; } }
    note(text(y));
  } };
  for (let round = 0; round < 60; round++) {
    askAll(round);
    for (let i = random(3) ? 1 : 2 + random(3); i--;) { const change = pick(changes), t = random(5) ? attempt(() => near(questions)) : target(); attempt(() => change(isObject(t) && safe(t) ? t : pool[1])); }
    if (!random(40)) attempt(born);
    if (!random(5)) questions[random(questions.length)] = question();
  }
  repair();
  console.log(program, hash);
}
console.log(wrong ? `WRONG ${wrong}` : "every answer is still true");
