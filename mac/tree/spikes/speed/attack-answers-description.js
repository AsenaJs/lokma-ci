const print = globalThis.console ? console.log : globalThis.print;
const m = (a, b) => new Function(...a.split(","), b), out = [];
const get = m("o,k", "return o[k]"), has = m("o,k", "return k in o"), put = m("o,k,v", "o[k] = v"), own = m("o,k", "return Object.prototype.hasOwnProperty.call(o, k)");
const text = ("<kind" + (globalThis.process?.argv?.length > 99)).slice(1, 5), k = Symbol(text), shapes = [0, 1, 2, 3, 4, 5].map(n => { const o = {}; for (let i = 0; i < n; i++) o["s" + i] = i; o[k] = "symbol"; return o; });
for (let i = 0; i < 3000; i++) for (const o of shapes) { get(o, k); has(o, k); own(o, k); put(o, k, "symbol"); }
for (const [name, t] of [["description", k.description], ["the text it was made of", text], ["the same letters", ["ki", "nd"].join("")]]) {
  out.push(`${name}: read ${shapes.map(o => get(o, t))}, in ${shapes.map(o => +has(o, t))}, own ${shapes.map(o => +own(o, t))}`);
}
for (const o of shapes) { put(o, k.description, "text"); }
out.push(`after a write under the text: symbol ${shapes.map(o => o[k])}, text ${shapes.map(o => o.kind)}, names ${shapes.map(o => Reflect.ownKeys(o).length)}`);
const other = Symbol(["ki", "nd2"].join("")), d = other.description, more = [0, 1, 2, 3, 4, 5].map(n => { const o = {}; for (let i = 0; i < n; i++) o["s" + i] = i; o[d] = "text"; return o; });
for (let i = 0; i < 3000; i++) for (const o of more) { get(o, d); has(o, d); own(o, d); }
out.push(`the other way round: read ${more.map(o => get(o, other))}, in ${more.map(o => +has(o, other))}, own ${more.map(o => +own(o, other))}`);
print(out.join("\n"));
