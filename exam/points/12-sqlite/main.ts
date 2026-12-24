import { Database, constants } from "bun:sqlite";
import { existsSync } from "node:fs";

const db = new Database("exam.sqlite", { create: true, strict: true });
console.log(db.query("PRAGMA journal_mode = WAL").get());
db.run("CREATE TABLE people (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE, age REAL, photo BLOB, big INTEGER)");
const insert = db.prepare("INSERT INTO people (name, age, photo, big) VALUES ($name, $age, $photo, $big)");
const all = db.transaction((people: any[]) => people.map((person) => insert.run(person).lastInsertRowid));
console.log(all([
  { name: "Ada", age: 36.5, photo: new Uint8Array([1, 2, 255]), big: 1 },
  { name: "Işık", age: null, photo: null, big: 9007199254740993n },
]));
try {
  all([{ name: "Grace", age: 1, photo: null, big: 0 }, { name: "Ada", age: 1, photo: null, big: 0 }]);
} catch (error) {
  console.log((error as any).name, (error as any).code, (error as Error).message);
}
db.close();

const again = new Database("exam.sqlite", { safeIntegers: true });
console.log(again.query("SELECT * FROM people ORDER BY id").all());
class Person {
  name!: string;
  get loud() {
    return this.name.toUpperCase();
  }
}
console.log(again.query("SELECT name FROM people WHERE name LIKE ?").as(Person).get("A%")!.loud);
console.log(again.query("SELECT count(*) FROM people").values());
console.log([...again.query("SELECT value FROM json_each('[5, 6]') UNION SELECT json_extract('{\"a\":[7]}', '$.a[0]')").iterate()]);
again.run("CREATE VIRTUAL TABLE words USING fts5(text)");
again.run("INSERT INTO words VALUES ('small programs'), ('large programs')");
console.log(again.query("SELECT text FROM words WHERE words MATCH 'small'").all());
again.close();
console.log(existsSync("exam.sqlite"), typeof constants.SQLITE_OPEN_READONLY);
const only = new Database("exam.sqlite", { readonly: true });
try {
  only.run("DELETE FROM people");
} catch (error) {
  console.log((error as Error).message);
}
const copy = Database.deserialize(only.serialize());
console.log(copy.query("SELECT count(*) AS n FROM people").get());

const { DatabaseSync } = await import("node:sqlite");
const node = new DatabaseSync(":memory:");
node.exec("CREATE TABLE t (a); INSERT INTO t VALUES (1), ('two')");
console.log(node.prepare("SELECT a FROM t").all().map((row: any) => row.a));
