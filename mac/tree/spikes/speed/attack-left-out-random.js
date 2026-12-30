/**
 * Random functions whose rare branches do not run in a first phase and are met in a second one, so that a second listing leaves them out and finds them again. One line for each
 * program: its number and a hash of all that it said. The same under every setting: LOKMA_JIT=0, LOKMA_INLINE=0, 3 and 100, and in `bun`.
 *
 *   tools/limited run <program> spikes/speed/attack-left-out-random.js [first program] [how many] [say: the text of one program]
 */
const first = Number(process.argv[2] ?? 1), count = Number(process.argv[3] ?? 60), says = process.argv[4] === "say";
let state = 0;
const next = () => { state = (state + 0x6d2b79f5) | 0; let t = Math.imul(state ^ (state >>> 15), 1 | state); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pick = list => list[Math.floor(next() * list.length)], chance = p => next() < p, upTo = n => Math.floor(next() * n);
let names = 0, inAsync = false, inPart = false;
const BITS = [1, 2, 4, 8, 16, 32];
function value(vars, deep = 0) {
  const v = () => pick(vars);
  const kinds = [v, v, v, () => String(upTo(40) - 8), () => `(${value(vars, deep + 1)} ${pick(["+", "-", "*", "^", "&", "|"])} ${v()})`, () => `(${v()} ${pick(["<", ">", "===", "!=="])} ${v()} ? ${v()} : ${value(vars, deep + 1)})`,
    () => `${pick(["leaf", "leaf", "pair", "odd"])}(${v()}, ${v()})`, () => `(${v()} | 0) % 97`, () => `box.n`, () => `text(${v()}).length`];
  return deep > 2 ? v() : pick(kinds)();
}
const rare = () => `(m & ${pick(BITS)})`;
function block(vars, deep, inLoop) { let s = ""; const own = [...vars]; for (let i = 1 + upTo(deep > 2 ? 2 : 4); i > 0; i--) s += statement(own, deep, inLoop); return s; }
function statement(vars, deep, inLoop) {
  const set = () => vars.filter(v => v !== "m" && v[0] !== "i"), target = pick(set());
  if (deep > 3) return `${target} = ${value(vars)}; `;
  switch (upTo(inPart ? 9 : 15)) {
    case 0: case 1: { const name = `v${names++}`, text = `let ${name} = ${value(vars)}; `; vars.push(name); return text; }
    case 2: return `${target} = ${value(vars)}; `;
    case 3: case 4: return `if (${rare()}) { ${block(vars, deep + 1, inLoop)}}${chance(0.4) ? ` else { ${block(vars, deep + 1, inLoop)}}` : ""} `;
    case 5: { const i = `i${names++}`; return `for (let ${i} = 0; ${i} < ${chance(0.3) ? `(m & ${pick(BITS)} ? ${30 + upTo(90)} : ${upTo(4)})` : 1 + upTo(6)}; ${i}++) { ${block([...vars, i], deep + 1, true)}} `; }
    case 6: return inLoop && chance(0.7) ? `if (${chance(0.5) ? rare() : `${pick(vars)} > ${upTo(50)}`}) ${pick(["continue", "break"])}; ` : `if (${rare()}) return ${value(vars)}; `;
    case 7: return `box.n = ${value(vars)} | 0; `;
    case 8: return `switch (m >> 2 & 3) { case 0: ${block(vars, deep + 1, false)}break; case ${1 + upTo(2)}: ${block(vars, deep + 1, false)}default: ${target} = ${value(vars)}; } `;
    case 9: return `try { ${block(vars, deep + 1, inLoop)}${chance(0.6) ? `if (${rare()}) ${pick([`throw new Error("e" + ${pick(vars)})`, "null.x", `fails(${pick(vars)})`])}; ` : ""}} catch (e) { ${target} = ${pick(vars)} + e.message.length; ${block(vars, deep + 1, inLoop)}} `;
    case 10: return `try { ${block(vars, deep + 1, inLoop)}} finally { ${block(vars, deep + 1, false).replaceAll("return ", "box.n = ")}} `;
    case 11: return `if (${rare()}) { const keep = x => x + ${target}; ${target} = keep(${value(vars)}); said.push(keep(1)); } `;
    case 12: return `if (${rare()}) { let sum = 0; for (const a of arguments) sum += Number(a) || 0; ${target} = sum * arguments.length; } `;
    case 13: return inAsync ? `if (${rare()}) { await ${pick(["null", "0", "step()", value(vars)])}; ${block(vars, deep + 1, false)}} ` : `for (const x of [${value(vars)}, ${value(vars)}]) { if (${rare()}) ${target} = (${target} + x) | 0; else said.push(x); } `;
    default: return inAsync ? `await ${pick(["null", "0", "step()"])}; ` : `if (${rare()}) { const { n, ...rest } = { n: ${value(vars)}, k: ${value(vars)}, z: 1 }; ${target} = n + Object.keys(rest).length + rest.k; } `;
  }
}
function program(seed) {
  state = seed * 7919; names = 0;
  let text = `"use strict"; const box = { n: 3 }; const step = () => new Promise(done => queueMicrotask(done)); const text = v => "t" + v; const fails = v => { throw new TypeError("f" + v); };
const leaf = (a, b) => (a | 0) + 1 - (b & 3); const pair = (a, b) => ({ a, b }).a; const odd = (a, b) => { if (a > 1000) { let s = 0; for (let k = 0; k < 9; k++) s += (a >> k) & b; return s; } return a ^ 1; };\n`;
  inAsync = false; inPart = true;
  for (const name of ["small", "inner"]) text += `const ${name} = (a, m) => { let r = a; ${block(["a", "r", "m"], 2, false)}return r; };\n`;
  inPart = false;
  text += `function outer(a, b, m) { let r = small(a, m); ${block(["a", "b", "r", "m"], 0, false)}r = (r | 0) + inner(b, m); ${chance(0.5) ? block(["a", "b", "r", "m"], 1, false) : ""}return r; }\n`;
  inAsync = true;
  text += `async function later(a, b, m) { let r = leaf(a, m); ${block(["a", "b", "r", "m"], 1, false)}await 0; r = (r | 0) + small(b, m); return r; }\n`;
  return text + "return { outer, later, box };";
}
const hash = text => { let h = 0x811c9dc5; for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193); return (h >>> 0).toString(16); };
const show = v => typeof v === "number" ? Object.is(v, -0) ? "-0" : String(v) : typeof v + ":" + String(v);
for (let seed = first; seed < first + count; seed++) {
  const source = program(seed), said = [], out = [];
  if (says) console.log(source);
  const { outer, later, box } = new Function("said", source)(said);
  state = seed * 104729;
  const never = pick(BITS) | pick(BITS) | pick(BITS), warm = says ? 1200 : 300;
  /** Sometimes with more arguments than the function names, and never with fewer: `m` decides which way it goes. */
  const more = () => chance(0.5) ? [] : chance(0.5) ? [upTo(90)] : [upTo(90), "7", upTo(9)];
  const ask = m => { const a = upTo(60) - 9, b = upTo(30); try { out.push(show(outer(a, b, m, ...more()))); } catch (e) { out.push(e.name + e.message + (e.stack.match(/at (outer|small|inner|odd|leaf)\b/g) ?? []).length); } };
  const wait = async m => { try { out.push(show(await later(upTo(60) - 9, upTo(30), m, ...more()))); } catch (e) { out.push(e.name + e.message); } };
  for (let i = 0; i < warm; i++) { box.n = i % 7; ask(upTo(64) & ~never); if (i % 3 === 0) await wait(upTo(64) & ~never); }
  for (let i = 0; i < 160; i++) { box.n = i % 7; ask(upTo(64)); if (i % 3 === 0) await wait(upTo(64)); }
  const many = []; for (let i = 0; i < 12; i++) many.push(wait(upTo(64))); await Promise.all(many);
  console.log(seed, hash(out.join() + "|" + said.map(show).join()), out.length, said.length);
}
