globalThis.ballast = process.env.SMALL ? 0 : Array.from({ length: 60000 }, (_, i) => ({ i, t: "t" + i }));
class Column { constructor(table, name, type) { this.table = table; this.name = name; this.type = type; } }
class Param { constructor(value, column) { this.value = value; this.column = column; } }
class Sql { constructor(chunks) { this.chunks = chunks; } toQuery(config) { return build(this.chunks, config); } }
const is = (value, type) => value !== null && typeof value === "object" && value instanceof type;
const escapeName = name => `"${name}"`;
const sql = (strings, ...values) => { const chunks = []; for (let i = 0; i < strings.length; i++) { chunks.push(strings[i]); if (i < values.length) chunks.push(values[i]); } return new Sql(chunks); };
function build(chunks, config) {
  const parts = chunks.map(chunk => {
    if (typeof chunk === "string") return { sql: chunk, params: [] };
    if (Array.isArray(chunk)) return build(chunk, config);
    if (is(chunk, Sql)) return chunk.toQuery({ ...config, inner: true });
    if (is(chunk, Column)) return { sql: config.single ? escapeName(chunk.name) : escapeName(chunk.table) + "." + escapeName(chunk.name), params: [] };
    if (is(chunk, Param)) return { sql: "?", params: [chunk.column.type === "int" ? Number(chunk.value) : chunk.value] };
    return { sql: "?", params: [chunk] };
  });
  const result = { sql: "", params: [] };
  for (const part of parts) { result.sql += part.sql; result.params.push(...part.params); }
  return result;
}
const table = (name, columns) => Object.fromEntries(Object.entries(columns).map(([key, type]) => [key, new Column(name, key, type)]));
const users = table("users", { id: "int", name: "text", email: "text", age: "int" }), posts = table("posts", { id: "int", userId: "int", title: "text", body: "text", at: "int" });
const eq = (column, value) => sql`${column} = ${is(value, Column) ? value : new Param(value, column)}`;
const and = (...conditions) => sql`(${conditions.filter(c => c !== undefined).flatMap((c, i) => (i ? [" and ", c] : [c]))})`;
const fields = selection => Object.entries(selection).flatMap(([, column], i) => (i ? [", ", column] : [column]));
const queries = [
  id => sql`select ${fields(users)} from ${users.id} where ${eq(users.id, id)}`,
  id => sql`select ${fields(posts)} from ${posts.id} where ${and(eq(posts.userId, id), eq(posts.title, "a"))} limit ${10}`,
  id => sql`select ${fields({ n: users.name, t: posts.title })} from ${users.id} join ${posts.id} on ${eq(posts.userId, users.id)} where ${eq(users.id, id)}`,
  id => sql`update ${users.id} set ${users.name} = ${"x"} where ${eq(users.id, id)}`,
];
const same = n => { let length = 0; for (let i = 0; i < n; i++) { const q = queries[i % 4](i % 100).toQuery({ single: false }); length += q.sql.length + q.params.length; } return length; };
const never = n => { let sum = 0; const mix = (o, k) => { let t = 0; for (const key in o) t += o[key].length + k; return { t, k: "k" + k }; }; for (let i = 0; i < n; i++) { const o = {}; o["a" + (i % 977)] = "v" + i; o.b = "w" + (i % 7); sum += mix(o, i).t; } return sum; };
const time = (work, n) => { const from = performance.now(); const said = work(n); return [performance.now() - from, said]; };
same(30000); never(60000);
const [a, x] = time(same, 60000), [b, y] = time(never, 200000);
console.log(JSON.stringify({ same: +(a / 60).toFixed(3), never: +(b / 200).toFixed(3), said: x + "/" + y }));
