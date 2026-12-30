"use strict";
const say = typeof console !== "undefined" ? (...a) => console.log(...a) : print;
let hash = 0;
const note = v => { const s = String(v); for (let i = 0; i < s.length; i++) hash = (hash * 31 + s.charCodeAt(i)) | 0; };
const done = name => { say(name, hash); hash = 0; };

class Small {
  constructor(n) { this.n = n; }
  add(k) { return this.n + k; }
  twice() { return this.n * 2; }
  hold() { this.held = this.add.bind(this); }
  holdBoth() { this.a = this.add.bind(this); this.b = this.twice.bind(this); }
  holdOf(other) { this.of = this.add.bind(other); }
  holdOn(other) { other.on = this.add.bind(this); }
  holdArg(f) { this.arg = f.bind(this); return this; }
  holdMore(k) { this.more = this.add.bind(this, k); }
  chain() { return (this.c = this.add.bind(this)); }
}
for (let r = 0; r < 4000; r++) {
  const s = new Small(r);
  s.hold();
  if (r % 7 === 0) note(s.held(1));
  if (r % 11 === 0) note(Object.keys(s).join());
}
done("held");
for (let r = 0; r < 4000; r++) {
  const s = new Small(r), t = new Small(-r);
  s.holdBoth(); s.holdOf(t); s.holdOn(t); s.holdMore(r & 3);
  if (r % 5 === 0) note(s.a(2) + "," + s.b() + "," + s.of(1) + "," + t.on(3) + "," + s.more());
  if (r % 13 === 0) note(s.a === s.a && s.a !== s.b && s.a.name + s.a.length);
}
done("both");
for (let r = 0; r < 4000; r++) {
  const s = new Small(r), f = s.chain();
  note(f(1) === s.c(1) && f === s.c);
  if (r % 9 === 0) note(s.holdArg(s.twice).arg());
}
done("answers");

function store(o, f) { o.x = f.bind(o); }
function storeThrough(o, f) { store(o, f); }
function named() { return this ? this.v : "none"; }
for (let r = 0; r < 5000; r++) {
  const o = { v: r };
  storeThrough(o, named);
  if (r % 3 === 0) note(o.x());
  if (r % 4 === 0) { store(o, named); o.v++; note(o.x()); }
  if (r % 17 === 0) note(JSON.stringify(Object.getOwnPropertyDescriptor(o, "x").value === o.x));
}
done("functions");

for (let r = 0; r < 5000; r++) {
  let o = { v: r }, f = named;
  if (r % 401 === 400) f = null;
  if (r % 307 === 306) o = Object.freeze({ v: r });
  if (r % 211 === 210) o = Object.create({ set x(g) { this.y = g; } }, { v: { value: r } });
  if (r % 503 === 502) o = Object.create(Object.freeze({ x: 1 }));
  if (r % 199 === 198) o = new Proxy(o, {});
  if (r % 601 === 600) o = [r];
  if (r % 701 === 700) o = undefined;
  try { storeThrough(o, f); note(typeof o.x + (o.y ? o.y() : o.x())); } catch (e) { note(e.name); }
}
done("refused");

let seen = [];
class Outer {
  constructor(i) { this.i = i; this.part = new Small(i); this.start(); }
  start() { this.go = this.run.bind(this); this.part.hold(); }
  run(k) { return this.part.held(k) + this.i; }
}
for (let r = 0; r < 3000; r++) {
  const o = new Outer(r);
  if (r % 3 === 0) note(o.go(r));
  if (r % 100 === 0) seen.push(o);
}
for (const o of seen) note(o.go(1) + Object.keys(o).join());
done("nested");

function wide(n) { const o = {}; for (let i = 0; i < n; i++) o["w" + i] = i; return o; }
for (const n of [40, 47, 48, 49, 62, 63, 64, 65, 66, 100, 255, 256, 257]) {
  for (let r = 0; r < 60; r++) {
    const o = wide(n);
    o.v = r;
    storeThrough(o, named);
    o.after1 = 1; o.after2 = 2;
    if (r % 6 === 0) note(o.x() + ":" + Object.keys(o).length + Object.keys(o).slice(-4));
    delete o.w3;
    if (r % 7 === 0) note(o.x() + ":" + Object.keys(o).slice(-3));
  }
}
done("wide");

const many = [];
for (let c = 0; c < 70; c++) many.push(new Function("f", "return function put" + c + "(o) { o.p" + c + " = f.bind(o); o.q" + c + " = " + c + "; }")(named));
for (let r = 0; r < 300; r++) {
  const o = wide(r % 90);
  o.v = r;
  for (let c = 0; c < 70; c++) many[(c * 3 + r) % 70](o);
  if (r % 5 === 0) note(o.p3() + Object.keys(o).join());
  if (r % 6 === 0) for (const k in o) if (typeof o[k] === "function") note(k + o[k]());
}
done("in turns");

function* steps(o) { o.x = named.bind(o); yield o.x(); store(o, named); yield o.x(); }
for (let r = 0; r < 2000; r++) for (const v of steps({ v: r })) note(v);
done("generators");

function thrower(o, f, bad) { o.x = f.bind(o); if (bad) null.y; return o.x; }
for (let r = 0; r < 4000; r++) {
  const o = { v: r };
  try { note(thrower(o, named, r % 50 === 49)()); } catch (e) { note(e.constructor.name + o.x()); }
}
done("thrown");
const realBind = Function.prototype.bind;
for (let r = 0; r < 600; r++) {
  if (r === 300) Function.prototype.bind = function (o) { const f = this; return () => "own" + f.call(o); };
  const o = { v: r }; storeThrough(o, named); note(o.x());
}
Function.prototype.bind = realBind;
for (let r = 0; r < 300; r++) { const o = { v: r }; storeThrough(o, named); note(o.x()); }
done("other bind");
