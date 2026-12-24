import { X509Certificate } from "node:crypto";
import tls from "node:tls";
import { certificate } from "./certificate";

const { cert, key } = certificate();
const parsed = new X509Certificate(cert);
console.log(parsed.subject, parsed.subjectAltName, parsed.verify(parsed.publicKey), parsed.ca);

using server = Bun.serve({
  port: 0,
  tls: { cert, key },
  fetch(request, self) {
    if (self.upgrade(request)) return;
    return new Response(`over ${new URL(request.url).protocol}`);
  },
  websocket: { message: (socket, message) => void socket.send(`${message} back`) },
});
const url = `https://localhost:${server.port}/`;
console.log(await (await fetch(url, { tls: { ca: cert } })).text());
console.log(await fetch(url).then(() => "trusted a stranger", (error) => error.code));
const socket = new WebSocket(url.replace("https", "wss"), { tls: { ca: cert } } as any);
socket.onopen = () => socket.send("there and");
console.log(await new Promise((done) => (socket.onmessage = ({ data }) => done(data))));
socket.close();

const plain = tls.createServer({ cert, key }, (peer) => peer.end("hello from node:tls"));
await new Promise<void>((done) => plain.listen(0, "127.0.0.1", done));
const { port } = plain.address() as import("node:net").AddressInfo;
const client = tls.connect({ port, host: "127.0.0.1", servername: "localhost", ca: cert });
let text = "";
let protocol: string | null = null;
client.on("secureConnect", () => (protocol = client.getProtocol()));
for await (const part of client) text += part;
console.log(text, client.authorized, protocol);
plain.close();
