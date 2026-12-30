import * as strict from "../b/shapes.mjs";
import loose from "../b/shapes.cjs";
import * as other from "../c/shapes.mjs";
import otherLoose from "../c/shapes.cjs";
const A = (async () => {}).constructor, G = (function* () {}).constructor, AG = (async function* () {}).constructor, code = 'import("./beside.mjs")';
const makers = { eval: [eval, code], Function: [Function, "return " + code], async: [A, "return " + code], generator: [G, "yield " + code], "async generator": [AG, "yield " + code] };
const callers = { itself: (f, ...a) => { const r = f(...a); return r; }, "tail of c": other.tail, "kept by c": other.keep, "sloppy c": otherLoose.tail };
const settle = async v => { for (let i = 0; i < 6; i++) { v = await v; if (typeof v === "function") v = v(); else if (v && typeof v.next === "function") v = v.next(); else if (v && typeof v === "object" && "done" in v) v = v.value; else if (v && typeof v === "object" && "r" in v) v = v.r; else break; } return v?.default ?? typeof v; };
let lines = 0;
const wanted = process.argv[2] === "all" ? undefined : process.argv[2];
for (const [module, m] of [["strict", strict], ["sloppy", loose]]) for (const shape in m.shapes) { if (wanted && shape !== wanted) continue; const told = [];
  for (const [k, [make, text]] of Object.entries(makers)) for (const c in callers) { let r; try { r = await settle(callers[c](m.shapes[shape], make, text)); } catch (e) { r = "! " + e?.name + " " + String(e?.message).slice(0, 60); } told.push(r.replace("beside ", "")); lines++; }
  console.log(`${module} ${shape}: ${told.join(" ")}`); }
console.log(`shapes done: ${lines} ways`);
