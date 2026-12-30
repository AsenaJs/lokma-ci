import { borders } from "../b/borders.mjs"; import looseC from "../c/loose.cjs"; import { keep, tail } from "../c/shapes.mjs";
let lines = 0; for (const k in borders) { const told = []; for (const call of [(f, x) => { const r = f(x); return r; }, keep, tail]) { let r; try { r = (await call(borders[k], 'return import("./beside.mjs")')()).default; } catch (e) { r = "! " + e.name + " " + e.message; } told.push(String(r).replace("beside ", "")); lines++; } console.log(k + ": " + told.join(" ")); }
console.log(`borders done: ${lines} ways`); process.exit(0);
