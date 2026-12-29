const bytes = Buffer.from("AGFzbQEAAAABRgtgAX8Bf2ACf38Bf2ABfAF8YAF+AX5gBH9+fXwBfmAMf3x/fH98f3x/fH98AXxgAX8BfmABfwF8YAABf2ABfwBgAn5/AX4CIwMEaG9zdANhZGQAAQRob3N0BGhhbGYAAgRob3N0A2JpZwADAxMSAAQFAAYHAAgACQoAAQAAAAAABAUBcAEEBAUDAQAEBggBfwFBgIAECwdzEAZtZW1vcnkCAANmaWIAAwNtaXgABARtYW55AAUEYmFjawAGBmJpZ2dlcgAHAnBpAAgFdHVybnMACQJhdAAKA2ZudgALBHNvcnQADAZyYW5kb20ADQRwZWVrAA4GZGl2aWRlAA8EZGVlcAAQBGdyb3cAEQkJAQBBAQsDEhMUCt4IEiYAAkAgAEECTg0AIAAPCyAAQX9qEIOAgIAAIABBfmoQg4CAgABqCyIAIAFCA34gAKx8IAIgApL8BHwgA0QAAAAAAADgP6L8Bn0LbwAgC0QAAAAAAAAoQKIgCUQAAAAAAAAkQKIgB0QAAAAAAAAgQKIgBUQAAAAAAAAYQKIgA0QAAAAAAAAQQKIgASABoCAAt6AgAkEDbLegoCAEQQVst6CgIAZBB2y3oKAgCEEJbLegoCAKQQtst6CgC3IDAX8BfAN/AkACQCAAQQFODQBBACEBDAELRAAAAAAAAAAAIQJBACEDQQAhBANAIAQgAyIDEICAgIAAIAIiAhCBgICAAPwCcyIEIQEgAkQAAAAAAADwP6AhAiADQQFqIgUhAyAEIQQgACAFRw0ACwsgAQtKAQZ+AkAgAEEBTg0AQgEPCyAArSEBQgAhAkIBIQMDQCACIgRCAXwiBSECIAQgAxCCgICAACIGfCEDIAEgBVINAAsgBiAFfEJ/fAt+BAF8An8BfAF/AkACQCAAQQFODQBEAAAAAAAAAAAhAQwBC0EBIQJBACEDRAAAAAAAAAAAIQQDQCAERAAAAAAAABDARAAAAAAAABBAIAMiA0EBcRsgAiICuKOgIgQhASACQQJqIQIgA0EBaiIFIQMgBCEEIAAgBUcNAAsLIAELdwEFfwJAAkAgAEEBTg0AQQchAQwBC0GAgISAACECIAAhAEEAIQNBByEEA0AgBCACIgIgAyIDQQNuQXRsaigCABGAgICAAICAgIAAQaONBm8iBCEBIAJBBGohAiAAQX9qIgUhACADQQFqIQMgBCEEIAUNAAsLIAELCABBkICEgAALWwEEfwJAAkAgAEEBTg0AQcW78oh4IQEMAQtBACECQcW78oh4IQMDQCADIAIiAkGQgISAAGotAABzQZODgAhsIgMhASACQQFqIgQhAiADIQMgACAERw0ACwsgAQu1AQEHfwJAIABBAkgNAEGQgISAACEBQQIhAkEBIQMDQCADIgRBAnQoApCAhIAAIQUgASIGIQEgAiIHIQICQAJAA0AgAiECIAEiASgCACIDIAVNDQEgAUEEaiADNgIAIAFBfGohASACQX9qIgMhAiADQQFKDQALQQAhAQwBCyACQX9qIQELIAFBAnRBkICEgABqIAU2AgAgBkEEaiEBIAdBAWohAiAEQQFqIgUhAyAFIABHDQALCwtVAgF+AX8CQAJAIAFBAU4NACAAIQIMAQsgASEBIAAhAANAIAAiAEINhiAAhSIAQgeIIACFIgBCEYYgAIUiACECIAFBf2oiAyEBIAAhACADDQALCyACCwcAIAAoAgALBwAgACABbQtMAQF/I4CAgIAAQRBrIgEkgICAgAAgASAANgIMAkACQCAADQBBACEADAELIABBf2oQkICAgAAgASgCDGohAAsgAUEQaiSAgICAACAACwYAIABAAAsHACAAQQFqCwcAIABBAXQLBwAgAEF9agsLFAEAQYCABAsMAQAAAAIAAAADAAAA", "base64");
const calls = { add: 0, half: 0, big: 0 };
const host = {
  add: (a, b) => (calls.add++, a + b),
  half: a => (calls.half++, a / 2),
  big: a => (calls.big++, a * 3n),
};
const say = (what, f) => {
  try {
    console.log(what, f());
  } catch (error) {
    console.log(what, error instanceof WebAssembly.RuntimeError ? "RuntimeError" : error.name);
  }
};
console.log("valid", WebAssembly.validate(bytes), WebAssembly.validate(bytes.subarray(0, 40)));
const { module, instance } = await WebAssembly.instantiate(bytes, { host });
const wasm = instance.exports;
console.log(WebAssembly.Module.exports(module).length, WebAssembly.Module.imports(module).map(i => i.name).join(" "));
for (let round = 0; round < 3; round++) {
  say("fib", () => wasm.fib(22));
  say("mix", () => wasm.mix(7, 10_000_000_000n, 1.5, 9.25));
  say("many", () => wasm.many(1, 2.5, 3, 4.5, 5, 6.5, 7, 8.5, 9, 10.5, 11, 12.5));
  say("back", () => wasm.back(5000));
  say("bigger", () => wasm.bigger(30));
  say("pi", () => wasm.pi(100000));
  say("turns", () => wasm.turns(100000));
  const memory = new Uint8Array(wasm.memory.buffer, wasm.at(), 65536);
  for (let i = 0; i < memory.length; i++) memory[i] = (i * 31 + round) & 255;
  say("fnv", () => wasm.fnv(65536) >>> 0);
  say("sort", () => {
    const numbers = new Uint32Array(wasm.memory.buffer, wasm.at(), 1000);
    wasm.sort(1000);
    return numbers.every((n, i) => !i || numbers[i - 1] <= n) + " " + numbers[0] + " " + numbers[999];
  });
  say("random", () => wasm.random(88172645463325252n, 100000));
  say("outside", () => wasm.peek(0xfffffff0));
  say("divide", () => wasm.divide(-7, 2));
  say("by zero", () => wasm.divide(1, 0));
  say("deep", () => wasm.deep(2000));
}
let sum = 0;
for (let i = 0; i < 20000; i++) sum = (sum + wasm.divide(i, 3) + Math.trunc(wasm.many(i, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11))) | 0;
console.log("often", sum);
say("apply", () => wasm.many.apply(null, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]));
say("too few", () => wasm.many(1, 2));
say("objects", () => wasm.divide({ valueOf: () => 40 }, "5"));
say("wrong", () => wasm.mix(1, 2, 3, 4));
const before = wasm.memory.buffer;
say("grow", () => wasm.grow(1) * 65536 === before.byteLength);
console.log("detached", before.byteLength, wasm.memory.buffer.byteLength > 0);
const broken = new WebAssembly.Instance(module, { host: { ...host, add: () => { throw new Error("from the host"); } } });
try {
  broken.exports.back(3);
} catch (error) {
  console.log(error.message);
}
console.log("again", broken.exports.fib(15), calls.add, calls.half, calls.big);
const workers = await Promise.all([1, 2, 3].map(() => WebAssembly.instantiate(module, { host })));
console.log("three more", workers.map(w => w.exports.fib(12)).join(" "));
