import { readFileSync, writeFileSync } from "node:fs";
const shapes = readFileSync(new URL("shapes.txt", import.meta.url), "utf8").trim().split("\n").map(l => { const i = l.indexOf(": "); return `  ${JSON.stringify(l.slice(0, i))}: ${l.slice(i + 2)},`; }).join("\n");
for (const d of ["b", "c"]) {
  writeFileSync(new URL(d + "/shapes.mjs", import.meta.url), `export const shapes = {\n${shapes}\n};\nexport const tail = (f, ...a) => f(...a), keep = (f, ...a) => { const r = f(...a); return r; };\n`);
  writeFileSync(new URL(d + "/shapes.cjs", import.meta.url), `exports.shapes = {\n${shapes}\n};\nexports.tail = (f, ...a) => f(...a); exports.keep = (f, ...a) => { const r = f(...a); return r; };\n`);
}
