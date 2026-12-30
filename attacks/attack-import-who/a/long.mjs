const size = () => { Bun.gc(true); return process.memoryUsage().rss / 1048576; }, told = [];
for (let round = 0; round < 8; round++) { for (let i = 0; i < 25000; i++) { const n = round * 1e6 + i; Function("return " + n)(); (0, eval)("(" + n + ")"); } told.push(size().toFixed(0)); }
console.log("long done: 400,000 texts, MB after each eighth: " + told.join(" "));
