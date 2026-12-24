import fs from "node:fs";
import { appendFile, mkdir, open, readdir, rename, rm, stat, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { pipeline } from "node:stream/promises";

await mkdir("a/b/c", { recursive: true });
console.log(await Bun.write("a/one.txt", "line 1\nline 2\n"), await Bun.write("a/bytes.bin", new Uint8Array(100_000).fill(7)));
await writeFile("a/b/ığüşöç 🍩.ts", "// name\n");
await appendFile("a/one.txt", "line 3\n");
const file = Bun.file("a/one.txt");
console.log(file.size, file.type, await file.exists(), await Bun.file("a/_none").exists());
console.log((await file.text()).split("\n").length, await file.slice(5, 6).text(), (await Bun.file("a/bytes.bin").bytes()).length);
await writeFile("a/data.json", JSON.stringify({ deep: { list: [1, null, "ğ"] } }));
console.log(await Bun.file("a/data.json").json());
await symlink("../one.txt", "a/b/link");
console.log(fs.readlinkSync("a/b/link"), fs.readFileSync("a/b/link", "utf8").length, fs.lstatSync("a/b/link").isSymbolicLink());
fs.chmodSync("a/one.txt", 0o640);
const info = await stat("a/one.txt");
console.log((info.mode & 0o777).toString(8), info.isFile(), info.size, Date.now() - info.mtimeMs < 60_000);
console.log((await readdir("a", { recursive: true })).sort());
console.log((await Array.fromAsync(new Bun.Glob("**/*.{txt,ts}").scan("a"))).sort(), new Bun.Glob("a/[bc]?.ts").match("a/bx.ts"));
console.log(fs.globSync("a/*.json"));
await pipeline(fs.createReadStream("a/bytes.bin", { start: 10, highWaterMark: 1000 }), fs.createWriteStream("a/copy.bin"));
console.log((await stat("a/copy.bin")).size);
const handle = await open("a/one.txt", "r+");
await handle.write("LINE", 0);
const { bytesRead, buffer } = await handle.read(Buffer.alloc(6), 0, 6, 0);
await handle.close();
console.log(bytesRead, buffer.toString());
const writer = Bun.file("a/written.txt").writer();
for (let i = 0; i < 1000; i++) writer.write(`${i}\n`);
await writer.end();
console.log(fs.readFileSync("a/written.txt", "utf8").length);
await rename("a/written.txt", "a/b/moved.txt");
fs.cpSync("a/b", "d", { recursive: true });
console.log(fs.existsSync("a/written.txt"), fs.readdirSync("d").length);
for (const wrong of [() => fs.readFileSync("a/_none"), () => fs.mkdirSync("a"), () => fs.rmdirSync("a"), () => fs.readdirSync("a/one.txt")]) {
  try {
    wrong();
  } catch (error) {
    const { code, syscall } = error as NodeJS.ErrnoException;
    console.log(code, syscall);
  }
}
const seen = new Promise<string>((done) => {
  const watcher = fs.watch("d", (_, name) => {
    if (name !== "new.txt") return;
    watcher.close();
    done(name);
  });
});
const writing = setInterval(() => fs.writeFileSync("d/new.txt", String(Math.random())), 100);
console.log("watched", await seen);
clearInterval(writing);
const changed = new Promise<boolean>((done) => fs.watchFile("d/new.txt", { interval: 20 }, (now, before) => done(now.size !== before.size)));
setTimeout(() => fs.writeFileSync("d/new.txt", "x".repeat(500)), 200);
console.log("watched by asking", await changed);
fs.unwatchFile("d/new.txt");
await rm("a", { recursive: true });
console.log(fs.existsSync("a"), path.relative("/x/y", "/x/z/w"), path.win32.join("a", "..", "b", "c"));
