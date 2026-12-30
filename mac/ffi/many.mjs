import { CString, JSCallback, dlopen } from "bun:ffi";
const types = { i8: [-1, 2, -3, 4, -5, 6, -7, 8, -9, 10, -11, 12], u8: [1, 2, 3, 4, 5, 6, 7, 8, 200, 201, 202, 203], i16: [1, 2, 3, 4, 5, 6, 7, 8, -900, 901, -902, 903], i32: [1, 2, 3, 4, 5, 6, 7, 8, -90000, 90001, -90002, 90003], i64: [1n, 2n, 3n, 4n, 5n, 6n, 7n, 8n, -9n, 10n, -11n, 12n], f32: [1, 2, 3, 4, 5, 6, 7, 8, 9.5, -10.5, 11.5, -12.5], f64: [1, 2, 3, 4, 5, 6, 7, 8, 9.5, -10.5, 11.5, -12.5], bool: [true, false, true, false, true, false, true, false, true, false, true, true] };
const want = { ...Object.fromEntries(Object.entries(types).map(([t, v]) => [t, v.map(x => String(typeof x === "boolean" ? +x : x))])) };
const { symbols: s } = dlopen(process.argv[2], { ...Object.fromEntries(Object.keys(types).map(t => [`${t}_12`, { args: Array(12).fill(t), returns: "cstring" }])), mixed: { args: ["i32", "f64", "i32", "i32", "i32", "i32", "i32", "i32", "i32", "i32", "i64", "i8", "ptr", "i16"], returns: "cstring" }, calls_back: { args: ["ptr"], returns: "i64" } });
for (const [t, v] of Object.entries(types)) {
  const said = String(s[`${t}_12`](...v)), wanted = `${want[t].slice(0, 8).join(" ")} | ${want[t].slice(8).join(" ")}`;
  console.log(said === wanted ? "right" : "WRONG", t, said === wanted ? "" : `got ${said}, wanted ${wanted}`);
}
const mixed = String(s.mixed(1, 2.5, 3, 4, 5, 6, 7, 8, 9, -10, 11n, -12, 0x1234, 13)), wanted = "1 2.5 3 4 5 6 7 8 9 | -10 11 -12 0x1234 13";
console.log(mixed === wanted ? "right" : "WRONG", "mixed", mixed === wanted ? "" : `got ${mixed}, wanted ${wanted}`);
let seen = "";
const back = new JSCallback((...all) => { seen = all.join(" "); return 7n; }, { args: Array(10).fill("i32"), returns: "i64" });
const gave = s.calls_back(back.ptr);
console.log(seen === "1 2 3 4 5 6 7 8 9 10" && gave === 7n ? "right" : "WRONG", "callback with 10", seen, gave);
