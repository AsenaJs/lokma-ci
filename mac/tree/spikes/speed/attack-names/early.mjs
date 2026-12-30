import * as late from "./late.mjs";
const told = f => { try { return JSON.stringify(f()); } catch (e) { return e.name; } };
/** Asked while `late.mjs` has not run: its names are there, their values are not. */
export const look = { keys: told(() => Object.keys(late)), values: told(() => Object.values(late)), entries: told(() => Object.entries(late)), assign: told(() => Object.assign({}, late)), spread: told(() => ({ ...late })), rest: told(() => { const { alpha, ...r } = late; return r; }), own: told(() => Object.getOwnPropertyNames(late)) };
export let changed = 1; export const change = () => { changed = 2; };
