import { rollup } from "rollup";

const files: Record<string, string> = {
  main: "import { used } from 'other'; console.log(used(2));",
  other: "export const used = (n) => n * 21; export const unused = 'gone';",
};
const bundle = await rollup({ input: "main", plugins: [{ name: "memory", resolveId: (id) => id, load: (id) => files[id] }] });
console.log((await bundle.generate({ format: "es" })).output[0].code);
await rollup({ input: "broken", plugins: [{ name: "memory", resolveId: (id) => id, load: () => "const = 1" }] }).catch((error) => console.log(error.code));
