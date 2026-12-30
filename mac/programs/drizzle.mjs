import { Database } from "bun:sqlite";
import { drizzle } from "drizzle-orm/bun-sqlite";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { and, desc, eq, gt, like, relations, sql } from "drizzle-orm";

/** A server that asks a database in memory through drizzle, and a client in the same process. Prints a sum of all answers, and on the other stream requests in a second. */
const users = sqliteTable("users", { id: integer("id").primaryKey(), name: text("name").notNull(), age: integer("age") });
const posts = sqliteTable("posts", { id: integer("id").primaryKey(), user: integer("user_id").notNull(), title: text("title").notNull(), likes: integer("likes").notNull() });
const usersRelations = relations(users, ({ many }) => ({ posts: many(posts) }));
const postsRelations = relations(posts, ({ one }) => ({ author: one(users, { fields: [posts.user], references: [users.id] }) }));
const file = new Database(":memory:");
file.run("create table users (id integer primary key, name text not null, age integer)");
file.run("create table posts (id integer primary key, user_id integer not null, title text not null, likes integer not null)");
const db = drizzle(file, { schema: { users, posts, usersRelations, postsRelations } });
for (let i = 1; i <= 50; i++) db.insert(users).values({ id: i, name: `user ${i}`, age: i % 9 ? 20 + i : null }).run();
for (let i = 1; i <= 500; i++) db.insert(posts).values({ id: i, user: 1 + (i * 7) % 50, title: `post ${i}`, likes: (i * 31) % 97 }).run();
const answer = n => {
  switch (n % 4) {
    case 0: return db.select().from(users).where(eq(users.id, 1 + n % 50)).all();
    case 1: return db.select({ name: users.name, title: posts.title, likes: posts.likes }).from(posts).innerJoin(users, eq(posts.user, users.id)).where(and(gt(posts.likes, n % 90), like(users.name, "user 1%"))).orderBy(desc(posts.likes), posts.id).limit(10).all();
    case 2: return db.query.users.findMany({ where: gt(users.age, 30 + n % 30), with: { posts: { limit: 3, orderBy: posts.id } }, limit: 5 }).sync();
    default: return db.select({ user: posts.user, total: sql`sum(${posts.likes})` }).from(posts).groupBy(posts.user).having(sql`sum(${posts.likes}) > ${n % 400}`).orderBy(posts.user).all();
  }
};
using server = Bun.serve({ port: 0, fetch: request => Response.json(answer(Number(new URL(request.url).pathname.slice(1)))) });
const count = Number(process.argv[2] ?? 4000), width = 16;
let sum = 0, next = 0, begun = 0;
const lane = async () => {
  while (next < count) {
    const n = next++;
    if (n === count >> 2) begun = performance.now();
    const text = await (await fetch(server.url + n)).text();
    sum = (sum + Number(Bun.hash(`${n} ${text}`) % 1000003n)) % 1000003;
  }
};
await Promise.all(Array.from({ length: width }, lane));
console.error(`${Math.round((count * 0.75 * 1000) / (performance.now() - begun))} requests a second after a quarter`);
console.log(sum);
process.exit(0);
