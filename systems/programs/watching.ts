import { mkdtempSync, rmSync, unwatchFile, watch, watchFile, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
const folder = mkdtempSync(tmpdir() + "/watching-");
const file = folder + "/a";
const inFolder = new Promise(done => {
  const watcher = watch(folder, { recursive: true }, (_, name) => (watcher.close(), done(name)));
});
await Bun.sleep(300);
writeFileSync(file, "1");
console.log("folder:", await inFolder);
const inFile = new Promise<string>(done => watchFile(file, { interval: 50 }, now => done("size " + now.size)));
await Bun.sleep(300);
writeFileSync(file, "123");
console.log("file:", await inFile);
unwatchFile(file);
rmSync(folder, { recursive: true });
