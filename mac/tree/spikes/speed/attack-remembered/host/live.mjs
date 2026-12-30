export let kind = "mark"; export let Type = class { static mark = 1; };
export const set = (k, t) => { kind = k; Type = t; };
export const own = { is(a) { let w = a; while (w) { if (kind in w) return w[kind]; w = Object.getPrototypeOf(w); } return a instanceof Type; } };
