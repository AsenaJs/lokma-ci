const before = performance.now();
let sum = 0;
for (let i = 0; i < 20_000_000; i++) sum = (sum + (i ^ 5)) | 0;
if (sum === 0.5) console.log("never");
console.log(Math.round(performance.now() - before));
