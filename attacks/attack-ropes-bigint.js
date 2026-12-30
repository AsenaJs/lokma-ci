/** `<`, `>` and `==` between a long text of digits and a BigInt, as a rope and flat. All lines are the same in the stock Bun. */
const flat = s => Buffer.from(s, "utf16le").toString("utf16le"), zeros = "0".repeat(9000), rope = zeros + "9007199254740993", big = 9007199254740993n;
for (const [name, s] of [["rope", () => zeros + "9007199254740993"], ["flat", () => flat(rope)]]) console.log(name, s() < big, s() > big, s() <= big, s() >= big, s() == big, big - 1n < s(), big + 1n > s());
