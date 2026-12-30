const say = globalThis.console ? console.log : globalThis.print, collect = () => globalThis.Bun?.gc?.(true);
const first = +(globalThis.process?.argv?.[2] ?? globalThis.FIRST ?? 1), count = +(globalThis.process?.argv?.[3] ?? globalThis.COUNT ?? 20);
let seed; const rnd = n => { seed = (Math.imul(seed, 1664525) + 1013904223) | 0; return (seed >>> 8) % n; }, pick = l => l[rnd(l.length)];
const names = ["x", "y", "w", "length", "toString", "at"], sign = Symbol("sign");
const make = body => new Function("o", "k", "v", body);
for (let program = first; program < first + count; program++) {
    seed = program * 7919;
    let h = 0, calls = 0; const add = v => { const s = typeof v === "function" ? "f" : typeof v === "symbol" ? "sy" : Object(v) === v ? "o" + Reflect.ownKeys(v).length : String(v); for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0; };
    const sites = [], kinds = [3, 9, 40, 150, 600, 1300][rnd(6)], keys = [...names, sign];
    for (const n of names) for (let i = 0; i < 2; i++) sites.push(make(`return o.${n}`), make(`const { ${n}: q = 'none' } = o; return q`), make(`return typeof o.${n} === 'function' ? 'f' : o.${n}`), make(`let s = 0; for (let i = 0; i < 3; i++) s += o.${n} === undefined ? 1 : 2; return s`), make(`return (o.${n}, { ...o }).${n}`));
    const byKey = [make("return o[k]"), make("return k in o"), make("return o[k] === undefined ? 0 : 1"), make("return ({ __proto__: o })[k]")], puts = [make("o[k] = v; return o[k]"), ...names.map(n => make(`o.${n} = v; return o.${n}`))];
    const roots = Array.from({ length: 6 }, (_, i) => Object.create(i > 2 ? null : Object.prototype)); roots.push(Array.prototype, Object.prototype);
    const birth = i => {
        const root = pick(roots), o = rnd(9) === 0 ? [i] : rnd(12) === 0 ? function () {} : Object.create(root === Array.prototype || root === Object.prototype ? roots[0] : root);
        for (let j = rnd(4); j > 0; j--) o["k" + rnd(kinds)] = j;
        for (let j = rnd(4); j > 0; j--) { const n = pick(["x", "y", "w", "at", sign]); if (rnd(7) === 0) Object.defineProperty(o, n, { get() { calls++; return i; }, set(v) { calls += 2; }, configurable: true, enumerable: rnd(2) === 0 }); else try { o[n] = i; } catch (e) { add(e.name); } }
        return rnd(15) === 0 ? new Proxy(o, { get(t, k, r) { calls++; return Reflect.get(t, k, r); } }) : rnd(25) === 0 ? "text" + i : rnd(30) === 0 ? i : o;
    };
    const objects = Array.from({ length: kinds }, (_, i) => birth(i));
    const change = [
        () => { const r = roots[rnd(6)]; r[pick(["x", "y", "w"])] = rnd(99); }, () => { const r = roots[rnd(6)]; delete r[pick(["x", "y", "w"])]; },
        () => { const r = roots[rnd(6)], n = pick(["x", "y", "at"]); Object.defineProperty(r, n, { get() { calls++; return this === r ? 1 : 2; }, configurable: true }); }, () => { const r = roots[rnd(6)], n = pick(["x", "y", "at"]); Object.defineProperty(r, n, { value: rnd(50), writable: rnd(2) === 0, configurable: true }); },
        () => { Object.prototype.w = rnd(9); }, () => { delete Object.prototype.w; }, () => { const o = pick(objects); if (Object(o) === o) delete o[pick(["x", "y", "w", "at"])]; }, () => { const o = pick(objects); if (Object(o) === o) Object.setPrototypeOf(o, roots[rnd(6)]); },
        () => { objects[rnd(objects.length)] = birth(rnd(1e6)); }, () => { objects[rnd(objects.length)] = birth(rnd(1e6)); }, () => { const o = pick(objects); if (Object(o) === o) Object.freeze(o); }, () => { if (rnd(6) === 0) collect(); }, () => { String.prototype.x = rnd(5); }, () => { delete String.prototype.x; },
    ];
    for (let step = 0; step < 260; step++) {
        const site = pick(sites), other = pick(byKey), key = pick(keys), some = Array.from({ length: 1 + rnd(5) }, () => pick(objects));
        for (let i = 0; i < 30; i++) for (const o of some) { try { add(site(o)); } catch (e) { add(e.name); } if (i < 9) try { add(other(Object(o), key)); } catch (e) { add(e.name); } }
        if (rnd(3) === 0) { const o = pick(objects), p = pick(puts); try { add(p(o, pick(["x", "y", "w", sign]), step)); } catch (e) { add(e.name); } }
        if (rnd(2) === 0) try { pick(change)(); } catch (e) { add(e.name); }
        if (rnd(20) === 0) for (const o of objects.slice(0, 200)) try { add(site(o)); } catch (e) { add(e.name); }
        add(calls);
    }
    delete Object.prototype.w; delete String.prototype.x;
    say(program + " " + kinds + " " + h + " " + calls);
}
