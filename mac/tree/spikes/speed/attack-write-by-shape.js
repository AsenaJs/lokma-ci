const print = globalThis.console ? console.log : globalThis.print;
const arrayIterator = Object.getPrototypeOf([][Symbol.iterator]());
const iterator = Object.getPrototypeOf(arrayIterator);
const original = arrayIterator.next;
arrayIterator[Symbol.toStringTag];

function twin() {
  const o = Object.create(iterator);
  Object.defineProperty(o, "next", { value: original, writable: true, configurable: true, enumerable: false });
  Object.defineProperty(o, Symbol.toStringTag, { value: "Array Iterator", writable: false, configurable: true, enumerable: false });
  return o;
}
let calls = 0;
const counting = function () { calls++; return original.call(this); };
function byName(o, f) { o.next = f; }
function byKey(o, k, f) { o[k] = f; }
function elsewhere(o, f) { o.next = f; }
function loop() { let sum = 0; for (const x of [1, 2, 3]) sum += x; return sum; }
function spread() { return [...[1, 2]].length; }

const ways = {
  "a place that has seen the twin": () => { for (let i = 0; i < 3000; i++) byName(twin(), original); byName(arrayIterator, counting); },
  "another place": () => { for (let i = 0; i < 3000; i++) byName(twin(), original); elsewhere(arrayIterator, counting); },
  "a name in brackets": () => { for (let i = 0; i < 3000; i++) byKey(twin(), "next", original); byKey(arrayIterator, "next", counting); },
  "Object.assign": () => { for (let i = 0; i < 3000; i++) Object.assign(twin(), { next: original }); Object.assign(arrayIterator, { next: counting }); },
  "Reflect.set": () => { Reflect.set(arrayIterator, "next", counting); },
};
const only = Object.keys(ways)[Number((globalThis.process?.argv ?? [])[2] ?? 0)];
for (let i = 0; i < 300; i++) loop(), spread();
ways[only]();
calls = 0;
const sum = loop(), afterLoop = calls, length = spread();
print(`${only}: sum ${sum}, length ${length}, next was called ${afterLoop} times in the loop and ${calls - afterLoop} in the spread`);
