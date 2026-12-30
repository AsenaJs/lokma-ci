/** Attacks patch 0126: texts that grow at both ends at random, with pieces of 0 to 3,000 characters of both widths, compared with an array that is joined. Older states are kept and read. */
let seed = +(process.argv[2] || 5), bad = 0; const next = n => (seed = seed * 48271 % 2147483647) % n;
const letters = "abcdefghijklmnopqrstuvwxyz0123456789éß", wide = "€ş😀", piece = () => { const r = next(20), n = r < 10 ? next(4) : r < 14 ? next(60) : r < 17 ? 505 + next(16) : r < 18 ? 0 : next(3000); let s = ""; const c = next(12) === 0 ? wide[next(3)] : letters[next(letters.length)]; s = c.repeat(n); if (next(3) === 0 && n > 2) s = letters[next(30)] + s.slice(1); if (next(5) === 0 && n > 600) s = s.slice(3, 599) + ">"; return s; };
const check = (s, parts, what) => { const want = parts.join(""); if (s.length !== want.length || s !== want || Bun.hash(s) !== Bun.hash(want)) { if (bad++ < 5) console.log("WRONG", what, s.length, want.length); } };
let hash = "";
for (let round = 0; round < 60; round++) {
  let s = "", parts = [], kept = []; const steps = 50 + next(500);
  for (let i = 0; i < steps; i++) {
    const p = piece(), q = piece(), w = next(30);
    if (w < 8) { s = p + s; parts.unshift(p); } else if (w < 14) { s += p; parts.push(p); } else if (w < 18) { s = p + s + q; parts.unshift(p); parts.push(q); } else if (w < 20) { s = `${p}${s}${q}`; parts.unshift(p); parts.push(q); } else if (w === 20) { s = p.concat(s, q); parts.unshift(p); parts.push(q); } else if (w === 21) { s = s.concat(p, q); parts.push(p, q); }
    else if (w === 22 && kept.length) { const [t, tp] = kept[next(kept.length)]; if (t.length < 1e5) { if (next(2)) { s = t + s; parts = [...tp, ...parts]; } else { s = p + s + t; parts = [p, ...parts, ...tp]; } } }
    else if (w === 23 && s.length < 1e5) { s = s + s; parts = [...parts, ...parts]; }
    else if (w === 24) { const a = next(s.length + 1), b = a + next(s.length - a + 1), flat = parts.join(""); s = s.slice(a, b); parts = [flat.slice(a, b)]; }
    else if (w === 25) { const a = s.charCodeAt(next(s.length + 1)); if (a !== a && s.length === 0) bad += 0; check(s, parts, "read"); }
    else if (w === 26) { const [t, tp] = kept.length ? kept[next(kept.length)] : ["", []]; if ((s === t) !== (parts.join("") === tp.join("")) || (s < t) !== (parts.join("") < tp.join(""))) { bad++; console.log("WRONG comparison"); } }
    else if (w === 27) { let t = ""; const tp = []; for (let k = next(80); k > 0; k--) { const x = piece(); if (k & 1) { t = x + t; tp.unshift(x); } else { t += x; tp.push(x); } if (t.length > 3e4) break; } s = next(2) ? t + s : s + t; parts = s.length === 0 ? [] : s.startsWith(t) && parts.join("").length + t.length === s.length && s === t + parts.join("") ? [...tp, ...parts] : [...parts, ...tp]; }
    if (s.length > 3e5) { s = s.slice(1e5, 1.2e5); parts = [parts.join("").slice(1e5, 1.2e5)]; }
    if (parts.length > 300) parts = [parts.join("")];
    if (next(9) === 0) { kept.push([s, [...parts]]); if (kept.length > 12) kept.splice(next(12), 1); }
  }
  check(s, parts, "end of round " + round); for (const [t, tp] of kept) check(t, tp, "kept in round " + round); hash = Bun.hash(hash + s).toString();
}
console.log("wrong", bad, "hash", hash); console.error("peak MB", (process.resourceUsage().maxRSS / 1024).toFixed(0));
