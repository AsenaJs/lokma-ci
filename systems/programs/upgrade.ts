import { createServer } from "node:http";
import { connect } from "node:net";
const server = createServer((request, response) => void response.end(String(request.socket.bytesRead > 0)));
server.on("upgrade", (_, socket) => {
  socket.write("HTTP/1.1 101 Switching Protocols\r\nConnection: Upgrade\r\nUpgrade: x\r\n\r\n");
  socket.on("data", data => socket.end("back " + data));
});
await new Promise<void>(done => server.listen(0, "127.0.0.1", done));
const { port } = server.address() as any;
console.log(await (await fetch(`http://127.0.0.1:${port}/`)).text());
let said = "";
const client = connect(port, "127.0.0.1", () => client.write("GET / HTTP/1.1\r\nHost: x\r\nConnection: Upgrade\r\nUpgrade: x\r\n\r\n"));
client.on("data", data => {
  said += data;
  if (said.endsWith("\r\n\r\n")) client.write("hello");
});
await new Promise(done => client.on("close", done));
console.log(said.split("\r\n")[0], said.split("\r\n").at(-1));
server.close();
