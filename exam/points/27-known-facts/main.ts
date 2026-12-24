const answer = (what: string, f: () => unknown) => {
  try {
    console.log(what, f());
  } catch (error) {
    console.log(what, (error as Error).name, (error as Error).message);
  }
};
answer("WebAssembly", () => typeof WebAssembly);
answer("an ArrayBuffer of 2^31 - 1 bytes", () => new ArrayBuffer(2 ** 31 - 1).byteLength);
answer("an ArrayBuffer of 2^31 bytes", () => new ArrayBuffer(2 ** 31).byteLength);
answer("a Buffer of 2^31 bytes", () => Buffer.allocUnsafe(2 ** 31).length);
answer("a string of 2^30 - 1 characters", () => "x".repeat(2 ** 30 - 1).length);
answer("a string of 2^30 characters", () => "x".repeat(2 ** 30).length);
const deep = new Function("'use strict'; const f = (n) => (n ? f(n - 1) : 'the end'); return f;")();
answer("a tail call, a million deep", () => deep(1_000_000));
