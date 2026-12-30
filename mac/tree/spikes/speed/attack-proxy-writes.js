/** Writes that a list or an object refuses, bare and through proxies, in strict code: `script.js`. One line for each of 780 cases, to be compared with the stock `bun`. Found by `attack-closed-reads.js` in 19 of 600 programs. */
const { seal, preventExtensions, freeze, defineProperty } = Object;
const list = () => [0, 1, 2], object = () => ({ length: 3, 0: 0, a: 1 });
const locked = () => defineProperty(list(), "length", { writable: false }), hidden = () => { const l = list(); defineProperty(l, 2, { configurable: false }); return l; };
const plain = {}, targets = { "seal list": () => seal(list()), "freeze list": () => freeze(list()), "closed list": () => preventExtensions(list()), "locked list": locked, "one fixed": hidden, "open list": list, "freeze object": () => freeze(object()), "seal object": () => seal(object()), "arguments": () => seal((function () { return arguments; })(1, 2, 3)), "typed": () => new Uint8Array(3) };
const wraps = { itself: t => t, proxy: t => new Proxy(t, {}), "proxy twice": t => new Proxy(new Proxy(t, {}), {}), "own set": t => new Proxy(t, { set: (o, k, v, r) => Reflect.set(o, k, v, r) }), "own define": t => new Proxy(t, { defineProperty: (o, k, d) => Reflect.defineProperty(o, k, d) }), "below": t => Object.create(t) };
const writes = { "length = 1": x => { x.length = 1; }, "length = 9": x => { x.length = 9; }, "[1] = 5": x => { x[1] = 5; }, "[7] = 5": x => { x[7] = 5; }, "new name": x => { x.fresh = 5; }, "by name": x => { x["len" + "gth"] = 1; }, "Reflect.set": x => Reflect.set(x, "length", 1), "Reflect.set for another": x => Reflect.set({}, "length", 1, x), "Reflect.define": x => Reflect.defineProperty(x, "length", { value: 1 }), "Object.define": x => { defineProperty(x, "length", { value: 1 }); }, "push": x => { Array.prototype.push.call(x, 1); }, "pop": x => { Array.prototype.pop.call(x); }, "sloppy": new Function("x", "x.length = 1") };
for (const t in targets) for (const w in wraps) for (const k in writes) {
  const target = targets[t](), x = wraps[w](target); let say;
  try { say = String(writes[k](x)); } catch (e) { say = e.name; }
  console.log(t, "|", w, "|", k, "|", say, "|", target.length, Object.keys(target).join());
}
