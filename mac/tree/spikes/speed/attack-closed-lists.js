const say = globalThis.console ? console.log : globalThis.print, collect = () => globalThis.Bun?.gc?.(true);
const first = +(globalThis.process?.argv?.[2] ?? globalThis.FIRST ?? 1), count = +(globalThis.process?.argv?.[3] ?? globalThis.COUNT ?? 100);
let seed; const rnd = n => { seed = (Math.imul(seed, 1664525) + 1013904223) | 0; return (seed >>> 8) % n; }, pick = l => l[rnd(l.length)];
const show = v => typeof v === "function" ? "f" : typeof v === "symbol" ? "sy" : Object(v) === v ? "o" + Reflect.ownKeys(v).length : Object.is(v, -0) ? "-0" : typeof v + String(v);
const texts = (t, ...v) => t, tag = i => [() => texts`a${1}b${2}c`, () => texts`only`, () => texts`\u{41}${1}\unicode${2}`, () => texts`${1}${2}${3}${4}${5}${6}${7}${8}${9}${10}`, () => (0, eval)("(t => t)`x${" + i + "}y${2}z`")][i % 5]();
class Sub extends Array { get extra() { return 1; } }
for (let program = first; program < first + count; program++) {
    seed = program * 104729; let h = 0, calls = 0;
    const add = v => { const s = show(v); for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0; };
    const safe = f => { try { return f(); } catch (e) { return e.name; } };
    const make = body => new Function("l", "i", "v", "n", body);
    const reads = [make("return l[i]"), make("let s = ''; for (let j = 0; j < l.length; j++) s += typeof l[j] + String(typeof l[j] === 'symbol' ? 0 : l[j]); return s"), make("let s = 0; for (let j = 0; j < n; j++) s += l[j] === undefined ? 1 : 2; return s"), make("return i in l"), make("let s = 0; for (const x of l) s++; return s"),
        make("return l[l.length - 1]"), make("return [l[0], l[1], l[2]].map(String).join()"), make("return l[i] === l[i | 0]"), make("const { [i]: q = 'none' } = l; return q"), make("return typeof l[i] === 'function' ? l[i](i) : 0"), make("return (l, l)[i]"), make("return [...l][i]"), make("return l.at(i)")];
    const writes = [make("'use strict'; l[i] = v; return l[i]"), make("l[i] = v; return l[i]"), make("'use strict'; return delete l[i]"), make("return delete l[i]"), make("'use strict'; l.length = i; return l.length"), make("'use strict'; return l.push(v)"), make("'use strict'; return l.pop()"), make("l[i]++; return l[i]")];
    const filled = n => Array.from({ length: n }, (_, i) => pick([i, "t" + i, -0, null, undefined, 1.5, x => x + i, [i], Symbol.iterator, 10n]));
    const kinds = [
        () => tag(rnd(5)), () => tag(rnd(5)).raw, () => Object.freeze(filled(rnd(12))), () => Object.seal(filled(rnd(12))), () => Object.preventExtensions(filled(rnd(12))), () => filled(rnd(12)),
        () => { const l = filled(3 + rnd(8)), order = l.map((_, i) => i).sort(() => rnd(3) - 1); for (const i of order) if (rnd(4)) Object.defineProperty(l, i, { writable: false }); return l; },
        () => { const l = [], n = 2 + rnd(8); for (let i = n - 1; i >= 0; i--) if (rnd(6)) Object.defineProperty(l, i, { value: i, writable: rnd(2) === 0, enumerable: rnd(3) > 0, configurable: rnd(3) > 0 }); return l; },
        () => { const l = filled(2 + rnd(8)); l.name = "x"; l["1.5"] = "half"; l["-1"] = "below"; if (rnd(2)) delete l[rnd(l.length)]; return pick([Object.freeze, Object.seal, x => x])(l); },
        () => { const l = filled(2 + rnd(8)), at = rnd(l.length); Object.defineProperty(l, at, { get() { calls++; return this === l ? at : "other"; }, set(v) { calls += 2; }, configurable: rnd(2) === 0 }); return pick([Object.freeze, Object.seal, x => x])(l); },
        () => { const l = [, 1, , 2, , ]; return pick([Object.freeze, Object.seal, x => x])(l); }, () => Object.freeze(Sub.from(filled(rnd(9)))), () => { const l = Sub.from(filled(4)); Object.defineProperty(l, 2, { enumerable: false }); return l; },
        () => (function () { return Object.freeze(arguments); })(1, "b", null), () => Object.freeze({ length: 3, 0: "a", 1: "b", 2: "c" }), () => new Proxy(Object.freeze(["p", "q"]), {}), () => Object.freeze(Object.setPrototypeOf(filled(4), { 5: "above", __proto__: Array.prototype })),
        () => { const l = Object.freeze(filled(5)); return Object.create(l); }, () => { const l = filled(6); l[40] = "far"; l[7] = "late"; l[6] = "later"; return l; }, () => { const l = filled(9); delete l[3]; delete l[8]; l[3] = "back"; return l; }, () => { const l = Object.defineProperty(filled(6), "length", { writable: false }); delete l[5]; return l; },
        () => "a text", () => Object.freeze(new Uint8Array(0)), () => new Uint8Array([1, 2, 3]),
    ];
    const lists = Array.from({ length: 14 }, () => pick(kinds)()), indices = [0, 1, 2, 3, 4, 5, 7, 11, 12, 40, 41, -1, -0, 1.5, "0", "1", "name", "length", "raw", 2 ** 31 - 1, 2 ** 31, 2 ** 32 - 1, 2 ** 32];
    for (let step = 0; step < 150; step++) {
        const read = pick(reads), i = rnd(3) ? rnd(8) : pick(indices), some = [pick(lists), pick(lists), pick(lists)], closing = rnd(6) === 0 ? rnd(30) : -1;
        for (let k = 0; k < 30; k++) { if (k === closing && Object(some[1]) === some[1]) safe(() => pick([Object.freeze, Object.seal, Object.preventExtensions])(some[1])); for (const l of some) add(safe(() => read(l, i, k, 9))); }
        if (rnd(3) === 0) { const l = pick(lists), w = pick(writes); add(safe(() => w(l, rnd(4) ? rnd(9) : pick(indices.slice(0, 13)), step))); if (l?.length > 1000) lists[lists.indexOf(l)] = pick(kinds)(); }
        if (rnd(12) === 0) { const at = rnd(9); Array.prototype[at] = "below" + at; for (const l of lists) add(safe(() => read(l, at, 0, 9))); delete Array.prototype[at]; }
        if (rnd(9) === 0) lists[rnd(14)] = pick(kinds)();
        if (rnd(60) === 0) collect();
        add(calls);
    }
    say(program + " " + h + " " + calls);
}
