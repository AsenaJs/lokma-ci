const big = new Uint8Array(3_000_000).map((_, i) => (i * 31) & 255);
const digest = (bytes: ArrayBuffer | Uint8Array) => Bun.SHA256.hash(bytes, "hex").slice(0, 16);

const server = Bun.serve<{ room: string }>({
  port: 0,
  hostname: "127.0.0.1",
  routes: {
    "/user/:id": (request) => Response.json({ id: request.params.id, query: new URL(request.url).searchParams.get("q") }),
    "/only": { POST: async (request) => new Response((await request.formData()).get("field") as string, { status: 201 }) },
    "/static": new Response("static", { headers: { "x-static": "yes" } }),
  },
  async fetch(request, self) {
    const { pathname } = new URL(request.url);
    if (pathname === "/socket") return self.upgrade(request, { data: { room: "r" } }) ? undefined : new Response("no", { status: 400 });
    if (pathname === "/echo") return new Response(request.body, { headers: { "content-type": request.headers.get("content-type")! } });
    if (pathname === "/stream")
      return new Response(
        new ReadableStream({
          async start(controller) {
            for (const part of ["one ", "two ", "three"]) {
              controller.enqueue(new TextEncoder().encode(part));
              await Bun.sleep(2);
            }
            controller.close();
          },
        }),
      );
    if (pathname === "/generator")
      return new Response(async function* () {
        yield "a";
        yield "b";
      } as any);
    if (pathname === "/slow") {
      await Bun.sleep(1000);
      return new Response("too late");
    }
    if (pathname === "/moves") return Response.redirect("/static", 302);
    if (pathname === "/throws") throw new Error("on purpose");
    if (pathname === "/gzip") return new Response(Bun.gzipSync(Buffer.from("packed ".repeat(100))), { headers: { "content-encoding": "gzip" } });
    if (pathname === "/file") return new Response(Bun.file(import.meta.path).slice(0, 9));
    return new Response("not found", { status: 404 });
  },
  error: (error) => new Response(`error: ${error.message}`, { status: 500 }),
  websocket: {
    open(socket) {
      socket.subscribe(socket.data.room);
      socket.send("welcome");
    },
    message(socket, message) {
      if (message === "all") server.publish("r", "to all");
      else socket.send(typeof message === "string" ? message.toUpperCase() : message.map((n) => n + 1));
    },
    close: (_, code, reason) => console.log("server saw the end", code, reason),
  },
});

const at = (path: string) => new URL(path, server.url).href;
const show = async (what: string, response: Response) => console.log(what, response.status, await response.text());
await show("route", await fetch(at("/user/7?q=a%20b")));
const form = new FormData();
form.set("field", "from a form");
await show("form", await fetch(at("/only"), { method: "POST", body: form }));
const fixed = await fetch(at("/static"));
console.log("header", fixed.headers.get("x-static"), fixed.headers.get("content-length"));
await show("stream", await fetch(at("/stream")));
await show("generator", await fetch(at("/generator")));
await show("redirect", await fetch(at("/moves")));
await show("throws", await fetch(at("/throws")));
await show("missing", await fetch(at("/nothing")));
await show("file", await fetch(at("/file")));
console.log("gzip", (await (await fetch(at("/gzip"))).text()).length);
const echoed = await fetch(at("/echo"), { method: "PUT", body: big, headers: { "content-type": "a/b" } });
console.log("large", echoed.headers.get("content-type"), digest(await echoed.arrayBuffer()) === digest(big));
const parts: string[] = [];
for await (const part of (await fetch(at("/stream"))).body!) parts.push(new TextDecoder().decode(part));
console.log("read in parts", parts.join(""));
const many = await Promise.all(Array.from({ length: 200 }, async (_, i) => (await (await fetch(at(`/user/${i}`))).json()).id));
console.log("many", many.length, many.every((id, i) => id === String(i)));
await fetch(at("/slow"), { signal: AbortSignal.timeout(50) }).catch((error) => console.log("stopped", error.name));

const socket = new WebSocket(at("/socket").replace("http", "ws"));
socket.binaryType = "arraybuffer";
const got: string[] = [];
const closed = new Promise<CloseEvent>((done) => (socket.onclose = done));
await new Promise<void>((done) => {
  socket.onopen = () => {
    socket.send("text ğ");
    socket.send(new Uint8Array([1, 2, 3]));
    socket.send("x".repeat(100_000));
    socket.send("all");
  };
  socket.onmessage = ({ data }) => {
    got.push(typeof data === "string" ? (data.length > 50 ? `${data[0]} ${data.length}` : data) : `bytes ${new Uint8Array(data)}`);
    if (got.length === 5) done();
  };
});
console.log("socket", got.join(", "));
socket.close(4001, "enough");
const { code, reason, wasClean } = await closed;
console.log("closed", code, reason, wasClean);
await server.stop(true);
await fetch(at("/static")).catch((error) => console.log("after the end", error.code));

const http = await import("node:http");
const node = http.createServer((request, response) => {
  response.setHeader("x-method", request.method!);
  request.pipe(response);
});
await new Promise<void>((done) => node.listen(0, "127.0.0.1", done));
const { port } = node.address() as import("node:net").AddressInfo;
const answer = await new Promise<string>((done, failed) => {
  const request = http.request({ port, host: "127.0.0.1", method: "POST" }, (response) => {
    let text = `${response.statusCode} ${response.headers["x-method"]} `;
    response.setEncoding("utf8").on("data", (part) => (text += part)).on("end", () => done(text));
  });
  request.on("error", failed);
  request.end("node:http");
});
console.log(answer);
node.close();
