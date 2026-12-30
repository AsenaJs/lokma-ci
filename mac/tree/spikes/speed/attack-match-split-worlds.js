/** Attacks `match` with `g` and `split` with an expression (engine patch 0261) from outside. Each part prints a sum that has to be the same before the patch and after it, and in the stock `bun` but for known differences.
 *  attack-match-split-worlds.js [part ...]; PRINT=1 prints each line, SEED and ROUNDS change the random parts. The last line is `worlds done: …`. */
const vm = require("node:vm"), print = console.log, wanted = process.argv.slice(2), loud = !!process.env.PRINT;
let state = 1, lines = 0, sum = 0, wrong = 0;
const seed = Number(process.env.SEED ?? 7), rounds = Number(process.env.ROUNDS ?? 6000);
const reset = n => { state = Math.imul(n + 77, 2654435761) >>> 0 || 1; };
const below = n => { state ^= state << 13; state >>>= 0; state ^= state >>> 17; state ^= state << 5; state >>>= 0; return state % n; };
const pick = l => l[below(l.length)];
const say = line => { lines++; for (let i = 0; i < line.length; i++) sum = (Math.imul(sum, 31) + line.charCodeAt(i)) | 0; if (loud) print(line); };
const mistake = line => { if (wrong++ < 12) print("WRONG " + line); };
const short = v => { const s = JSON.stringify(v); return s === undefined ? "undefined" : s.length > 240 ? s.slice(0, 160) + "…" + s.length + s.slice(-40) : s; };
const list = l => l === null ? "null" : short(Array.from(l, x => x === undefined ? 0 : x)) + (l.length > 8 ? l.length : "");
const P = RegExp.prototype, exec = P.exec, source = Object.getOwnPropertyDescriptor(P, "source").get;
const literal = (s, f) => { const r = new RegExp(s, f); return (0, eval)("/" + Reflect.apply(source, r, []) + "/" + f); };
const legacy = () => short([RegExp.lastMatch, RegExp.$1, RegExp.$2, RegExp.$3, RegExp.$9, RegExp.lastParen, RegExp.leftContext, RegExp.rightContext, RegExp.input]);
const attempt = f => { try { return f(); } catch (e) { return `threw ${e?.name}: ${e?.message}`; } };
const further = (t, i, whole) => { if (!whole || i + 1 >= t.length) return i + 1; const a = t.charCodeAt(i), b = t.charCodeAt(i + 1); return a >= 0xd800 && a < 0xdc00 && b >= 0xdc00 && b < 0xe000 ? i + 2 : i + 1; };
const byBook = {
  match(s, f, t) {
    const r = new RegExp(s, f), whole = /[uv]/.test(f), out = []; r.own = 1; r.lastIndex = 0;
    for (;;) { const m = Reflect.apply(exec, r, [t]); if (!m) return out.length ? out : null; out.push(m[0]); if (m[0] === "") r.lastIndex = further(t, r.lastIndex, whole); }
  },
  split(s, f, t, limit) {
    const r = new RegExp(s, f.includes("y") ? f : f + "y"), whole = /[uv]/.test(f), out = [], most = limit === undefined ? 2 ** 32 - 1 : limit >>> 0; r.own = 1;
    if (most === 0) return out;
    if (t.length === 0) return Reflect.apply(exec, r, [t]) ? out : [t];
    let p = 0, q = 0;
    while (q < t.length) {
      r.lastIndex = q; const m = Reflect.apply(exec, r, [t]), e = Math.min(r.lastIndex, t.length);
      if (!m || e === p) { q = further(t, q, whole); continue; }
      out.push(t.slice(p, q)); if (out.length === most) return out;
      p = e; for (let i = 1; i < m.length; i++) { out.push(m[i]); if (out.length === most) return out; }
      q = p;
    }
    out.push(t.slice(p)); return out;
  },
};
const atoms = ["a", "b", "c", ",", " ", ".", "€", "ß", "K", "\\u{1f600}", "\\ud83d", "\\ude00", "\\W", "\\d", "[^]", "[a-c]", "[^,]", "(a)", "(,)", "(b|)", "(a|b|,)", "((a)|(b))", "(?:a|)", "(?<n>[ab])", "(?=,)", "(?=(a))", "(?!b)", "(?<=a)", "(?<=(a)b?)", "(?<=^|,)", "(?<!,)", "\\b", "\\B", "^", "$", "|", "\\1", "\\2", "(?:(a)|b)*", "(?:,(b)?)+", "(?i:A)", "(?:)", "(.)(.)(.)", "(a)(b)(c)(,)( )(.)(.)(.)(.)", "x"];
const times = ["", "", "", "*", "+", "?", "*?", "+?", "??", "{2}", "{0,2}", "{0}"], marks = ["", "g", "g", "y", "gy", "gi", "i", "gm", "m", "gs", "u", "gu", "gu", "giu", "gyu", "v", "gv", "giv", "gd", "d", "gmsu"];
const letters = ["a", "b", "c", ",", ",", " ", "abc", "a,b", "€", "ß", "K", "k", "\u212a", "\u{1f600}", "\u{1f601}", "\ud83d", "\ude00", "\n", "1", "A"];
const limits = [undefined, undefined, undefined, 0, 1, 2, 3, 4, 7, -1, -0, 2 ** 32 - 1, 2 ** 32, 2 ** 32 + 2, 2.9, NaN, Infinity, -2.5, "3", null, true, "x"];
const expression = () => { for (;;) { let s = ""; for (let i = 1 + below(5); i--;) { const a = pick(atoms); s += a + (/^[|^$]$|^\(\?<?[=!]|^\\[bB]$/.test(a) ? "" : pick(times)); } const f = pick(marks); try { literal(s, f); return [s, f]; } catch {} } };
const text = () => {
  let s = ""; for (let i = below(12); i--;) s += pick(letters);
  switch (below(12)) { case 0: return ("zz" + s + "zz").slice(2, -2); case 1: return s.repeat(20); case 2: { let r = s; for (let i = 0; i < 9; i++) r = r + pick(letters) + s; return r; } case 3: return s.slice(1); case 4: return [s, s].join(pick(letters)); case 5: return ("€" + s).slice(1); case 6: return s.normalize("NFC") + ("" + below(99)); default: return s; }
};
const parts = {
  random() {
    reset(seed);
    for (let i = 0; i < rounds; i++) {
      const [s, f] = expression(), t = text(), limit = pick(limits), at = pick([0, 0, 0, 1, 3, 99, -1, 0.5]), made = below(3) === 0;
      const run = (own, work) => { const r = made ? new RegExp(s, f) : literal(s, f); if (own) r.own = 1; r.lastIndex = at; /(q)/.exec("q"); const got = attempt(() => work(r)); return [typeof got === "string" ? got : list(got), String(r.lastIndex), legacy(), got]; };
      const how = below(4), split = r => limit === undefined ? how === 0 ? r[Symbol.split](t) : how === 1 ? t.split(r, undefined) : t.split(r) : how === 0 ? r[Symbol.split](t, limit) : t.split(r, limit), match = r => how === 0 ? r[Symbol.match](t) : t.match(r);
      for (const [name, work] of [["match", match], ["split", split]]) {
        if (name === "match" && !f.includes("g")) continue;
        const a = run(false, work), b = run(true, work), id = `${name} /${s}/${f} ${short(t)} ${String(limit)}`;
        if (a[0] !== b[0] || a[1] !== b[1]) mistake(`${id}: ${a[0]} ${a[1]} and with a name of its own ${b[0]} ${b[1]}`);
        const book = list(byBook[name](s, f, t, limit === undefined ? undefined : Number(limit)));
        if (a[0] !== book) mistake(`${id}: ${a[0]} and by the book ${book}`);
        say(`${id}: ${a[0]} ${a[1]} ${a[2]}`);
      }
    }
  },
  orders() {
    const world = vm.createContext;
    const code = `(() => { const P = RegExp.prototype, S = Symbol, D = Object.defineProperty, own = k => Object.getOwnPropertyDescriptor(P, k), log = [], out = []; let calls = 0, sets = 0, taken = {};
      const keep = k => taken[k] ??= own(k) ?? null, listen = (k, f) => { const d = keep(k); f(d); };
      const show = () => [RegExp.lastMatch, RegExp.$1, RegExp.leftContext, RegExp.rightContext].join("/");
      const uses = {
        split: () => "a,b;c".split(/(,)|;/), splitg: () => "a,b,c".split(/,/g, 2), splitu: () => "\\u{1f600}\\u{1f601}".split(/(?:)/u), splite: () => "ab".split(/$/), splitn: () => "x1y2".split(new RegExp("\\\\d")),
        match: () => "a,b,a".match(/a/g), matche: () => "ab".match(/(?:)/g), matchn: () => "abab".match(new RegExp("b", "g")), matchno: () => "ab".match(/z/g), one: () => "ab".match(/b/).index,
        replace: () => "a,b".replace(/,/g, "-"), replaceAll: () => "a,b".replaceAll(/[ab]/g, "$&$&"), replacef: () => "aXa".replace(/a/g, m => m + 1), test: () => /b/.test("ab"), search: () => "abc".search(/c/), exec: () => /(b)/.exec("ab").length, all: () => [..."aba".matchAll(/a/g)].length, flags: () => /a/gimsuy.flags,
      };
      const changes = {
        exec: () => { const d = keep("exec"); P.exec = function (t) { log.push("exec"); return ++calls > 300 ? null : d.value.call(this, t); }; },
        execNull: () => { keep("exec"); P.exec = () => null; }, execSame: () => { const d = keep("exec"); P.exec = d.value; }, execGone: () => { keep("exec"); delete P.exec; },
        flags: () => { const d = keep("flags"); D(P, "flags", { get() { log.push("flags"); return d.get.call(this); }, configurable: true }); },
        global: () => { const d = keep("global"); D(P, "global", { get() { log.push("global"); return d.get.call(this); }, configurable: true }); },
        sticky: () => { keep("sticky"); D(P, "sticky", { get() { log.push("sticky"); return false; }, configurable: true }); },
        unicode: () => { keep("unicode"); D(P, "unicode", { value: false, configurable: true }); },
        unicodeSwap: () => { keep("unicode"); D(P, "unicode", { get: own("dotAll")?.get, configurable: true }); },
        constructor: () => { const d = keep("constructor"); P.constructor = function (r, f) { log.push("new" + f); return new RegExp(r, f); }; },
        constructorGetter: () => { keep("constructor"); D(P, "constructor", { get() { log.push("constructor"); return RegExp; }, configurable: true }); },
        constructorNone: () => { keep("constructor"); P.constructor = undefined; }, constructorBad: () => { keep("constructor"); P.constructor = 5; }, constructorGone: () => { keep("constructor"); delete P.constructor; },
        constructorOther: () => { keep("constructor"); P.constructor = { [S.species]: class extends RegExp { constructor(a, b) { super(a, b); log.push("other"); } } }; },
        symbolMatch: () => { keep(S.match); D(P, S.match, { get() { log.push("match"); return taken[S.match].value; }, configurable: true }); }, symbolMatchNo: () => { keep(S.match); P[S.match] = undefined; }, symbolMatchGone: () => { keep(S.match); delete P[S.match]; },
        symbolSplit: () => { const d = keep(S.split); P[S.split] = function (t, l) { log.push("split"); return d.value.call(this, t, l); }; }, symbolSplitGone: () => { keep(S.split); delete P[S.split]; }, symbolSwap: () => { keep(S.split); P[S.split] = P[S.match]; },
        symbolReplace: () => { const d = keep(S.replace); P[S.replace] = function (t, b) { log.push("replace"); return d.value.call(this, t, b); }; }, symbolReplaceGone: () => { keep(S.replace); delete P[S.replace]; }, symbolReplaceGetter: () => { keep(S.replace); D(P, S.replace, { get() { log.push("get replace"); return taken[S.replace].value; }, configurable: true }); },
        species: () => { taken.species ??= Object.getOwnPropertyDescriptor(RegExp, S.species); D(RegExp, S.species, { get() { log.push("species"); return RegExp; }, configurable: true }); }, speciesNone: () => { taken.species ??= Object.getOwnPropertyDescriptor(RegExp, S.species); D(RegExp, S.species, { value: null, configurable: true }); }, speciesGone: () => { taken.species ??= Object.getOwnPropertyDescriptor(RegExp, S.species); delete RegExp[S.species]; },
        names: () => { for (let i = 0; i < 3; i++) P["n" + (calls * 7 + i + out.length)] = i; }, namesGone: () => { for (const k of Object.keys(P)) if (k[0] === "n") delete P[k]; }, many: () => { for (let i = 0; i < 260; i++) P["n" + i] = i; },
        number: () => { D(P, "0", { value: 1, configurable: true, writable: true }); }, parent: () => { Object.setPrototypeOf(P, { __proto__: Object.prototype, exec() { log.push("parent exec"); return null; } }); }, objectExec: () => { Object.prototype.exec = () => { log.push("object exec"); return null; }; },
        arraySetter: () => { D(Array.prototype, "0", { set(v) { sets++; }, get() { return undefined; }, configurable: true }); }, arrayGone: () => { delete Array.prototype[0]; },
        back: () => { for (const k of Reflect.ownKeys(taken)) k === "species" ? D(RegExp, S.species, taken[k]) : taken[k] && D(P, k, taken[k]); Object.setPrototypeOf(P, Object.prototype); delete Object.prototype.exec; delete Array.prototype[0]; },
      };
      const step = name => { let r; log.length = 0; calls = 0; sets = 0; if (changes[name]) { try { changes[name](); r = "ok"; } catch (e) { r = "threw " + e.name; } return out.push(name + " " + r); }
        for (let i = 0; i < 2; i++) { try { r = uses[name](); r = r === undefined ? "undefined" : JSON.stringify(Array.isArray(r) ? Array.from({ length: r.length }, (_, i) => Object.getOwnPropertyDescriptor(r, i)?.value ?? 0) : r); } catch (e) { r = "threw " + e.name; } let s; try { s = show(); } catch (e) { s = e.name; } out.push(name + " " + r + " [" + (log.length > 60 ? log.length : log) + (sets ? " set " + sets : "") + "] " + s); } };
      return { step, uses: Object.keys(uses), changes: Object.keys(changes), out };
    })()`;
    const run = (id, steps) => { const w = vm.runInContext(code, world({})); for (const s of typeof steps === "function" ? steps(w) : steps) w.step(s); w.step("back"); for (const u of w.uses) w.step(u); say(id + ": " + w.out.join(" | ")); };
    const probe = vm.runInContext(code, world({})), U = probe.uses, C = probe.changes;
    for (const a of U) for (const b of ["split", "match", "replace", "replaceAll"]) run(`first ${a} then ${b}`, [a, b, "names", b, a, "namesGone", b, a]);
    for (const c of C) for (const before of [[], ["split", "match"], ["replace", "split", "match"]]) run(`${c} after ${before}`, [...before, c, ...U, "back", ...U]);
    reset(seed + 5);
    for (let i = 0; i < Math.min(150, rounds / 40); i++) run("random " + i, Array.from({ length: 30 }, () => below(3) ? pick(U) : below(3) ? pick(C) : "back"));
    for (const c of ["names", "exec", "symbolReplace", "constructor"]) run("many " + c, Array.from({ length: 20 }, (_, i) => [c, "split", "match", "replace", "back", "split", "match", "replace"]).flat());
  },
  objects() {
    const other = vm.runInNewContext("({ RegExp, split: String.prototype.split, match: String.prototype.match, array: Array.prototype, make: (s, f) => new RegExp(s, f), lit: () => /,/g })");
    class Own extends RegExp {} class Heard extends RegExp { exec(t) { heard++; return super.exec(t); } } let heard = 0;
    const kinds = {
      frozen: () => Object.freeze(/,/g), sealed: () => Object.seal(/,/g), closed: () => Object.preventExtensions(/,/g), named: () => Object.assign(/,/g, { x: 1 }), unnamed: () => { const r = Object.assign(/,/g, { x: 1 }); delete r.x; return r; }, own: () => new Own(",", "g"), heard: () => new Heard(",", "g"), reflect: () => Reflect.construct(RegExp, [",", "g"], Own), reflectOther: () => Reflect.construct(other.RegExp, [",", "g"], RegExp), reflectSame: () => Reflect.construct(RegExp, [",", "g"], other.RegExp),
      other: () => other.make(",", "g"), otherLiteral: () => other.lit(), called: () => RegExp(",", "g"), copied: () => new RegExp(/,/g), copiedFlags: () => new RegExp(/,/, "g"), nullProto: () => Object.setPrototypeOf(/,/g, null), sameProto: () => Object.setPrototypeOf(Object.setPrototypeOf(/,/g, null), P), otherProto: () => Object.setPrototypeOf(/,/g, other.RegExp.prototype), child: () => Object.create(/,/g), proxy: () => new Proxy(/,/g, {}), cloned: () => structuredClone(/,/g),
      compiled: () => { const r = /x/; "x".split(r); r.compile(",", "g"); return r; }, compiledAway: () => { const r = /,/g; "a,b".match(r); r.compile("b", "g"); return r; }, readOnly: () => Object.defineProperty(/,/g, "lastIndex", { writable: false }), readOnlyFive: () => { const r = /,/g; r.lastIndex = 5; return Object.defineProperty(r, "lastIndex", { writable: false }); },
      ownExec: () => Object.assign(/,/g, { exec: () => null }), ownFlags: () => Object.defineProperty(/,/g, "flags", { value: "gi" }), ownConstructor: () => Object.assign(/,/g, { constructor: Own }), ownMatch: () => Object.assign(/,/g, { [Symbol.match]: false }), ownSplit: () => Object.assign(/,/g, { [Symbol.split]: () => ["mine"] }), prototype: () => P, plain: () => ({ [Symbol.split]: P[Symbol.split], [Symbol.match]: P[Symbol.match], flags: "y", exec: () => null, constructor: undefined }),
    };
    const indexes = [0, 5, -3, 1.5, NaN, 2 ** 31, 2 ** 53, "2", null, undefined, { valueOf() { heard += 100; return 2; } }, { valueOf() { throw new RangeError("mine"); } }, 7n, Symbol("s")];
    const targets = { text: "a,b,c", empty: "", none: "abc", number: 1.5, array: [1, 2, [3, 4]], boxed: new String("a,b"), turns: { toString() { heard += 10; return "a,b"; } }, throws: { toString() { throw new SyntaxError("mine"); } } };
    const all = (id, make, t) => { for (const [n, work] of Object.entries({ split: r => String.prototype.split.call(t, r), two: r => String.prototype.split.call(t, r, 2), match: r => String.prototype.match.call(t, r), symbolSplit: r => P[Symbol.split].call(r, t, 2), symbolMatch: r => P[Symbol.match].call(r, t), otherSplit: r => other.split.call(t, r), otherMatch: r => other.match.call(t, r), otherSymbol: r => other.RegExp.prototype[Symbol.split].call(r, t) })) {
      heard = 0; let r; const got = attempt(() => { r = make(); return work(r); }), i = attempt(() => typeof r?.lastIndex === "object" ? "object" : String(r.lastIndex)); say(`${id} ${n}: ${Array.isArray(got) || got?.[0] !== undefined && typeof got === "object" ? list(got) + (Object.getPrototypeOf(got) === Array.prototype ? "here" : "there") : String(got)} ${heard} ${i}`); } };
    for (const [k, make] of Object.entries(kinds)) for (const [n, t] of Object.entries(targets)) all(`${k} on ${n}`, make, t);
    for (const i of indexes) for (const f of ["g", "gy", "", "y"]) all(`lastIndex ${typeof i === "object" && i ? "object" : String(i)} ${f}`, () => { const r = literal(",", f); r.lastIndex = i; return r; }, "a,b,c");
    for (const l of [...limits, { valueOf() { heard += 1; return 1; } }, { valueOf() { heard += 1; P.exec = () => null; return 5; } }, { valueOf() { throw new TypeError("limit"); } }, 5n, Symbol("l"), [2]]) { heard = 0; for (const f of ["", "g", "y"]) { say(`limit ${typeof l === "object" && l ? "object" : String(l)} ${f}: ${attempt(() => list("a,b,c".split(literal("(,)", f), l)))} ${heard}`); P.exec = exec; } }
    say("turned while asked: " + attempt(() => { const t = { toString() { P.exec = () => null; return "a,b"; } }; return list(P[Symbol.split].call(/,/, t)); })); P.exec = exec;
    say("turned back while asked: " + attempt(() => { P.exec = () => null; const t = { toString() { P.exec = exec; return "a,b"; } }; return list(P[Symbol.split].call(/,/, t)); })); P.exec = exec;
    say("compiled while asked: " + attempt(() => { const r = /,/g, t = { toString() { r.compile("(b)", ""); return "a,b,c"; } }; return list(P[Symbol.split].call(r, t)) + String(P[Symbol.match].call(r, t)); }));
    say("compiled to y while asked: " + attempt(() => { const r = /,/g, t = { toString() { r.compile("a", "gy"); return "aab,a"; } }; return list(P[Symbol.split].call(r, t)) + list(P[Symbol.match].call(r, t)); }));
  },
  lists() {
    reset(seed + 9);
    const work = Function("t", "r", "l", "const a = t.split(r, l); let n = 0; for (let i = 0; i < a.length; i++) n += a[i] === undefined ? 1 : a[i].length; return n + a.length * 1000"), found = Function("t", "r", "const a = t.match(r); if (a === null) return -1; let n = 0; for (const x of a) n += x.length; return n + a.length * 1000");
    let total = 0; for (let i = 0; i < 40000; i++) total += work(i % 3 ? "a,b,,c" : "€,\u{1f600}", i % 5 ? /,/ : /(,)|(b)/, i % 7 ? undefined : 3) + found("abcabc", i % 11 ? /b/g : /z/g);
    say("hot " + total);
    let kept = []; for (let i = 0; i < 3000; i++) { let t = "name" + i + ", value" + i * 7 + "; " + "x".repeat(i % 90); const a = t.split(/[,;]\s*/), b = t.match(/\d+/g); t = null; a.push(i); a.unshift("0"); a[a.length + 1] = "far"; b.length = i % 3; b.push("e"); b.reverse(); if (i % 10 === 0) kept.push([a, b]); }
    Bun.gc(true); say("kept " + kept.map(([a, b]) => a.join("|") + b.join("|")).join("").length + short(kept[123]) + short(kept.at(-1)));
    for (const n of [1, 100, 70000]) { const t = "ab,".repeat(n), a = t.split(/(,)/), b = t.match(/[ab]/g), c = t.split(/(?:)/), d = t.match(/(?:)/g), e = ("€" + t).split(/,/g, n >> 1); say(`long ${n}: ${a.length} ${a.at(-1) === ""} ${b.length} ${b.join("").length} ${c.length} ${d.length} ${e.length} ${legacy()}`); }
    const l = "a,b".split(/,/), m = "aa".match(/a/g); say("of the kind " + [Array.isArray(l), Object.getPrototypeOf(m) === Array.prototype, Object.keys(m), "index" in m, "input" in l, Object.isExtensible(l), JSON.stringify(Object.getOwnPropertyDescriptors(l))].join());
  },
  stops() {
    const run = (id, code) => { const ctx = vm.createContext({}); say(`${id}: ${attempt(() => { vm.runInContext(code, ctx, { timeout: 60 }); return "ended"; }).replace(/ after .*|\d+ ?ms/g, "")} ${attempt(() => vm.runInContext("[r.lastIndex, 'a,b'.split(/,/).length, 'a,b'.match(/[ab]/g).length, 'a,b'.replace(/,/g, '')].join()", ctx))}`); };
    run("match in one", "r = /^(a|a)*$/g; ('a'.repeat(40) + 'b').match(r)"); run("split in one", "r = /(a|a)*c/; ('a'.repeat(40) + 'b').split(r)"); run("split with bounds", "r = /(?:a|a)*c/g; ('x,' + 'a'.repeat(40) + 'b').split(r, 9)");
    run("match in turns", "r = /a/g; s = 'a'.repeat(3000); for (;;) s.match(r)"); run("split in turns", "r = /a/; s = 'a,'.repeat(3000); for (;;) s.split(r)");
  },
  memory() {
    const size = () => { Bun.gc(true); return process.memoryUsage().rss / 1048576; }, r = /(,)|(b)/g; let n = 0;
    const turn = () => { for (let i = 0; i < 60000; i++) { const t = "a,b" + i; n += t.split(r).length + t.match(r).length + t.split(/(?:)/u, 3).length + (t.match(/z/g) === null) + t.split(new RegExp("b")).length; } };
    turn(); turn(); const before = size(); for (let i = 0; i < 4; i++) turn(); const grown = size() - before; say("memory " + n + (grown < 12 ? " stays" : " GROWS")); print("grown by " + grown.toFixed(1) + " MB");
  },
};
for (const [name, part] of Object.entries(parts)) { if (wanted.length && !wanted.includes(name)) continue; sum = 0; const from = lines; part(); print(`${name}: ${lines - from} lines, sum ${sum}`); }
print(`worlds done: ${lines} lines, ${wrong} wrong`);
