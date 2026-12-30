/// Getters and setters that a place has found before, and everything that may change after that. The output has to be that of the stock bun, without a WRONG in it. The same checks stand in tests/jit/corners.js.
{ const wrong = []; const check = (name, value, expected) => console.log(`${name}: ${String(value)}${Object.is(value, expected) ? "" : ` WRONG, expected ${String(expected)}`}`);
  const read = o => o.both, write = (o, v) => { o.both = v; }, many = f => { let last; for (let i = 0; i < 150; i++) last = f(i); return last; };
  const one = { get both() { return "one" + (this.kept ?? ""); }, set both(v) { this.kept = v + "one"; } }, below = Object.create(one), plain = { both: "plain" };
  check("a getter and a setter, warm", many(i => { write(below, i); return read(below); }), "one149one");
  check("a plain value in between", many(i => read(i % 3 ? below : plain)), "one149one");
  check("a plain write in between", many(i => { write(i % 3 ? below : plain, i); return read(plain) + read(below); }), "147one149one");
  Object.defineProperty(one, "both", { get() { return "other"; }, set(v) { this.kept = -v; } });
  check("another getter at the same place", read(below), "other");
  check("another setter at the same place", (write(below, 5), below.kept), -5);
  Object.defineProperty(one, "both", { get: undefined });
  check("the getter is gone, the setter stays", many(i => { write(below, i); return read(below); }), undefined);
  Object.defineProperty(one, "both", { get() { return 1; }, set: undefined });
  check("the setter is gone, the getter stays", many(() => { try { write(below, 1); return "taken"; } catch (e) { return e.name + read(below); } }), "TypeError1");
  delete one.both;
  check("both are gone", [read(below), (write(below, 3), read(below))].join(), ",3");
  const itself = { get both() { delete this.both; return "gone"; } };
  check("a getter that deletes itself", [read(itself), read(itself)].join(), "gone,");
  check("a getter that deletes itself below", many(() => read(Object.create({ get both() { delete Object.getPrototypeOf(this).both; return "gone"; } }))), "gone");
  const thrower = Object.create({ get both() { throw new RangeError("read"); }, set both(v) { throw new RangeError("written " + v); } });
  const caught = f => { try { f(); return "nothing"; } catch (e) { return e.message; } };
  check("a getter that throws", many(() => caught(() => read(thrower))), "read");
  check("a setter that throws", many(i => caught(() => write(thrower, { toString: () => i }))), "written 149");
  let deep = 0; const again = Object.create({ get both() { return ++deep % 50 ? read(this) + 1 : 0; } });
  check("a getter that asks itself", many(() => read(again)), 49);
  const args = Object.create({ get both() { return arguments.length + typeof new.target; }, set both(v) { this.seen = arguments.length; } });
  check("what a getter and a setter are called with", many(() => { write(args, 1); return read(args) + args.seen; }), "0undefined1");
  const kinds = { bound: function () { return this.id; }.bind({ id: "bound" }), proxy: new Proxy(function () { return this.id; }, {}), engine: Object.prototype.valueOf, large: Function("return [" + "0,".repeat(60) + "this.id].length") };
  for (const [name, expected] of [["bound", "bound"], ["proxy", "own"], ["engine", "own"], ["large", 61]])
    check(`a getter that is ${name}`, many(() => { const v = read(Object.create(Object.defineProperty({ id: "own" }, "both", { get: kinds[name] }))); return typeof v === "object" ? v.id : v; }), expected);
  class Low { get both() { return "low " + this.id; } set both(v) { this.id = v; } }
  class High extends Low { get both() { return "high " + super.both; } set both(v) { super.both = v + 1; } }
  const high = new High();
  check("a getter and a setter that ask those above", many(i => { write(high, i); return read(high); }), "high low 150");
  check("a stack inside of a getter", many(() => /\bread\b/.test(read(Object.create({ get both() { return new Error("x").stack; } })))), true);
  let seen; const frozen = Object.freeze(Object.create({ set both(v) { seen = v; } }));
  check("a setter below a frozen object", many(i => { write(frozen, i); return seen; }), 149);
}
{ const check = (name, value, expected) => console.log(`${name}: ${String(value)}${Object.is(value, expected) ? "" : ` WRONG, expected ${String(expected)}`}`);
  const read = (o, k) => o[k], has = (o, k) => k in o, many = f => { let last; for (let i = 0; i < 150; i++) last = f(i); return last; };
  const tag = Symbol("tag"), key = () => ["lon", "g"].join(""), base = { get [tag]() { return `tag of ${this.id}`; }, get long() { return `long ${this.id}`; }, set only(v) {} }, o = Object.create(base); o.id = 1;
  check("a getter behind a symbol", many(() => read(o, tag)), "tag of 1");
  check("a getter behind a text that is made each time", many(() => read(o, key())), "long 1");
  check("a getter behind a key that nobody holds", many(i => { const s = Symbol("s"); return read({ get [s]() { return i; } }, s); }), 149);
  check("`in` over a getter, a setter alone and nothing", many(() => [has(o, tag), has(o, key()), has(o, "only"), has(o, "never")].join()), "true,true,true,false");
  check("a setter alone, read", many(() => read(o, "only")), undefined);
  check("a value and a getter in turns", many(i => read(i % 2 ? o : { [tag]: "value" }, tag) + read(o, tag)), "tag of 1tag of 1");
  check("a getter behind a key that throws", many(() => { try { return read({ get [tag]() { throw new RangeError("read"); } }, tag); } catch (e) { return e.message; } }), "read");
  check("a getter behind a key that changes its prototype", many(() => { const p = { get [tag]() { delete p[tag]; p.other = 1; return "gone"; } }, c = Object.create(p); return `${read(c, tag)} ${read(c, tag)} ${has(c, tag)} ${has(c, "other")}`; }), "gone undefined false true");
  Object.defineProperty(base, tag, { get() { return "other"; } });
  check("another getter behind the same key", [read(o, tag), has(o, tag)].join(), "other,true");
  Object.defineProperty(base, tag, { get: undefined });
  check("no getter any more, but the property is there", many(() => [read(o, tag), has(o, tag)].join()), ",true");
  delete base[tag];
  check("nothing is there any more", many(() => [read(o, tag), has(o, tag)].join()), ",false");
  check("a proxy behind a key", many(() => { const p = new Proxy({}, { get: (t, k) => typeof k, has: () => true }); return [read(p, tag), has(p, tag)].join(); }), "symbol,true");
  let asked = 0; const counts = Object.create({ get [tag]() { asked++; return 1; } });
  check("`in` does not run the getter", (() => { for (let i = 0; i < 3000; i++) if (!has(counts, tag)) return "no"; return asked; })(), 0);
  check("`in` over a getter that throws", many(() => has(Object.create({ get [tag]() { throw new Error("ran"); } }), tag)), true);
  for (const first of ["read", "in"]) {
    const p = { get [tag]() { return "there"; } }, c = Object.create(p), both = () => first === "read" ? [read(c, tag), has(c, tag)].join() : [has(c, tag), read(c, tag)].reverse().join();
    check(`a read and \`in\` at the same key, first ${first}`, many(both), "there,true");
    delete p[tag]; check(`the same after delete, first ${first}`, many(both), ",false");
    p[tag] = "value"; check(`the same with a value, first ${first}`, many(both), "value,true");
    Object.defineProperty(p, tag, { get() { return "back"; }, configurable: true }); check(`the same with a getter again, first ${first}`, many(both), "back,true");
  }
}
