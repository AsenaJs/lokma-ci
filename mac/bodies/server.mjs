const body = Buffer.alloc(4 * 2 ** 20);
for (let i = 0; i < body.length; i += 8) body.write((i / 8).toString(36).padStart(7, "0") + "\n", i);
const server = Bun.serve({
  port: 0,
  hostname: "127.0.0.1",
  routes: { "/static": new Response(body) },
  fetch: () => new Response(body),
});
console.log(server.port);
