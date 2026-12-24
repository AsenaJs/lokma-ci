const server = Bun.serve({
  hostname: "127.0.0.1",
  port: 0,
  async fetch(request) {
    const { a, b } = await request.json();
    return Response.json({ sum: a + b, path: new URL(request.url).pathname });
  },
});
const answers = await Promise.all(
  Array.from({ length: 200 }, async (_, i) => {
    const answer = await fetch(new URL("/add", server.url), { method: "POST", body: JSON.stringify({ a: i, b: 1 }) });
    const { sum, path } = await answer.json();
    return path === "/add" ? sum : NaN;
  }),
);
server.stop(true);
console.log("served", answers.reduce((all, one) => all + one, 0));
