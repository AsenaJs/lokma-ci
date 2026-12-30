/** `==` between texts that were flat before patch 0126 and are ropes with it. Every line is `true` in the stock Bun. */
const long = "m".repeat(9000), flat = s => Buffer.from(s, "utf16le").toString("utf16le"), rope = "a" + long + "b", want = flat(rope);
const made = { concat: () => "a".concat(long, "b"), "concat of a long one": () => long.concat("b"), "template around a rope": () => `${rope}`, "template of a rope and nothing": () => `${rope}${""}` };
const wanted = { concat: want, "concat of a long one": flat(long + "b"), "template around a rope": want, "template of a rope and nothing": want };
for (const [name, make] of Object.entries(made)) console.log(name, make() == wanted[name], wanted[name] == make(), !(make() != wanted[name]), make() === wanted[name], [make()] == wanted[name]);
