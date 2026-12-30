"use strict";
const seedOf = globalThis.process?.argv?.[2] ?? globalThis.SEED ?? 1, rounds = Number(globalThis.process?.argv?.[3] ?? globalThis.ROUNDS ?? 20000);
let state = Number(seedOf) * 2654435761 >>> 0 || 1;
const below = n => { state ^= state << 13; state >>>= 0; state ^= state >>> 17; state ^= state << 5; state >>>= 0; return state % n; };
const pick = list => list[below(list.length)];
const long = "abcabdabcabeabc=&=x".repeat(300), wide = "aüb€cab€\ud83d\ude00xab€".repeat(40);
const grown = () => { let s = "ab"; for (let i = 0; i < 400; i++) s += "cab=" + i; return s; };
const front = () => { let s = "ab"; for (let i = 0; i < 300; i++) s = "xab" + s; return s; };
const texts = [() => "", () => "a", () => "ü", () => "€", () => "name=asena&page=3&size=25&sort=desc", () => long, () => wide, () => long.slice(3, 4000), () => wide.slice(5, 300), () => long.slice(2, 9),
  () => wide.slice(0, 3), grown, front, () => long.slice(7).slice(5), () => "abc" + below(5), () => wide.slice(3).slice(4), () => String.fromCharCode(below(300)), () => "\0a\0"];
const parts = [() => "", () => "a", () => "=", () => "&", () => "€", () => "ü", () => "ab", () => "ab€", () => "\ude00", () => "cab=1", () => "page", () => "abcabe", () => long, () => wide.slice(4, 9), () => long.slice(1, 3000), () => "\0", () => "z",
  () => "a" + "b", () => { let s = ""; for (let i = 0; i < 300; i++) s += "cab"; return s; }];
const numbers = [() => 0, () => 1, () => -1, () => below(50), () => -below(50), () => below(6000), () => 2147483647, () => -2147483648, () => 2147483648, () => -0, () => NaN, () => 1.5, () => -1.5, () => Infinity, () => -Infinity, () => undefined, () => null, () => "3",
  () => ({ valueOf: () => 2 }), () => true, () => 5000, () => 4294967297];
const odd = [() => /a/, () => undefined, () => null, () => 5, () => ({ toString: () => "ab" }), () => { throw new RangeError("own"); }, () => Symbol("s"), () => 10n, () => new String("ab"), () => [], () => ({ toString() { throw new RangeError("inner"); } }),
  () => ({ [Symbol.match]: true, toString: () => "ab" }), () => { const r = /a/; r[Symbol.match] = false; return r; }];
const strange = [() => new String("abcab"), () => 12345, () => [1, 2, 3], () => true, () => ({ toString: () => "abcab", indexOf: String.prototype.indexOf }), () => new Proxy({}, {})];
const names = ["indexOf", "includes", "startsWith", "endsWith", "charCodeAt", "charAt", "at", "slice", "lastIndexOf"];
const saying = f => { try { const v = f(); return typeof v + ":" + (Object.is(v, -0) ? "-0" : String(v)); } catch (e) { return "throws " + e?.name + ": " + e?.message; } };
const direct = {
  indexOf: [t => t.indexOf(), (t, a) => t.indexOf(a), (t, a, b) => t.indexOf(a, b), (t, a, b) => t.indexOf(a, b, 7)],
  includes: [t => t.includes(), (t, a) => t.includes(a), (t, a, b) => t.includes(a, b), (t, a, b) => t.includes(a, b, 7)],
  startsWith: [t => t.startsWith(), (t, a) => t.startsWith(a), (t, a, b) => t.startsWith(a, b), (t, a, b) => t.startsWith(a, b, 7)],
  endsWith: [t => t.endsWith(), (t, a) => t.endsWith(a), (t, a, b) => t.endsWith(a, b), (t, a, b) => t.endsWith(a, b, 7)],
  charCodeAt: [t => t.charCodeAt(), (t, a) => t.charCodeAt(a), (t, a, b) => t.charCodeAt(a, b), (t, a, b) => t.charCodeAt(a, b, 7)],
  charAt: [t => t.charAt(), (t, a) => t.charAt(a), (t, a, b) => t.charAt(a, b), (t, a, b) => t.charAt(a, b, 7)],
  at: [t => t.at(), (t, a) => t.at(a), (t, a, b) => t.at(a, b), (t, a, b) => t.at(a, b, 7)],
  slice: [t => t.slice(), (t, a) => t.slice(a), (t, a, b) => t.slice(a, b), (t, a, b) => t.slice(a, b, 7)],
  lastIndexOf: [t => t.lastIndexOf(), (t, a) => t.lastIndexOf(a), (t, a, b) => t.lastIndexOf(a, b), (t, a, b) => t.lastIndexOf(a, b, 7)],
};
let wrong = 0, sum = 0;
const hash = text => { let h = 7; for (let i = 0; i < text.length; i++) h = Math.imul(h, 31) + text.charCodeAt(i) | 0; return h; };
for (let i = 0; i < rounds; i++) {
  const name = pick(names), count = below(4), takesText = name.startsWith("ch") || name === "at" || name === "slice" ? false : true;
  const makeText = below(40) ? pick(texts) : pick(strange), makeFirst = below(25) ? takesText ? pick(parts) : pick(numbers) : pick(odd), makeSecond = below(40) ? pick(numbers) : pick(odd);
  let t, a, b;
  try { t = makeText(); a = makeFirst(); b = makeSecond(); } catch { continue; }
  if (typeof t === "object" && typeof t.indexOf !== "function" && !Array.isArray(t)) t = "ab";
  const usual = [[], [a], [a, b], [a, b, 7]][count];
  const own = typeof t === "string" ? String.prototype[name] : undefined;
  const one = saying(() => direct[name][count](t, a, b)), two = own ? saying(() => Reflect.apply(own, t, usual)) : one;
  if (one !== two && wrong++ < 10) console.log("WRONG", i, name, count, saying(() => String(t).slice(0, 60)), saying(() => a).slice(0, 60), saying(() => b), one.slice(0, 80), two.slice(0, 80));
  sum = Math.imul(sum, 33) + hash(one.startsWith("throws") ? one.slice(0, one.indexOf(":")) : one) | 0;
}
console.log(wrong ? wrong + " wrong" : "every answer is right", sum);
