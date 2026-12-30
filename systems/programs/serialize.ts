import { serialize, deserialize } from "node:v8";
console.log(deserialize(serialize({ a: [1, 2], b: "x" })));
