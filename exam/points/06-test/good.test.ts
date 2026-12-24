import { afterAll, beforeAll, describe, expect, mock, spyOn, test } from "bun:test";

let ready = 0;
beforeAll(() => void (ready = 1));
afterAll(() => void (ready = 2));

describe("good", () => {
  test("adds", () => {
    expect(1 + 1).toBe(2);
    expect(ready).toBe(1);
  });
  test("waits", async () => {
    await Bun.sleep(1);
    expect({ a: [1, { b: 2 }] }).toEqual({ a: [1, { b: 2 }] });
    expect(Promise.reject(new Error("no"))).rejects.toThrow("no");
  });
  test("mocks", () => {
    const f = mock((n: number) => n + 1);
    f(1);
    expect(f).toHaveBeenCalledWith(1);
    const spy = spyOn(Math, "random").mockReturnValue(0.5);
    expect(Math.random()).toBe(0.5);
    spy.mockRestore();
  });
  test("snapshot", () => {
    expect({ text: "a", list: [1, 2] }).toMatchInlineSnapshot(`
      {
        "list": [
          1,
          2,
        ],
        "text": "a",
      }
    `);
  });
  test.each([[1, 2], [3, 4]])("each %d %d", (a, b) => expect(b - a).toBe(1));
  test.skip("skipped", () => expect(1).toBe(2));
});
