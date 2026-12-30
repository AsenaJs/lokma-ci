exports.ways = {
    "CommonJS, written": () => import("./beside.mjs"),
    "CommonJS, eval": () => eval('import("./beside.mjs")'),
    "CommonJS, indirect eval": () => (0, eval)('import("./beside.mjs")'),
    "CommonJS, new Function": () => new Function('return import("./beside.mjs")')(),
};
exports.run = code => (0, eval)(code);
