const server = Bun.serve({
  port: 0,
  fetch: (request, server) => (server.upgrade(request) ? undefined : new Response("no")),
  websocket: { perMessageDeflate: true, message: (socket, message) => void socket.send(String(message).repeat(500), true) },
});
const socket = new WebSocket(server.url.href.replace("http", "ws"));
socket.onopen = () => socket.send("ab");
const event = await new Promise<MessageEvent>(done => (socket.onmessage = done));
console.log(event.data.length, event.data.slice(0, 6), socket.extensions);
socket.close();
await server.stop(true);
