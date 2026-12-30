/**
 * The trap between 0264 and 0256 alone: one function that asks one question of one class, asked until the small table in front answers, then a field of a class defines a name again on that
 * class in translated code. A function that is asked too many different things leaves that table, so each case has functions of its own. one.mjs prints how many answers were out of date; it has to be 0.
 */
const give = names => new Function(`class Give { constructor(o) { return o; } } return class extends Give { ${names.map(n => `${n} = globalThis.put;`).join(" ")} };`)(), ask = body => new Function(`"use strict"; return function (a, t) { let w = a; while (w) w = Object.getPrototypeOf(w); w = a; while (w) w = Object.getPrototypeOf(w); ${body} };`)();
const bodies = { value: "return t.mark;", instance: "return a instanceof t ? t.mark : 'other';", "is there": "return 'mark' in t ? t.mark : 0;", compared: "return t.mark === 1 ? 'one' : t.mark === 2 ? 'two' : 'more';", "of its maker": "return a.constructor === t ? t.mark : 0;", "two names": "return t.other === 5 ? t.mark : -1;" };
const makes = { "a class": () => class { static mark = 1; static other = 5; }, "a class that extends": () => { class A { static other = 5; } return class extends A { static mark = 1; }; }, "a function": () => { const f = function () {}; f.mark = 1; f.other = 5; return f; }, "a class with methods": () => class { static mark = 1; static other = 5; m() {} static s() {} } };
let wrong = 0, cases = 0; const seen = {};
for (const names of [["mark"], ["other2", "mark"], ["mark", "other2"]]) for (const m in makes) for (const b in bodies) for (const mix of [1, 3]) {
  const Give = give(names), f = ask(bodies[b]); globalThis.put = 9; for (let i = 0; i < 4000; i++) { const o = { mark: 1, other2: 2 }; if (i % 3 === 0) o.x = 1; new Give(o); if (i % 100 === 0) { const c = makes[m](); c.other2 = 0; new Give(c); } }
  const types = Array.from({ length: mix }, () => { const c = makes[m](); c.other2 = 0; return c; }), values = types.map(t => new t()); const go = n => { let r; for (let i = 0; i < n; i++) for (let j = 0; j < mix; j++) r = f(values[j], types[j]); return r; };
  const right = t => bodies[b].includes("compared") ? 0 : b === "compared" ? (t.mark === 1 ? "one" : t.mark === 2 ? "two" : "more") : t.mark;
  go(3000); for (let turn = 0; turn < 40; turn++) { globalThis.put = turn % 4; const at = turn % mix; new Give(types[at]); cases++; const said = f(values[at], types[at]), should = right(types[at]); if (types[at].mark !== turn % 4) seen["not defined"] = 1; if (said !== should) { wrong++; const k = `${m}, ${b}`; seen[k] = (seen[k] ?? 0) + 1; } go(20); }
}
console.log("cases", cases, "wrong", wrong, JSON.stringify(seen).slice(0, 400)); console.log("the last line"); process.exit(0);
