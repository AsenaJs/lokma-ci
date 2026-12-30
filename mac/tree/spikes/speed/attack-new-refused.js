/** `new` that is refused in the middle (0327): `script.js`, with a build in which `born` finds no memory at each `REFUSE`th time (attack-unit, see docs/speed/B.md). Each answer has to be right or "out of memory", and what comes behind it has to be right again.
 *  Everything is sloppy code made by `Function`, beside the same in strict code, and asks for `this` without a receiver. Every loop has an end of its own. */
const ROUNDS = 1500, tally = { right: 0, refused: 0, wrong: 0 };
const bodies = {
  alone: "class A { constructor(v) { this.v = v; } } return i => new A(i).v === i;",
  "in a list": "class A { constructor(v) { this.v = v; } } return i => { const l = [new A(i), { a: new A(i + 1) }, new A(i + 2)]; return l[0].v + l[1].a.v + l[2].v === 3 * i + 3; };",
  "in the arguments": "class A { constructor(a, b) { this.a = a; this.b = b; } } return i => { const o = new A(new A(i, 1), new A(2, new A(i, 3))); return o.a.a === i && o.b.b.b === 3; };",
  "in a constructor": "class A { x = [1]; constructor(v) { this.v = v; } } class B { a = new A(1); constructor(i) { this.i = i; this.b = new A(this); } } return i => { const b = new B(i); return b.b.v === b && b.i === i && b.a.x[0] === 1; };",
  "in try and finally": "class A { constructor(v) { this.v = v; } } return i => { let n = 0, r; for (let k = 0; k < 4; k++) try { r = new A(i + k); n += r.v; } catch (e) { if (!/out of memory/i.test(e.message)) throw e; hit = true; n += i + k; } finally { n++; } return n === 4 * i + 10; };",
  "in a loop that closes": "class A { constructor(v) { this.v = v; } } let closed = 0; const it = { [Symbol.iterator]: () => ({ n: 0, next() { return { done: this.n > 2, value: this.n++ }; }, return() { closed++; return {}; } }) }; return i => { let s = 0; const before = closed; try { for (const x of it) s += new A(x).v; } catch (e) { if (closed !== before + 1) return false; throw e; } return s === 3 && closed === before; };",
  "with more on the stack": "class A { constructor(v) { this.v = v; } } const f = (...a) => a.length; return i => f(i, [i], 'a' + i, new A(i), { i }, new A([i])) + `${i}${new A(i).v}`.length === 6 + 2 * String(i).length;",
  "with yield": "class A { constructor(v) { this.v = v; } } const g = function* (i) { const l = [yield i, new A(yield 1)]; return l[0] + new A(l[1]).v.v; }; return i => { const it = g(i); it.next(); it.next(i); return it.next(5).value === i + 5; };",
  "a function as class": "function A(v) { this.v = v; this.me = this; } A.prototype = { get twice() { return 2 * this.v; } }; return i => { const a = new A(i); return a.twice === 2 * i && a.me === a; };",
  "its only holder": "const make = i => class { constructor(v) { this.v = v + i; } }; let C; return i => { C = make(i); return new C((C = null, 1)).v === i + 1; };",
  "called and born": "function A(v) { if (new.target) this.v = v; return; } return i => { A.call({}, i); const a = new A(i); return a.v === i && a instanceof A; };",
  "this without a receiver": "function who() { return this; } function deep() { return who(); } const o = { who, deep }; return i => { const w = who(), d = deep(), m = o.who(), n = who.call(5); return IS_STRICT ? w === undefined && d === undefined && m === o && n === 5 : w === globalThis && d === globalThis && m === o && typeof n === 'object'; };",
  "this of a callback": "function who() { return this; } function sets(v) { if (this !== undefined && this !== null) return typeof this; return 'none'; } return i => { const f = sets; return who() === (IS_STRICT ? undefined : globalThis) && f(i) === (IS_STRICT ? 'none' : 'object') && [1].map(sets)[0] === (IS_STRICT ? 'none' : 'object'); };",
};
globalThis.hit = false;
for (const name in bodies) for (const IS_STRICT of [false, true]) { const f = Function("IS_STRICT", (IS_STRICT ? '"use strict";' : "") + bodies[name])(IS_STRICT), here = { right: 0, refused: 0, wrong: 0 }; let last = "";
  for (let i = 0; i < ROUNDS; i++) { try { if (f(i) === true) here[hit ? "refused" : "right"]++; else { here.wrong++; last = "false at " + i; } } catch (e) { if (/out of memory/i.test(e?.message)) here.refused++; else { here.wrong++; last = `${e} at ${i}`; } } hit = false; }
  for (const k in here) tally[k] += here[k]; if (here.wrong) console.log(`WRONG ${name}, ${IS_STRICT ? "strict" : "sloppy"}: ${here.wrong}, the last: ${last}`); }
console.log("the last line " + JSON.stringify(tally));
