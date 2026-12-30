const say = globalThis.console ? console.log : globalThis.print;
const first = +(globalThis.process?.argv?.[2] ?? globalThis.FIRST ?? 1), count = +(globalThis.process?.argv?.[3] ?? globalThis.COUNT ?? 20);
let seed; const rnd = n => { seed = (Math.imul(seed, 1664525) + 1013904223) | 0; return (seed >>> 8) % n; }, pick = l => l[rnd(l.length)];
const code = deep => deep <= 0 ? pick(["1", "x", "() => x", "'t'", "null.y", "(", "[1, 2].map(v => v)", "class { a = 1 }", "`a${1}`", "function f() {}"]) : pick([
    () => `eval(${JSON.stringify(code(deep - 1))})`, () => `(0, eval)(${JSON.stringify(code(deep - 1))})`, () => `new Function(${JSON.stringify("return " + code(deep - 1))})()`, () => `new Function(${JSON.stringify("return " + code(deep - 1))})`,
    () => `[${JSON.stringify(code(deep - 1))}].map(eval)[0]`, () => `(() => eval(${JSON.stringify(code(deep - 1))}))()`, () => `Reflect.construct(Function, [${JSON.stringify("return " + code(deep - 1))}])()`, () => `(${code(deep - 1)}, ${code(deep - 1)})`,
    () => `new (Object.getPrototypeOf(async () => {}).constructor)(${JSON.stringify("return " + code(deep - 1))})().catch(() => 0) && 1`, () => `[...new (Object.getPrototypeOf(function* () {}).constructor)(${JSON.stringify("yield " + code(deep - 1))})()][0]`])();
globalThis.x = 5;
const show = v => typeof v === "function" ? "f " + String(v).length : Object(v) === v ? "o " + JSON.stringify(v) : String(v);
for (let program = first; program < first + count; program++) {
    seed = program * 7919; const kept = [], out = [];
    for (let i = 0; i < 30; i++) {
        const text = code(1 + rnd(4)); let r;
        for (let j = 0; j < 3; j++) try { r = (rnd(2) ? eval : c => eval(c))(text); if (rnd(3) === 0) kept.push(r); r = show(r); } catch (e) { r = e.name; }
        out.push(r);
    }
    for (const f of kept) if (typeof f === "function") try { out.push(show(f())); } catch (e) { out.push(e.name); }
    let h = 0; for (const s of out.join("|")) h = (Math.imul(h, 31) + s.charCodeAt(0)) | 0;
    say(program + " " + out.length + " " + h);
}
