/** The same query or request again and again, for spikes/speed/taken.sh: `script.mjs <url> <query|serve|rows> <turns>`. Ends itself hard, so that the end of the program does nothing any more. */
import { SQL } from "bun";
const [url, kind, turns] = [process.argv[2], process.argv[3], Number(process.argv[4])], sql = new SQL(url, { max: 1, idleTimeout: 0 });
const one = i => sql.unsafe("select n as id, n * 2 as b, 'x' as name from generate_series($1::int, 1) n", [1]), page = i => sql.unsafe("select n as id, n * 2 as b, 'x' as name from generate_series($1::int, 20) n", [1]);
let done = 0;
if (kind === "serve") {
  const server = Bun.serve({ port: 0, hostname: "127.0.0.1", async fetch() { const rows = await one(); return Response.json(rows[0]); } });
  for (let i = 0; i < turns; i++) done += (await (await fetch(server.url)).json()).id;
} else for (let i = 0; i < turns; i++) done += (await (kind === "rows" ? page(i) : one(i)))[0].id;
console.log("turns " + done);
process.kill(process.pid, "SIGKILL");
