import vm from "node:vm";
import { call, compile, direct, run } from "../b/caller.mjs";
import common from "./common.cjs";
const code = 'import("./beside.mjs")', later = f => new Promise((yes, no) => setTimeout(() => { try { yes(f()); } catch (e) { no(e); } }, 1));
const Async = (async () => {}).constructor, Generator = (function* () {}).constructor;
const ways = {
    "written": () => import("./beside.mjs"),
    "eval": () => eval(code), "indirect eval": () => (0, eval)(code), "new Function": () => new Function("return " + code)(), "Function": () => Function("return " + code)(),
    "async function": () => new Async("return " + code)(), "async function that awaits": () => new Async("await 1; return " + code)(), "generator": () => new Generator("yield " + code)().next().value,
    "Reflect.construct": () => Reflect.construct(Function, ["return " + code])(), "Function.apply": () => Function.apply(null, ["return " + code])(), "eval.call": () => eval.call(null, code),
    "bound eval": () => eval.bind(null, code)(), "map(eval)": () => [code].map(eval)[0], "Reflect.apply": () => Reflect.apply(eval, null, [code]),
    "made here, called in b": () => call(new Function("return " + code)), "made in b, called here": () => compile("return " + code)(), "eval of b": () => run(code), "direct eval of b": () => direct(code),
    "eval itself called in b": () => call(eval, code), "Function itself called in b": () => call(Function, "return " + code)(),
    "eval in eval": () => eval("eval(" + JSON.stringify(code) + ")"), "indirect in eval": () => eval("(0, eval)(" + JSON.stringify(code) + ")"), "eval in new Function": () => new Function("return eval(" + JSON.stringify(code) + ")")(),
    "new Function in new Function, called in b": () => call(new Function("return new Function(" + JSON.stringify("return " + code) + ")")()), "arrow of an eval": () => call(eval("() => " + code)), "class of an eval": () => call(() => new (eval("(class { at = " + code + " })"))().at),
    "in a timer": () => later(() => (0, eval)(code)), "made here, called by a timer": () => { const f = new Function("return " + code); return later(f); }, "after an await": async () => { await 1; return (0, eval)(code); },
    "eval as a timer": () => new Promise(yes => { globalThis.told = yes; setTimeout(eval, 1, code + ".then(told, told)"); }), "eval as a reaction": () => Promise.resolve(code).then(eval), "Function as a reaction": () => Promise.resolve("return " + code).then(Function).then(f => f()),
    "in a parameter": () => ((x = eval(code)) => x)(), "in a getter": () => ({ get x() { return eval(code); } }).x, "in a sort": () => { let r; [1, 2].sort(() => (r ??= (0, eval)(code), 0)); return r; },
    "runInThisContext": () => vm.runInThisContext(code), "runInThisContext, default loader": () => vm.runInThisContext(code, { importModuleDynamically: vm.constants?.USE_MAIN_CONTEXT_DEFAULT_LOADER }),
    "runInThisContext, a file of b, default loader": () => vm.runInThisContext(code, { filename: new URL("../b/some.js", import.meta.url).pathname, importModuleDynamically: vm.constants?.USE_MAIN_CONTEXT_DEFAULT_LOADER }),
    "eval in runInThisContext, default loader": () => vm.runInThisContext("eval(" + JSON.stringify(code) + ")", { filename: new URL("../b/some.js", import.meta.url).pathname, importModuleDynamically: vm.constants?.USE_MAIN_CONTEXT_DEFAULT_LOADER }),
    "new Function in runInThisContext, default loader": () => vm.runInThisContext("new Function(" + JSON.stringify("return " + code) + ")()", { filename: new URL("../b/some.js", import.meta.url).pathname, importModuleDynamically: vm.constants?.USE_MAIN_CONTEXT_DEFAULT_LOADER }),
    "eval in runInThisContext, a callback": () => vm.runInThisContext("eval(" + JSON.stringify(code) + ")", { importModuleDynamically: s => ({ default: "the callback got " + s }) }),
    "compileFunction": () => vm.compileFunction("return " + code)(), "compileFunction, default loader": () => vm.compileFunction("return " + code, [], { importModuleDynamically: vm.constants?.USE_MAIN_CONTEXT_DEFAULT_LOADER })(),
    "eval in a new context": () => vm.runInNewContext("eval(" + JSON.stringify(code) + ")"), "eval of a new context": () => vm.runInNewContext("eval")(code), "Function of a new context": () => vm.runInNewContext("Function")("return " + code)(),
    ...common.ways,
    "import.meta in eval": () => eval("import.meta"), "import.meta in new Function": () => new Function("return import.meta")(), "nothing there, eval": () => eval('import("./_nowhere.mjs")'), "nothing there, new Function": () => new Function('return import("_nowhere")')(),
    "an absolute file": () => eval("import(" + JSON.stringify(new URL("../b/beside.mjs", import.meta.url).pathname) + ")"), "a built-in module": async () => ({ default: typeof (await eval('import("node:fs")')).readFileSync }), "eval with a sourceURL": () => eval(code + "\n//# sourceURL=/_nowhere/x.js"), "new Function with a sourceURL": () => new Function("return " + code + "\n//# sourceURL=/_nowhere/x.js")(), "a class of new Function with a field": () => new (new Function("return class { at = " + code + " }")())().at,
    "a default parameter of new Function": () => new Function("x = " + code, "return x")(), "in a module without a file": async () => ({ default: await (await import("data:text/javascript," + encodeURIComponent("export default await eval('import(\"./beside.mjs\")').then(() => 'found', () => 'not found')"))).default }),
    "a tail call of a tail call": () => call(run, code), "apply in b": () => call(Reflect.apply, eval, null, [code]), "eval in a proxy": () => new Proxy(eval, {})(code), "eval of a sloppy function": () => new Function("e", "c", "return e(c)")(eval, code), "a sloppy function of CommonJS": () => common.run(code),
    "with a query": () => eval('import("./beside.mjs?x=1")'),
    "the stack of an eval": () => { try { eval("null.x"); } catch (e) { return { default: e.stack.split("\n").slice(1, 3).map(l => l.trim()).join(" / ") }; } }, "the stack of a new Function": () => { try { new Function("null.x")(); } catch (e) { return { default: e.stack.split("\n").slice(1, 3).map(l => l.trim()).join(" / ") }; } },
};
const here = new URL("..", import.meta.url).pathname, clean = s => String(s).replaceAll(here, "HERE/").replaceAll(process.cwd(), "CWD").replace(/:\d+:\d+/g, ":L:C");
const only = process.argv[2];
for (const name in ways) {
    if (only && !name.includes(only)) continue;
    let told; try { const r = await ways[name](); told = r instanceof Error || r?.name === "ResolveMessage" ? "! " + r.name + ": " + clean(r.message) : r && typeof r === "object" && "default" in r ? clean(r.default) : typeof r; } catch (e) { told = "! " + e?.name + ": " + clean(e?.message) + (e?.code ? " " + e.code : ""); }
    console.log(name + ": " + told);
}
