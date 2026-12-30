import { Database } from "bun:sqlite";
import { count, desc, eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sqlite";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
const table = sqliteTable("t", { id: integer("id").primaryKey(), name: text("name").notNull(), at: integer("at", { mode: "timestamp" }) });
const db = drizzle(new Database(":memory:"));
db.run(sql`create table t (id integer primary key, name text not null, at integer)`);
db.insert(table).values([{ name: "a", at: new Date(0) }, { name: "b" }]).run();
db.update(table).set({ name: "c" }).where(eq(table.name, "b")).run();
console.log(db.select().from(table).orderBy(desc(table.id)).all(), db.select({ rows: count() }).from(table).get());
try {
  db.transaction(inside => {
    inside.delete(table).run();
    throw new Error("no");
  });
} catch (error: any) {
  console.log(error.message, db.select().from(table).all().length);
}
