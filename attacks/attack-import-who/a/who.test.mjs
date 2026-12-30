import { test, mock, expect, jest } from "bun:test"; import { basename, dirname } from "node:path";
const here = basename(import.meta.dir), code = 'import("./beside.mjs")', kept = (globalThis.keptFunctions ??= []);
const say = async (n, f) => { let r; try { r = (await f()).default; } catch (e) { r = "! " + e.name + " " + (e.code ?? ""); } console.log("WHO " + here + " " + n + ": " + r); };
test("ways", async () => {
  await say("eval", () => (0, eval)(code)); await say("Function", () => Function("return " + code)());
  for (const f of kept) await say("kept from the file before", f);
  kept.push(Function("return " + code), (0, eval)("() => " + code));
  mock.module("./beside.mjs", () => ({ default: "mocked by " + here }));
  await say("mocked, written", () => import("./beside.mjs")); await say("mocked, eval", () => (0, eval)(code)); await say("mocked, Function", () => Function("return " + code)());
  await say("mock made in an eval", async () => { (0, eval)("m => m.module('./only.mjs', () => ({ default: 'only' }))")(mock); return Function('return import("./only.mjs")')(); });
  mock.restore(); await say("restored, eval", () => (0, eval)(code)); expect(1).toBe(1);
});
