import beside from "./beside.mjs";
const told = async f => { try { return (await f()).default; } catch (e) { return "! " + e.name + " " + (e.code ?? ""); } };
console.log("written " + beside + "; eval " + await told(() => eval('import("./beside.mjs")')) + "; new Function " + await told(() => new Function('return import("./beside.mjs")')()) + "; import() written " + await told(() => import("./beside.mjs")));
