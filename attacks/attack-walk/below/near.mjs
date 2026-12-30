export const url = import.meta.url.split("/").slice(-2).join("/"), load = name => import(name), made = new Function("n", "return import(n)"), byEval = n => (0, eval)(`import(${JSON.stringify(n)})`), direct = n => eval(`import(${JSON.stringify(n)})`);
export const near = "near";
