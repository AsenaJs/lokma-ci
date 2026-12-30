/**
 * Random worlds of getters, setters, values and closed lists, read and written at few places again and again while they change. `attack-pairs.js <first> <count> [steps]` prints one line for each world with a number
 * computed from every answer. Right is what the stock bun prints. With SHOW=<world> it prints what each step of that world did, so that `diff` finds the first wrong one.
 * In some worlds a getter calls itself without an end. Its log is as long as the stack lets it be, so the number of such a world is another one in each program and says nothing: 8, 25, 42, 43, 59, 62, 90, 91, 93, 98 and 99 of the first hundred. In Lokma it can also end with exit code 1 behind the last world: an async getter that found no stack left has given back a rejected promise where bun throws (a task in Backlog, not a matter of the JIT).
 */
const [first = 1, count = 100, steps = 1500] = process.argv.slice(2).map(Number), SHOW = Number(process.env.SHOW ?? 0);
let state = 0;
const next = () => { state = (state + 0x6d2b79f5) | 0; let t = Math.imul(state ^ (state >>> 15), 1 | state); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const below = n => Math.floor(next() * n), one = list => list[below(list.length)], maybe = p => next() < p;
const SYMBOLS = [Symbol("s0"), Symbol("s1")], NAMES = ["a", "b", "length", "size", ...SYMBOLS], made = text => text.split("").join("");
const say = v => typeof v === "function" ? "function" : typeof v === "symbol" ? v.toString() : typeof v === "bigint" ? `${v}n` : v && typeof v === "object" ? (v instanceof Promise ? "promise" : Array.isArray(v) ? `list${v.length}` : `o${Object.hasOwn(v, "id") ? v.id : "?"}`) : Object.is(v, -0) ? "-0" : String(v);
const places = () => ({
  read: [o => o.a, o => o.b, o => o.length, o => o.size, o => o[SYMBOLS[0]], o => o[SYMBOLS[1]]],
  own: [i => ({ get a() { return i; } }).a, i => ({ __proto__: { get b() { return [i]; } } }).b],
  write: [(o, v) => { "use strict"; o.a = v; }, (o, v) => { "use strict"; o.b = v; }, (o, v) => { "use strict"; o.length = v; }, (o, v) => { "use strict"; o.size = v; }, (o, v) => { "use strict"; o[SYMBOLS[0]] = v; }, (o, v) => { "use strict"; o[SYMBOLS[1]] = v; }],
  by: (o, k) => o[k], put: (o, k, v) => { "use strict"; o[k] = v; }, has: (o, k) => k in o, asks: (o, k) => { if (k in o) return "yes"; return "no"; },
  sum: l => { let s = ""; for (let i = 0; i <= l.length; i++) s += say(l[i]) + ","; return s; },
});
for (let world = first; world < first + count; world++) {
  state = world * 104729 + 7; for (let i = 0; i < 5; i++) next();
  let hash = 0, step = 0, depth = 0; const log = [], here = places(), objects = [], lists = [];
  const note = text => { if (SHOW === world) console.log(`${step}: ${text}`); for (let i = 0; i < text.length; i++) hash = (Math.imul(hash, 31) + text.charCodeAt(i)) | 0; };
  const getter = (name, id) => one([
    function () { return `${id}.${say(this?.id)}`; }, function () { "use strict"; log.push(id); return id; }, () => id, function () { throw new RangeError(`get ${id}`); },
    function () { delete holder(this, name)?.[name]; return `gone ${id}`; }, function () { return arguments.length + typeof new.target; }, function () { if (depth > 5) return "deep"; depth++; try { return here.read[NAMES.indexOf(name)](this) ; } finally { depth--; } },
    function () { return this.id; }.bind({ id: `bound ${id}` }), Object.prototype.valueOf, Array.isArray, String.prototype.at, async function () { return id; }, function* () { yield id; }, class { }, new Proxy(function () { return `proxied ${id}`; }, {}),
    Function(`let ${Array.from({ length: 30 }, (_, i) => `v${i} = ${i}`).join()}; return v29 + ${id}`), function () { const o = objects[id % objects.length]; Object.defineProperty(o, name, { value: `put ${id}`, writable: true, configurable: true, enumerable: true }); return "changed"; }, undefined]);
  const setter = (name, id) => one([
    function (v) { this.kept = v; }, function (v) { "use strict"; log.push(`${id}=${say(v)}`); }, function () { throw new RangeError(`set ${id}`); }, function (v) { Object.defineProperty(this, name, { value: v, writable: true, configurable: true, enumerable: true }); }, function (v) { v = 1; log.push(arguments.length, say(arguments[0])); }, Array.prototype.push, Array.isArray, undefined]);
  const holder = (o, name) => { while (o && !Object.hasOwn(o, name)) o = Object.getPrototypeOf(o); return o; };
  const give = (o, name) => { const id = below(1000), configurable = maybe(0.9), enumerable = maybe(0.5); return Object.defineProperty(o, name, maybe(0.6) ? { get: getter(name, id), set: setter(name, id), configurable, enumerable } : { value: one([id, `text ${id}`, undefined, null, {}, 1.5]), writable: maybe(0.8), configurable, enumerable }); };
  const attempt = work => { try { return say(work()); } catch (error) { return error?.name ?? "?"; } };
  const born = id => { const o = maybe(0.15) || !objects.length ? {} : Object.create(one(objects)); Object.defineProperty(o, "id", { value: id, writable: true, configurable: true, enumerable: true }); for (const name of NAMES) if (maybe(0.25)) give(o, name); return o; };
  const listOf = () => { const l = Array.from({ length: below(5) }, () => one([below(9), "x", null, 1.5, SYMBOLS[0]])); if (maybe(0.2)) l.extra = 1; if (maybe(0.15)) delete l[below(3)]; if (maybe(0.2)) attempt(() => Object.defineProperty(l, below(3), { get() { return "got"; }, configurable: true })); return maybe(0.3) ? Object.freeze(l) : maybe(0.4) ? Object.seal(l) : maybe(0.3) ? Object.preventExtensions(l) : maybe(0.3) ? ((t, ...v) => t)`a${1}b${l}` : l; };
  for (let i = 0; i < 6; i++) objects.push(born(i));
  for (let i = 0; i < 4; i++) lists.push(listOf());
  for (step = 1; step <= steps; step++) {
    const o = maybe(0.05) ? one([5, "text", new Proxy(objects[0], {}), [1, 2], new Uint8Array(3), () => 1, new String("ab")]) : one(objects), which = below(NAMES.length), name = NAMES[which], key = typeof name === "string" && maybe(0.3) ? made(name) : name, dice = below(100);
    log.length = 0;
    if (dice < 30) note(`read ${say(name)} of ${say(o)}: ${attempt(() => here.read[which](o))}`);
    else if (dice < 45) note(`by ${say(name)} of ${say(o)}: ${attempt(() => here.by(o, key))}`);
    else if (dice < 60) note(`write ${say(name)} of ${say(o)}: ${attempt(() => here.write[which](o, step))}`);
    else if (dice < 64) note(`put ${say(name)} of ${say(o)}: ${attempt(() => here.put(o, key, step))}`);
    else if (dice < 74) note(`has ${say(name)} of ${say(o)}: ${attempt(() => here.has(o, key))} ${attempt(() => here.asks(o, key))}`);
    else if (dice < 80) { const l = one(lists); note(`list: ${attempt(() => here.sum(l))} ${attempt(() => here.by(l, below(6)))}`); }
    else if (dice < 82) note(`own: ${attempt(() => here.own[step & 1](step))}`);
    else if (dice < 88) note(`give ${say(name)} to ${say(objects[step % objects.length])}: ${attempt(() => give(objects[step % objects.length], name))}`);
    else if (dice < 91) note(`delete ${say(name)}: ${attempt(() => { "use strict"; const h = holder(one(objects), name); return h ? delete h[name] : "nobody"; })}`);
    else if (dice < 93) note(`above: ${attempt(() => { const low = one(objects); Object.setPrototypeOf(low, one([Object.prototype, null, one(objects)])); return low; })}`);
    else if (dice < 94) note(`closed: ${attempt(() => one([Object.freeze, Object.seal, Object.preventExtensions])(one(objects)))}`);
    else if (dice < 97) { const at = below(objects.length); objects[at] = born(at); note(`new ${at}`); }
    else { lists[below(lists.length)] = listOf(); note("new list"); }
    if (log.length) note(`log ${log.join()}`);
  }
  console.log(world, hash >>> 0);
}
