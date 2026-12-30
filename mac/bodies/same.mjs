const right = Buffer.alloc(4 * 2 ** 20);
for (let i = 0; i < right.length; i += 8) right.write((i / 8).toString(36).padStart(7, "0") + "\n", i);
const server = Bun.serve({ port: 0, routes: { "/big": new Response(right) }, fetch: () => new Response("no", { status: 404 }) });
const url = new URL("/big", server.url).href;
let wrong = 0, asked = 0;
for (let round = 0; round < 5; round++) {
  await Promise.all(Array.from({ length: 64 }, async () => {
    const got = Buffer.from(await (await fetch(url)).arrayBuffer());
    asked++;
    if (got.equals(right)) return;
    wrong++;
    let from = 0;
    while (got[from] === right[from]) from++;
    if (wrong > 3) return;
    const text = got.subarray(from, from + 60).toString("latin1"), end = text.indexOf("\n"), late = /^[0-9a-z]{7}\n/.test(text.slice(end + 1)) ? from + end + 1 - parseInt(text.slice(end + 1, end + 8), 36) * 8 : "?";
    console.log(`  round ${round}, length ${got.length}, wrong from ${from}, data of ${late} bytes before: ${JSON.stringify(text)}`);
  }));
  Bun.gc(true);
}
console.log(`${wrong} of ${asked} bodies wrong`);
process.exit(0);
