const [port, path, rounds] = process.argv.slice(2);
const right = Buffer.alloc(4 * 2 ** 20);
for (let i = 0; i < right.length; i += 8) right.write((i / 8).toString(36).padStart(7, "0") + "\n", i);
let wrong = 0, asked = 0;
for (let round = 0; round < Number(rounds); round++) {
  await Promise.all(Array.from({ length: 64 }, async () => {
    const got = Buffer.from(await (await fetch(`http://127.0.0.1:${port}/${path}`)).arrayBuffer());
    asked++;
    if (got.equals(right)) return;
    wrong++;
    let from = 0;
    while (got[from] === right[from]) from++;
    let to = Math.min(got.length, right.length) - 1;
    while (got[to] === right[to]) to--;
    if (wrong <= 5) console.log(`  length ${got.length}, wrong from ${from} to ${to}, ${to - from + 1} bytes: ${JSON.stringify(got.subarray(from, Math.min(to + 1, from + 150)).toString("latin1"))}`);
  }));
}
console.log(`${wrong} of ${asked} bodies wrong`);
