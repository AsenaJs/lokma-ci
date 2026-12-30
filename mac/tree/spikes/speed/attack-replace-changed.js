/** Changes what `replace` asks (patch 0123), each case in a realm of its own: a realm looks for its short way only 16 times, a script that changes more has closed it. With `match` or `split` as argument the same for these two (0261). Prints to stderr how long 20,000 calls take before each case. */
const vm = require("node:vm");
const warm = "for (let i = 0; i < 6; i++) 'q'.replace(/q/g, 'r'); let t0 = now(); for (let i = 0; i < 20000; i++) 'a bench of names'.replace(/\"/g, '\"\"'); times.push(now() - t0); if (way !== 'replace') for (let i = 0; i < 4; i++) { 'aa'.match(/a/g); 'a,a'.split(/,/); } const P = RegExp.prototype, exec = P.exec, own = n => Object.getOwnPropertyDescriptor(P, n), rep = P[Symbol.replace];"
  + " const show = () => { try { return [RegExp.lastMatch, RegExp.leftContext, RegExp.rightContext, RegExp.$1, RegExp.input].map(v => JSON.stringify(v)).join() } catch (e) { return e.name } }; const run = (rx = /a/g, by = 'b', s = 'xaxa') => { try { return way === 'replace' ? s.replace(rx, by) : JSON.stringify([way === 'match' ? s.match(rx) : s.split(rx), rx.lastIndex]) } catch (e) { return e.name } };";
