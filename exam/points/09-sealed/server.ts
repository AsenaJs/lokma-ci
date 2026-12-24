import { part } from "./part";

using server = Bun.serve({ port: 0, fetch: async (request) => Response.json({ part, body: await request.text() }) });
console.log(await (await fetch(server.url, { method: "POST", body: "sealed" })).text());
