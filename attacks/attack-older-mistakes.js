/** What the attack on 0130 to 0132 and 0087 found beside them: mistakes that the engine has without any patch and without the JIT. The stock Bun prints `right` four times. */
import vm from "node:vm";
const say = (name, right) => console.log(name + ":", right ? "right" : "WRONG");
say("a negative number beside a negative BigInt", !(-0.5 < -1n) && -2147483649 < -1n && !(-1n < -2147483649) && -1n < -0.5);
const other = vm.runInNewContext("({ map: new Map([[1, 2]]), Array })"); let pair; for (pair of other.map); say("the pair of a map of another realm", pair instanceof other.Array);
let asked = false; try { null[{ toString() { asked = true; return "x"; } }] = 1; } catch {} say("null[key] = value does not ask the key", !asked);
const list = [1]; list[1] = list; let text; try { text = String(list); } catch {} say("the text of a list that holds itself", text === "1,");
