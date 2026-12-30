/** Drizzle's own `is` on its own tables, columns, queries and classes, while the classes change, beside the same text with `arguments` in it. */
const at = process.argv[2], { is, entityKind } = await import(at + "/entity.js"), core = await import(at + "/pg-core/index.js"), all = await import(at + "/index.js");
const own = is.toString().replace(/^function is\(([^)]*)\) \{/, "function is($1) { arguments;"), plain = new Function("entityKind", `return ${own}`)(entityKind);
const { pgTable, text, integer, serial, PgDialect, alias, QueryBuilder } = core, { sql, eq, and, relations, desc } = all;
const users = pgTable("users", { id: serial("id"), name: text("name"), age: integer("age") }), posts = pgTable("posts", { id: serial("id"), by: integer("by") }), qb = new QueryBuilder(), other = alias(users, "u");
const values = [users, posts, other, users.id, users.name, posts.by, other.id, sql`a`, sql`${users.id} = 1`, eq(users.id, 1), and(eq(users.id, 1), eq(users.age, 2)), desc(users.id), qb.select().from(users), qb.select().from(users).where(eq(users.id, 1)).as("x"), sql.raw("a"), sql.identifier("a"), sql.placeholder("a"), sql.param(1), new PgDialect(), null, undefined, 1, "a", {}, [], () => 1, Object.create(null), new Date(0)];
const types = [...new Set([...Object.values(core), ...Object.values(all)])].filter(t => typeof t === "function" && /^class/.test(Function.prototype.toString.call(t))).slice(0, 90); types.push(class None {}, Array);
let wrong = 0, asked = 0, yes = 0, hash = 0; const said = (f, a, b) => { try { return f(a, b); } catch (e) { return e.message.slice(0, 20); } };
const ask = (a, b) => is(a, b), round = () => { for (const v of values) for (const t of types) { const y = said(plain, v, t); for (let i = 0; i < 3; i++) { asked++; if (said(ask, v, t) !== y && wrong++ < 10) console.log("WRONG", String(t?.name), y); } yes += y === true; hash = (Math.imul(hash, 31) + String(y).length) | 0; } };
const query = () => new PgDialect().sqlToQuery(qb.select({ id: users.id, n: users.name, x: sql`1` }).from(users).leftJoin(posts, eq(posts.by, users.id)).where(and(eq(users.id, 1), eq(users.name, "a"))).orderBy(desc(users.id)).limit(5).getSQL()).sql;
round(); round(); const first = query(); for (let i = 0; i < 300; i++) if (query() !== first) wrong++;
let seed = 7; const random = n => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 11) % n; };
const back = []; for (let step = 0; step < 24; step++) {
  const t = types[random(types.length)], u = types[random(types.length)], d = Object.getOwnPropertyDescriptor(t, entityKind), c = Object.getOwnPropertyDescriptor(t.prototype, "constructor"), p = Object.getPrototypeOf(t), q = Object.getPrototypeOf(t.prototype);
  try { [() => { Object.defineProperty(t, entityKind, { value: u[entityKind], configurable: true, writable: true }); }, () => { delete t[entityKind]; }, () => { t.prototype.constructor = u; }, () => { Object.setPrototypeOf(t, u); }, () => { Object.setPrototypeOf(t.prototype, u.prototype); }, () => { Object.defineProperty(t, Symbol.hasInstance, { value: () => step % 2 === 0, configurable: true }); }][step % 6](); } catch {}
  round(); delete t[Symbol.hasInstance]; if (d) Object.defineProperty(t, entityKind, d); if (c) Object.defineProperty(t.prototype, "constructor", c); try { Object.setPrototypeOf(t, p); Object.setPrototypeOf(t.prototype, q); } catch {} if (step % 6 === 5) round();
}
for (let i = 0; i < 100; i++) if (query() !== first) wrong++;
console.log(types.length, "classes", asked, "questions", yes, "yes", hash, first.length, wrong ? `WRONG ${wrong}` : "every answer is still true");
