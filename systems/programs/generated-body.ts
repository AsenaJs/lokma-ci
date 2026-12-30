async function* parts() {
  yield "a";
  await 1;
  yield "b";
}
const server = Bun.serve({ port: 0, fetch: () => new Response(parts() as any) });
console.log(await (await fetch(server.url)).text());
await server.stop(true);
