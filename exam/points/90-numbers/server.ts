using server = Bun.serve({ port: 0, fetch: (request) => Response.json({ path: new URL(request.url).pathname }) });
const before = performance.now();
for (let i = 0; i < 100; i++) await Promise.all(Array.from({ length: 50 }, async (_, n) => (await fetch(new URL(`/${i}/${n}`, server.url))).json()));
console.log(Math.round(performance.now() - before));
