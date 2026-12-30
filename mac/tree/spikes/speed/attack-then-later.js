/** `then` that comes, goes and changes: `script.js <first> <count>`. Whether an object has a `then` is remembered for its layout, so every change has to be seen by the next promise, and a getter
 *  or a proxy has to be asked once, at the same moment. Prints one line for each series of changes; `SHOW=1` prints what happened. */
const first = +process.argv[2] || 1, count = +process.argv[3] || 100;
let seed; const random = n => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 8) % n; };
const pick = list => list[random(list.length)];
const tick = () => new Promise(go => setTimeout(go, 0));
async function series(at) {
  seed = at * 2654435761 >>> 0;
  const log = [], say = (...x) => log.push(x.join(" "));
  class A { x = 1 } class B extends A { y = 2 } class C extends B { constructor() { super(); this.z = 3; } }
  const base = { shared: 1 }, bare = Object.create(null), frozen = Object.freeze({ f: 1 }), fn = () => 1, date = new Date(0), map = new Map(), list = [1, 2], text = new String("t"), boxed = Object(1n), args = (function () { return arguments; })(1), sloppy = (function (a) { return arguments; })(1);
  const proxied = {}, proxy = new Proxy(proxied, { get(t, k, r) { say("trap", String(k)); return Reflect.get(t, k, r); } });
  const makes = [() => ({ a: 1 }), () => ({}), () => new A, () => new B, () => new C, () => Object.create(base), () => bare, () => frozen, () => fn, () => date, () => map, () => list, () => [3], () => text, () => boxed, () => args, () => sloppy, () => proxy, () => Object.create(proxy),
    () => new Uint8Array(2), () => /x/, () => new Error("e"), () => globalThis, () => JSON, () => Symbol.prototype, () => Object.setPrototypeOf({ b: 1 }, C.prototype), () => { const o = { a: 1, b: 2 }; delete o.a; return o; }, () => { const o = {}; for (let i = 0; i < 70; i++) o["k" + i] = i; return o; }];
  const places = { "Object.prototype": Object.prototype, "A.prototype": A.prototype, "B.prototype": B.prototype, "C.prototype": C.prototype, base, bare, fn, date, map, list, proxied, "Array.prototype": Array.prototype, "Function.prototype": Function.prototype, "Date.prototype": Date.prototype, globalThis, "Error.prototype": Error.prototype, "Uint8Array.prototype": Uint8Array.prototype, JSON };
  const values = [name => go => { say("called", name); go("by " + name); }, name => (go, no) => { say("refused", name); no("no " + name); }, () => undefined, () => 5, () => null, name => function (go) { say("own", this === globalThis || typeof this); go(1); go(2); }, () => () => { throw "thrown"; }];
  const changes = [
    name => { places[name].then = pick(values)(name); }, name => { delete places[name].then; },
    name => { const v = pick(values)(name); Object.defineProperty(places[name], "then", { configurable: true, get() { say("get", name); return v; } }); },
    name => { Object.defineProperty(places[name], "then", { configurable: true, enumerable: false, writable: random(2) === 1, value: pick(values)(name) }); },
    name => { let n = 0; const v = pick(values)(name); Object.defineProperty(places[name], "then", { configurable: true, get() { say("get", ++n); if (n % 2) throw "getter " + name; return v; } }); },
    () => { Object.setPrototypeOf(C.prototype, pick([B.prototype, A.prototype, base, null])); }, () => { Object.setPrototypeOf(base, pick([Object.prototype, A.prototype, null])); },
    () => { places["A.prototype"]["p" + random(30)] = 1; }, () => { for (let i = 0; i < 40; i++) Object.prototype["q" + i] = i; for (let i = 0; i < 40; i++) delete Object.prototype["q" + i]; }, () => { Bun.gc(true); },
  ];
  const settle = [
    (v, i) => Promise.resolve(v).then(() => say("ok", i), e => say("no", i, e)), (v, i) => new Promise(go => go(v)).then(() => say("ok", i), e => say("no", i, e)), async (v, i) => { try { await v; say("ok", i); } catch (e) { say("no", i, e); } },
    async (v, i) => { try { await (async () => v)(); say("ok", i); } catch (e) { say("no", i, e); } }, (v, i) => Promise.resolve(0).then(() => v).then(() => say("ok", i), e => say("no", i, e)),
    async (v, i) => { try { for await (const x of [v]) say("ok", i); } catch (e) { say("no", i, e); } }, (v, i) => Promise.all([v, 1]).then(() => say("ok", i), e => say("no", i, e)), async (v, i) => { const { promise, resolve } = Promise.withResolvers(); resolve(v); say("sync", i); try { await promise; say("ok", i); } catch (e) { say("no", i, e); } },
  ];
  let i = 0;
  const all = turns => { for (let k = 0; k < turns; k++) { const v = pick(makes)(); i++; pick(settle)(v, i); } };
  for (let k = 0; k < 40; k++) { pick(settle)(makes[k % makes.length](), ++i); if (k % 9 === 0) await null; }
  const step = 3 + random(8);
  for (let k = 0; k < step; k++) {
    try { pick(changes)(pick(Object.keys(places))); } catch (e) { say("change", e.name); }
    all(6 + random(12)); say("|" + k); await 0; all(3); if (random(2)) await tick();
  }
  for (const place of Object.values(places)) try { delete place.then; } catch {}
  await tick(); await tick();
  all(5); await tick();
  if (process.env.SHOW) console.log(log.join("\n"));
  return `${at} ${log.length} ${Bun.hash(log.join("\n")).toString(36)}`;
}
process.on("unhandledRejection", () => {});
for (let at = first; at < first + count; at++) { const line = await series(at); console.log(line); }
