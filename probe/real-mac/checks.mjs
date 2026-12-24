import * as os from "qjs:os";

const lines = [];
const say = (what, value) => lines.push(`${what}: ${value}`);
const hash = text => { let h = 0; for (let i = 0; i < text.length; i++) h = (Math.imul(h, 31) + text.charCodeAt(i)) | 0; return h >>> 0; };

export function work(seed) {
  let state = seed;
  const next = () => (state = (Math.imul(state, 1103515245) + 12345) & 0x7fffffff);
  class Shape { constructor(a, b) { this.a = a; this.b = b; } area() { return this.a * this.b; } }
  class Square extends Shape { constructor(a) { super(a, a); } area() { return super.area() + 1; } }
  let sum = 0;
  for (let i = 0; i < 300000; i++) {
    const shape = i % 3 ? new Shape(next() % 100, i % 7) : new Square(i % 50);
    sum = (sum + shape.area()) % 1000003;
  }
  const words = new Map();
  for (let i = 0; i < 30000; i++) { const word = "w" + (next() % 500); words.set(word, (words.get(word) ?? 0) + 1); }
  let caught = 0;
  for (let i = 0; i < 20000; i++) try { if (next() % 5 === 0) throw new RangeError(String(i)); caught += 2; } catch (error) { caught += error.message.length; } finally { caught++; }
  return `${sum} ${hash([...words].sort().join())} ${caught}`;
}

if (import.meta.main) {
  say("loops, classes, exceptions", work(1));
  const made = Array.from({ length: 3000 }, (_, n) => new Function("a", "b", `let s = ${n}; for (let i = 0; i < 5; i++) s = (s * 31 + a * i - b) | 0; return s ^ ${n * 7};`));
  let mixed = 0;
  for (let turn = 0; turn < 60; turn++) for (let n = 0; n < made.length; n++) mixed = (mixed + made[n](turn, n)) | 0;
  say("3,000 functions", mixed);
  for (let round = 0; round < 40; round++) for (let n = 0; n < 200; n++) { const f = new Function("x", `return x * ${n} + ${round}`); for (let i = 0; i < 45; i++) mixed = (mixed + f(i)) | 0; }
  say("functions that die and make room", mixed);

  const answers = [];
  let open = 4;
  for (let n = 0; n < 4; n++) {
    const worker = new os.Worker("./worker.mjs");
    worker.onmessage = event => {
      answers[n] = event.data;
      worker.onmessage = null;
      if (--open === 0) { answers.forEach((answer, i) => say(`thread ${i + 1}`, answer)); say("the end", "reached"); console.log(lines.join("\n")); }
    };
    worker.postMessage(n + 2);
  }
  say("beside the threads", work(9));
}
