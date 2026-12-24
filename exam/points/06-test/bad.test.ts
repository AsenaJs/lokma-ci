import { expect, test } from "bun:test";

test("is right", () => expect("a").toMatch(/a/));
test("must fail", () => expect(1 + 1).toBe(3));
test("must fail late", async () => {
  await Bun.sleep(1);
  throw new Error("on purpose");
});
test("takes too long", () => new Promise(() => {}), 50);
