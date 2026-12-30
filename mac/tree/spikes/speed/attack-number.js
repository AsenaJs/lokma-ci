/** `===` and `!==` between a value of any kind and a whole number, in front of a jump: the value only named (a parameter, a variable, one that a closure has taken) or handed over (the result of a call, a property, an element, a sum). Forms and numbers are
 *  written out, nothing is random: `script.js <first> <count>`, one program for each form and number. One line for each program: a number computed from all answers. The same in the interpreter, in machine code and in the stock `bun`. */
const first = +(globalThis.process?.argv?.[2] ?? 1) || 1, count = +(globalThis.process?.argv?.[3] ?? 1000) || 1000, env = globalThis.process?.env;
const numbers = [0, 5, -1, 1, 2147483647, -2147483648], floats = new Float64Array(8), register = [];
const values = n => { floats[0] = n; floats[1] = n + 0.5; floats[2] = -0; floats[3] = NaN; const half = n / 2; return [
  () => n, () => floats[0], () => floats[1], () => floats[2], () => floats[3], () => half * 2, () => half + half, () => Infinity, () => n + 4294967296, () => String(n), () => "x".repeat(300) + n, () => "" + n + "x".repeat(9000), () => BigInt(n), () => BigInt(n) << 80n, () => 0n,
  () => true, () => false, () => null, () => undefined, () => ({ n }), () => [n], () => [], () => new Number(n), () => Symbol("s" + n), () => Symbol.iterator, () => () => n, () => ({ valueOf() { register.push(1); return n; } }), () => new Proxy({}, {}), () => class {}, () => new Date(n), () => /5/]; };
const forms = ["===", "!=="].flatMap(o => ["N", "own", "held", "f()", "o.p", "o[k]", "l[0]", "(0, f())", "(N ?? f())", "c()"].flatMap(v => [
  `if (${v} ${o} K) r = 1; else r = 2;`, `r = ${v} ${o} K || N;`, `r = ${v} ${o} K && N;`, `r = !(${v} ${o} K) ? "a" : "b";`, `r = ${v} ${o} K || ${v} ${o} 7 || ${v} ${o} 9;`, `r = N === null || ${v} ${o} K || N;`,
  `r = 0; while (${v} ${o} K && r < 3) r++;`, `r = 0; do { r++; } while (r < 3 && ${v} ${o} K);`, `r = K ${o} ${v} ? 3 : 4;`, `r = ${v} ${o} K;`, `try { if (${v} ${o} K) throw 1; r = 5; } catch (e) { r = e; } finally { if (${v} ${o} K) w = 1; }`, `r = [${v} ${o} K || N, ${v} ${o} K && N].length + (${v} ${o} K ? 1 : 0);`]));
const show = v => typeof v === "bigint" ? v + "n" : typeof v === "string" ? v.length + v.slice(0, 5) : typeof v === "object" && v !== null ? "o" : typeof v === "function" ? "f" : typeof v === "symbol" ? "s" : Object.is(v, -0) ? "-0" : String(v);
const most = forms.length * numbers.length;
for (let program = first; program < first + count && program <= most; program++) {
  const at = program - 1, form = forms[Math.floor(at / numbers.length)], n = numbers[at % numbers.length];
  const source = `return function (N, f, o, k, l) { let r, w = 0; ${form.includes("c()") ? "const c = () => N;" : ""} ${form.includes("own") ? "let own = N;" : ""} ${form.includes("held") ? "let held = N; const h = () => held;" : ""} ${form} return r === N ? "same" + w : [r, w]; }`.replaceAll("K", n < 0 ? `(${n})` : n).replaceAll("N", "value").replaceAll("NaN", "value");
  const g = new Function(source)(), makers = values(n), said = [];
  for (let round = 0; round < 3; round++) for (const make of makers) { const v = make(), a = g(v, make, { p: v, q: v }, "q", [v]); said.push(Array.isArray(a) ? a.map(show).join() : a); }
  for (let i = 0; i < 12; i++) g(n, makers[0], { p: n, q: n }, "q", [n]);
  for (const make of makers) { const a = g(make(), make, { p: make(), q: make() }, "q", [make()]); said.push(Array.isArray(a) ? a.map(show).join() : a); }
  let sum = register.length; for (const s of said.join("|")) sum = (Math.imul(sum, 31) + s.charCodeAt(0)) | 0;
  console.log(`${program} ${sum}`);
  if (env?.SHOW) console.log(source, said.join("|"));
}
