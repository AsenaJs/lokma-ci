const print = globalThis.console ? console.log : globalThis.print;
let wrong = 0;
const say = (what, got, want) => { if (got !== want && wrong++ < 5) print(`${what}: ${got} in place of ${want}`); };
for (let round = 0; round < 40; round++) {
  class Bag { }
  const small = new Bag(); small.a = round; small.b = "b" + round;
  const fill = n => { const o = new Bag(); for (let i = 0; i < n; i++) o["p" + i] = i; return o; };
  for (const n of [3, 5, 9, 12, 16]) { fill(n); fill(n); }
  const copies = [];
  for (let i = 0; i < 300; i++) {
    const o = Object.assign(new Bag(), small);
    say("copy", JSON.stringify(o), JSON.stringify(small));
    if (i % 3 === 0) for (let j = 0; j < 14; j++) o["q" + j] = [i, j];
    if (i % 3 === 1) { o.c = [i]; o.d = { i }; o.e = "e" + i; }
    copies.push(o);
  }
  copies.forEach((o, i) => {
    say("a", o.a, round); say("b", o.b, "b" + round);
    if (i % 3 === 0) for (let j = 0; j < 14; j++) say("q", String(o["q" + j]), `${i},${j}`);
    if (i % 3 === 1) say("e", o.e, "e" + i);
  });
  copies.length = 0;
  const others = [];
  for (let i = 0; i < 300; i++) others.push({ x: [i], y: "y" + i, z: { i }, u: i, v: i, w: i });
  others.forEach((o, i) => say("other", JSON.stringify(o), `{"x":[${i}],"y":"y${i}","z":{"i":${i}},"u":${i},"v":${i},"w":${i}}`));
}
globalThis.Bun?.gc(true);
print(wrong ? `${wrong} wrong` : "right");
