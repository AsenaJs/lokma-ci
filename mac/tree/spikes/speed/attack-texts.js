let state = 1;
const below = n => { state ^= state << 13; state >>>= 0; state ^= state >>> 17; state ^= state << 5; state >>>= 0; return state % n; };
const pick = list => list[below(list.length)];
const first = Number(process.argv[2]), count = Number(process.argv[3]);
const S = String.prototype, own = { ...Object.fromEntries(["indexOf", "includes", "startsWith", "endsWith", "charCodeAt", "charAt", "at", "slice", "lastIndexOf", "trim"].map(name => [name, S[name]])) };
const names = Object.keys(own), letters = "abc=&\u00fc\u20ac";
const word = n => { let s = ""; for (let i = 0; i < n; i++) s += letters[below(below(4) ? 5 : 7)]; return s; };
const solid = n => word(Math.min(n, 60)).padEnd(n, word(7) || "a").split("").join("");
const external = globalThis.external ?? (text => text);
const kinds = [
  () => external(solid(1 + below(30))), () => external(""), () => external(pick(letters)), () => external(solid(3000)), () => external(solid(2500)).slice(below(5), 1300 + below(1200)),
  () => "", () => pick(letters), () => word(5), () => solid(1 + below(40)), () => solid(3000), () => solid(3000).slice(below(9), 2000 + below(900)), () => solid(5000).slice(3).slice(4, 4000),
  () => { let s = "ab"; for (let i = 0; i < 300; i++) s += "cab=" + i; return s; }, () => { let s = ""; for (let i = 0; i < 200; i++) s = solid(20) + s; return s; }, () => solid(1200) + solid(1200), () => new S.constructor(word(4)),
];
const place = (n = 0) => pick([0, 1, -1, below(70), -below(70), below(4000), -below(4000), 2147483647, -2147483648, 2147483646, below(9) / 2, NaN, undefined, "1", null, n, n + 1, n - 1, -n, -n - 1, 1 - n, -0, n * 1.5 / 1.5, (n + 0.5) - 0.5, 4294967296 + n, -2147483649]);
const tell = v => typeof v === "string" ? v.length + "'" + (v.length > 30 ? v.slice(0, 9) + "~" + v.slice(-9) + sum(v) : v) : Object.is(v, -0) ? "-0" : String(v);
const sum = v => { let h = 7; for (let i = 0; i < v.length; i++) h = Math.imul(h, 31) + Reflect.apply(own.charCodeAt, v, [i]) | 0; return h; };
const attempt = f => { try { return tell(f()); } catch (e) { return "throws " + e?.name; } };
const usual = (name, t, all) => attempt(() => Reflect.apply(own[name], t, all));

const one = { one: (t, k, a) => t[k](a), two: (t, k, a, b) => t[k](a, b), none: (t, k) => t[k](), three: (t, k, a, b) => t[k](a, b, 0) };
const fixed = { indexOf: (t, a, b) => t.indexOf(a, b), includes: (t, a) => t.includes(a), startsWith: (t, a) => t.startsWith(a), endsWith: (t, a, b) => t.endsWith(a, b), charCodeAt: (t, a) => t.charCodeAt(a), charAt: (t, a) => t.charAt(a), at: (t, a) => t.at(a), slice: (t, a) => t.slice(a), lastIndexOf: (t, a) => t.lastIndexOf(a), trim: t => t.trim() };
const loses = { slice: (a, b) => solid(4000).slice(a, b), indexOf: a => (word(3) + "x").indexOf(a), charAt: a => solid(3).charAt(a), at: a => solid(2000).slice(1).at(a), endsWith: (a, b) => external(solid(1500)).endsWith(a, b), startsWith: (a, b) => external(solid(9)).slice(1).startsWith(external(a), b), includes: (a, b) => external(solid(1500)).slice(2).includes(a, b), charCodeAt: a => external(solid(5)).charCodeAt(a) };
const self = t => [t.indexOf(t), t.includes(t), t.startsWith(t), t.endsWith(t), t.slice(0) === t, t.slice(0, t.length) === t].join();

