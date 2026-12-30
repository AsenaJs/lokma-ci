/** Only for attack-unit: answers are written and let go while the engine gets only so much memory more. Each call has to be refused or right. */
const kind = Symbol("kind"), wrong = []; let refused = 0, given = 0, extra = 0;
class A { static [kind] = "A"; static mark = 1; } class B extends A { static [kind] = "B"; } class C { static [kind] = "C"; static mark = 0; }
const is = { is(value, type) { if (!value || typeof value !== "object") return false; if (value instanceof type) return true; if (!Object.prototype.hasOwnProperty.call(type, kind)) return 0; let c = Object.getPrototypeOf(value).constructor; while (c) { if (kind in c && c[kind] === type[kind]) return true; c = Object.getPrototypeOf(c); } return type.mark; } };
const pairs = [[new A(), A, () => true], [new B(), A, () => true], [new A(), B, () => A.mark], [new C(), A, () => A.mark], [{}, C, () => 0], [new C(), C, () => true], [new B(), C, () => 0]];
const changes = [() => { A.mark++; }, () => { Object.setPrototypeOf(C, Object.create(Function.prototype)); }, () => { A.prototype["n" + extra++ % 5] = 1; }, () => { delete A.prototype["n" + extra++ % 5]; }, () => {}];
const work = () => { let all = ""; for (let turn = 0; turn < 3; turn++) for (const [v, t, right] of pairs) { const x = is.is(v, t); if (x !== right()) wrong.push(`${String(x)} instead of ${String(right())}`); } return all; };
for (let i = 0; i < 30; i++) work();
for (let round = 0; round < 40; round++) for (let bytes = 0; bytes < 4000; bytes += 31 + round) { const r = withMemory(bytes, work); if (r === "refused") refused++; else given++; const c = withMemory(bytes, changes[(round + bytes) % changes.length]); if (c === "refused") refused++; work(); }
console.log(wrong.length ? `WRONG ${wrong.length}: ${wrong.slice(0, 5).join("; ")}` : "right or refused", refused, given);
