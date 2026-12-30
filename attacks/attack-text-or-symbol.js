const read = (o, k) => o[k], has = (o, k) => k in o, write = (o, k, v) => { o[k] = v; };
let wrong = 0;
for (let round = 0; round < 40; round++) {
  const text = "name" + round, symbol = Symbol(text);
  const o = { [symbol]: "of the symbol" };
  for (let i = 0; i < 400; i++) { read(o, symbol); has(o, symbol); }
  if (read(o, text) !== undefined) wrong++;
  const p = { [symbol]: "of the symbol", [text]: "of the text" };
  for (let i = 0; i < 400; i++) read(p, symbol);
  if (read(p, text) !== "of the text") wrong++;
  for (let i = 0; i < 400; i++) read(p, text);
  if (read(p, symbol) !== "of the symbol") wrong++;
}
let written = 0, asked = 0;
for (let round = 0; round < 40; round++) {
  const text = "other" + round, symbol = Symbol(text);
  const o = { [symbol]: 1, [text]: 2 };
  for (let i = 0; i < 400; i++) write(o, symbol, 1);
  write(o, text, 3);
  if (o[symbol] !== 1 || o[text] !== 3) written++;
  const q = { [symbol]: 1 };
  for (let i = 0; i < 400; i++) has(q, symbol);
  if (has(q, text)) asked++;
}
console.log(`wrong reads ${wrong}, wrong writes ${written}, wrong answers of in ${asked}`);
