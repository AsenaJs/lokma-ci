import { greet, neverUsed } from "./greet";
import text from "./note.txt";
import "./style.css";

const longLocalName = greet("bundle");
console.log(longLocalName, text.trim(), process.env.NODE_ENV);
export const lazy = () => import("./lazy");
if (false) neverUsed();
console.log((await lazy()).value);
