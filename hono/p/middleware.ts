import { Hono } from "hono";
import { cors } from "hono/cors";
import { csrf } from "hono/csrf";
import { jwt, sign, verify, decode } from "hono/jwt";
import { jwk } from "hono/jwk";
import { bearerAuth } from "hono/bearer-auth";
import { basicAuth } from "hono/basic-auth";
import { etag } from "hono/etag";
import { cache } from "hono/cache";
import { compress } from "hono/compress";
import { logger } from "hono/logger";
import { timing, setMetric, startTime, endTime, wrapTime } from "hono/timing";
import { secureHeaders, NONCE } from "hono/secure-headers";
import { bodyLimit } from "hono/body-limit";
import { some, every, except } from "hono/combine";
import { ipRestriction } from "hono/ip-restriction";
import { languageDetector } from "hono/language";
import { methodOverride } from "hono/method-override";
import { methodNotAllowed } from "hono/method-not-allowed";
import { prettyJSON } from "hono/pretty-json";
import { poweredBy } from "hono/powered-by";
import { requestId } from "hono/request-id";
import { timeout } from "hono/timeout";
import { trimTrailingSlash, appendTrailingSlash } from "hono/trailing-slash";
import { contextStorage, getContext, tryGetContext } from "hono/context-storage";
import { HTTPException } from "hono/http-exception";
import { gunzipSync, inflateSync } from "node:zlib";
import { run, say, show } from "./show";
const ok = (c: any) => c.text("ok");
const get = (app: any, path: string, headers: any = {}, method = "GET", body?: any) => app.request(path, { method, headers, body });
const secret = "a secret";
await run("middleware", async () => {
  const a = new Hono();
  a.use("/any/*", cors());
  a.use("/one/*", cors({ origin: "http://a.example", allowHeaders: ["X-Custom", "Upgrade"], allowMethods: ["POST", "GET"], exposeHeaders: ["Content-Length", "X-K"], maxAge: 600, credentials: true }));
  a.use("/list/*", cors({ origin: ["http://a.example", "http://b.example"] }));
  a.use("/fn/*", cors({ origin: async (o: string) => (o.endsWith(".example") ? o : null), allowMethods: (o: string) => (o === "http://b.example" ? ["PATCH"] : ["GET"]) }));
  a.all("*", ok);
  for (const p of ["any", "one", "list", "fn"]) for (const o of ["http://a.example", "http://b.example", "http://evil.test"]) {
    await show(`cors ${p} ${o}`, get(a, `/${p}/x`, { origin: o }));
    await show(`cors ${p} ${o} preflight`, get(a, `/${p}/x`, { origin: o, "access-control-request-method": "PUT", "access-control-request-headers": "x-a, x-b" }, "OPTIONS"));
  }
  const cs = new Hono().use("/d/*", csrf()).use("/s/*", csrf({ origin: ["https://ok.example"], secFetchSite: "same-site" })).all("*", ok);
  for (const h of [{}, { origin: "http://localhost" }, { origin: "https://ok.example" }, { "sec-fetch-site": "same-origin" }, { "sec-fetch-site": "same-site" }, { "content-type": "application/json" }] as any[]) for (const p of ["/d/x", "/s/x"])
    await show(`csrf ${p} ${JSON.stringify(h)}`, get(cs, p, { "content-type": "application/x-www-form-urlencoded", ...h }, "POST", "a=1"));
  await show("csrf get", get(cs, "/d/x"));
  const pay = { sub: "1", role: "ü", iat: 1700000000, exp: 4000000000 };
  for (const alg of ["HS256", "HS384", "HS512"] as const) {
    const t = await sign(pay, secret, alg);
    say(`jwt ${alg}`, t); say(`jwt ${alg} decode`, decode(t)); say(`jwt ${alg} verify`, await verify(t, secret, alg));
  }
  for (const [name, algorithm, alg] of [["RS", { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, "RS256"], ["PS", { name: "RSA-PSS", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, "PS256"], ["ES", { name: "ECDSA", namedCurve: "P-256" }, "ES256"], ["ES384", { name: "ECDSA", namedCurve: "P-384" }, "ES384"], ["Ed", { name: "Ed25519" }, "EdDSA"]] as any[]) {
    if (Number(process.env.TIMES ?? 1) > 1 && name !== "ES") continue;
    const pair: any = await crypto.subtle.generateKey(algorithm, true, ["sign", "verify"]);
    const priv = await crypto.subtle.exportKey("jwk", pair.privateKey), pub: any = await crypto.subtle.exportKey("jwk", pair.publicKey);
    pub.kid = "k1"; pub.alg = alg; delete pub.key_ops;
    const pem = "-----BEGIN PRIVATE KEY-----\n" + Buffer.from(await crypto.subtle.exportKey("pkcs8", pair.privateKey)).toString("base64").replace(/.{64}/g, "$&\n") + "\n-----END PRIVATE KEY-----";
    const t = await sign(pay, { ...priv, kid: "k1", alg } as any, alg).catch((e: any) => { say(`${name} sign`, `${e.name} ${e.message}`); return ""; });
    say(`${name} verify`, await verify(t, pub, alg).catch((e: any) => `${e.name}: ${e.message}`.replace(/lower than "\d+"/, "lower than NOW")));
    const t2 = await sign(pay, pem, alg).catch((e: any) => `${e.name} ${e.message}`);
    say(`${name} pem`, await verify(t2, pub, alg).catch((e: any) => `${e.name}: ${e.message}`.replace(/lower than "\d+"/, "lower than NOW")));
    const k = new Hono().use("/k/*", jwk({ keys: [pub], alg: [alg] } as any)).use("/f/*", jwk({ keys: async () => [pub], alg: [alg], allow_anon: true } as any)).get("*", (c: any) => c.json(c.get("jwtPayload") ?? null));
    await show(`jwk ${name}`, get(k, "/k/x", { authorization: "Bearer " + t }));
    await show(`jwk ${name} anon`, get(k, "/f/x"));
    await show(`jwk ${name} none`, get(k, "/k/x"));
    await show(`jwk ${name} bad`, get(k, "/k/x", { authorization: "Bearer " + t.slice(0, -4) + "AAAA" }));
  }
  const good = await sign(pay, secret, "HS256"), old = await sign({ exp: 1 }, secret, "HS256"), early = await sign({ nbf: 5000000000 }, secret, "HS256"), future = await sign({ iat: 5000000000 }, secret, "HS256");
  const j = new Hono().use("/h/*", jwt({ secret, alg: "HS256" })).use("/c/*", jwt({ secret, alg: "HS256", cookie: "tok" })).use("/iss/*", jwt({ secret, alg: "HS256", verification: { iss: "me" } } as any)).get("*", (c: any) => c.json(c.get("jwtPayload")));
  for (const [n, t] of Object.entries({ good, old, early, future, broken: "a.b.c", empty: "", other: await sign(pay, "x", "HS256") })) await show(`jwt ${n}`, get(j, "/h/x", { authorization: `Bearer ${t}` }));
  await show("jwt none", get(j, "/h/x")); await show("jwt cookie", get(j, "/c/x", { cookie: `tok=${good}` })); await show("jwt iss", get(j, "/iss/x", { authorization: `Bearer ${good}` }));
  for (const [n, t] of Object.entries({ old, early, future, broken: "a.b", alg: good })) say(`verify ${n}`, await verify(t, secret, n === "alg" ? "HS512" : "HS256").then(String, (e: any) => `${e.name}: ${e.message}`.replace(/lower than "\d+"/, "lower than NOW")));
  const au = new Hono().use("/b/*", bearerAuth({ token: ["t1", "t2"], realm: 'my "realm"' })).use("/v/*", bearerAuth({ verifyToken: async (t: string) => t === "dyn" })).use("/basic/*", basicAuth({ username: "ü", password: "p:w" }, { username: "b", password: "c" })).use("/bv/*", basicAuth({ verifyUser: (u: string, p: string) => u === p, realm: "R" })).get("*", ok);
  for (const [p, h] of [["/b/x", "Bearer t2"], ["/b/x", "Bearer t3"], ["/b/x", "Basic t1"], ["/b/x", "Bearer  "], ["/b/x", ""], ["/v/x", "Bearer dyn"], ["/basic/x", "Basic " + Buffer.from("ü:p:w").toString("base64")], ["/basic/x", "Basic " + btoa("b:c")], ["/basic/x", "Basic " + btoa("b:d")], ["/basic/x", "Basic !!"], ["/bv/x", "Basic " + btoa("q:q")], ["/bv/x", ""]]) await show(`auth ${p} ${h}`, get(au, p, h ? { authorization: h } : {}));
  const e = new Hono().use("/s/*", etag()).use("/w/*", etag({ weak: true })).get("/s/x", c => c.text("çay")).get("/w/x", c => c.text("çay")).get("/s/big", c => c.body("x".repeat(600000))).get("/s/empty", c => c.body(null)).get("/s/own", c => { c.header("etag", '"own"'); c.header("cache-control", "max-age=1"); c.header("x-lost", "1"); return c.text("o"); });
  for (const p of ["/s/x", "/w/x", "/s/empty", "/s/own"]) { await show(`etag ${p}`, get(e, p)); const tag = (await get(e, p)).headers.get("etag"); await show(`etag ${p} again`, get(e, p, { "if-none-match": `"zz", ${tag}` })); }
  say("etag big", (await get(e, "/s/big")).headers.get("etag"));
  say("caches", typeof (globalThis as any).caches);
  const keep = console.log; console.log = (x: any) => say("log", x);
  const ca = new Hono().use("*", cache({ cacheName: "c", cacheControl: "max-age=3600", vary: "Accept" })).get("*", ok); await show("cache", get(ca, "/")); console.log = keep;
  const store = new Map<string, Response>();
  (globalThis as any).caches = { open: async () => ({ match: async (k: any) => store.get(typeof k === "string" ? k : k.url)?.clone(), put: async (k: any, r: Response) => void store.set(typeof k === "string" ? k : k.url, r) }) };
  let n = 0; const cb = new Hono().use("*", cache({ cacheName: "c", cacheControl: "max-age=3600", wait: true })).get("*", c => c.text("n" + n++)); await show("cache 1", get(cb, "/")); await show("cache 2", get(cb, "/")); await show("cache 3", get(cb, "/b")); delete (globalThis as any).caches;
  const long = "lokma ".repeat(1000);
  const co = new Hono().use("*", compress()).get("/t", c => c.text(long)).get("/small", c => c.text("s", 200, { "content-length": "1" })).get("/png", c => c.body(long, 200, { "content-type": "image/png" })).get("/json", c => c.json({ long })).get("/no", c => { c.header("cache-control", "no-transform"); return c.text(long); }).get("/tag", c => { c.header("etag", '"a"'); return c.text(long); });
  for (const [p, h] of [["/t", "gzip"], ["/t", "deflate"], ["/t", "br;q=1, gzip;q=0.5, deflate;q=0.8"], ["/t", ""], ["/t", "*"], ["/small", "gzip"], ["/png", "gzip"], ["/json", "gzip"], ["/no", "gzip"], ["/tag", "gzip"]]) {
    const r = await get(co, p, { "accept-encoding": h }), b = Buffer.from(await r.arrayBuffer()), enc = r.headers.get("content-encoding");
    say(`compress ${p} ${h}`, [r.status, [...r.headers], (enc === "gzip" ? gunzipSync(b) : enc === "deflate" ? inflateSync(b) : b).toString().length]);
  }
  const logs: string[] = []; const lo = new Hono().use(logger((s: string) => logs.push(s.replace(/\d+ms/, "Nms")))).get("/x", ok).get("/e", () => { throw new HTTPException(503); }); for (const p of ["/x?q=1", "/none", "/e"]) await get(lo, p); say("logger", logs);
  const ti = new Hono().use(timing({ crossOrigin: true })).get("/", async c => { setMetric(c, "region", "eu \"x\""); setMetric(c, "m", 23.456, "Desc", 2); startTime(c, "db"); endTime(c, "db"); await wrapTime(c, "w", 5 as any); return c.text("t"); });
  const tr = await get(ti, "/"); say("timing", [...tr.headers].map(([k, v]) => k + "=" + v.replace(/dur=(?!23\.46)[\d.]+/g, "dur=N")));
  const se = new Hono().use("/d/*", secureHeaders()).use("/f/*", secureHeaders({ contentSecurityPolicy: { defaultSrc: ["'self'"], scriptSrc: ["'self'", "https://x.example"], upgradeInsecureRequests: [] }, permissionsPolicy: { camera: [], geolocation: ["self", "https://x.example"], fullscreen: "*" as any }, strictTransportSecurity: "max-age=1", xFrameOptions: false, crossOriginEmbedderPolicy: true, reportingEndpoints: [{ name: "e", url: "https://r.example" }] } as any)).use("/n/*", secureHeaders({ contentSecurityPolicy: { scriptSrc: [NONCE] } })).get("*", (c: any) => c.text(typeof c.get("secureHeadersNonce")));
  await show("secure d", get(se, "/d/x")); await show("secure f", get(se, "/f/x")); say("secure n", (await get(se, "/n/x")).headers.get("content-security-policy")!.replace(/nonce-[^']+/, m => "nonce " + m.length));
  const bl = new Hono().use("/a/*", bodyLimit({ maxSize: 5 })).use("/o/*", bodyLimit({ maxSize: 5, onError: (c: any) => c.text("own", 413) })).post("*", async c => c.text("got " + await c.req.text()));
  for (const p of ["/a/x", "/o/x"]) for (const b of ["12345", "123456", "ğğğ"]) { await show(`limit ${p} ${b}`, get(bl, p, {}, "POST", b)); await show(`limit ${p} ${b} stream`, bl.request(p, { method: "POST", duplex: "half", body: new Blob([b.slice(0, 2), b.slice(2)]).stream() } as any)); await show(`limit ${p} ${b} length`, get(bl, p, { "content-length": String(Buffer.byteLength(b)) }, "POST", b)); }
  const cm = new Hono().use("/some/*", some(bearerAuth({ token: "t" }), basicAuth({ username: "b", password: "c" }))).use("/every/*", every(bearerAuth({ token: "t" }), async (c, next) => { c.header("x-e", "1"); await next(); })).use("/ex/*", except(["/ex/open/*", (c: any) => c.req.query("k") === "1"], bearerAuth({ token: "t" }))).get("*", ok);
  for (const p of ["/some/x", "/every/x", "/ex/x", "/ex/open/x", "/ex/x?k=1"]) for (const h of ["", "Bearer t", "Basic " + btoa("b:c")]) await show(`combine ${p} ${h}`, get(cm, p, h ? { authorization: h } : {}));
  for (const [name, rule] of Object.entries({ allow: { allowList: ["127.0.0.1", "10.0.0.0/8", "::1", "2001:db8::/32"] }, deny: { denyList: ["192.168.0.0/16", "fe80::/10", (r: any) => r.addr.endsWith(".9")] } } as any)) for (const ip of ["127.0.0.1", "10.200.3.4", "11.0.0.1", "192.168.5.5", "1.2.3.9", "::1", "2001:db8:1::5", "2001:db9::1", "fe80::1", "::ffff:10.1.1.1", "bad"]) await show(`ip ${name} ${ip}`, get(new Hono().use("*", ipRestriction((() => ip) as any, rule as any)).get("*", ok), "/"));
  const la = new Hono().use("*", languageDetector({ supportedLanguages: ["en", "tr", "ja", "zh-Hant"], fallbackLanguage: "en", order: ["path", "querystring", "cookie", "header"], lookupFromPathIndex: 0 } as any)).get("*", (c: any) => c.text(c.get("language")));
  for (const [p, h] of [["/tr/x", {}], ["/x?lang=JA", {}], ["/x", { cookie: "language=tr" }], ["/x", { "accept-language": "fr;q=0.9, zh-Hant-TW;q=0.8, tr;q=0.5" }], ["/x", {}]] as any[]) await show(`language ${p} ${JSON.stringify(h)}`, get(la, p, h));
  for (const [name, o] of Object.entries({ form: {}, header: { header: "x-m" }, query: { query: "_m" } })) {
    const mo: any = new Hono(); mo.use("*", methodOverride({ app: mo, ...o } as any)); mo.on(["POST", "DELETE", "PUT", "GET"], "/p", async (c: any) => c.json([c.req.method, c.req.url, c.req.method === "GET" ? null : await c.req.parseBody()]));
    for (const m of ["DELETE", "PUT", "GET"]) await show(`override ${name} ${m}`, get(mo, `/p?_m=${m}&z=1`, { "x-m": m }, "POST", new URLSearchParams({ _method: m, a: "ü" })));
    const f = new FormData(); f.set("_method", "PUT"); f.set("t", "ı"); await show(`override ${name} multipart`, get(mo, "/p", {}, "POST", f));
  }
  const ma: any = new Hono(); ma.use(methodNotAllowed({ app: ma })); ma.get("/x", ok); ma.post("/x", ok); await show("405", get(ma, "/x", {}, "PUT")); await show("405 404", get(ma, "/y", {}, "PUT"));
  const pj = new Hono().use("*", prettyJSON({ space: 4 })).use("*", poweredBy({ serverName: "S" })).get("*", c => c.json({ a: [1, { b: "é" }], e: {}, f: [] })); await show("pretty", get(pj, "/?pretty")); await show("not pretty", get(pj, "/"));
  const ri = new Hono().use("*", requestId()).get("*", (c: any) => c.text(String(c.get("requestId").length) + /^[0-9a-f-]{36}$/.test(c.get("requestId")))); say("request id", await (await get(ri, "/")).text()); await show("request id own", get(ri, "/", { "x-request-id": "abc-1" })); say("request id bad", await (await get(ri, "/", { "x-request-id": "a b!" })).text());
  const to = new Hono().use("/a", timeout(10)).use("/b", timeout(10, (c: any) => new HTTPException(408, { message: "own " + c.req.path }))).use("/c", timeout(2000)).get("/a", async c => { await Bun.sleep(40); return c.text("late"); }).get("/b", async c => { await Bun.sleep(40); return c.text("late"); }).get("/c", ok); for (const p of ["/a", "/b", "/c"]) await show(`timeout ${p}`, get(to, p));
  for (const [name, m] of Object.entries({ trim: trimTrailingSlash(), trimAlways: trimTrailingSlash({ alwaysRedirect: true } as any), append: appendTrailingSlash(), appendAlways: appendTrailingSlash({ alwaysRedirect: true } as any) })) { const t = new Hono({ strict: true }).use(m).get("/a", ok).get("/b/", ok).get("/w/*", ok); for (const p of ["/a", "/a/", "/b", "/b/?q=ü", "/b?q=1&r=%20", "/w/z/"]) await show(`slash ${name} ${p}`, get(t, p)); }
  const st = new Hono<any>().use(contextStorage()).use(async (c, next) => { c.set("m", c.req.query("i")); await next(); }).get("/", async c => { await Bun.sleep(1); const inner = async () => { await null; return (getContext() as any).var.m; }; return c.text((await inner()) + (await new Promise(r => setTimeout(() => r((tryGetContext() as any)?.var.m), 1)))); });
  say("storage", await Promise.all([1, 2, 3, 4].map(async i => (await get(st, "/?i=" + i)).text()))); say("storage outside", String(tryGetContext())); try { getContext(); } catch (x: any) { say("storage throw", x.message); }
});
