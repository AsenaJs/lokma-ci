import { createRequire } from "node:module";

const addon = createRequire(import.meta.url)("./addon.node");
console.log(addon.add(2, 0.5), addon.twice("ğ", (text: string) => `${text}!`), addon.sum(Buffer.from([1, 2, 250])));
try {
  addon.add("1");
} catch (error) {
  console.log((error as Error).name, (error as any).code, (error as Error).message);
}
try {
  addon.twice("a", () => {
    throw new RangeError("through the addon");
  });
} catch (error) {
  console.log((error as Error).name, (error as Error).message);
}
console.log(await Promise.all([addon.later(10), addon.later(1_000_000)]));
const boxes = Array.from({ length: 10_000 }, (_, i) => new addon.Box(i));
Bun.gc(true);
console.log(boxes[9_999] instanceof addon.Box, addon.boxValue.call(boxes[1234]), addon.Box.name);
