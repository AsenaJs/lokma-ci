import { readdirSync, readFileSync } from "node:fs";
import { SourceMap } from "node:module";

for (const folder of ["browser", "own"]) {
  const files = readdirSync(`out/${folder}`).sort();
  console.log(folder, files.map((file) => file.replace(/-[a-z0-9]{8}\./, "-HASH.")).join(" "));
  const code = readFileSync(`out/${folder}/main.js`, "utf8");
  console.log("dead code is gone:", !code.includes("MUST NOT"), "minified:", !code.includes("longLocalName"), "map is named:", code.includes("sourceMappingURL=main.js.map"));
  const map = JSON.parse(readFileSync(`out/${folder}/main.js.map`, "utf8"));
  console.log(map.version, map.sources.map((source: string) => source.split("/").pop()).join(" "), map.sourcesContent.length === map.sources.length);
  const at = code.lastIndexOf("hello ");
  const line = code.slice(0, at).split("\n").length - 1;
  const column = at - (code.lastIndexOf("\n", at) + 1);
  const entry = new SourceMap(map).findEntry(line, column) as any;
  console.log("the greeting comes from", entry.originalSource.split("/").pop(), "line", entry.originalLine + 1);
}
const css = readdirSync("out/browser").find((file) => file.endsWith(".css"))!;
console.log(readFileSync(`out/browser/${css}`, "utf8").replace(/\/\*.*\*\//s, "").trim());
const built = await Bun.build({ entrypoints: ["src/greet.ts"], target: "browser", format: "cjs", minify: true });
console.log(built.success, built.outputs.length, built.outputs[0].kind, built.outputs[0].type);
const failed = await Bun.build({ entrypoints: ["src/_nowhere.ts"], throw: false });
console.log(failed.success, failed.logs.length);
