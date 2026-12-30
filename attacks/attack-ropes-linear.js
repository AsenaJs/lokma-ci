/** Does the time of patch 0126 stay linear? Each shape with n, 2n and 4n steps. Prints the length and a check of the result, to stderr the best of three times and the factors. `attack-ropes-linear.js <first> <last>` runs a part of the shapes, `<biggest>` as the third argument sets 4n. */
const L = (n, c = "m") => c.repeat(n), biggest = +(process.argv[4] || process.env.BIGGEST || 40000);
const shapes = {
  "a + s + b": n => { let s = ""; for (let i = 0; i < n; i++) s = "a" + s + "b"; return s; },
  "a + (s + b)": n => { let s = ""; for (let i = 0; i < n; i++) s = "a" + (s + "b"); return s; },
  "template": n => { let s = ""; for (let i = 0; i < n; i++) s = `<${s}>`; return s; },
  "template with a number": n => { let s = ""; for (let i = 0; i < n; i++) s = `${i % 10}${s}${i % 7}`; return s; },
  "concat": n => { let s = ""; for (let i = 0; i < n; i++) s = "a".concat(s, "b"); return s; },
  "concat behind": n => { let s = ""; for (let i = 0; i < n; i++) s = s.concat("a", "b"); return s; },
  "front only": n => { let s = ""; for (let i = 0; i < n; i++) s = "a" + s; return s; },
  "end only": n => { let s = ""; for (let i = 0; i < n; i++) s += "b"; return s; },
  "blocks in turn, 100 of each": n => { let s = ""; for (let i = 0; i < n; i++) i % 200 < 100 ? s = "a" + s : s += "b"; return s; },
  "two in front, one behind": n => { let s = ""; for (let i = 0; i < n; i++) { s = "a" + s; s = "c" + s; s += "b"; } return s; },
  "long in front, short behind": n => { const p = L(600); let s = ""; for (let i = 0; i < n / 4; i++) s = p + s + "b"; return s; },
  "short in front, long behind": n => { const p = L(600); let s = ""; for (let i = 0; i < n / 4; i++) s = "a" + s + p; return s; },
  "513 at both ends": n => { const p = L(513); let s = ""; for (let i = 0; i < n / 4; i++) s = p + s + p; return s; },
  "512 at both ends": n => { const p = L(512); let s = ""; for (let i = 0; i < n / 4; i++) s = p + s + p; return s; },
  "wide in front": n => { let s = ""; for (let i = 0; i < n; i++) s = "€" + s + "b"; return s; },
  "wide in turns": n => { let s = ""; for (let i = 0; i < n; i++) s = i & 1 ? "€" + s : s + "b" + (i % 3 ? "" : "€"); return s; },
  "ropes with short ends": n => { const p = "<" + L(600) + ">"; let s = ""; for (let i = 0; i < n / 4; i++) s = p + s + p; return s; },
  "ropes made anew": n => { let s = ""; for (let i = 0; i < n / 4; i++) s = "<" + L(520) + ">" + s; return s; },
  "a comb inside of a comb": n => { let s = ""; for (let i = 0; i < n / 40; i++) { let t = ""; for (let k = 0; k < 10; k++) t = "x" + t + L(520) + "y"; s = t + s + "z"; } return s; },
  "deep combs side by side": n => { const p = L(530), q = L(530, "q"); let s = ""; for (let i = 0; i < n / 200; i++) { let t = p; for (let k = 0; k < 45; k++) t = q + t; s = "z" + s + t; } return s; },
  "long piece first, then small ones": n => { let s = L(1e6); for (let i = 0; i < n; i++) s = "a" + s + "b"; return s; },
  "two texts that grow and meet": n => { let s = "", t = ""; for (let i = 0; i < n; i++) { s = "a" + s + "b"; t = "c" + t + "d"; if (i % 1000 === 999) { s = s + t; t = ""; } } return s + t; },
  "equal parts from both sides": n => { let l = Array.from({ length: n / 4 }, () => L(520)); while (l.length > 1) { const m = []; for (let i = 0; i < l.length; i += 2) m.push(l[i] + (l[i + 1] ?? "")); l = m; } return l[0]; },
  "parts put together in blocks": n => { let s = ""; for (let i = 0; i < n / 100; i++) { let t = ""; for (let k = 0; k < 100; k++) t = "(" + t + ")"; s = t + s + t; } return s; },
  "older states held": n => { let s = ""; const kept = []; for (let i = 0; i < n; i++) { s = "a" + s + "b"; if (i % 16 === 0) kept.push(s); } return kept.at(-1) + s; },
  "length asked each time": n => { let s = "", x = 0; for (let i = 0; i < n; i++) { s = "a" + s + "b"; x += s.length; } return s + x; },
  "tested each time": n => { let s = "", x = 0; for (let i = 0; i < n; i++) { s = `a${s}b`; if (s) x++; if (typeof s === "string") x++; } return s + x; },
  "in an object": n => { const o = { s: "" }; for (let i = 0; i < n; i++) { o.s = "a" + o.s; o.s += "b"; } return o.s; },
  "in a closure": n => { let s = ""; const f = i => { s = `a${s}`; }, g = () => { s += "b"; }; for (let i = 0; i < n; i++) { f(i); g(); } return s; },
  "one step back each time": n => { let s = ""; const old = [""]; for (let i = 0; i < n; i++) { const t = "a" + s + "b"; old[i & 7] = t; s = i % 5 === 4 ? "x" + old[(i - 1) & 7] : t; } return s; },
  "many short pieces between long ones": n => { const p = L(700); let s = ""; for (let i = 0; i < n / 4; i++) { s += p; s += "x"; s = "y" + s; s = p + s; } return s; },
  "Fibonacci": n => { let a = L(520, "a"), b = L(520, "b"), s = ""; for (let i = 0; i < n / 8; i++) { let x = a, y = b; for (let k = 0; k < i % 9; k++) [x, y] = [y, x + y]; if (i % 9 === 8) s = "f" + s + "g"; else if (i % 40 === 3) s = y + s + "e"; else s = "h" + s + b; } return s; },
  "rope that was read, then grown": n => { let s = ""; for (let i = 0; i < n; i++) { s = "a" + s + "b"; if ((i & (i - 1)) === 0) s.charCodeAt(5); } return s; },
};
const names = Object.keys(shapes), from = +(process.argv[2] || 0), to = Math.min(+(process.argv[3] || names.length), names.length), rounds = +(process.argv[5] || 3);
for (const name of names.slice(from, to)) {
  const times = [], out = [];
  for (const n of [biggest / 4, biggest / 2, biggest]) { let best = Infinity, s; for (let r = 0; r < rounds; r++) { s = null; const t = performance.now(); s = shapes[name](n); best = Math.min(best, performance.now() - t); if (best > 400) break; } times.push(best); out.push(s.length + ":" + Bun.hash(s)); }
  console.log(name, out.join(" "));
  const f = [times[1] / times[0], times[2] / times[1]]; console.error(f[1] > 2.5 && times[2] > 1 ? "LOOK" : "    ", name, times.map(t => t.toFixed(2)).join(" / "), "factors", f.map(x => x.toFixed(1)).join(" "));
}
console.error("peak MB", (process.resourceUsage().maxRSS / 1024).toFixed(0));
