const F = function (a) { return function G(b) { return { called: new.target ? "new" : "CALL", b }; }; };
globalThis.F = F; globalThis.N = { F }; globalThis.id = x => x; globalThis.f = () => F(1);
const t = (code) => { let r; try { const v = (0, eval)(code); r = v?.called ? `${v.called} ${v.b}` : typeof v; } catch (e) { r = `${e.name}: ${e.message}`; } console.log(code.padEnd(34), r); };
for (const c of ["new (new F(1))(2)", "new new F(1)(2)", "new (new F(1))()", "new new F(1)()", "new new F(1)", "new (new F)(2)", "new new F(2)", "new (f())(2)", "new (id(f()))(2)", "new (F(1))(2)", "new (new N.F(1))(2)", "new new N.F(1)(2)", "new (new F(1))(...[2])", "new (new F(1))(2, 3)", "(new (new F(1))(2)).b", "new (new F(1))(2).b", "new (new (new F(1))(2).constructor)()", "new (0, F)(1)", "new (new F(...[1]))(2)", "new (new F(1))`2`"]) t(c);
const written = () => new (new F(1))(2); { let r; try { r = written().called; } catch (e) { r = e.name; } console.log("written with parentheses", r, String(written)); }
const inside = () => { const P = new Proxy(F(1), {}); return new P(2); }; console.log("with a name", inside().called);
console.log("news done");
