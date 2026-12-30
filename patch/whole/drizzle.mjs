/** A server with Drizzle on a database in memory, asked over the network of this machine by the same program: as many requests as the first argument says, eight at a time, of six kinds and with changing ids. It prints what each kind answered and a sum over all answers. */
import { Database } from "bun:sqlite";
import { and, asc, count, desc, eq, gt, inArray, like, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sqlite";
import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

const people = sqliteTable("people", { id: integer("id").primaryKey(), name: text("name").notNull(), mail: text("mail"), age: integer("age"), active: integer("active", { mode: "boolean" }) });
const orders = sqliteTable("orders", { id: integer("id").primaryKey({ autoIncrement: true }), person: integer("person").references(() => people.id), total: real("total"), state: text("state", { enum: ["new", "paid", "sent"] }), tags: text("tags", { mode: "json" }) });
const file = new Database(":memory:"), db = drizzle(file), states = ["new", "paid", "sent"];
file.run("create table people (id integer primary key, name text not null, mail text, age integer, active integer)");
file.run("create table orders (id integer primary key autoincrement, person integer, total real, state text, tags text)");
db.insert(people).values(Array.from({ length: 200 }, (_, i) => ({ id: i + 1, name: `person ${i + 1}`, mail: i % 7 ? `${i}@example.org` : null, age: 18 + i % 60, active: i % 3 > 0 }))).run();
db.insert(orders).values(Array.from({ length: 1000 }, (_, i) => ({ person: 1 + i % 200, total: i * 1.25, state: states[i % 3], tags: [`t${i % 5}`, { n: i }] }))).run();

const one = id => db.select().from(people).where(eq(people.id, id)).get() ?? null;
const routes = {
  "/one/:id": request => Response.json(one(Number(request.params.id))),
  "/list/:id": request => Response.json(db.select({ id: people.id, name: people.name, age: people.age }).from(people).where(and(gt(people.age, 20 + request.params.id % 30), like(people.name, "%1%"))).orderBy(desc(people.age), asc(people.id)).limit(10).all()),
  "/orders/:id": request => Response.json(db.select({ person: people.name, order: orders }).from(orders).innerJoin(people, eq(people.id, orders.person)).where(eq(people.id, Number(request.params.id))).orderBy(asc(orders.id)).all()),
  "/sums/:id": request => Response.json(db.select({ state: orders.state, count: count(), sum: sql`sum(${orders.total})`.mapWith(Number) }).from(orders).where(inArray(orders.person, [1, 2, 3].map(n => n + request.params.id % 100))).groupBy(orders.state).orderBy(orders.state).all()),
  "/change/:id": { POST: async request => {
    const { age } = await request.json(), id = Number(request.params.id);
    const [changed] = db.update(people).set({ age }).where(eq(people.id, id)).returning().all();
    return Response.json(changed ?? null);
  } },
  "/told/:id": request => {
    const { sql: words, params } = db.select().from(orders).where(and(eq(orders.state, states[request.params.id % 3]), gt(orders.total, 10))).toSQL();
    return Response.json({ words, params });
  },
};
const server = Bun.serve({ port: 0, hostname: "127.0.0.1", routes, fetch: () => new Response("nobody", { status: 404 }) });
const kinds = ["one", "list", "orders", "sums", "change", "told"], many = Number(process.argv[2]), firsts = {};
let asked = 0, sum = 0;
async function client() {
  while (asked < many) {
    const n = asked++, kind = kinds[n % kinds.length], id = 1 + (n * 7) % 199;
    const answer = await fetch(`http://127.0.0.1:${server.port}/${kind}/${id}`, kind === "change" ? { method: "POST", body: JSON.stringify({ age: 18 + (id - 1) % 60 }) } : undefined);
    const said = await answer.text();
    if (answer.status !== 200) throw new Error(`${kind} ${id}: ${answer.status} ${said}`);
    if (n < kinds.length) firsts[kind] = said;
    sum = (sum + Number(Bun.hash.crc32(`${n} ${said}`))) % 4294967296;
  }
}
await Promise.all(Array.from({ length: 8 }, client));
for (const kind of kinds) console.log(kind, firsts[kind].slice(0, 400));
console.log("requests", many, "sum", sum);
await server.stop(true);
process.exit(0);
