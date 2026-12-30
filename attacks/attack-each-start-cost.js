/** How often a read has to ask C, for one pattern: `script.js <number> 1`. The program that counts is `attack-each-start.sh cost`. A pattern has so many shapes, so many places that read, so many names, and goes through the objects in turn or at random. */
const [number = 0] = process.argv.slice(2).map(Number), PATTERNS = []; for (const shapes of [2, 3, 5, 8, 40, 200, 600, 1000, 2000]) for (const places of [1, 6]) for (const names of [1, 5]) for (const random of [0, 1]) PATTERNS.push({ shapes, places, names, random });
const { shapes, places, names, random } = PATTERNS[number % PATTERNS.length], NAMES = ["a", "b", "c", "d", "e"].slice(0, names), pool = [];
for (let i = 0; i < shapes; i++) { const o = { ["s" + i]: 0 }; for (const n of NAMES) o[n] = i; pool.push(o); }
const readers = []; for (let i = 0; i < places; i++) readers.push(new Function("o", "return " + NAMES.map(n => "o." + n).join(" + ")));
let state = 1, sum = 0, at = 0; const total = 60000 / names | 0;
for (let i = 0; i < total; i++) { state = (Math.imul(state, 1103515245) + 12345) & 0x7fffffff; at = random ? (state >> 8) % shapes : (at + 1) % shapes; sum += readers[i % places](pool[at]); }
console.log(`${number} ${sum} ${total * names}`); console.log("the last line of " + JSON.stringify(PATTERNS[number % PATTERNS.length]));
