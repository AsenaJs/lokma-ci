/** An `eval` whose text is compiled with less and less missing memory. No literal in it. For the engine alone (`attack-unit/attack.c`, which has `withMemory`). It ends with "refused <n> done <n>". */
let x = 0, said = 0, refused = 0; const texts = ["x = 1", "x = [x, 1]; x", "let a = 1; a + x"];
for (const t of texts) for (let bytes = 0; bytes < 6000; bytes += 8) { const r = withMemory(bytes, () => { eval(t); return "done"; }); if (r === "refused") refused++; else said++; }
console.log("refused", refused, "done", said);
