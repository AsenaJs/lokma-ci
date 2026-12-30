export const call = (f, ...a) => f(...a);
export const run = code => (0, eval)(code);
export const direct = code => eval(code);
export const compile = code => new Function(code);
