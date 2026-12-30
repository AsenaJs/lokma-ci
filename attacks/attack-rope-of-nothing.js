/** Texts behind an empty one (engine patch 0351, last head): `script.js <first> <count>`. A template that begins with a text of more than 512 letters makes a rope of nothing and that text, and whoever reads the rope gets the very text that others hold too. Eight places hold texts, a program joins, reads, keeps, drops, uses as a name or key and lets grow what lies in them.
 *  Beside each text stands what it has to be, as pieces of one letter; a text that changed under its holder is WRONG. One line for each program, the same in the stock `bun`. Every loop has an end of its own. */
const args = globalThis.process?.argv?.slice(2) ?? scriptArgs.slice(1), [first = 0, count = 100] = args.map(Number), say = globalThis.console?.log ?? print; let state = 0;
const next = n => { state = (Math.imul(state, 1103515245) + 12345) >>> 0; return (state >>> 8) % n; }, letters = ["a", "z", "7", "ж", "一"], sizes = [0, 1, 12, 500, 511, 512, 513, 514, 700, 1024, 3000, 8180, 8192, 8193, 9000];
const plain = (ch, n) => { const half = ch.repeat(n >> 1); return [half, ch.repeat(n - (n >> 1))].join(""); };
const holds = (t, pieces) => { let at = 0; for (const [ch, n] of pieces) { if (n && (t.charAt(at) !== ch || t.charAt(at + n - 1) !== ch || t.charAt(at + (n >> 1)) !== ch)) return false; at += n; } return t.length === at; };
const size = p => p.reduce((s, [, n]) => s + n, 0), empty = String.fromCharCode(...[]), steps = [
  (a, b) => [`${a.t}`, a.p], (a, b) => ["" + a.t, a.p], (a, b) => [`${empty}${a.t}`, a.p], (a, b) => [a.t + "", a.p], (a, b) => [`${a.t}${b.t}`, [...a.p, ...b.p]], (a, b) => [`${a.t}${a.t}`, [...a.p, ...a.p]], (a, b) => [`${a.t}, ${b.t}`, [...a.p, [",", 1], [" ", 1], ...b.p]],
  (a, b) => { a.t += b.t; a.p = [...a.p, ...b.p]; return null; }, (a, b) => { a.t = `${a.t}${b.t}`; a.p = [...a.p, ...b.p]; return null; }, (a, b) => { a.t += "x"; a.p = [...a.p, ["x", 1]]; return null; }, (a, b) => { let t = `${a.t}`; t.charCodeAt(3); t += "y"; const u = t; t += "w"; return [u, [...a.p, ["y", 1]]]; },
  (a, b) => { const t = `${a.t}`; t.charCodeAt(1); a.t = ""; a.p = []; return [t, null]; }, (a, b) => { const o = {}, t = `${a.t}`; o[t] = 1; return [Object.keys(o)[0], a.p]; }, (a, b) => { const m = new Map([[`${a.t}`, 1]]); return [m.has(a.t) ? [...m.keys()][0] : "not found", a.p]; }, (a, b) => [Symbol(`${a.t}`).description, a.p],
  (a, b) => { const t = `${a.t}`; return [JSON.parse(JSON.stringify([t]))[0], a.p]; }, (a, b) => { const t = `${a.t}`; return [t === a.t && !(t < a.t) ? t.slice(0) : "not equal", a.p]; }, (a, b) => { let t = `${a.t}`; const list = [t, t]; t = list[0].concat("q"); list.pop(); return [t, [...a.p, ["q", 1]]]; }, (a, b) => { const t = `${a.t}`.toString(); return [t.replace("#", "!"), a.p]; },
  (a, b) => { let t = `${a.t}`; for (let i = 0; i < 6; i++) t = `${t}${i}`; return [t, [...a.p, ...Array.from({ length: 6 }, (_, i) => [String(i), 1])]]; }, (a, b) => { let t = `${a.t}`; t.charCodeAt(0); for (let i = 0; i < 6; i++) t += i; return [t, [...a.p, ...Array.from({ length: 6 }, (_, i) => [String(i), 1])]]; },
];
for (let seed = first; seed < first + count; seed++) {
  state = Math.imul(seed + 1, 40503) >>> 0; const at = Array.from({ length: 8 }, () => { const ch = letters[next(5)], n = sizes[next(15)]; return { t: plain(ch, n), p: [[ch, n]] }; }); let sum = 0, wrong = 0;
  for (let i = 0; i < 120; i++) {
    const a = at[next(8)], b = at[next(8)], to = next(8), step = next(steps.length), kept = a.p; if (size(a.p) + size(b.p) > 60000) { a.t = plain("a", 600); a.p = [["a", 600]]; continue; }
    const made = steps[step](a, b); if (made) at[to] = { t: made[0], p: made[1] ?? kept };
    if (i % 3 === 0) for (const h of at) { if (!holds(h.t, h.p)) { wrong++; if (wrong === 1) say(`WRONG ${seed}, step ${i}, kind ${step}`); } sum = (Math.imul(sum, 31) + h.t.length + (h.t.charCodeAt(h.t.length >> 1) || 0)) | 0; }
  }
  say(`${seed} ${sum >>> 0} ${wrong}`);
}
say("the last line");