for (let program = 0; program < count; program++) {
  state = (first + program) * 2654435761 >>> 0 || 1;
  const wrong = [];
  let seen = 0, h = 7;
  const say = (what, got, wanted) => { seen++; for (let i = 0; i < got.length; i++) h = Math.imul(h, 31) + got.charCodeAt(i) | 0; if (got !== wanted) wrong.push(what + ": " + got + " and not " + wanted); };
  const texts = Array.from({ length: 4 }, () => pick(kinds)()), lists = [[1, 2, 3], ["a", "b"]];
  for (let i = 0; i < 260; i++) {
    const t = pick(texts), name = pick(names), takesText = !["charCodeAt", "charAt", "at", "slice", "trim"].includes(name);
    const a = takesText ? pick([() => pick(letters), () => word(2), () => pick(texts), () => typeof t === "string" ? own.slice.call(t, 1, 4) : "a", place, () => external(word(2)), () => /a/])() : place(t.length), b = place(t.length);
    const way = below(8);
    if (way < 3) {
      const shape = pick(["one", "two", "none", "three"]), all = { one: [a], two: [a, b], none: [], three: [a, b, 0] }[shape];
      say("one place, " + name + "/" + shape, attempt(() => one[shape](t, name, a, b)), usual(name, t, all));
    } else if (way === 3) {
      const all = { indexOf: [a, b], endsWith: [a, b], trim: [] }[name] ?? [a];
      say("a place of its own, " + name, attempt(() => fixed[name](t, a, b)), usual(name, t, all));
    } else if (way === 4) {
      const l = pick(lists), n = l.length;
      say("push at the place of texts", attempt(() => one.one(l, "push", t) + ":" + (l[n] === t) + ":" + one.one(l, "slice", n).length + ":" + one.one(l, "indexOf", l[0]) + ":" + one.one(l, "at", 0)), tell(n + 1 + ":true:1:0:" + String(l[0])));
      l.length = 2;
    } else if (way === 5) {
      const other = pick([function (x) { return "mine " + this.length + typeof x; }, own.trim, own.at, own.slice, Array.prototype.indexOf, (() => 5).bind(null), x => x]);
      const before = attempt(() => one.one(t, name, a));
      S[name] = other;
      const during = attempt(() => one.one(t, name, a)), wanted = attempt(() => Reflect.apply(other, t, [a]));
      S[name] = own[name];
      say("replaced, " + name, before + during + attempt(() => one.one(t, name, a)), usual(name, t, [a]) + wanted + usual(name, t, [a]));
    } else if (way === 6) {
      const key = pick(Object.keys(loses)), at = state, x = ["indexOf", "endsWith", "startsWith", "includes"].includes(key) ? pick(letters) : below(4500) - 500, y = below(4500) - 300, from = state;
      const got = attempt(() => loses[key](x, y));
      state = from;
      const all = { slice: () => [solid(4000), [x, y]], indexOf: () => [word(3) + "x", [x]], charAt: () => [solid(3), [x]], at: () => [own.slice.call(solid(2000), 1), [x]], endsWith: () => [solid(1500), [x, y]], startsWith: () => [own.slice.call(solid(9), 1), [x, y]], includes: () => [own.slice.call(solid(1500), 2), [x, y]], charCodeAt: () => [solid(5), [x]] }[key]();
      say("held only by the call, " + key, got, usual(key, all[0], all[1]));
    } else {
      let grown = pick(texts) + "", stands = "";
      for (let k = 0; k < 300; k++) { grown += "z"; stands += "z"; }
      const asks = [grown.indexOf("z"), grown.includes("zz"), grown.endsWith("z"), self(grown), grown.indexOf(stands), grown.at(-1)].join();
      grown[0];
      say("pieces that become flat", asks, [grown.indexOf("z"), grown.includes("zz"), grown.endsWith("z"), self(grown), grown.indexOf(stands), grown.at(-1)].join());
      say("the text in itself", self(grown), "0,true,true,true,true,true");
    }
  }
  if (below(3) === 0) {
    const kept = "abc=&".repeat(800).split("").join(""), held = Array(9000).fill("");
    let at = 0;
    let refused = 0;
    const fill = () => { for (let i = 1; i < 500; i++) { held[at] = kept.slice(i, i + 900); held[at + 1] = kept.charAt(i); held[at + 2] = kept.at(-i); held[at + 3] = kept.slice(i); at += 4; } return "all"; };
    for (let i = 0; i < 3; i++) { at = 0; fill(); }
    held.fill("");
    at = 0;
    for (const bytes of [0, 500, 3000, 20000]) {
      const answer = withMemory(bytes, fill);
      refused += answer === "refused";
    }
    let bad = 0;
    for (let i = 0; i < held.length; i++) if (typeof held[i] !== "string") bad++;
    say("no memory", bad + ":" + refused + ":" + (kept.length === 4000) + ":" + kept.slice(5, 905).length, "0:4:true:900");
  }
  console.log((first + program) + " " + seen + " " + h + (wrong.length ? " WRONG " + wrong.length + ", the first: " + wrong[0].slice(0, 260) : ""));
}
