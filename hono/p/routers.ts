import { Hono } from "hono";
import { Hono as Tiny } from "hono/tiny";
import { Hono as Quick } from "hono/quick";
import { SmartRouter } from "hono/router/smart-router";
import { RegExpRouter } from "hono/router/reg-exp-router";
import { TrieRouter } from "hono/router/trie-router";
import { LinearRouter } from "hono/router/linear-router";
import { PatternRouter } from "hono/router/pattern-router";
import { getRouterName, inspectRoutes } from "hono/dev";
import { matchedRoutes, routePath, basePath, baseRoutePath } from "hono/route";
import { run, say, show } from "./show";
const makers: Record<string, () => any> = {
  plain: () => new Hono(),
  tiny: () => new Tiny(),
  quick: () => new Quick(),
  strictOff: () => new Hono({ strict: false }),
  smart: () => new Hono({ router: new SmartRouter({ routers: [new RegExpRouter(), new TrieRouter()] }) }),
  regexp: () => new Hono({ router: new RegExpRouter() }),
  trie: () => new Hono({ router: new TrieRouter() }),
  linear: () => new Hono({ router: new LinearRouter() }),
  pattern: () => new Hono({ router: new PatternRouter() }),
};
function fill(app: any) {
  const parts: [string, (c: any) => any][] = [
    ["/", c => c.text("root")],
    ["/users/:id", c => c.json(c.req.param())],
    ["/users/:id/posts/:post", c => c.json({ all: c.req.param(), path: routePath(c, -1) })],
    ["/files/*", c => c.text("files " + c.req.path)],
    ["/num/:n{[0-9]+}", c => c.text("number " + c.req.param("n"))],
    ["/date/:date{[0-9]+-[0-9]+}/x", c => c.text(c.req.param("date"))],
    ["/opt/:lang?", c => c.json({ lang: c.req.param("lang") ?? null })],
    ["/deep/:path{.+\\.png}", c => c.text("png " + c.req.param("path"))],
    ["/q", c => c.json({ one: c.req.query("a"), all: c.req.query(), many: c.req.queries("a"), queries: c.req.queries() })],
  ];
  app.use("/users/*", async (c: any, next: any) => { await next(); c.header("x-users", "yes"); });
  for (const [path, handler] of parts) app.get(path, handler);
  app.post("/users/:id", async (c: any) => c.json({ id: c.req.param("id"), body: await c.req.json() }, 201));
  app.on(["PUT", "DELETE"], ["/a", "/b"], (c: any) => c.text(c.req.method + " " + c.req.path));
  app.on("PURGE", "/cache", (c: any) => c.text("purged"));
  app.all("/any", (c: any) => c.text("any " + c.req.method));
  const sub = new Hono().basePath("/v1").get("/x/:y", (c: any) => c.json({ y: c.req.param("y"), base: basePath(c), route: baseRoutePath(c), matched: matchedRoutes(c).map((r: any) => [r.method, r.path]) }));
  app.route("/api", sub);
  app.notFound((c: any) => c.text("none: " + c.req.path, 404));
  return app;
}
const paths = ["/", "/users/42", "/users/42/posts/7", "/users/%E3%81%82%20b", "/users/%zz", "/files/a/b/c.txt", "/files/", "/files", "/num/12", "/num/ab", "/date/2026-12/x", "/opt", "/opt/tr", "/deep/a/b/c.png", "/deep/a.jpg", "/q?a=1&a=2&b=%20x+y&c", "/q?a=%E0%A4%A", "/api/v1/x/ğü", "/api/v1/x/1", "/none", "/users/", "/any", "//", "/users//1", "/a", "/USERS/1"];
await run("routers", async () => {
  for (const [name, make] of Object.entries(makers)) {
    let app: any;
    try { app = fill(make()); await app.request("/"); } catch (e: any) { say(name, `${e.name}: ${e.message}`); }
    for (const p of paths) await show(`${name} GET ${p}`, (async () => app.request(p))());
    await show(`${name} HEAD /`, (async () => app.request("/", { method: "HEAD" }))());
    await show(`${name} POST`, (async () => app.request("/users/9", { method: "POST", body: '{"a":[1,2,{"b":null}]}', headers: { "content-type": "application/json" } }))());
    await show(`${name} POST bad`, (async () => app.request("/users/9", { method: "POST", body: "{a" }))());
    for (const m of ["PUT", "DELETE", "PATCH"]) await show(`${name} ${m} /b`, (async () => app.request("/b", { method: m }))());
    await show(`${name} PURGE`, (async () => app.request("/cache", { method: "PURGE" }))());
    await show(`${name} OPTIONS any`, (async () => app.request("/any", { method: "OPTIONS" }))());
    try { say(`${name} name`, getRouterName(app)); say(`${name} routes`, inspectRoutes(app)); } catch (e: any) { say(name, `${e.name}: ${e.message}`); }
  }
});
