/**
 * Open files that nobody closes, held in rings: are they closed at all, and when? The errors about them are counted, not thrown.
 *   open-files.mjs <ring|plain> <files> <collect|wait> <seconds>
 */
import fs from "node:fs";
const [form, count, way, seconds] = process.argv.slice(2), open = () => fs.statSync("/proc/self/fd").size, errors = {};
process.on("uncaughtException", e => { errors[e.code ?? e.message] = (errors[e.code ?? e.message] ?? 0) + 1; });
const first = open();
const one = async () => { const a = { held: await fs.promises.open("/dev/null") }; if (form === "ring") { const b = { a }; a.b = b; } };
for (let i = 0; i < Number(count); i++) await one();
const made = open() - first, line = [`${form}, ${way}: ${made} open after ${count}`];
for (let k = 0; k < Number(seconds) * 2; k++) { if (way === "collect") Bun.gc(true); await Bun.sleep(500); if (k % 2) line.push(`${(k + 1) / 2} s ${open() - first}`); }
console.log(line.join(", "), "errors", JSON.stringify(errors), "the last line");