const cases = {};
for (const g of ["flags", "global", "unicode", "sticky", "ignoreCase", "hasIndices", "unicodeSets", "dotAll", "multiline"]) {
  cases[g + " getter"] = `let n = 0; const o = own('${g}'); Object.defineProperty(P, '${g}', { configurable: true, get() { n++; return o.get.call(this) } }); const r = run() + n; Object.defineProperty(P, '${g}', o); return r + run() + n`;
  cases[g + " value"] = `Object.defineProperty(P, '${g}', { value: '${g}' === 'flags' ? '' : false, configurable: true }); return run() + run()`;
  cases[g + " deleted and back"] = `const o = own('${g}'), h = P.test; delete P['${g}']; const r = run(); Object.defineProperty(P, '${g}', o); return r + run()`;
  cases[g + " swapped"] = `const o = own('${g}'); Object.defineProperty(P, '${g}', { ...o, get: own('${g}' === 'global' ? 'sticky' : 'global').get }); return run(/A/g) + run(/a/gi)`;
  cases[g + " no getter"] = `Object.defineProperty(P, '${g}', { get: undefined }); return run() + run()`;
}
Object.assign(cases, {
  "exec assigned": "let n = 0; P.exec = function (t) { n++; return exec.call(this, t) }; const r = run() + n; P.exec = exec; return r + run() + n",
  "exec null": "P.exec = null; return run()", "exec bound": "P.exec = exec.bind(/x/g); return run()", "exec is test": "P.exec = P.test; return run()",
  "exec getter": "let n = 0; Object.defineProperty(P, 'exec', { get() { n++; return exec }, configurable: true }); return run() + n",
  "exec getter instead of replace": "delete P.exec; P.other = 1; Object.defineProperty(P, 'exec', { get() { return () => null }, configurable: true }); return run()",
  "exec deleted": "delete P.exec; const r = run(); Object.prototype.exec = () => null; const s = run(); return r + s",
  "exec moved": "delete P.exec; P.exec = exec; const r = run(); for (let i = 0; i < 20; i++) P['p' + i] = i; for (let i = 0; i < 20; i++) delete P['p' + i]; return r + run() + run()",
  "many deleted": "for (const n of ['compile', 'test', 'toString', 'constructor', 'source']) delete P[n]; for (let i = 0; i < 12; i++) P['p' + i] = i; const r = run(); for (let i = 0; i < 12; i++) delete P['p' + i]; const s = run(); P.exec = () => null; return r + s + run()",
  "frozen prototype": "Object.freeze(P); P.exec = null; return run() + run()",
  "prototype with another prototype": "Object.setPrototypeOf(P, { exec() { return null } }); const r = run(); delete P.exec; return r + run()",
  "symbol replaced": "P[Symbol.replace] = () => 'mine'; const r = run(); P[Symbol.replace] = rep; return r + run()",
  "symbol is split": "P[Symbol.replace] = P[Symbol.split]; return String(run())", "symbol undefined": "P[Symbol.replace] = undefined; return run() + '/a/g'.replace(/a/g, 'b')",
  "own exec": "const rx = /a/g; rx.exec = () => null; return run(rx)", "own flags": "const rx = /a/g; Object.defineProperty(rx, 'flags', { value: '' }); return run(rx) + rx.lastIndex",
  "own symbol": "const rx = /a/g; rx[Symbol.replace] = () => 'own'; return run(rx)", "own property": "const rx = /a/g; rx.x = 1; return run(rx) + run(rx)",
  "subclass": "class M extends RegExp { exec(t) { const m = super.exec(t); if (m) m[0] = 'xx'; return m } } return run(new M('a', 'g'))",
  "subclass without a body": "class M extends RegExp {} M.prototype.exec = () => null; return run(new M('a', 'g')) + run()",
  "prototype set": "const rx = /a/g; Object.setPrototypeOf(rx, { __proto__: P, exec() { return null } }); return run(rx) + run()", "prototype null": "const rx = /a/g; Object.setPrototypeOf(rx, null); return run(rx, 'b', 'x/a/g')",
  "lastIndex": "const rx = /a/g, r = []; for (const v of [0, 1, 99, -5, 2147483647, 1.5, NaN, '3', null, undefined, 2 ** 40]) { rx.lastIndex = v; r.push(run(rx), Object.is(rx.lastIndex, 0)) } return r.join()",
  "lastIndex object": "let n = 0; const rx = /a/g; rx.lastIndex = { valueOf() { n++; return 9 } }; return run(rx) + n + rx.lastIndex",
  "lastIndex readonly": "const rx = /a/g; Object.defineProperty(rx, 'lastIndex', { writable: false }); return run(rx) + run(rx, 'b', 'none')", "frozen": "return run(Object.freeze(/a/g)) + run(Object.freeze(/q/g))",
  "compile": "const rx = /a/g; rx.compile('x', 'g'); const r = run(rx); rx.compile('x', 'gy'); const s = run(rx); rx.compile('x'); return r + s + run(rx)",
  "statics": "const r = []; /(f)irst/.exec('first'); for (const [x, s] of [[/q/g, 'xaxa'], [/(a)/g, 'xaxa'], [/$/g, 'xaxa'], [/x*/g, 'xaxa'], [/(b)|a/gi, 'xAxb!'], [/(?<=x)a/g, 'xa€xa']]) { RegExp.input = 'mine'; r.push(run(x, '-', s), show()) } return r.join('|')",
  "statics hold a text that grows": "let s = 'xaxa'.slice(0, 3) + Math.max(1); s.replace(/a/g, 'b'); const k = s; s += 'more'; for (let i = 0; i < 50; i++) s += i; return show() + k",
  "result and by": "let by = ['b'].join(), s = 'aa'; const r = run(/a/g, by, s); by += 'c'; let q = r; q += 'd'; return [r, by, s, q].join()",
  "sixteen looks": "for (let i = 0; i < 40; i++) { P['p' + i] = 1; run(); } P.exec = () => null; const r = run(); P.exec = exec; return r + run()",
});
let times = [], context = { now: () => performance.now(), times, way: process.argv[2] ?? "replace" };
for (const [name, code] of Object.entries(cases)) { let r; try { r = vm.runInNewContext(`(() => { ${warm} ${code} })()`, context, context.way === "replace" ? {} : { timeout: 2000 }); } catch (e) { r = "threw " + e.name + e.message; } console.log(name, r); }
const names = Object.keys(cases); times.sort((a, b) => a - b);
console.error("20,000 calls before a case: fastest", times[0].toFixed(1), "slowest", times.at(-1).toFixed(1), "ms, cases", names.length);
