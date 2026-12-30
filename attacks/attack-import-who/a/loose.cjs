exports.make = code => { const f = Function(code); return f; }; exports.run = code => { const r = (0, eval)(code); return r; }; exports.direct = code => { const r = eval(code); return r; };
exports.requireInEval = () => eval('require("./note.txt.cjs")'); exports.typeofRequire = () => Function("return typeof require")();
