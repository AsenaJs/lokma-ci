/** Large families of declared functions of which one is let out (engine patch 0332): `script.js <first> <count>`. 20 to 700 functions refer to each other at random, some to more than 128, upwards, downwards or both. Whoever is reached from the one that was let out has to be there, be itself for everybody and say its number and that of its call; the script knows who that is (WRONG).
 *  Some are asked for before, some are written to. In attack-unit memory runs out in every fourth program; then a function may be missing (`ReferenceError`), but nothing may be wrong. One line for each program, the same in the stock `bun` where memory does not run out. Every loop has an end of its own. */
const args = globalThis.process?.argv?.slice(2) ?? scriptArgs.slice(1), [first = 0, count = 100] = args.map(Number), say = globalThis.console?.log ?? print; let state = 0;
const next = n => { state = (Math.imul(state, 1103515245) + 12345) >>> 0; return (state >>> 8) % n; };
for (let seed = first; seed < first + count; seed++) {
  state = Math.imul(seed + 1, 40503) >>> 0; const size = 20 + next([30, 200, 680][next(3)]), way = next(4), refers = [];
  for (let i = 0; i < size; i++) {
    const many = next(40) === 0 ? 100 + next(200) : 1 + next(3), list = new Set();
    for (let k = 0; k < many; k++) { const j = way === 0 ? i - 1 - next(Math.max(1, Math.min(i, many * 2))) : way === 1 ? i + 1 + next(many * 2) : way === 2 ? next(size) : i - 1 - k; if (j >= 0 && j < size) list.add(j); }
    refers.push([...list]);
  }
  const out = way === 1 ? next(3) : size - 1 - next(3), asked = Array.from({ length: next(4) }, () => next(size)), written = next(3) ? [] : [next(size)];
  const text = refers.map((list, i) => `function f${i}(k) { return k === undefined ? [n, ${i}] : k < 0 ? ${list.length} : [${list.map(j => `() => f${j}`).join()}][k](); }`).join("\n");
  const limited = globalThis.withMemory && seed % 4 === 3, source = `${limited ? `keep(f${out});` : ""}${asked.map(j => `keep(typeof f${j});`).join("")}${written.map(j => `const old = f${j}; f${j} = function (k) { return old(k); };`).join("")}\nreturn f${out};\n${text}`, outer = globalThis.TEXTS?.[seed] ?? (globalThis.DUMP?.(seed, "n, keep", source), new Function("n", "keep", source));
  let whole = 0, sum = 0, wrong = 0, missing = 0, refused = 0;
  for (let n = 0; n < 6; n++) {
    let f, early; const keep = g => { if (typeof g === "function") early = g; };
    try { f = limited ? withMemory(1500 + (n * 7919 + seed * 6131) % (size * 420), () => outer(n, keep)) : outer(n, keep); } catch { refused++; continue; }
    if (typeof f !== "function") { refused++; f = early; } else if (limited) whole++;
    if (!f) continue;
    if (n % 2) globalThis.Bun?.gc(true);
    const seen = new Map([[out, f]]), queue = [out];
    for (let at = 0; at < queue.length; at++) {
      const i = queue[at], g = seen.get(i), mine = g(); if (mine[0] !== n || mine[1] !== i || g(-1) !== refers[i].length) wrong++;
      for (let k = 0; k < refers[i].length; k++) { const j = refers[i][k]; let h; try { h = g(k); } catch (e) { if (e.name === "ReferenceError") missing++; else wrong++; continue; } if (typeof h !== "function") wrong++; else if (!seen.has(j)) { seen.set(j, h); queue.push(j); } else if (seen.get(j) !== h) wrong++; }
    }
    sum = (Math.imul(sum, 31) + queue.length) | 0;
  }
  if (wrong || (missing && !limited)) say(`WRONG ${seed}: ${wrong} wrong, ${missing} missing`);
  say(limited ? `${seed} memory ran out, refused ${refused}, whole ${whole}, missing ${missing}` : `${seed} ${size} ${way} ${sum >>> 0}`);
}
say("the last line");
