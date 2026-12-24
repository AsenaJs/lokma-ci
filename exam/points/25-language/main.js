class Counter {
  static #made = 0;
  #n = 0;
  static { this.start = 10; }
  constructor() { Counter.#made++; }
  get n() { return this.#n; }
  add(by = 1) { this.#n += by; return this; }
  static get made() { return Counter.#made; }
  has(other) { return #n in other; }
  [Symbol.dispose]() { log.push("disposed"); }
}
const log = [];
{
  using counter = new Counter();
  log.push(counter.add().add(4).n, Counter.made, Counter.start, counter.has({}));
}
console.log(...log);
function* numbers() { try { let n = 0; while (true) n += (yield n) ?? 1; } finally { console.log("ended"); } }
console.log(numbers().filter((n) => n % 2).map((n) => n * n).take(4).toArray());
async function* slow() { for (let i = 0; i < 3; i++) { await null; yield i; } }
const collected = [];
for await (const n of slow()) collected.push(n);
console.log(collected, await Promise.allSettled([1, Promise.reject(new Error("x"))]).then((all) => all.map((one) => one.status)));
const { a: { b: [, second = "default"] = [] } = {}, ...rest } = { a: { b: [1] }, c: 3, d: 4 };
console.log(second, rest, null ?? "none", ((x) => x?.y?.z)({}), 2n ** 100n, -7n / 2n, 0.1 + 0.2, (25).toString(2), (1e21).toString(), (1.005).toFixed(2));
console.log([3, 1, 2].toSorted(), [1, 2, 3].with(1, 9), Object.groupBy([1, 2, 3], (n) => (n % 2 ? "odd" : "even")), new Set([1, 2]).union(new Set([3])).size, [1, [2, [3]]].flat(Infinity));
console.log("2025-06-01".replace(/(?<y>\d+)-(?<m>\d+)/, "$<m>/$<y>"), "aXbX".replaceAll("X", (_, at) => at), "x".padStart(3, "ab"), [..."añ🍩"].length, /(?<=\$)\d+/.exec("a $42")[0], "a\ud800".isWellFormed());
const proxied = new Proxy({}, { get: (_, key) => `got ${String(key)}`, has: () => true });
console.log(proxied.any, "x" in proxied, Reflect.ownKeys({ b: 1, 2: 1, a: 1, 1: 1, [Symbol("s")]: 1 }).map(String));
label: for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { if (j === 1) continue label; if (i === 2) break label; console.log(i, j); }
console.log(structuredClone({ when: new Date(0), map: new Map([[1, { deep: /a/g }]]) }), JSON.stringify({ a: undefined, b: [undefined, () => {}], c: NaN, d: "\u2028" }), JSON.parse('{"__proto__":1}').__proto__);
const hot = (n) => { let sum = 0; const list = new Float64Array(64); for (let i = 0; i < n; i++) { list[i & 63] += i * 0.5; sum = (sum + (i ^ (i >>> 3))) | 0; if (i % 1000 === 0) sum += `${i}`.length; } return [sum, list.reduce((a, b) => a + b)]; };
console.log(...hot(300_000), hot(10));
const shapes = [{ x: 1 }, { x: 2, y: 1 }, { y: 1, x: 3 }, { x: "4" }, { get x() { return 5; } }];
let mixed = "";
for (let i = 0; i < 5000; i++) mixed = (mixed + shapes[i % 5].x).slice(-20);
console.log(mixed, eval("var inner = 5; inner * 2"), new Function("a", "b", "return a + b")(1, 2));
const depth = (n) => (n ? 1 + depth(n - 1) : 0);
try { (function endless() { endless(); })(); } catch (error) { console.log(error.name, depth(5000)); }
let freed = 0;
const registry = new FinalizationRegistry(() => freed++);
(() => { for (let i = 0; i < 1000; i++) registry.register({ i }, i); })();
for (let i = 0; i < 20 && !freed; i++) { Bun.gc(true); await Bun.sleep(5); }
console.log("freed", freed > 0);
const order = [];
setTimeout(() => order.push("timeout")); setImmediate(() => order.push("immediate")); process.nextTick(() => order.push("tick")); queueMicrotask(() => order.push("microtask")); order.push("now");
await Bun.sleep(20);
console.log(order.slice(0, 3).join(), order.length);
const { AsyncLocalStorage } = await import("node:async_hooks");
const storage = new AsyncLocalStorage();
console.log(await Promise.all([1, 2].map((n) => storage.run(n, async () => { await Bun.sleep(3 - n); return storage.getStore(); }))), storage.getStore());
console.log(new URL("../b?x=ş#h", "https://user@example.com:8080/a/c").href, btoa("ÿ"), new TextDecoder("utf-16le").decode(new Uint8Array([65, 0])), Buffer.from("ğ").toString("hex"));
